import { useEffect, useRef, useState } from 'react'
import api from '../lib/axios'

// turn one raw SSE event ("event: ...\ndata: {...}") into { event, data }
const parseEvent = (raw) => {
    let event = "message"
    let data = null

    for (const line of raw.split("\n")) {
        if (line.startsWith("event:")) {
            event = line.slice(6).trim()
        } else if (line.startsWith("data:")) {
            try {
                data = JSON.parse(line.slice(5).trim())
            } catch {
                // ignore a broken data line
            }
        }
    }

    return { event, data }
}

const Chat = () => {
    const [open, setOpen] = useState(false)
    const [activeId, setActiveId] = useState(null) // null = show the chat list

    // chat list
    const [chats, setChats] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)
    const [creating, setCreating] = useState(false)
    const [createError, setCreateError] = useState(null)

    // deleting a chat
    const [deletingId, setDeletingId] = useState(null)
    const [deleteError, setDeleteError] = useState(null)

    // opened conversation
    const [conversation, setConversation] = useState(null)
    const [convoLoading, setConvoLoading] = useState(false)
    const [convoError, setConvoError] = useState(null)
    const bottomRef = useRef(null)

    // sending a message
    const [input, setInput] = useState("")
    const [sending, setSending] = useState(false)
    const [sendError, setSendError] = useState(null)
    const abortRef = useRef(null)

    // fetch the list when the panel is open and no conversation is selected
    useEffect(() => {
        if (!open || activeId) return

        const fetchChats = async () => {
            setLoading(true)
            setError(null)
            setDeleteError(null)

            try {
                const { data } = await api.get("chats")
                setChats(data.chats)
            } catch (err) {
                setError(err.response?.data?.message || "Failed to fetch chats")
            } finally {
                setLoading(false)
            }
        }

        fetchChats()
    }, [open, activeId])

    // fetch the messages of the selected conversation
    useEffect(() => {
        if (!open || !activeId) return

        // ignore the result if another chat was selected before this request finished
        let ignore = false

        const fetchConversation = async () => {
            setConvoLoading(true)
            setConvoError(null)
            setConversation(null)
            setSendError(null)
            setDeleteError(null)

            try {
                const { data } = await api.get(`chats/${activeId}`)
                if (!ignore) setConversation(data.chat)
            } catch (err) {
                if (!ignore) setConvoError(err.response?.data?.message || "Failed to fetch messages")
            } finally {
                if (!ignore) setConvoLoading(false)
            }
        }

        fetchConversation()

        return () => {
            ignore = true
        }
    }, [open, activeId])

    // stop reading the stream when the panel is closed, the chat is changed, or the component unmounts
    useEffect(() => {
        return () => abortRef.current?.abort()
    }, [open, activeId])

    // scroll to the latest message (also runs on every streamed piece of text)
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ block: "end" })
    }, [conversation])

    const handleCreate = async () => {
        setCreating(true)
        setCreateError(null)

        try {
            const { data } = await api.post("chats", {})

            setChats((prev) => [data.chat, ...prev])
            setActiveId(data.chat._id) // open the new chat right away
        } catch (err) {
            setCreateError(err.response?.data?.message || "Failed to create chat")
        } finally {
            setCreating(false)
        }
    }

    // works for a chat from the list and for the opened conversation (both have _id and title)
    const handleDelete = async (chat) => {
        const confirmed = window.confirm(`Delete "${chat.title}"?`)
        if (!confirmed) return

        setDeletingId(chat._id)
        setDeleteError(null)

        try {
            await api.delete(`chats/${chat._id}`)

            setChats((prev) => prev.filter((item) => item._id !== chat._id))

            // deleted from inside the conversation: go back to the list
            if (activeId === chat._id) setActiveId(null)
        } catch (err) {
            setDeleteError(err.response?.data?.message || "Failed to delete chat")
        } finally {
            setDeletingId(null)
        }
    }

    // add streamed text to the last (model) message
    const appendToLast = (text) => {
        setConversation((prev) => {
            if (!prev) return prev

            const messages = [...prev.messages]
            const last = messages[messages.length - 1]
            messages[messages.length - 1] = { ...last, content: last.content + text }

            return { ...prev, messages }
        })
    }

    const handleSend = async (e) => {
        e.preventDefault()

        const message = input.trim()
        if (!message || sending || !conversation) return

        const controller = new AbortController()
        abortRef.current = controller

        setSending(true)
        setSendError(null)
        setInput("")

        // show the user message and an empty model message right away
        setConversation((prev) => ({
            ...prev,
            messages: [
                ...prev.messages,
                { role: "user", content: message },
                { role: "model", content: "" }
            ]
        }))

        let received = false

        try {
            // fetch instead of axios: axios can't read a response while it is still arriving
            const response = await fetch(`${api.defaults.baseURL ?? ""}chats/${activeId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include", // send the session cookie
                body: JSON.stringify({ message }),
                signal: controller.signal
            })

            // errors before the stream starts come back as normal JSON
            if (!response.ok) {
                const data = await response.json().catch(() => null)
                throw new Error(data?.message || "Failed to send message")
            }

            const reader = response.body.getReader()
            const decoder = new TextDecoder()
            let buffer = ""

            while (true) {
                const { value, done } = await reader.read()
                if (done) break

                buffer += decoder.decode(value, { stream: true })

                const rawEvents = buffer.split("\n\n")
                buffer = rawEvents.pop() // the last piece may be incomplete

                for (const rawEvent of rawEvents) {
                    const { event, data } = parseEvent(rawEvent)

                    if (event === "error") {
                        throw new Error(data?.message || "Failed to send message")
                    }
                    if (data?.text) {
                        received = true
                        appendToLast(data.text)
                    }
                }
            }
        } catch (err) {
            if (controller.signal.aborted) return

            setSendError(err.message)

            // nothing arrived: remove the two temporary messages and put the text back in the input
            if (!received) {
                setConversation((prev) =>
                    prev ? { ...prev, messages: prev.messages.slice(0, -2) } : prev
                )
                setInput(message)
            }
        } finally {
            setSending(false)
        }
    }

    return (
        <div className="chat-widget">
            {open && (
                <div
                    role="dialog"
                    aria-label="Chats"
                    className={`chat-panel ${activeId ? "chat-panel--conversation" : ""}`}
                >
                    {activeId ? (
                        <>
                            {/* conversation header */}
                            <div className="chat-header chat-header--conversation">
                                <button
                                    type="button"
                                    aria-label="Back to chats"
                                    className="chat-back"
                                    onClick={() => setActiveId(null)}
                                >
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M15 18l-6-6 6-6" />
                                    </svg>
                                </button>
                                <h3>{conversation?.title || "Chat"}</h3>
                                <button
                                    type="button"
                                    aria-label="Delete chat"
                                    className="chat-delete"
                                    disabled={!conversation || sending || deletingId !== null}
                                    onClick={() => handleDelete(conversation)}
                                >
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M3 6h18" />
                                        <path d="M8 6V4h8v2" />
                                        <path d="M19 6l-1 14H6L5 6" />
                                        <path d="M10 11v6M14 11v6" />
                                    </svg>
                                </button>
                            </div>

                            {/* messages */}
                            <div className="chat-messages">
                                {convoLoading ? (
                                    <p className="chat-status">Loading messages...</p>
                                ) : convoError ? (
                                    <p role="alert" className="chat-status chat-status--error">{convoError}</p>
                                ) : !conversation || conversation.messages.length === 0 ? (
                                    <p className="chat-status">No messages yet. Say hi!</p>
                                ) : (
                                    conversation.messages.map((msg, index) => (
                                        <div
                                            key={index}
                                            className={`chat-row ${msg.role === "user" ? "chat-row--user" : ""}`}
                                        >
                                            <div
                                                className={`chat-bubble ${
                                                    msg.role === "user" ? "chat-bubble--user" : "chat-bubble--model"
                                                }`}
                                            >
                                                {/* empty model message = still waiting for the first piece of text */}
                                                {msg.content || "..."}
                                            </div>
                                        </div>
                                    ))
                                )}
                                <div ref={bottomRef} />
                            </div>

                            {(sendError || deleteError) && (
                                <p role="alert" className="chat-send-error">{sendError || deleteError}</p>
                            )}

                            {/* message input */}
                            <form className="chat-form" onSubmit={handleSend}>
                                <input
                                    type="text"
                                    aria-label="Message"
                                    placeholder="Type a message"
                                    autoComplete="off"
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    disabled={!conversation}
                                />
                                <button type="submit" disabled={sending || !conversation || !input.trim()}>
                                    {sending ? "..." : "Send"}
                                </button>
                            </form>
                        </>
                    ) : (
                        <>
                            {/* list header */}
                            <div className="chat-header">
                                <h3>Chats</h3>
                                <button
                                    type="button"
                                    className="chat-new"
                                    disabled={creating}
                                    onClick={handleCreate}
                                >
                                    {creating ? "Creating..." : "New chat"}
                                </button>
                            </div>

                            {(createError || deleteError) && (
                                <p role="alert" className="chat-create-error">{createError || deleteError}</p>
                            )}

                            <div className="chat-body">
                                {loading ? (
                                    <p className="chat-status">Loading chats...</p>
                                ) : error ? (
                                    <p role="alert" className="chat-status chat-status--error">{error}</p>
                                ) : chats.length === 0 ? (
                                    <p className="chat-status">No chats yet. Start with "New chat".</p>
                                ) : (
                                    <ul className="chat-list">
                                        {chats.map((chat) => (
                                            <li key={chat._id} className="chat-list-item">
                                                <button
                                                    type="button"
                                                    className="chat-item"
                                                    onClick={() => setActiveId(chat._id)}
                                                >
                                                    <span className="chat-item-title">{chat.title}</span>
                                                    <span className="chat-item-date">
                                                        {new Date(chat.updatedAt).toLocaleString()}
                                                    </span>
                                                </button>
                                                {/* a separate button next to the item: a button inside a button is invalid HTML */}
                                                <button
                                                    type="button"
                                                    aria-label={`Delete ${chat.title}`}
                                                    className="chat-delete"
                                                    disabled={deletingId !== null}
                                                    onClick={() => handleDelete(chat)}
                                                >
                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M3 6h18" />
                                                        <path d="M8 6V4h8v2" />
                                                        <path d="M19 6l-1 14H6L5 6" />
                                                        <path d="M10 11v6M14 11v6" />
                                                    </svg>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </>
                    )}
                </div>
            )}

            <button
                type="button"
                className="chat-toggle"
                aria-label={open ? "Close chat" : "Open chat"}
                aria-expanded={open}
                onClick={() => setOpen((prev) => !prev)}
            >
                {open ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
                    </svg>
                )}
            </button>
        </div>
    )
}

export default Chat
import Conversation from '../models/conversation.js'
import stream, { deleteInteraction } from '../config/gemini.js'
import { toolDeclarations, runTool } from '../config/geminiTools.js'
import { buildSystemInstruction } from '../config/systemInstruction.js'

import AppError from "../utils/errorHandler.js"

// how many times the model may ask for functions in one reply
const MAX_TOOL_ROUNDS = 5

// GET /  -> list of the user's chats (without messages)
export const getAllChats = async (req, res) => {
    const chats = await Conversation.find({ user: req.user.id })
        .select('title createdAt updatedAt')
        .sort({ updatedAt: -1 })

    res.status(200).json({ chats })
}

// POST /  -> create a new chat
export const createChat = async (req, res) => {
    const convo = await Conversation.create({
        user: req.user.id,
        title: req.body.title || undefined // empty -> use the schema default
    })

    res.status(201).json({ chat: convo })
}

// GET /:conversationId  -> one chat with its messages
export const getConversationsById = async (req, res) => {
    const convo = await Conversation.findOne({
        _id: req.params.conversationId,
        user: req.user.id
    }).select('-lastInteractionId -lastInteractionAt') // internal data

    // const convo = await Conversation.findOne({
    //     _id: req.params.conversationId,
    //     user: req.user.id
    // }).select({
    //     lastInteractionId: 0,                // internal data
    //     lastInteractionAt: 0,
    //     messages: { $slice: -50 }            // only the last 50 messages
    // })

    if (!convo) throw new AppError(404, "Chat not found!")

    res.status(200).json({ chat: convo })
}

// POST /:conversationId  -> send a message, the reply is streamed (SSE)
export const geminiChat = async (req, res, next) => {
    const { message } = req.body
    if (!message) throw new AppError(400, "Message is required!")

    const convo = await Conversation.findOne({
        _id: req.params.conversationId,
        user: req.user.id
    })
    if (!convo) throw new AppError(404, "Chat not found!")

    // cancel the request to Gemini if the client closes the connection
    const controller = new AbortController()
    res.on('close', () => controller.abort())

    let started = false // have the SSE headers been sent?
    const startSSE = () => {
        if (started) return
        started = true
        res.setHeader('Content-Type', 'text/event-stream')
        res.setHeader('Cache-Control', 'no-cache')
        res.setHeader('Connection', 'keep-alive')
        res.setHeader('X-Accel-Buffering', 'no') // disable nginx buffering
        res.flushHeaders()
    }

    let fullText = ''
    let interactionId = null
    const systemInstruction = buildSystemInstruction({ user: req.user, convo })

    try {
        // round 0 sends the user message, the next rounds send the function results
        let input = message
        let previousId = convo.lastInteractionId

        for (let round = 0; ; round++) {
            const calls = []
            let status = null

            for await (const ev of stream(input, previousId, controller.signal, toolDeclarations, systemInstruction)) {
                startSSE() // headers are sent only after Gemini starts responding

                if (ev.type === 'text') {
                    fullText += ev.text
                    res.write(`data: ${JSON.stringify({ text: ev.text })}\n\n`)
                } else if (ev.type === 'id') {
                    interactionId = ev.id
                } else if (ev.type === 'function_call') {
                    calls.push(ev)
                } else if (ev.type === 'status') {
                    status = ev.status
                }
            }

            // no function requested: the answer is complete
            if (status !== 'requires_action' || calls.length === 0) break
            if (round >= MAX_TOOL_ROUNDS) throw new AppError(502, "Too many function calls!")

            // run every requested function and prepare the results
            input = await Promise.all(calls.map(async (call) => {
                const result = await runTool(call.name, call.arguments, {
                    userId: req.user.id,
                    conversationId: convo._id
                })

                return {
                    type: 'function_result',
                    name: call.name,
                    call_id: call.id,
                    result: [{ type: 'text', text: JSON.stringify(result) }]
                }
            }))
            previousId = interactionId // continue from the interaction that asked for the functions
        }

        if (!fullText) throw new AppError(502, "Gemini returned an empty response!")

        convo.messages.push(
            { role: 'user', content: message },
            { role: 'model', content: fullText, interactionId }
        )
        convo.lastInteractionId = interactionId
        convo.lastInteractionAt = new Date()
        await convo.save()

        res.write(`event: done\ndata: ${JSON.stringify({ interactionId })}\n\n`)
    } catch (err) {
        if (controller.signal.aborted) return // the client has left
        console.error(err)

        // the stream has not started: the global error handler can still reply normally
        if (!started) {
            // before
            // return next(err instanceof AppError ? err : new AppError(502, "Failed to reach Gemini!"))
            // after
            return next(err instanceof AppError ? err : new AppError(502, err.message))
        }

        // the stream is already running: the headers are sent, so report the error via SSE
        // before
        // const msg = err instanceof AppError ? err.message : "Failed to reach Gemini!"
        // after
        const msg = err.message
        res.write(`event: error\ndata: ${JSON.stringify({ message: msg })}\n\n`)
    } finally {
        if (started) res.end()
    }
}

// DELETE /:conversationId  -> delete a chat
export const deleteChat = async (req, res) => {
    // returns the deleted document, so we still know its interaction ids
    const convo = await Conversation.findOneAndDelete({
        _id: req.params.conversationId,
        user: req.user.id
    })
    if (!convo) throw new AppError(404, "Chat not found!")

    // best effort: also remove the stored interactions on Gemini's side
    // no await, the user doesn't have to wait for it, and a failure must not break the delete
    const ids = [...new Set(convo.messages.map((msg) => msg.interactionId).filter(Boolean))]

    Promise.allSettled(ids.map((id) => deleteInteraction(id))).then((results) => {
        const failed = results.filter((result) => result.status === 'rejected').length
        if (failed) console.warn(`${failed} of ${ids.length} Gemini interactions could not be deleted`)
    })

    res.status(200).json({ message: "Chat deleted successfully" })
}
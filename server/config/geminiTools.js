// config/geminiTools.js
import { Types, isValidObjectId } from 'mongoose'
import JobApplication, {
    APPLICATION_STATUSES,
    WORK_TYPES,
    JOB_TYPES
} from '../models/jobApplication.js'
import Conversation from '../models/conversation.js'
import User from '../models/users.js'

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

// the only fields the model may write; "user" is deliberately not here
const WRITABLE_FIELDS = [
    "position", "company", "status", "applyDate", "source", "location",
    "workType", "jobType", "lastFollowUp", "email", "contactHr",
    "applyMethod", "jobLink", "notes"
]

// keep only the allowed keys that were actually sent
const pick = (source, keys) =>
    Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]))

// document -> plain object without the owner
const toPlain = (doc) => {
    const { user, ...rest } = doc.toJSON()
    return rest
}

// fields the model can send when creating or updating (shared by both tools)
const applicationProperties = {
    position: { type: "string", description: "Job title, e.g. Backend Developer" },
    company: { type: "string", description: "Company name" },
    status: { type: "string", enum: APPLICATION_STATUSES },
    applyDate: { type: "string", description: "Date applied, YYYY-MM-DD" },
    source: { type: "string", description: "Where the job was found, e.g. LinkedIn, Glints" },
    location: { type: "string" },
    workType: { type: "string", enum: WORK_TYPES },
    jobType: { type: "string", enum: JOB_TYPES },
    salaryMin: { type: "number", description: "Minimum salary" },
    salaryMax: { type: "number", description: "Maximum salary" },
    currency: { type: "string", description: "3-letter currency code, e.g. IDR" },
    lastFollowUp: { type: "string", description: "Date of the last follow up, YYYY-MM-DD" },
    email: { type: "string", description: "Recruiter or company email" },
    contactHr: { type: "string", description: "HR contact number" },
    applyMethod: { type: "string", description: "How the user applied, e.g. Email, Referral" },
    jobLink: { type: "string", description: "URL of the job posting" },
    notes: { type: "string" }
}

// every tool = what the model sees (declaration) + the code that runs (handler)
const tools = {
    search_applications: {
        declaration: {
            type: "function",
            name: "search_applications",
            description:
                "Search and filter the user's job applications, newest first. Use it for questions like " +
                "'which companies did I apply to', 'show my interviews', or 'how many remote jobs do I have'. " +
                "Each result has an _id that the other functions need.",
            parameters: {
                type: "object",
                properties: {
                    search: { type: "string", description: "Text to look for in the position or company name" },
                    status: { type: "string", enum: APPLICATION_STATUSES },
                    workType: { type: "string", enum: WORK_TYPES },
                    jobType: { type: "string", enum: JOB_TYPES },
                    appliedFrom: { type: "string", description: "Only applications on or after this date, YYYY-MM-DD" },
                    appliedTo: { type: "string", description: "Only applications on or before this date, YYYY-MM-DD" },
                    limit: { type: "integer", description: "Maximum number of results (default 10, max 20)" }
                }
            }
        },

        handler: async ({ search, status, workType, jobType, appliedFrom, appliedTo, limit }, { userId }) => {
            const filter = { user: userId }

            if (status) filter.status = status
            if (workType) filter.workType = workType
            if (jobType) filter.jobType = jobType

            if (search) {
                const regex = new RegExp(escapeRegex(search), "i")
                filter.$or = [{ position: regex }, { company: regex }]
            }

            if (appliedFrom || appliedTo) {
                filter.applyDate = {}
                if (appliedFrom) filter.applyDate.$gte = new Date(appliedFrom)
                if (appliedTo) filter.applyDate.$lte = new Date(appliedTo)
            }

            const [applications, total] = await Promise.all([
                JobApplication.find(filter)
                    .sort("-applyDate -_id")
                    .limit(Math.min(Number(limit) || 10, 20))
                    .select("position company status workType jobType location applyDate lastFollowUp salaryRange")
                    .lean(),
                JobApplication.countDocuments(filter)
            ])

            // total can be bigger than returned: the model can tell the user there are more
            return { total, returned: applications.length, applications }
        }
    },

    get_application: {
        declaration: {
            type: "function",
            name: "get_application",
            description:
                "Get every detail of one application (notes, contacts, job link, salary). " +
                "Use search_applications first to find its _id.",
            parameters: {
                type: "object",
                properties: {
                    id: { type: "string", description: "The _id of the application" }
                },
                required: ["id"]
            }
        },

        handler: async ({ id }, { userId }) => {
            if (!isValidObjectId(id)) return { error: "Invalid application id" }

            const application = await JobApplication.findOne({ _id: id, user: userId })
                .select("-user -__v")
                .lean()
            if (!application) return { error: "Application not found" }

            return { application }
        }
    },

    create_application: {
        declaration: {
            type: "function",
            name: "create_application",
            description: "Add a new job application for the user. Only position and company are required.",
            parameters: {
                type: "object",
                properties: applicationProperties,
                required: ["position", "company"]
            }
        },

        handler: async (args, { userId }) => {
            const data = pick(args, WRITABLE_FIELDS)

            const salaryRange = pick(
                { min: args.salaryMin, max: args.salaryMax, currency: args.currency },
                ["min", "max", "currency"]
            )
            if (Object.keys(salaryRange).length > 0) data.salaryRange = salaryRange

            const application = await JobApplication.create({
                ...data,
                user: userId // placed last so it can't be overwritten
            })

            return { created: true, application: toPlain(application) }
        }
    },

    update_application: {
        declaration: {
            type: "function",
            name: "update_application",
            description:
                "Change an existing application, e.g. move it to another status. " +
                "Send only the fields that must change. Use search_applications first to find its _id.",
            parameters: {
                type: "object",
                properties: {
                    id: { type: "string", description: "The _id of the application" },
                    ...applicationProperties
                },
                required: ["id"]
            }
        },

        handler: async ({ id, ...args }, { userId }) => {
            if (!isValidObjectId(id)) return { error: "Invalid application id" }

            const application = await JobApplication.findOne({ _id: id, user: userId })
            if (!application) return { error: "Application not found" }

            application.set(pick(args, WRITABLE_FIELDS))

            // set each salary path individually so the other salary values aren't overwritten
            const salary = { min: args.salaryMin, max: args.salaryMax, currency: args.currency }
            for (const [key, value] of Object.entries(salary)) {
                if (value !== undefined) application.set(`salaryRange.${key}`, value)
            }

            // check old and new values together, same as your update controller
            const { min, max } = application.salaryRange
            if (min != null && max != null && max < min) {
                return { error: "Maximum salary must be greater than or equal to minimum salary" }
            }

            await application.save()

            return { updated: true, application: toPlain(application) }
        }
    },

    get_application_stats: {
        declaration: {
            type: "function",
            name: "get_application_stats",
            description:
                "Get how many applications the user has in total and per status. " +
                "Use it for overview questions like 'how is my job search going'.",
            parameters: { type: "object", properties: {} }
        },

        handler: async (_args, { userId }) => {
            // aggregate() doesn't cast types for you, so the id must be converted to an ObjectId
            const rows = await JobApplication.aggregate([
                { $match: { user: new Types.ObjectId(userId) } },
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ])

            return {
                total: rows.reduce((sum, row) => sum + row.count, 0),
                byStatus: Object.fromEntries(rows.map((row) => [row._id, row.count]))
            }
        }
    },

    rename_conversation: {
        declaration: {
            type: "function",
            name: "rename_conversation",
            description:
                "Rename the current chat. Use it when the user asks to rename the chat, " +
                "or to give the chat a short title that describes its topic.",
            parameters: {
                type: "object",
                properties: {
                    title: {
                        type: "string",
                        description: "The new title, short (max 60 characters), in the same language as the user"
                    }
                },
                required: ["title"]
            }
        },

        // conversationId comes from the server, so the model can only rename the chat it is in
        handler: async ({ title }, { userId, conversationId }) => {
            const clean = String(title ?? "").trim().slice(0, 60)
            if (!clean) return { error: "Title cannot be empty" }

            const convo = await Conversation.findOneAndUpdate(
                { _id: conversationId, user: userId },
                { title: clean },
                { returnDocument: "after" }
            )
            if (!convo) return { error: "Chat not found" }

            return { renamed: true, title: convo.title }
        }
    },

    get_profile: {
        declaration: {
            type: "function",
            name: "get_profile",
            description:
                "Get the profile of the user who is chatting: name, username, email, birthday, and when they joined. " +
                "Use it when the user asks about themselves ('who am I', 'what is my email') " +
                "or when you need their name to personalize an answer.",
            parameters: { type: "object", properties: {} }
        },

        handler: async (_args, { userId }) => {
            // only these fields are selected: no password, googleId, or role ever reaches the model
            const user = await User.findById(userId)
                .select("name username email birthday createdAt")
                .lean()
            if (!user) return { error: "User not found" }

            return {
                name: user.name,
                username: user.username ?? null,
                email: user.email,
                birthday: user.birthday ?? null, // null = the user never filled it in
                memberSince: user.createdAt
            }
        }
    },

    find_conversations: {
        declaration: {
            type: "function",
            name: "find_conversations",
            description:
                "Look at the user's OTHER chats (not the current one). Search them by a word or phrase, " +
                "or leave query empty to list the most recent chats. Use it when the user refers to something " +
                "from another chat, e.g. 'like we discussed before' or 'in my other chat'. " +
                "Use get_conversation to read one chat fully.",
            parameters: {
                type: "object",
                properties: {
                    query: { type: "string", description: "Word or phrase to look for in the messages. Leave empty to list the most recent chats" },
                    limit: { type: "integer", description: "Maximum number of chats (default 5, max 10)" }
                }
            }
        },

        // conversationId comes from the server, so the current chat is left out (the model already has it)
        handler: async ({ query, limit }, { userId, conversationId }) => {
            const filter = { user: userId, _id: { $ne: conversationId } }
            const regex = query ? new RegExp(escapeRegex(query), "i") : null
            if (regex) filter["messages.content"] = regex

            const conversations = await Conversation.find(filter)
                .sort("-updatedAt")
                .limit(Math.min(Number(limit) || 5, 10))
                .select("title updatedAt messages")
                .lean()

            return {
                chats: conversations.map((convo) => ({
                    id: convo._id,
                    title: convo.title,
                    updatedAt: convo.updatedAt,
                    // with a query: the messages that matched. Without one: how the chat started
                    preview: (regex
                        ? convo.messages.filter((msg) => regex.test(msg.content)).slice(0, 3)
                        : convo.messages.slice(0, 1)
                    ).map((msg) => ({ role: msg.role, content: msg.content.slice(0, 300) }))
                }))
            }
        }
    },

    get_conversation: {
        declaration: {
            type: "function",
            name: "get_conversation",
            description:
                "Read the messages of one of the user's other chats. " +
                "Get its id from list_conversations or find_conversations first.",
            parameters: {
                type: "object",
                properties: {
                    id: { type: "string", description: "The id of the chat" },
                    limit: { type: "integer", description: "How many of the latest messages to return (default 20, max 40)" }
                },
                required: ["id"]
            }
        },

        handler: async ({ id, limit }, { userId }) => {
            if (!isValidObjectId(id)) return { error: "Invalid chat id" }

            const convo = await Conversation.findOne({ _id: id, user: userId })
                .select("title updatedAt messages")
                .lean()
            if (!convo) return { error: "Chat not found" }

            const count = Math.min(Number(limit) || 20, 40)

            return {
                title: convo.title,
                updatedAt: convo.updatedAt,
                totalMessages: convo.messages.length,
                // long messages are cut so one chat can't flood the context
                messages: convo.messages.slice(-count).map((msg) => ({
                    role: msg.role,
                    content: msg.content.slice(0, 1000)
                }))
            }
        }
    },

    list_conversations: {
        declaration: {
            type: "function",
            name: "list_conversations",
            description:
                "List the user's chats, newest first, with their id and title. Use it when the user asks " +
                "what chats they have, or to get a chat's id before reading it with get_conversation.",
            parameters: {
                type: "object",
                properties: {
                    limit: { type: "integer", description: "Maximum number of chats (default 20, max 50)" }
                }
            }
        },

        handler: async ({ limit }, { userId, conversationId }) => {
            const [conversations, total] = await Promise.all([
                Conversation.find({ user: userId })
                    .sort("-updatedAt")
                    .limit(Math.min(Number(limit) || 20, 50))
                    .select("title createdAt updatedAt")
                    .lean(),
                Conversation.countDocuments({ user: userId })
            ])

            return {
                total,
                returned: conversations.length,
                chats: conversations.map((convo) => ({
                    id: convo._id,
                    title: convo.title,
                    createdAt: convo.createdAt,
                    updatedAt: convo.updatedAt,
                    isCurrent: String(convo._id) === String(conversationId) // the chat the user is in right now
                }))
            }
        }
    }
}

// sent to Gemini
export const toolDeclarations = Object.values(tools).map((tool) => tool.declaration)

// run one function requested by the model; never throws, so one failing tool doesn't kill the whole reply
export const runTool = async (name, args, context) => {
    const tool = tools[name]
    if (!tool?.handler) return { error: `Unknown function: ${name}` }

    try {
        return await tool.handler(args ?? {}, context)
    } catch (err) {
        // validation problems help the model: it can fix the arguments or explain them to the user
        if (err.name === "ValidationError" || err.name === "CastError") {
            return { error: err.message }
        }

        console.error(err)
        return { error: "The function failed to run" }
    }
}
import { Schema, model } from "mongoose"

const messageSchema = new Schema(
    {
        role: {
            type: String,
            enum: ['user', 'model'],
            required: true,
        },
        content: {
            type: String,
            required: true,
        },
        interactionId: {
            type: String, // Gemini interaction ID (only set for 'model' messages)
            default: null,
        },
    },
    { _id: false, timestamps: { createdAt: true, updatedAt: false } }
);

const conversationSchema = new Schema(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        title: {
            type: String,
            default: 'New chat',
            trim: true,
        },
        lastInteractionId: {
            type: String,
            default: null, // null = no turn yet / start from scratch
        },
        lastInteractionAt: {
            type: Date,
            default: null, // used to check for expiry
        },
        messages: {
            type: [messageSchema],
            default: [],
        },
    },
    { timestamps: true }
);

conversationSchema.index({ user: 1, updatedAt: -1 });

export default model('Conversation', conversationSchema);
import { Router } from "express"
import { getAllChats, createChat, getConversationsById, geminiChat, deleteChat } from "../controllers/geminiChatController.js"

const routes = Router()

routes.route('/')
    .get(getAllChats)
    .post(createChat)

routes.route('/:conversationId')
    .get(getConversationsById)
    .post(geminiChat)
    .delete(deleteChat)

export default routes
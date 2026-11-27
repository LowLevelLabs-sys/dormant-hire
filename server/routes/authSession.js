import { Router } from 'express'

// import all controllers
import { registerHandler, otpVerification, sendAgainOtp, loginHandler, logout } from "../controllers/authSessionController.js"
import validate from '../middlewares/validate.js'
import { loginSchema, registerSchema } from '../validators/authValidator.js'
import { guestOnly, requireSession } from '../middlewares/authSessionMiddleware.js'

const routes = new Router()

routes.post('/register', guestOnly, validate(registerSchema), registerHandler)
routes.post('/login', guestOnly, validate(loginSchema), loginHandler)

routes.post('/otp-verification', requireSession, otpVerification)
routes.post('/send-again-otp', requireSession, sendAgainOtp)

routes.post('/logout', requireSession, logout)

export default routes
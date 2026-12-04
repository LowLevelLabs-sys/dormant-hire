import "dotenv/config"
import express from "express"
import session from "express-session"
import cors from "cors"
import helmet from "helmet"
import cookieParser from "cookie-parser"
import { rateLimit } from "express-rate-limit"
import MongoStore from "connect-mongo"  // stores sessions in MongoDB, in a new collection named "sessions" by default

import authentication from "./routes/authSession.js"
import oauth2 from "./routes/authOauth.js"
import { requireSession } from "./middlewares/authSessionMiddleware.js"
import profile from "./routes/profile.js"

import connectDB from "./config/db.js"
import passport from './config/passport.js'

import errorHandler from "./middlewares/errorMiddleware.js"
import AppError from "./utils/errorHandler.js"

import jobApplication from "./routes/jobApplication.js"
import geminiChat from "./routes/geminiChat.js"

const app = express()
const PORT = process.env.PORT || 3000
const isProd = process.env.NODE_ENV === "production"

connectDB()

const limiter = rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    limit: Number(process.env.RATE_LIMIT_MAX) || 100,
    standardHeaders: true,
    legacyHeaders: false,
})

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: isProd ? 5 : 100, // more lenient during development
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { status: "fail", message: "Too many login attempts, try again later" },
})

// Third-party Middleware
app.use(helmet())
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,                      // allow cookies/auth headers
    maxAge: 600                             // cache preflight for 10 minutes
}))
app.use(limiter)
app.use(cookieParser())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Configure sessions - used by Passport for session auth
app.use(session({
    name: "connect.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    // use a persistent store (connect-mongo or Redis) in production, not MemoryStore
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URL,
        dbName: process.env.DB_NAME,
    }),
    // the cookie is sent to the browser automatically, no need to call res.cookie manually
    cookie: {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        maxAge: 60 * 60 * 1000   // 1 hour
    },
}))

// Initialize Passport (must come after session)
app.use(passport.initialize())
app.use(passport.session())

// Routes
app.get('/', (req, res) => {
    res.json({ message: "welcome to my personal App!!" })
})
// TODO: verification code
app.use(['/api/v1/auth/login', '/api/v1/auth/register', '/api/v1/oauth'], loginLimiter)
app.use('/api/v1/auth/', authentication)
app.use('/api/v1/oauth/', oauth2)
// TODO: profile and account settings
app.use('/api/v1/auth/', requireSession, profile)

app.use('/api/v1/jobs/', requireSession, jobApplication)
app.use('/api/v1/chats', requireSession, geminiChat)

// Handlers
app.use((req, res, next) => {
    next(new AppError(404, "Not found!"))
})

app.use(errorHandler)
app.listen(PORT, () => {
    console.log(`App is listening to port ${PORT}`)
    console.log(`App is running at http://localhost:${PORT}`)
})

import "dotenv/config"
import express from "express"
import session from "express-session"
import cors from "cors"
import helmet from "helmet"
import cookieParser from "cookie-parser"
import { rateLimit } from "express-rate-limit"
import MongoStore from "connect-mongo"

// Routes
import authentication from "./routes/authSession.js"
import oauth2 from "./routes/authOauth.js"
import profile from "./routes/profile.js"
import jobApplication from "./routes/jobApplication.js"
import geminiChat from "./routes/geminiChat.js"

// Middleware
import { requireSession } from "./middlewares/authSessionMiddleware.js"
import errorHandler from "./middlewares/errorMiddleware.js"

// Config
import connectDB from "./config/db.js"
import passport from "./config/passport.js"

// Utils
import AppError from "./utils/errorHandler.js"

// ========================================
// Environment validation
// ========================================

const requiredEnv = [
    "SESSION_SECRET",
    "MONGODB_URL",
    "DB_NAME",
    "CORS_ORIGIN",
]

for (const key of requiredEnv) {
    if (!process.env[key]) {
        throw new Error(`Missing required environment variable: ${key}`)
    }
}

const PORT = Number(process.env.PORT)
const isProd = process.env.NODE_ENV === "production"

// ========================================
// Express initialization
// ========================================

const app = express()

// Railway reverse proxy
app.set("trust proxy", 1)

// ========================================
// Rate limiters
// ========================================

const limiter = rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    limit: Number(process.env.RATE_LIMIT_MAX) || 100,
    standardHeaders: true,
    legacyHeaders: false,
})

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: isProd ? 5 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
        status: "fail",
        message: "Too many login attempts, try again later",
    },
})

// ========================================
// Third-party middleware
// ========================================

app.use(helmet())

app.use(cors({
    origin: process.env.CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 600,
}))

app.use(limiter)

app.use(cookieParser())

app.use(express.json({
    limit: "1mb",
}))

app.use(express.urlencoded({
    extended: true,
    limit: "1mb",
}))

// ========================================
// Session configuration
// ========================================

const sessionStore = MongoStore.create({
    mongoUrl: process.env.MONGODB_URL,
    dbName: process.env.DB_NAME,
})

app.use(session({
    name: "connect.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        maxAge: 60 * 60 * 1000,
    },
}))

// ========================================
// Passport initialization
// ========================================

app.use(passport.initialize())
app.use(passport.session())

// ========================================
// Routes
// ========================================

app.get("/", (req, res) => {
    res.json({
        message: "Welcome to my personal App!",
    })
})

// Authentication rate limiter
app.use(
    [
        "/api/v1/auth/login",
        "/api/v1/auth/register",
        "/api/v1/oauth",
    ],
    loginLimiter
)

// Authentication
app.use("/api/v1/auth/", authentication)
app.use("/api/v1/oauth/", oauth2)

// Profile
app.use("/api/v1/auth/", requireSession, profile)

// Protected routes
app.use("/api/v1/jobs/", requireSession, jobApplication)
app.use("/api/v1/chats", requireSession, geminiChat)

// ========================================
// 404 handler
// ========================================

app.use((req, res, next) => {
    next(new AppError(404, "Not found!"))
})

// ========================================
// Global error handler
// ========================================

app.use(errorHandler)

// ========================================
// Server startup
// ========================================

let server

const startServer = async () => {
    try {
        // Wait for MongoDB connection before accepting requests
        await connectDB()

        server = app.listen(PORT, "0.0.0.0", () => {
            console.log(`Server is running on port ${PORT}`)
            console.log(`Environment: ${process.env.NODE_ENV || "development"}`)
        })

        server.on("error", (error) => {
            console.error("HTTP server error:", error)
            process.exit(1)
        })

    } catch (error) {
        console.error("Failed to start application:", error)
        process.exit(1)
    }
}

// ========================================
// Graceful shutdown
// ========================================

const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down...`)

    if (!server) {
        process.exit(0)
        return
    }

    server.close((error) => {
        if (error) {
            console.error("Error while closing HTTP server:", error)
            process.exit(1)
        }

        console.log("HTTP server closed")
        process.exit(0)
    })
}

process.on("SIGTERM", () => shutdown("SIGTERM"))
process.on("SIGINT", () => shutdown("SIGINT"))

// Start application
startServer()

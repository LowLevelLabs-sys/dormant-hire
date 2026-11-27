import User from "../models/users.js"
import AppError from "../utils/errorHandler.js"
import crypto from "crypto"

// A Map is a better fit than an array for string keys (user id)
const otpStore = new Map()

const OTP_TTL = 5 * 60 * 1000       // 5 minutes
const RESEND_COOLDOWN = 60 * 1000   // minimum delay before resending: 1 minute
const MAX_ATTEMPTS = 5              // maximum number of wrong inputs

// create a new OTP and store it (the code is hashed, never store it as plaintext)
const generateOtp = (userId) => {
    const code = crypto.randomInt(100000, 1000000).toString()
    otpStore.set(userId, {
        hash: crypto.createHash("sha256").update(code).digest("hex"),
        expiresAt: Date.now() + OTP_TTL,
        sentAt: Date.now(),
        attempts: 0
    })
    return code
}

// TODO: replace with a WhatsApp/email delivery service
const sendOtp = async (user, code) => {
    // await whatsappService.send(user.phone, `Your OTP code: ${code}`)
    // await mailer.sendMail({ to: user.email, subject: "OTP Code", text: `Your OTP code: ${code}` })
    console.log(`[DEV] OTP for ${user.email}: ${code}`)
}

export const registerHandler = async (req, res, next) => {
    const { name, email, password } = req.body

    const exists = await User.findOne({ email })
    if (exists) throw new AppError(409, "Email is already registered!")

    const user = await User.create({ name, email, password })

    // send the OTP
    const code = generateOtp(user.id)
    await sendOtp(user, code)

    // req.login regenerates the session, stores the user id, and saves the session
    // the response is sent only ONCE, inside the callback
    req.login(user, (err) => {
        if (err) return next(new AppError(500, "Failed to login!"))
        return res.status(201).json({
            message: "Registration successful! OTP has been sent.",
            user: { id: user.id, name: user.name, email: user.email, role: user.role }
        })
    })
}

export const otpVerification = async (req, res, next) => {
    const id = req.user?.id
    if (!id) return next(new AppError(401, "Unauthorized!"))

    const { code } = req.body
    if (!code) return next(new AppError(400, "OTP code is required!"))

    const entry = otpStore.get(id)
    if (!entry) return next(new AppError(401, "Invalid or expired OTP!"))

    if (Date.now() > entry.expiresAt) {
        otpStore.delete(id)
        return next(new AppError(401, "Invalid or expired OTP!"))
    }

    // limit attempts to prevent brute force
    if (entry.attempts >= MAX_ATTEMPTS) {
        otpStore.delete(id)
        return next(new AppError(429, "Too many attempts, request a new OTP!"))
    }

    // compare the hashes using timingSafeEqual
    const inputHash = crypto.createHash("sha256").update(String(code)).digest()
    const storedHash = Buffer.from(entry.hash, "hex")
    const valid = crypto.timingSafeEqual(inputHash, storedHash)

    if (!valid) {
        entry.attempts += 1
        return next(new AppError(401, "Invalid or expired OTP!"))
    }

    otpStore.delete(id) // single use

    // activate the account
    const result = await User.updateOne({ _id: id }, { isActive: true })
    if (result.matchedCount === 0) return next(new AppError(404, "User not found!"))

    return res.status(200).json({ message: "OTP verified successfully!" })
}

export const sendAgainOtp = async (req, res, next) => {
    const id = req.user?.id
    if (!id) return next(new AppError(401, "Unauthorized!"))

    // cooldown to prevent spamming
    const entry = otpStore.get(id)
    if (entry && Date.now() - entry.sentAt < RESEND_COOLDOWN) {
        const wait = Math.ceil((RESEND_COOLDOWN - (Date.now() - entry.sentAt)) / 1000)
        return next(new AppError(429, `Please wait ${wait}s before requesting a new OTP!`))
    }

    // req.user is already loaded from the database by deserializeUser
    const code = generateOtp(id)
    await sendOtp(req.user, code)

    return res.status(200).json({ message: "OTP has been sent again!" })
}

export const loginHandler = async (req, res, next) => {
    const { email, password } = req.body

    const user = await User.findOne({ email }).select("+password")
    if (!user) throw new AppError(401, "Invalid email or password!")

    const match = await user.comparePassword(password)
    if (!match) throw new AppError(401, "Invalid email or password!")

    // req.login creates a new session ID on login (Passport 0.6+), which prevents session fixation
    req.login(user, (err) => {
        if (err) return next(new AppError(500, "Failed to login!"))
        return res.status(200).json({
            message: "Login successful!",
            user: { id: user.id, name: user.name }
        })
    })
}

export const logout = (req, res, next) => {
    req.session.destroy((err) => {
        if (err) return next(new AppError(500, "Failed to logout!"))

        res.clearCookie("connect.sid", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        })
        return res.status(200).json({ message: "Logout successful!" })
    })
}
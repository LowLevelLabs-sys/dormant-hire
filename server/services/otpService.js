import crypto from "crypto"
import AppError from "../utils/errorHandler.js"

export default class OtpService {
    #store = new Map()
    #ttl
    #cooldown
    #maxAttempts

    constructor({ ttl = 5 * 60 * 1000, cooldown = 60 * 1000, maxAttempts = 5 } = {}) {
        this.#ttl = ttl
        this.#cooldown = cooldown
        this.#maxAttempts = maxAttempts
    }

    #hash(code) {
        return crypto.createHash("sha256").update(String(code)).digest()
    }

    // create a new OTP and return the plaintext code (to be sent to the user)
    generate(userId) {
        const entry = this.#store.get(userId)
        const elapsed = entry ? Date.now() - entry.sentAt : Infinity

        if (elapsed < this.#cooldown) {
            const wait = Math.ceil((this.#cooldown - elapsed) / 1000)
            throw new AppError(429, `Please wait ${wait}s before requesting a new OTP!`)
        }

        const code = crypto.randomInt(100000, 1000000).toString()
        this.#store.set(userId, {
            hash: this.#hash(code),
            expiresAt: Date.now() + this.#ttl,
            sentAt: Date.now(),
            attempts: 0
        })
        return code
    }

    // throw an AppError on failure, return true if valid
    verify(userId, code) {
        const entry = this.#store.get(userId)
        if (!entry) throw new AppError(401, "Invalid or expired OTP!")

        if (Date.now() > entry.expiresAt) {
            this.#store.delete(userId)
            throw new AppError(401, "Invalid or expired OTP!")
        }

        if (entry.attempts >= this.#maxAttempts) {
            this.#store.delete(userId)
            throw new AppError(429, "Too many attempts, request a new OTP!")
        }

        if (!crypto.timingSafeEqual(this.#hash(code), entry.hash)) {
            entry.attempts += 1
            throw new AppError(401, "Invalid or expired OTP!")
        }

        this.#store.delete(userId) // single use
        return true
    }
}
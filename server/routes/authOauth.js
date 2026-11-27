import { Router } from "express"
import passport from "../config/passport.js"
import AppError from "../utils/errorHandler.js"
import { guestOnly } from "../middlewares/authSessionMiddleware.js"

const routes = Router()

// 1. Start login: redirect to the Google consent screen
routes.get(
    "/google",
    guestOnly,
    passport.authenticate("google", {
        scope: ["profile", "email"],
    })
)

// 2. Google redirects back here
routes.get(
    "/google/callback",
    // on success, passport calls req.login() automatically:
    // it creates a new session ID, stores the user id, and saves the session (Passport 0.6+)
    passport.authenticate("google", {
        // go back to the login page on your frontend
        failureRedirect: `${process.env.FRONTEND_URL}/login?error=oauth`,
    }),
    (req, res) => {
        res.redirect(process.env.GOOGLE_REDIRECT)
    }
)

// 3. Logout
routes.post("/logout", (req, res, next) => {
    req.session.destroy((err) => {
        if (err) {
            return next(new AppError(500, "Failed to logout!"))
        }

        res.clearCookie("connect.sid", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
        })

        return res.status(200).json({
            message: "Logout successful!",
        })
    })
})

export default routes
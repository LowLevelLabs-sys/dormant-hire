import User from "../models/users.js"
import AppError from "../utils/errorHandler.js"

export const profile = async (req, res, next) => {
    // include the password so we can check whether it exists
    const user = await User.findById(req.user.id).select("+password")

    if (!user) {
        // the account no longer exists: destroy the session, the frontend handles the redirect
        return req.session.destroy(() => {
            res.clearCookie("connect.sid", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
            })
            // we are inside the destroy callback, so pass the error with next()
            next(new AppError(401, "User not found!"))
        })
    }

    // remove the password hash before sending the data to the client
    const { password, ...data } = user.toJSON()

    res.status(200).json({
        // spread operator: include all remaining user fields
        ...data,
        // only send true or false for the password
        hasPassword: Boolean(user.password),
        message: "Profile retrieved successfully!"
    })
}

export const changePassword = async (req, res) => {
    const { currentPassword, newPassword, confirmPassword } = req.body

    if (newPassword !== confirmPassword) {
        throw new AppError(400, "Password not match!")
    }

    const user = await User.findById(req.user.id).select("+password")
    if (!user) throw new AppError(401, "User not found!")

    // accounts with a password must provide the current one
    // Google-only accounts (no password yet) can set a new password directly
    if (user.password) {
        if (!currentPassword) throw new AppError(400, "Current password is required!")

        const valid = await user.comparePassword(currentPassword)
        if (!valid) throw new AppError(400, "Invalid password!")
    }

    user.password = newPassword
    await user.save()

    res.status(200).json({ message: "Password changed successfully!" })
}

export const setPassword = async (req, res) => {
    const user = await User.findById(req.user.id).select("+password")
    if (!user) throw new AppError(404, "User not found")

    if (user.password) throw new AppError(400, "Password already set. Change password instead")

    user.password = req.body.newPassword // hashed automatically by pre("save")
    await user.save()

    res.json({ message: "Password set successfully" })
}
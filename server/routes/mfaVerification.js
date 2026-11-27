import { Router } from 'express'
import speakeasy from 'speakeasy'
import User from '../models/users.js'
import AppError from '../utils/errorHandler.js'
import { requireSession } from '../middlewares/authSessionMiddleware.js'

const routes = Router()

routes.post('/verify-mfa', requireSession, async (req, res) => {
    const { token } = req.body

    // use the logged-in user, not a username sent by the client
    const user = await User.findById(req.user.id).select('+mfaSecret')
    if (!user) throw new AppError(404, "User not found")

    // verify the client's token against the user's mfaSecret
    const verified = speakeasy.totp.verify({
        secret: user.mfaSecret,
        encoding: 'base32',
        token
    })
    if (!verified) throw new AppError(400, "Invalid MFA token")

    // Enable MFA for user
    user.mfaEnabled = true
    await user.save()

    res.status(200).json({ message: "MFA enabled!" })
})

// ============================== login ==========================================
// Check if MFA is enabled.
// If the user enabled MFA after registering, they must enter an OTP code on every login
// if (user.mfaEnabled) {
//     // remember on the server who passed the password check, then ask for the MFA token
//     req.session.pendingMfa = { userId: user.id, expiresAt: Date.now() + 5 * 60 * 1000 }
//     return res.json({
//         message: 'Password verified. MFA token required.',
//         requireMFA: true
//     })
// }

// If MFA is not enabled, log in right away with req.login()

routes.post('/verify-login', async (req, res, next) => {
    const { mfaToken } = req.body

    // only users who have passed the password check can continue
    const pending = req.session.pendingMfa
    if (!pending || Date.now() > pending.expiresAt) {
        throw new AppError(401, "Please log in again")
    }

    const user = await User.findById(pending.userId).select('+mfaSecret')
    if (!user) throw new AppError(404, "User not found")

    // verify the client's token against the user's mfaSecret
    const verified = speakeasy.totp.verify({
        secret: user.mfaSecret,
        encoding: 'base32',
        token: mfaToken
    })
    if (!verified) throw new AppError(400, "Invalid MFA token")

    // req.login creates a new session, so pendingMfa is not carried over (Passport 0.6+ default)
    req.login(user, (err) => {
        if (err) return next(new AppError(500, "Failed to login!"))
        return res.status(200).json({
            message: "Login successful!",
            user: { id: user.id, name: user.name }
        })
    })
})

export default routes
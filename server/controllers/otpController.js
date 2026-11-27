import User from "../models/users.js"
import AppError from "../utils/errorHandler.js"
import OtpService from "../services/otpService.js"
import Notifier from "../services/notifier.js"

const otp = new OtpService()
const notifier = new Notifier()

export const otpVerification = async (req, res) => {
    const id = req.session?.user?.id
    if (!id) throw new AppError(401, "Unauthorized!")

    const { code } = req.body
    if (!code) throw new AppError(400, "OTP code is required!")

    otp.verify(id, code)

    const result = await User.updateOne({ _id: id }, { isActive: true })
    if (result.matchedCount === 0) throw new AppError(404, "User not found!")

    res.status(200).json({ message: "OTP verified successfully!" })
}

export const sendAgainOtp = async (req, res) => {
    const id = req.session?.user?.id
    if (!id) throw new AppError(401, "Unauthorized!")

    const user = await User.findById(id)
    if (!user) throw new AppError(404, "User not found!")

    await notifier.sendOtp(user, otp.generate(id))

    res.status(200).json({ message: "OTP has been sent again!" })
}
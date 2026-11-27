export default class Notifier {
    async sendOtp(user, code) {
        // TODO: WA / email
        console.log(`[DEV] OTP untuk ${user.email}: ${code}`)
    }
}
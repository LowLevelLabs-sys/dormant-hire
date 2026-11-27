import AppError from "../utils/errorHandler.js"

// Flow:

// Login: req.login() runs serializeUser and stores the user id in req.session.passport.user.
//        session() saves the session to MongoDB.
// Next request: session() loads the session from MongoDB into req.session.
//        passport.session() then runs deserializeUser, which loads the user into req.user.
// Middleware: req.isAuthenticated() checks whether req.user is set.

// login session
// login required
export const requireSession = (req, res, next) => {
    if (!req.isAuthenticated()) {
        return next(new AppError(401, "You are not logged in!"))
    }
    next()
}

// only for users who are NOT logged in (e.g. login/register routes)
export const guestOnly = (req, res, next) => {
    if (req.isAuthenticated()) {
        return next(new AppError(400, "You are already logged in!"))
    }
    next()
}
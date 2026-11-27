import passport from "passport"
import GooglePkg from "passport-google-oauth20"
import User from "../models/users.js"

// Configure Google OAuth 2.0 strategy
const { Strategy: GoogleStrategy } = GooglePkg

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase()
        const emailVerified = profile.emails?.[0]?.verified

        // 1. googleId already exists in the DB
        // regular login, return the user right away
        let user = await User.findOne({ googleId: profile.id })
        if (user) return done(null, user)

        if (!email) {
          return done(null, false, { message: "Google account has no email" })
        }

        // required for both linking and registration
        if (!emailVerified) {
          return done(null, false, { message: "Google email is not verified" })
        }

        // 2. no googleId yet, but the email is already registered
        // link the accounts, then log in
        user = await User.findOne({ email }).select("+password")
        if (user) {
          // the email was never verified on our side, so don't trust its password
          if (!user.isActive) {
            user.password = undefined
            user.isActive = true
          }
          user.googleId = profile.id
          user.avatar = user.avatar || profile.photos?.[0]?.value
          await user.save()
          return done(null, user)
        }

        // 3. neither googleId nor email exists
        // registration, create a new user
        user = await User.create({
          googleId: profile.id,
          email,
          name: profile.displayName,
          avatar: profile.photos?.[0]?.value,
          isActive: true
        })
        return done(null, user)
      } catch (err) {
        return done(err)
      }
    }
  )
)

// runs on login: only the user id is stored in the session
// for storing session (send it to strategy)
passport.serializeUser((user, done) => {
  done(null, user.id)
})

// runs on every request with a logged-in session: the result becomes req.user
// fetch user data from DB
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).select("-password")
    done(null, user)
  } catch (err) {
    done(err)
  }
})

export default passport
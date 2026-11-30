import { Schema, model } from "mongoose"
import bcrypt from "bcrypt"

const userSchema = new Schema({
        // optional: only exists if the user login with Google
        googleId: {
            type: String,
            unique: true,
            sparse: true
        },
        avatar: {
            type: String,
            default: null
        },
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
            minlength: [2, "Name must be at least 2 characters"],
            maxlength: [50, "Name must be at most 50 characters"]
        },
        birthday: {
            type: Date,
            default: null,
            max: [Date.now, "Birthday cannot be in the future"]
        },
        username: {
            type: String,
            unique: true,
            sparse: true, // required so multiple users without a username don't conflict on the unique index
            trim: true,
            lowercase: true,
            minlength: [3, "Username must be at least 3 characters"],
            maxlength: [30, "Username must be at most 30 characters"],
            match: [/^[a-z0-9_]+$/, "Username can only contain lowercase letters, numbers, and underscores"]
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, "Invalid email format"]
        },
        password: {
            type: String,
            required: [function () { return !this.googleId }, "Password is required"],
            minlength: [8, "Password must be at least 8 characters"],
            select: false
        },
        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user"
        },
        isActive: {
            type: Boolean,
            default: true       // once MFA has been added, the default is: true
        }
    },
    { 
        timestamps: true, // automatically adds createdAt and updatedAt
        toJSON: {
            transform: (_, ret) => {
                // remove the password
                delete ret.password;
                delete ret.__v;
                return ret
            }
        }
    }
)

userSchema.pre("save", async function () {
    if (!this.isModified("password")) return
    this.password = await bcrypt.hash(this.password, 10)
})
// The pre("save") hook doesn't run on findOneAndUpdate / updateOne.
// To change the password, use user.password = ...; await user.save() instead of a direct update, otherwise the password is stored in plain text.

userSchema.methods.comparePassword = function (plainPassword) {
    if (!this.password) return false
    return bcrypt.compare(plainPassword, this.password)
}
// Register
// await User.create({ name: "Budi", email: "budi@mail.com", password: "rahasia123" })
    // Stored in the database as: "$2b$10$N9qo8u..." (not "rahasia123")

// Login
// const user = await User.findOne({ email: "budi@mail.com" }).select("+password")
// const isMatch = await user.comparePassword("rahasia123")  // true
// const isWrong = await user.comparePassword("passwordsalah") // false

    // Note .select("+password"): it's needed because the schema has
    // select: false, so the password isn't retrieved unless requested
    // .select("password") // selects only the password (_id is still included)
    // findOne(option).select("+password") // selects the password along with email, name, etc.

const User = model("User", userSchema)

export default User
import { Schema, model } from "mongoose"
import bcrypt from "bcrypt"

const userSchema = new Schema({
        // Opsional: hanya ada kalau user login via Google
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
            sparse: true, // wajib, supaya banyak user tanpa username tidak bentrok di unique index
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
            default: true       // kalau udah dikasih mfa, maka langsung defaultnya: true
        }
    },
    { 
        timestamps: true, // otomatis menambah createdAt dan updatedAt
        toJSON: {
            transform: (_, ret) => {
                // hapus password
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
// Hook pre("save") tidak jalan di findOneAndUpdate / updateOne.
// Ganti password harus lewat user.password = ...; await user.save(), bukan update langsung, kalau tidak password tersimpan polos.

userSchema.methods.comparePassword = function (plainPassword) {
    if (!this.password) return false
    return bcrypt.compare(plainPassword, this.password)
}
// Register
// await User.create({ name: "Budi", email: "budi@mail.com", password: "rahasia123" })
    // Di database tersimpan: "$2b$10$N9qo8u..." (bukan "rahasia123")

// Login
// const user = await User.findOne({ email: "budi@mail.com" }).select("+password")
// const cocok = await user.comparePassword("rahasia123")  // true
// const salah = await user.comparePassword("passwordsalah") // false

    // Perhatikan .select("+password"): ini perlu karena di schema kita pasang
    // select: false, jadi password tidak ikut terambil kecuali diminta
    // .select("password") // hanya select password nya aja
    // findOne(option).select("+password") // select sama email, name, dll nya

const User = model("User", userSchema)

export default User
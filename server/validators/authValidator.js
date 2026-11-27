// validators/authValidator.js
import Joi from "joi"

const name = Joi.string().trim().min(2).max(50).messages({
    "string.base": "Name must be a string",
    "string.empty": "Name is required",
    "string.min": "Name must be at least 2 characters",
    "string.max": "Name must be at most 50 characters",
    "any.required": "Name is required",
})

const email = Joi.string().trim().lowercase().email().messages({
    "string.base": "Email must be a string",
    "string.empty": "Email is required",
    "string.email": "Invalid email format",
    "any.required": "Email is required",
})

// max 72 because bcrypt only uses the first 72 bytes of the password
const password = Joi.string().min(8).max(72).messages({
    "string.base": "Password must be a string",
    "string.empty": "Password is required",
    "string.min": "Password must be at least 8 characters",
    "string.max": "Password must be at most 72 characters",
    "any.required": "Password is required",
})
const username = Joi.string().trim().lowercase().min(3).max(30)
    .pattern(/^[a-z0-9_]+$/)
    .messages({
        "string.pattern.base": "Username can only contain lowercase letters, numbers, and underscores",
        "string.min": "Username must be at least 3 characters",
        "string.max": "Username must be at most 30 characters",
    })

const birthday = Joi.date().iso().max("now").allow(null).messages({
    "date.max": "Birthday cannot be in the future",
    "date.format": "Birthday must be a valid date",
})

// POST /register
export const registerSchema = Joi.object({
    name: name.required(),
    email: email.required(),
    password: password.required(),
})

// POST /login
// no min(8) here: password length rules belong to registration
export const loginSchema = Joi.object({
    email: email.required(),
    password: Joi.string().required().messages({
        "string.empty": "Password is required",
        "any.required": "Password is required",
    }),
})

// PATCH /me (update profile, all fields are optional but at least one is required)
export const updateProfileSchema = Joi.object({
    name,
    username,
    birthday,
    avatar: Joi.string().uri().allow(null) 
})
    .min(1)
    .messages({ "object.min": "At least one field must be provided" })

// PATCH /me/password
export const changePasswordSchema = Joi.object({
    currentPassword: Joi.string().required().messages({
        "string.empty": "Current password is required",
        "any.required": "Current password is required",
    }),
    newPassword: password.required().invalid(Joi.ref("currentPassword")).messages({
        "any.invalid": "New password must be different from the current password",
    }),
    confirmPassword: Joi.any().valid(Joi.ref("newPassword")).required().messages({
        "any.only": "Password confirmation does not match",
        "any.required": "Password confirmation is required",
    }),
})
// POST /me/password (set a password for the first time, only for accounts without a password)
export const setPasswordSchema = Joi.object({
    newPassword: password.required(),
    confirmPassword: Joi.any().valid(Joi.ref("newPassword")).required().messages({
        "any.only": "Password confirmation does not match",
        "any.required": "Password confirmation is required",
    }),
})
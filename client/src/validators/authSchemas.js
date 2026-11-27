import z from "zod"

const email = z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email is required")
    .pipe(z.email("Invalid email format"))

export const loginSchema = z.object({
    email,
    password: z
        .string()
        .min(1, "Password is required"),
})

export const registerSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, "Name is required")
        .min(2, "Name must be at least 2 characters")
        .max(50, "Name must be at most 50 characters"),
    email,
    password: z
        .string()
        .min(1, "Password is required")
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password must be at most 72 characters"),
})
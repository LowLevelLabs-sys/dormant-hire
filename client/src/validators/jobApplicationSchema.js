import { z } from "zod"

export const STATUSES = [
    "wishlist", "applied", "screening", "assessment", "interview",
    "offering", "accepted", "rejected", "withdrawn", "ghosted"
]
export const WORK_TYPES = ["onsite", "hybrid", "remote"]
export const JOB_TYPES = ["fulltime", "contract", "intern"]

// today in local time, format YYYY-MM-DD
export const getToday = () => new Date().toLocaleDateString("en-CA")

const requiredText = (label, max) =>
    z.string()
        .trim()
        .min(1, `${label} is required`)
        .max(max, `${label} must be at most ${max} characters`)

// "" -> null
const optionalText = (label, max) =>
    z.string()
        .trim()
        .max(max, `${label} must be at most ${max} characters`)
        .transform((value) => value || null)

const optionalChoice = (options, label) =>
    z.enum([...options, ""], { message: `Invalid ${label}` })
        .transform((value) => value || null)

const pastDate = (label) =>
    z.string()
        .refine((value) => !value || value <= getToday(), `${label} cannot be in the future`)
        .transform((value) => value || null)

const salary = (label) =>
    z.string()
        .refine(
            (value) => value === "" || (Number.isFinite(Number(value)) && Number(value) >= 0),
            `${label} must be a positive number or zero`
        )
        .transform((value) => (value === "" ? null : Number(value)))

export const createJobApplicationSchema = z
    .object({
        position: requiredText("Position", 100),
        company: requiredText("Company", 100),
        status: z.enum(STATUSES, { message: "Invalid status" }),
        applyDate: pastDate("Apply date"),
        source: optionalText("Source", 100),
        location: optionalText("Location", 150),
        workType: optionalChoice(WORK_TYPES, "work type"),
        jobType: optionalChoice(JOB_TYPES, "job type"),
        salaryMin: salary("Minimum salary"),
        salaryMax: salary("Maximum salary"),
        currency: z.string()
            .trim()
            .toUpperCase()
            .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter code"),
        lastFollowUp: pastDate("Last follow up"),
        email: z.string()
            .trim()
            .refine(
                (value) => !value || z.string().email().safeParse(value).success,
                "Invalid email format"
            )
            .transform((value) => value.toLowerCase() || null),
        contactHr: optionalText("Contact", 100),
        applyMethod: optionalText("Apply method", 100),
        applyMethodOther: optionalText("Apply method", 100),
        jobLink: z.string()
            .trim()
            .max(2048, "Job link is too long")
            .refine(
                (value) => !value || /^https?:\/\/\S+$/i.test(value),
                "Job link must start with http:// or https://"
            )
            .transform((value) => value || null),
        notes: optionalText("Notes", 2000)
    })
    .refine(
        ({ salaryMin, salaryMax }) =>
            salaryMin === null || salaryMax === null || salaryMax >= salaryMin,
        {
            message: "Maximum salary must be greater than or equal to minimum salary",
            path: ["salaryMax"]
        }
    )
    // reshape to match the backend
    .transform(({ salaryMin, salaryMax, currency, applyMethodOther, ...data }) => ({
        ...data,
        applyMethod: data.applyMethod === "other" ? applyMethodOther : data.applyMethod,
        salaryRange: { min: salaryMin, max: salaryMax, currency }
    }))
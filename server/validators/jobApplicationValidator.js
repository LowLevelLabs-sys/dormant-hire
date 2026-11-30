import Joi from "joi"
import { APPLICATION_STATUSES, WORK_TYPES, JOB_TYPES } from "../models/jobApplication.js"

const requiredText = (label, max) => Joi.string().trim().max(max).messages({
    "string.base": `${label} must be a string`,
    "string.empty": `${label} is required`,
    "string.max": `${label} must be at most {#limit} characters`,
    "any.required": `${label} is required`,
})

// boleh null untuk mengosongkan field
const optionalText = (label, max) => Joi.string().trim().max(max).allow(null).messages({
    "string.base": `${label} must be a string`,
    "string.empty": `${label} cannot be empty, use null to clear it`,
    "string.max": `${label} must be at most {#limit} characters`,
})

const pastDate = (label) => Joi.date().iso().max("now").allow(null).messages({
    "date.base": `${label} must be a valid date`,
    "date.format": `${label} must be a valid date`,
    "date.max": `${label} cannot be in the future`,
})

const position = requiredText("Position", 100)
const company = requiredText("Company", 100)
const source = optionalText("Source", 100)
const location = optionalText("Location", 150)
const contactHr = optionalText("Contact", 100)
const applyMethod = optionalText("Apply method", 100)
const notes = optionalText("Notes", 2000)

const applyDate = pastDate("Apply date")
const lastFollowUp = pastDate("Last follow up")

const workType = Joi.string().valid(...WORK_TYPES).allow(null).messages({
    "any.only": `Work type must be one of: ${WORK_TYPES.join(", ")}`,
})

const jobType = Joi.string().valid(...JOB_TYPES).allow(null).messages({
    "any.only": `Job type must be one of: ${JOB_TYPES.join(", ")}`,
})

const status = Joi.string().valid(...APPLICATION_STATUSES).messages({
    "any.only": `Status must be one of: ${APPLICATION_STATUSES.join(", ")}`,
})

const email = Joi.string().trim().lowercase().email().allow(null).messages({
    "string.base": "Email must be a string",
    "string.empty": "Email cannot be empty, use null to clear it",
    "string.email": "Invalid email format",
})

const jobLink = Joi.string().trim().max(2048).uri({ scheme: ["http", "https"] }).allow(null).messages({
    "string.base": "Job link must be a string",
    "string.empty": "Job link cannot be empty, use null to clear it",
    "string.max": "Job link is too long",
    "string.uri": "Job link must be a valid URL",
    "string.uriCustomScheme": "Job link must start with http:// or https://",
})

const salary = (label) => Joi.number().min(0).allow(null).messages({
    "number.base": `${label} must be a number`,
    "number.min": `${label} cannot be negative`,
})

const salaryRange = Joi.object({
    min: salary("Minimum salary"),
    max: salary("Maximum salary")
        .custom((value, helpers) => {
            const { min } = helpers.state.ancestors[0]
            if (min != null && value < min) return helpers.error("salary.range")
            return value
        })
        .messages({
            "salary.range": "Maximum salary must be greater than or equal to minimum salary",
        }),
    currency: Joi.string().trim().uppercase().pattern(/^[A-Z]{3}$/).messages({
        "string.base": "Currency must be a string",
        "string.empty": "Currency cannot be empty",
        "string.pattern.base": "Currency must be a 3-letter code",
    }),
}).messages({ "object.base": "Salary range must be an object" })

const fields = {
    position,
    company,
    applyDate,
    source,
    location,
    workType,
    jobType,
    salaryRange,
    status,
    lastFollowUp,
    email,
    contactHr,
    applyMethod,
    jobLink,
    notes,
}

// POST /
export const createApplicationSchema = Joi.object({
    ...fields,
    position: position.required(),
    company: company.required(),
})

// PATCH /:id
export const updateApplicationSchema = Joi.object(fields)
    .min(1)
    .messages({ "object.min": "At least one field must be provided" })

// GET /
export const getApplicationsQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    status,
    workType: Joi.string().valid(...WORK_TYPES),
    jobType: Joi.string().valid(...JOB_TYPES),
    search: Joi.string().trim().max(100).allow(""),
    sort: Joi.string()
        .valid("applyDate", "-applyDate", "createdAt", "-createdAt", "company", "-company")
        .default("-createdAt"),
})
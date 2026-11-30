import { Schema, model } from "mongoose"

// source = [job portal, company website, referral, social media]
// worktype = [remote, hybrid, onsite]
// status = [not applied yet, applied, screening hr, interview, technical test, offering, accepted, rejected]
// applymethod = [job portal, company website, whatsapp, email, linkedin easy apply]

export const APPLICATION_STATUSES = [
    "wishlist",
    "applied",
    "screening",
    "assessment",
    "interview",
    "offering",
    "accepted",
    "rejected",
    "withdrawn",
    "ghosted"
]

export const WORK_TYPES = ["onsite", "hybrid", "remote"]
export const JOB_TYPES = ["fulltime", "contract", "intern"]

// this one is on frontend
export const APPLY_METHODS = [
    "company_website",
    "job_portal",
    "email",
    "referral",
    "recruiter",
    "walk_in",
    "other"
]

const salaryRangeSchema = new Schema({
        min: {
            type: Number,
            min: [0, "Minimum salary cannot be negative"],
            default: null
        },
        max: {
            type: Number,
            min: [0, "Maximum salary cannot be negative"],
            default: null,
            validate: {
                validator: function (value) {
                    if (value == null || this.min == null) return true
                    return value >= this.min
                },
                message: "Maximum salary must be greater than or equal to minimum salary"
            }
        },
        currency: {
            type: String,
            uppercase: true,
            trim: true,
            match: [/^[A-Z]{3}$/, "Currency must be a 3-letter code"],
            default: "IDR"
        }
    },
    { _id: false }
)

const jobApplicationSchema = new Schema({
        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: [true, "User is required"],
            immutable: true
        },
        position: {
            type: String,
            required: [true, "Position is required"],
            trim: true,
            maxlength: [100, "Position must be at most 100 characters"]
        },
        applyDate: {
            type: Date,
            default: null
        },
        company: {
            type: String,
            required: [true, "Company is required"],
            trim: true,
            maxlength: [100, "Company must be at most 100 characters"]
        },
        source: {
            type: String, // example: LinkedIn, Glints, Jobstreet
            trim: true,
            maxlength: [100, "Source must be at most 100 characters"],
            default: null
        },
        location: {
            type: String,
            trim: true,
            maxlength: [150, "Location must be at most 150 characters"],
            default: null
        },
        workType: {
            type: String,
            enum: {
                values: [...WORK_TYPES, null],
                message: "Invalid work type: {VALUE}"
            },
            default: null
        },
        jobType: {
            type: String,
            enum: {
                values: [...JOB_TYPES, null],
                message: "Invalid job type: {VALUE}"
            },
            default: null
        },
        salaryRange: {
            type: salaryRangeSchema,
            default: () => ({})
        },
        status: {
            type: String,
            enum: {
                values: APPLICATION_STATUSES,
                message: "Invalid status: {VALUE}"
            },
            default: "applied"
        },
        lastFollowUp: {
            type: Date,
            default: null
        },
        email: {
            type: String,
            trim: true,
            lowercase: true,
            match: [/^\S+@\S+\.\S+$/, "Invalid email format"],
            default: null
        },
        contactHr: {
            type: String, // HR's contact number
            trim: true,
            maxlength: [100, "Contact must be at most 100 characters"],
            default: null
        },
        applyMethod: {
            type: String,
            trim: true,
            maxlength: [100, "Apply method must be at most 100 characters"],
            default: null
        },
        jobLink: {
            type: String,
            trim: true,
            maxlength: [2048, "Job link is too long"],
            match: [/^https?:\/\/\S+$/i, "Job link must start with http:// or https://"],
            default: null
        },
        notes: {
            type: String,
            trim: true,
            maxlength: [2000, "Notes must be at most 2000 characters"],
            default: null
        }
    },
    {
        timestamps: true,
        toJSON: {
            transform: (_, ret) => {
                delete ret.__v
                return ret
            }
        }
    }
)

// Mempercepat query daftar lamaran milik user
jobApplicationSchema.index({ user: 1, applyDate: -1 })
jobApplicationSchema.index({ user: 1, status: 1, applyDate: -1 })

const JobApplication = model("JobApplication", jobApplicationSchema)

export default JobApplication
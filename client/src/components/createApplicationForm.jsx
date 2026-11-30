import { useState } from "react"
import api from "../lib/axios"
import {
    createJobApplicationSchema,
    getToday,
    STATUSES,
    WORK_TYPES,
    JOB_TYPES
} from "../validators/jobApplicationSchema"

const APPLY_METHODS = [
    "Company Website", "Job Portal", "Email",
    "Referral", "Recruiter", "Walk In"
]

const INITIAL_FORM = {
    position: "", company: "", status: "applied", applyDate: "",
    source: "", location: "", workType: "", jobType: "",
    salaryMin: "", salaryMax: "", currency: "IDR", lastFollowUp: "",
    email: "", contactHr: "", applyMethod: "", applyMethodOther: "",
    jobLink: "", notes: ""
}

const FieldError = ({ message }) =>
    message ? <p role="alert">{message}</p> : null

const CreateApplicationForm = ({ onCreated }) => {
    const [form, setForm] = useState(INITIAL_FORM)
    const [errors, setErrors] = useState({})
    const [isSubmitting, setIsSubmitting] = useState(false)

    const handleChange = (e) => {
        const { name, value } = e.target
        setForm((prev) => ({ ...prev, [name]: value }))
        setErrors((prev) => ({
            ...prev,
            [name]: undefined,
            // the salary comparison error depends on both fields
            ...(name === "salaryMin" && { salaryMax: undefined })
        }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        // incomplete date or invalid number has an empty value, so check it first
        const badInput = Array.from(e.currentTarget.elements)
            .find((element) => element.validity?.badInput)

        if (badInput) {
            setErrors({ [badInput.name]: "Invalid or incomplete value" })
            return
        }

        const result = createJobApplicationSchema.safeParse(form)

        if (!result.success) {
            const fieldErrors = {}
            result.error.issues.forEach((issue) => {
                const field = issue.path[0]
                if (!fieldErrors[field]) fieldErrors[field] = issue.message
            })
            setErrors(fieldErrors)
            return
        }

        setErrors({})
        setIsSubmitting(true)

        try {
            await api.post("/jobs", result.data)
            setForm(INITIAL_FORM)
            onCreated()
        } catch (err) {
            setErrors({ form: err.response?.data?.message || "Failed to create application" })
        } finally {
            setIsSubmitting(false)
        }
    }

    const renderInput = (name, label, props = {}) => (
        <div>
            <label htmlFor={name}>{label}</label>
            <input id={name} name={name} value={form[name]} onChange={handleChange} {...props} />
            <FieldError message={errors[name]} />
        </div>
    )

    const renderSelect = (name, label, options, placeholder) => (
        <div>
            <label htmlFor={name}>{label}</label>
            <select id={name} name={name} value={form[name]} onChange={handleChange}>
                {placeholder && <option value="">{placeholder}</option>}
                {options.map((item) => (
                    <option key={item} value={item}>{item}</option>
                ))}
            </select>
            <FieldError message={errors[name]} />
        </div>
    )

    return (
        <form onSubmit={handleSubmit} noValidate>
            <h2>Add Application</h2>

            <fieldset disabled={isSubmitting}>
                {renderInput("position", "Position *", { maxLength: 100 })}
                {renderInput("company", "Company *", { maxLength: 100 })}
                {renderSelect("status", "Status", STATUSES)}
                {renderInput("applyDate", "Apply Date", { type: "date", max: getToday() })}
                {renderInput("source", "Source", { maxLength: 100, placeholder: "LinkedIn, Glints, etc." })}
                {renderInput("location", "Location", { maxLength: 150 })}
                {renderSelect("workType", "Work Type", WORK_TYPES, "Select work type")}
                {renderSelect("jobType", "Job Type", JOB_TYPES, "Select job type")}
                {renderInput("salaryMin", "Minimum Salary", { type: "number", min: 0 })}
                {renderInput("salaryMax", "Maximum Salary", { type: "number", min: 0 })}
                {renderInput("currency", "Currency", { maxLength: 3 })}
                {renderInput("lastFollowUp", "Last Follow Up", { type: "date", max: getToday() })}
                {renderInput("email", "Email", { type: "email" })}
                {renderInput("contactHr", "Contact (HR)", { maxLength: 100 })}

                {/* Apply Method */}
                <div>
                    <label htmlFor="applyMethod">Apply Method</label>
                    <select id="applyMethod" name="applyMethod" value={form.applyMethod} onChange={handleChange}>
                        <option value="">Select apply method</option>
                        {APPLY_METHODS.map((item) => (
                            <option key={item} value={item}>{item}</option>
                        ))}
                        <option value="other">Other</option>
                    </select>
                    <FieldError message={errors.applyMethod} />
                </div>

                {form.applyMethod === "other" &&
                    renderInput("applyMethodOther", "Other Apply Method", { maxLength: 100 })}

                {renderInput("jobLink", "Job Link", { type: "url", maxLength: 2048, placeholder: "https://..." })}

                {/* Notes - Textarea */}
                <div>
                    <label htmlFor="notes">Notes</label>
                    <textarea id="notes" name="notes" value={form.notes} onChange={handleChange} maxLength={2000} />
                    <FieldError message={errors.notes} />
                </div>

                <button type="submit">
                    {isSubmitting ? "Saving..." : "Add Application"}
                </button>
            </fieldset>

            <FieldError message={errors.form} />
        </form>
    )
}

export default CreateApplicationForm
import { useState } from "react"
import api from "../lib/axios"
import {
    createJobApplicationSchema as jobApplicationSchema,
    getToday,
    STATUSES,
    WORK_TYPES,
    JOB_TYPES
} from "../validators/jobApplicationSchema"

const APPLY_METHODS = [
    "Company Website", "Job Portal", "Email",
    "Referral", "Recruiter", "Walk In"
]

// ISO string -> YYYY-MM-DD
const toDateInput = (value) => (value ? value.slice(0, 10) : "")

// backend data -> form values (null becomes "")
const toFormValues = (application) => {
    const method = application.applyMethod ?? ""
    const isOther = method !== "" && !APPLY_METHODS.includes(method)

    return {
        position: application.position ?? "",
        company: application.company ?? "",
        status: application.status ?? "applied",
        applyDate: toDateInput(application.applyDate),
        source: application.source ?? "",
        location: application.location ?? "",
        workType: application.workType ?? "",
        jobType: application.jobType ?? "",
        salaryMin: String(application.salaryRange?.min ?? ""),
        salaryMax: String(application.salaryRange?.max ?? ""),
        currency: application.salaryRange?.currency ?? "IDR",
        lastFollowUp: toDateInput(application.lastFollowUp),
        email: application.email ?? "",
        contactHr: application.contactHr ?? "",
        applyMethod: isOther ? "other" : method,
        applyMethodOther: isOther ? method : "",
        jobLink: application.jobLink ?? "",
        notes: application.notes ?? ""
    }
}

const FieldError = ({ message }) =>
    message ? <p role="alert">{message}</p> : null

const EditApplicationForm = ({ application, onUpdated, onCancel }) => {
    const [form, setForm] = useState(() => toFormValues(application))
    const [errors, setErrors] = useState({})
    const [isSubmitting, setIsSubmitting] = useState(false)

    const handleChange = (e) => {
        const { name, value } = e.target
        setForm((prev) => ({ ...prev, [name]: value }))
        setErrors((prev) => ({
            ...prev,
            [name]: undefined,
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

        const result = jobApplicationSchema.safeParse(form)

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
            await api.patch(`/jobs/${application._id}`, result.data)
            onUpdated(application._id)
        } catch (err) {
            setErrors({ form: err.response?.data?.message || "Failed to update application" })
        } finally {
            setIsSubmitting(false)
        }
    }

    // ids are prefixed so they don't clash with the create form
    const renderInput = (name, label, props = {}) => (
        <div>
            <label htmlFor={`edit-${name}`}>{label}</label>
            <input id={`edit-${name}`} name={name} value={form[name]} onChange={handleChange} {...props} />
            <FieldError message={errors[name]} />
        </div>
    )

    const renderSelect = (name, label, options, placeholder) => (
        <div>
            <label htmlFor={`edit-${name}`}>{label}</label>
            <select id={`edit-${name}`} name={name} value={form[name]} onChange={handleChange}>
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
            <h2>Edit Application</h2>

            <fieldset disabled={isSubmitting}>
                {renderInput("position", "Position *", { maxLength: 100 })}
                {renderInput("company", "Company *", { maxLength: 100 })}
                {renderSelect("status", "Status", STATUSES)}
                {renderInput("applyDate", "Apply Date", { type: "date", max: getToday() })}
                {renderInput("source", "Source", { maxLength: 100 })}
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
                    <label htmlFor="edit-applyMethod">Apply Method</label>
                    <select id="edit-applyMethod" name="applyMethod" value={form.applyMethod} onChange={handleChange}>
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

                {renderInput("jobLink", "Job Link", { type: "url", maxLength: 2048 })}

                {/* Notes - Textarea */}
                <div>
                    <label htmlFor="edit-notes">Notes</label>
                    <textarea id="edit-notes" name="notes" value={form.notes} onChange={handleChange} maxLength={2000} />
                    <FieldError message={errors.notes} />
                </div>

                <button type="submit">
                    {isSubmitting ? "Saving..." : "Save Changes"}
                </button>
                <button type="button" onClick={onCancel}>
                    Cancel
                </button>
            </fieldset>

            <FieldError message={errors.form} />
        </form>
    )
}

export default EditApplicationForm
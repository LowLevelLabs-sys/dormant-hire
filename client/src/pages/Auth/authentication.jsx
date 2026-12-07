import { useState } from "react"
import api from "../../lib/axios"
import "./auth.css"
import { useNavigate } from "react-router"
import { loginSchema, registerSchema } from "../../validators/authSchemas"
import useAuths from "../../hooks/useAuth"

const Authentication = () => {
    const { login } = useAuths()
    const navigate = useNavigate()
    
    const [authType, setAuthType] = useState("login") // or register
    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [errors, setErrors] = useState({})
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [success, setSuccess] = useState(false)

    const clearError = (field) => setErrors((prev) => ({ ...prev, [field]: undefined }))

    const handleSubmit = async (e) => {
        e.preventDefault()
        setSuccess(false)

        const result = authType == "login" ? loginSchema.safeParse({ email, password }) : registerSchema.safeParse({ name, email, password })
        if (!result.success) {
            const fieldErrors = {}
            result.error.issues.forEach((issue) => {
                const field = issue.path[0]
                // only keep the first error for each field
                if (!fieldErrors[field]) {
                    fieldErrors[field] = issue.message
                }
            })
            setErrors(fieldErrors)
            return
        }

        setErrors({})
        setIsSubmitting(true)

        try {
            if (authType === "login") {
                // application/json → express.json()
                await login(result.data) // { email, password }
                setEmail("")
                setPassword("")
                // navigate right away
                navigate("/dashboard/me")
            } else {
                // application/json → express.json()
                const response = await api.post("/auth/register", result.data)
                console.log(response.data)
                // set success to true on register
                setSuccess(true)
                setAuthType("login")
                setName("")
                setEmail("")
                setPassword("")
            }
        } catch (err) {
            const data = err.response?.data

            if (data?.errors && typeof data.errors === "object" && !Array.isArray(data.errors)) {
                setErrors(data.errors)
            } else {
                setErrors({ form: data?.message || "Terjadi kesalahan, coba lagi." })
            }
        } finally {
            setIsSubmitting(false)
        }
    }
    
    const authLabel = authType === "login" ? "Login" : "Register";
    const loadingLabel = authType === "login" ? "Logging in..." : "Registering...";

    return (
        <div className="auth-page">
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {errors.form && <p role="alert">{errors.form}</p>}
                {/* only shown after a successful register, because setSuccess(true) is only called there */}
                {success && <p role="status">Registrasi berhasil!</p>}

                { authType == "register" ?
                    <div>
                        <label htmlFor="name">Name</label>
                        <input
                            id="name"
                            type="text"
                            autoComplete="name"
                            value={name}
                            onChange={(e) => {setName(e.target.value); clearError("name");}}
                            disabled={isSubmitting}
                        />
                        {/* logical AND (&&):
                            - if the left side is falsy, the expression returns the left side
                            - if the left side is truthy, it returns the right side

                            React renders nothing for undefined, null, false, and "",
                            but it does render 0 and NaN */}
                        {errors.name && <p role="alert">{errors.name}</p>}
                    </div>
                    : null
                }

                <div>
                    <label htmlFor="email">Email</label>
                    <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {setEmail(e.target.value); clearError("email");}}
                        disabled={isSubmitting}
                    />
                    {errors.email && <p role="alert">{errors.email}</p>}
                </div>

                <div>
                    <label htmlFor="password">Password</label>
                    <input
                        id="password"
                        type="password"
                        autoComplete={authType === "login" ? "current-password" : "new-password"}
                        value={password}
                        onChange={(e) => {setPassword(e.target.value); clearError("password");}}
                        disabled={isSubmitting}
                    />
                    {errors.password && <p role="alert">{errors.password}</p>}
                </div>

                <button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? loadingLabel : authLabel}
                </button>

                {/* Switch button */}
                <button
                type="button"
                onClick={() => {
                    setAuthType((prev) => (prev == "login" ? "register" : "login"))
                    setErrors({})
                    // hide the success message when switching manually
                    setSuccess(false)
                }}
                disabled={isSubmitting}
                >
                    {authType === "login" ? "Don't have an account? Register" : "Already have an account? Log in"}
                </button>
            </form>
        </div>
    )
}

export default Authentication
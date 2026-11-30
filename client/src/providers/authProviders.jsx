import { useEffect, useState } from "react"
import api from "../lib/axios"
import { AuthContext } from "../hooks/useAuth"
import { SESSION_KEY } from "../constants/auth.js"

const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null)
    // loading only true if the session needed to check
    const [loading, setLoading] = useState(
        () => localStorage.getItem(SESSION_KEY) === "true"
    )

    // check auth and get the user's data (using cookies)
    useEffect(() => {
        // no session marker, skip the request
        if (localStorage.getItem(SESSION_KEY) !== "true") return

        const checkAuth = async () => {
            try {
                const { data } = await api.get("/auth/me", {
                    withCredentials: true,
                })

                setUser(data)
            } catch (error) {
                // remove the marker only if the session is invalid,
                // not on network or server errors
                if (error.response?.status === 401) {
                    localStorage.removeItem(SESSION_KEY)
                }
                setUser(null)
            } finally {
                setLoading(false)
            }
        }

        checkAuth()
    }, [])

    const login = async (credentials) => {
        const { data } = await api.post("/auth/login", credentials)
        localStorage.setItem(SESSION_KEY, "true")
        setUser(data.user) // adjust to match the response shape
        return data
    }

    const logout = async () => {
        try {
            await api.post("/auth/logout")
        } catch (error) {
            // still log out on the client even if the server rejects the request
            console.error(error.response?.data?.message || "Logout failed")
        } finally {
            localStorage.removeItem(SESSION_KEY)
            setUser(null)
        }
    }

    const context = {
        user,
        setUser,
        isAuthenticated: !!user,
        loading,
        login,
        logout,
    }

    return (
        <AuthContext.Provider value={context}>
            {children}
        </AuthContext.Provider>
    )
}

export default AuthProvider
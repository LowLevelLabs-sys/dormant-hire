import { useEffect, useState } from "react"
import api from "../lib/axios"
import { AuthContext } from "../hooks/useAuth"

const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)

    // check auth and get the user's data (using cookies)
    useEffect(() => {
        const checkAuth = async () => {
            try {
                const { data } = await api.get("/auth/me", {
                    withCredentials: true,
                })

                // data = { ...userFields, hasPassword, message }
                setUser(data)
            } catch {
                setUser(null) // not logged in / session expired
            } finally {
                setLoading(false)
            }
        }

        checkAuth()
    }, [])

    const login = async (credentials) => {
        const { data } = await api.post("/auth/login", credentials)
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

    // provide the data to all children: App, etc.
    return (
        <AuthContext.Provider value={context}>
            {children}
        </AuthContext.Provider>
    )
}

export default AuthProvider
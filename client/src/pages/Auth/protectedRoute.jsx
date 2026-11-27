import { Navigate, Outlet } from "react-router"
import useAuth from "../../hooks/useAuth"

const ProtectedRoute = () => {
    const { isAuthenticated, loading } = useAuth()

    if (loading) return null // wait for /auth/me to finish
    if (!isAuthenticated) return <Navigate to="/" replace />

    return <Outlet />
}

export default ProtectedRoute
import { Navigate, Outlet } from "react-router"
import useAuths from "../../hooks/useAuth"

const GuestOnly = () => {
    const { loading, isAuthenticated } = useAuths()
    if (loading) return null
    if (isAuthenticated) return <Navigate to="/dashboard/me" replace />

    return <Outlet />
}

export default GuestOnly
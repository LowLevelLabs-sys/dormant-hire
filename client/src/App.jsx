import { Link, Outlet, useNavigate } from "react-router"
import "./App.css"
import useAuths from "./hooks/useAuth"

function App() {
    const { isAuthenticated, loading, logout } = useAuths()
    const navigate = useNavigate()

    const handleLogout = async () => {
        await logout()
        navigate("/login", { replace: true })
    }

    return (
        <>
            <nav>
                <Link to="/">Home</Link> |{" "}
                <Link to="/about">About</Link>

                {!loading && (
                    isAuthenticated ? (
                        <>
                            {" "}| <Link to="/dashboard/me">Dashboard</Link>
                            {" "}| <button onClick={handleLogout}>Logout</button>
                        </>
                    ) : (
                        <>
                            {" "}| <Link to="/register">Register</Link>
                            {" "}| <Link to="/login">Login</Link>
                        </>
                    )
                )}
            </nav>

            <Outlet />
        </>
    )
}

export default App
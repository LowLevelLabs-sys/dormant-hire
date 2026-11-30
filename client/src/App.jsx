import { Link, Outlet, useNavigate } from "react-router"
import "./App.css"
import useAuths from "./hooks/useAuth"

function App() {
    const { isAuthenticated, loading, logout } = useAuths()
    const navigate = useNavigate()

    const handleLogout = async () => {
        await logout()
        navigate("/authenticate", { replace: true })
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
                            {" "}| <Link to="/authenticate">Register</Link>
                            {" "}| <Link to="/authenticate">Login</Link>
                        </>
                    )
                )}
            </nav>

            <Outlet />
        </>
    )
}

export default App
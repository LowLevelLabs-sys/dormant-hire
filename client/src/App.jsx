import { Link, NavLink, Outlet, useNavigate } from "react-router"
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
            <nav className="app-nav">
                <NavLink to="/" end>Home</NavLink>
                <NavLink to="/about">About</NavLink>

                {!loading && (
                    <div className="app-nav-actions">
                        {isAuthenticated ? (
                            <>
                                <NavLink to="/dashboard/me">Dashboard</NavLink>
                                <button onClick={handleLogout}>Logout</button>
                            </>
                        ) : (
                            <>
                                <Link to="/authenticate">Login</Link>
                                <Link to="/authenticate" className="nav-cta">Register</Link>
                            </>
                        )}
                    </div>
                )}
            </nav>

            <Outlet />
        </>
    )
}

export default App
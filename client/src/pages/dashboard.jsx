import useAuths from '../hooks/useAuth'
import { useNavigate } from 'react-router'


const Dashboard = () => {
  	const { user, logout } = useAuths()
    const navigate = useNavigate()

    const handleLogout = async () => {
        await logout()
        navigate("/login", { replace: true })
    }

    return (
        <div>
            <h1>Dashboard</h1>
            <p>Hello, {user?.name}</p>
            <button onClick={handleLogout}>Logout</button>
        </div>
  )
}

export default Dashboard
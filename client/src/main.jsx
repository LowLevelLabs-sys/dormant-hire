// import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import App from './App.jsx'
import AuthProvider from './providers/authProviders.jsx'
import Authentication from './pages/Auth/authentication.jsx'
import Home from './pages/home.jsx'
import About from './pages/about.jsx'
import Dashboard from './pages/dashboard.jsx'
import ProtectedRoute from './pages/Auth/protectedRoute.jsx'
import GuestOnly from './pages/Auth/guestOnly.jsx'

createRoot(document.getElementById('root')).render(
    <BrowserRouter>
        <AuthProvider>
            <Routes>

                <Route path='/authenticate' element={<GuestOnly />}>
                    <Route index element={<Authentication />} />
                </Route>

                {/* App acts as the layout */}
                {/* ProtectedRoute and GuestOnly can enter */}
                <Route path="/" element={<App />}>
                    <Route index element={<Home />} />
                    <Route path="about" element={<About />} />
                </Route>

                <Route path='/dashboard' element={<ProtectedRoute />} >
                    <Route path='me' element={<Dashboard />} />
                </Route>

            </Routes>
        </AuthProvider>
    </BrowserRouter>,
)
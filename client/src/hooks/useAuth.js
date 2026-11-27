// custom hook built on useContext, used to access the context we created
// custom hook names must start with "use" (useAuths)
import { createContext, useContext } from "react"

// initialize the context
// created here so useAuths below can use it directly (ideally it should live with AuthProvider)
export const AuthContext = createContext(null)

// custom hook that returns the data from the context
const useAuths = () => {
    const context = useContext(AuthContext)

    if (!context) {
        throw new Error("useAuths must be used within an AuthProvider")
    }

    return context
}

export default useAuths
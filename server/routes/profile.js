import { Router } from "express"

import { changePasswordSchema, setPasswordSchema, updateProfileSchema } from "../validators/authValidator.js"
import validate from "../middlewares/validate.js"

import { changePassword, profile, setPassword } from "../controllers/profileController.js"

const routes = Router()

routes.get("/me", profile)

// updateProfileSchema needs to be added again
routes.put('update-profile', validate(updateProfileSchema), async (req, res) => {
    // only username, name, birthday, avatar
})
routes.put('change-email', validate(updateProfileSchema), async (req, res) => {})

// change password
routes.patch("/change-password", validate(changePasswordSchema), changePassword)
// set password for non password user
routes.post('/set-password', validate(setPasswordSchema), setPassword)

export default routes
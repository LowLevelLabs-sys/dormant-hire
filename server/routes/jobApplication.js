import { Router } from "express"
import { isValidObjectId } from "mongoose"
import AppError from "../utils/errorHandler.js"
import {
    getApplications,
    getApplicationById,
    createApplication,
    updateApplication,
    deleteApplication
} from "../controllers/jobApplicationController.js"
import validate from "../middlewares/validate.js"
import { createApplicationSchema, getApplicationsQuerySchema, updateApplicationSchema } from "../validators/jobApplicationValidator.js"

const routes = Router()

// routes.use(protect)

routes.param("id", (req, res, next, id) => {
    if(!isValidObjectId(id)) return next(new AppError(400, "Invalid Application ID!"))
    
    next()
})

routes.route('/')
    .get(validate(getApplicationsQuerySchema, "query"), getApplications)
    .post(validate(createApplicationSchema), createApplication)

routes.route('/:id')
    .get(getApplicationById)
    .patch(validate(updateApplicationSchema), updateApplication)
    .delete(deleteApplication)

export default routes
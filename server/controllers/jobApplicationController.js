import JobApplication from "../models/jobApplication.js"
import AppError from "../utils/errorHandler.js"

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

// find application and its user based on id
const findOwnedApplication = async (req) => {
    const application = await JobApplication.findOne({
        // _id is the name of the field in the DB. Its type is ObjectId (even though the value looks like a string)
        // .id takes the value inside _id, but its type is String
        _id: req.params.id,
        user: req.user._id
    })

    if (!application) throw new AppError(404, "Application not found!")

    return application
}

// GET /
export const getApplications = async (req, res) => {
    const { page, limit, status, workType, jobType, search, sort } = req.validatedQuery

    const filter = { user: req.user._id }

    if (status) filter.status = status
    if (workType) filter.workType = workType
    if (jobType) filter.jobType = jobType

    // search filter only for position or company
    if (search) {
        const regex = new RegExp(escapeRegex(search), "i")
        filter.$or = [{ position: regex }, { company: regex }]
    }

    // get applications and total
    // array destructuring - Promise.all() resolves to an array (same order)
    const [applications, total] = await Promise.all([
        JobApplication.find(filter)
            .sort(`${sort} _id`)    // sort by `sort`, then _id as tie-breaker
            .skip((page - 1) * limit)
            // to skip data: (3 - 1) * 10
            // if page = 3, skip 20 datas
            .limit(limit),
        JobApplication.countDocuments(filter)
    ])

    res.status(200).json({
        data: applications,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    })
}

// GET /:id
export const getApplicationById = async (req, res) => {
    const application = await findOwnedApplication(req)

    res.status(200).json({ data: application })
}

// POST /
export const createApplication = async (req, res) => {
    const application = await JobApplication.create({
        ...req.body,
        user: req.user._id // placed last so it can't be overwritten
    })

    res.status(201).json({
        message: "Application created successfully",
        data: application
    })
}

// PATCH /:id
export const updateApplication = async (req, res) => {
    const application = await findOwnedApplication(req)
    const { salaryRange, ...updates } = req.body

    // application.set({ position: "Backend Developer", status: "interview", ...etc })
    application.set(updates)

    // set each path individually so other salary values aren't overwritten
    if (salaryRange) {
        for (const [key, value] of Object.entries(salaryRange)) {
            application.set(`salaryRange.${key}`, value)
        }

        // check the combined old and new data, including when only min is changed
        const { min, max } = application.salaryRange
        if (min != null && max != null && max < min) {
            throw new AppError(400, "Maximum salary must be greater than or equal to minimum salary")
        }
    }

    // save
    await application.save()

    res.status(200).json({
        message: "Application updated successfully",
        data: application
    })
}

// DELETE /:id
export const deleteApplication = async (req, res) => {
    const application = await findOwnedApplication(req)

    await application.deleteOne()

    res.status(200).json({ message: "Application deleted successfully" })
}
import AppError from "../utils/errorHandler.js";

const validate = (schema, source = "body") => (req, res, next) => {
    const { error, value } = schema.validate(req[source] ?? {}, {
        abortEarly: false,
        stripUnknown: true
    })

    if (error) {
        const message = error.details.map((d) => d.message).join(", ")
        return next(new AppError(400, message))
    }

    if (source === "query") req.validatedQuery = value
    else req[source] = value

    next()
}

export default validate
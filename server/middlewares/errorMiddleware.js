import AppError from "../utils/errorHandler.js"

const errorHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err)

    if (err.type === 'entity.parse.failed') {
        err = new AppError(400, 'Invalid JSON body')
    }

    err.statusCode = err.statusCode || 500
    err.status = err.status || 'error'

    if (process.env.NODE_ENV === 'development') {
        return res.status(err.statusCode).json({
            status: err.status,
            message: err.message,
            stack: err.stack
        })
    }

    if (err.isOperational) {
        return res.status(err.statusCode).json({
            status: err.status,
            message: err.message
        })
    }

    console.error('ERROR 💥', err)
    res.status(500).json({
        status: 'error',
        message: 'Something went wrong'
    })
}

export default errorHandler
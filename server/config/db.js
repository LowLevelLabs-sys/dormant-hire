import { connect } from "mongoose"

const connectDB = async () => {
    try {
        await connect(process.env.MONGODB_URL, {
            dbName: process.env.DB_NAME,
        })
        console.log("Connected to MongoDB")
    } catch (err) {
        console.error("Error connecting to MongoDB:", err)
        process.exit(1)
    }
}

export default connectDB
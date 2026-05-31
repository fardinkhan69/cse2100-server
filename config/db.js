const mongoose = require('mongoose');
require('dotenv').config();

/**
 * Build the MongoDB connection string.
 * Prefer a full MONGODB_URI (recommended for staging/prod/local), and fall
 * back to the legacy DB_USER + DB_PASS pair against the existing Atlas
 * cluster for backward compatibility.
 */
const buildUri = () => {
    if (process.env.MONGODB_URI) {
        return process.env.MONGODB_URI;
    }
    const { DB_USER, DB_PASS } = process.env;
    if (!DB_USER || !DB_PASS) {
        throw new Error(
            'Database configuration missing: set MONGODB_URI, or both DB_USER and DB_PASS'
        );
    }
    return `mongodb+srv://${DB_USER}:${DB_PASS}@cluster1.0e0mm9t.mongodb.net/appointmentDB`;
};

let connectionPromise = null;

const connectDB = async () => {
    // Reuse a single connection across invocations (important on serverless)
    if (connectionPromise) return connectionPromise;

    connectionPromise = mongoose
        .connect(buildUri())
        .then((conn) => {
            console.log(`MongoDB Connected: ${conn.connection.host}`);
            return conn;
        })
        .catch((error) => {
            connectionPromise = null;
            console.error('MongoDB connection error:', error.message);
            throw error;
        });

    return connectionPromise;
};

module.exports = connectDB;

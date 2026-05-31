const express = require('express');
const cors = require('cors');
require('dotenv').config();

const connectDB = require('./config/db');
const { startAppointmentJobs } = require('./jobs/appointmentJobs');
const appointmentsRoutes = require('./routes/appointmentRoutes');
const doctorRoutes = require('./routes/doctorsRoutes');
const prescriptionRoutes = require('./routes/prescriptionRoutes');
const jwtTokenRoute = require('./routes/jwtTokenRoute');
const patientRoutes = require('./routes/patientRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const billingRoutes = require('./routes/billingRoutes');

const app = express();
const port = process.env.PORT || 5000;

// CORS - configurable via env. CORS_ORIGINS is a comma-separated allowlist.
// Falls back to "*" so existing clients keep working.
const corsOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : '*';

app.use(cors({ origin: corsOrigins, credentials: corsOrigins !== '*' }));
app.use(express.json({ limit: '1mb' }));

// Kick off DB connection (lazy / cached inside connectDB for serverless)
connectDB().catch((err) => {
    console.error('Failed to initialize database connection:', err.message);
});

// Health and root routes
app.get('/', (_req, res) => {
    res.send('Hello World!');
});

app.get('/test', (_req, res) => {
    res.json({ message: 'Server is working!', timestamp: new Date().toISOString() });
});

// Feature routes
app.use('/', appointmentsRoutes);
app.use('/', doctorRoutes);
app.use('/', prescriptionRoutes);
app.use('/', jwtTokenRoute);
app.use('/', patientRoutes);
app.use('/', serviceRoutes);
app.use('/', billingRoutes);

// 404 handler - any request that didn't match a route lands here
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
});

// Centralized error handler (must have 4 args for Express to pick it up)
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
    console.error('Unhandled error:', err);
    const status = err.status || err.statusCode || 500;
    res.status(status).json({
        success: false,
        message: err.message || 'Internal server error'
    });
});

// Only listen when run directly. On Vercel/serverless, the platform imports
// the exported app and invokes it per-request.
if (require.main === module) {
    app.listen(port, () => {
        console.log(`Server is running on port ${port}`);
        // Start scheduled appointment maintenance (no-show + reminder flags)
        startAppointmentJobs();
    });
}

module.exports = app;

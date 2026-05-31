const express = require('express');
const router = express.Router();

const {
    getDashboard,
    getAppointmentAnalytics,
    getRevenueAnalytics,
    getPatientAnalytics,
    getDoctorAnalytics,
    exportReport
} = require('../controllers/analyticsController');

const verifyToken = require('../middlewares/verifytoken.middleware');
const checkRole = require('../middlewares/checkRole.middleware');
const validate = require('../middlewares/validate.middleware');
const {
    rangeGroupByQuerySchema,
    rangeQuerySchema,
    exportQuerySchema
} = require('../validators/analyticsValidator');

// All analytics & reports endpoints require admin role
router.use(['/analytics', '/reports'], verifyToken, checkRole(['admin']));

router.get('/analytics/dashboard', getDashboard);
router.get(
    '/analytics/appointments',
    validate(rangeGroupByQuerySchema, 'query'),
    getAppointmentAnalytics
);
router.get('/analytics/revenue', validate(rangeGroupByQuerySchema, 'query'), getRevenueAnalytics);
router.get('/analytics/patients', validate(rangeQuerySchema, 'query'), getPatientAnalytics);
router.get('/analytics/doctors', validate(rangeQuerySchema, 'query'), getDoctorAnalytics);

router.get('/reports/export', validate(exportQuerySchema, 'query'), exportReport);

module.exports = router;

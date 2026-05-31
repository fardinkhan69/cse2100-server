const express = require('express');
const router = express.Router();

const {
    getAppointments,
    updateAppointments,
    createAppointments,
    deleteAppointments,
    updateAppointmentStatus,
    getDoctorQueue,
    getCalendar,
    getTodayAppointments,
    getAppointmentStats,
    cancelAppointment,
    rescheduleAppointment,
    getAvailableSlots
} = require('../controllers/appointmentController');

const verifyToken = require('../middlewares/verifytoken.middleware');
const validate = require('../middlewares/validate.middleware');
const { idParamSchema } = require('../validators/common');
const {
    createAppointmentSchema,
    updateAppointmentSchema,
    statusUpdateSchema,
    cancelSchema,
    rescheduleSchema,
    queueParamsSchema,
    calendarQuerySchema,
    todayQuerySchema,
    statsQuerySchema,
    availableSlotsQuerySchema
} = require('../validators/appointmentValidator');

// All appointment routes require authentication
router.use('/appointments', verifyToken);

// ---- Static / specific GET routes (declared before param routes) ----
router.get('/appointments/queue/:doctorId', validate(queueParamsSchema, 'params'), getDoctorQueue);
router.get('/appointments/calendar', validate(calendarQuerySchema, 'query'), getCalendar);
router.get('/appointments/today', validate(todayQuerySchema, 'query'), getTodayAppointments);
router.get('/appointments/stats', validate(statsQuerySchema, 'query'), getAppointmentStats);
router.get('/appointments/available-slots', validate(availableSlotsQuerySchema, 'query'), getAvailableSlots);

// ---- Collection ----
router.get('/appointments', getAppointments);
router.post('/appointments', validate(createAppointmentSchema), createAppointments);

// ---- Item lifecycle actions ----
router.patch(
    '/appointments/:id/status',
    validate(idParamSchema, 'params'),
    validate(statusUpdateSchema),
    updateAppointmentStatus
);
router.post(
    '/appointments/:id/cancel',
    validate(idParamSchema, 'params'),
    validate(cancelSchema),
    cancelAppointment
);
router.post(
    '/appointments/:id/reschedule',
    validate(idParamSchema, 'params'),
    validate(rescheduleSchema),
    rescheduleAppointment
);

// ---- Item CRUD ----
router.put(
    '/appointments/:id',
    validate(idParamSchema, 'params'),
    validate(updateAppointmentSchema),
    updateAppointments
);
router.delete('/appointments/:id', validate(idParamSchema, 'params'), deleteAppointments);

module.exports = router;

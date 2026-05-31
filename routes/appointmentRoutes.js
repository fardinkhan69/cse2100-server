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
const checkPermission = require('../middlewares/checkPermission.middleware');
const auditLog = require('../middlewares/auditLog.middleware');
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

const canView = checkPermission('view_appointments');
const canManage = checkPermission('manage_appointments');

// All appointment routes require authentication; writes are audited
router.use('/appointments', verifyToken, auditLog('appointment'));

// ---- Static / specific GET routes (declared before param routes) ----
router.get('/appointments/queue/:doctorId', canView, validate(queueParamsSchema, 'params'), getDoctorQueue);
router.get('/appointments/calendar', canView, validate(calendarQuerySchema, 'query'), getCalendar);
router.get('/appointments/today', canView, validate(todayQuerySchema, 'query'), getTodayAppointments);
router.get('/appointments/stats', canView, validate(statsQuerySchema, 'query'), getAppointmentStats);
router.get('/appointments/available-slots', canView, validate(availableSlotsQuerySchema, 'query'), getAvailableSlots);

// ---- Collection ----
router.get('/appointments', canView, getAppointments);
router.post('/appointments', canManage, validate(createAppointmentSchema), createAppointments);

// ---- Item lifecycle actions ----
router.patch(
    '/appointments/:id/status',
    canManage,
    validate(idParamSchema, 'params'),
    validate(statusUpdateSchema),
    updateAppointmentStatus
);
router.post(
    '/appointments/:id/cancel',
    canManage,
    validate(idParamSchema, 'params'),
    validate(cancelSchema),
    cancelAppointment
);
router.post(
    '/appointments/:id/reschedule',
    canManage,
    validate(idParamSchema, 'params'),
    validate(rescheduleSchema),
    rescheduleAppointment
);

// ---- Item CRUD ----
router.put(
    '/appointments/:id',
    canManage,
    validate(idParamSchema, 'params'),
    validate(updateAppointmentSchema),
    updateAppointments
);
router.delete('/appointments/:id', canManage, validate(idParamSchema, 'params'), deleteAppointments);

module.exports = router;

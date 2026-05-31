const Joi = require('joi');
const {
    APPOINTMENT_STATUSES,
    APPOINTMENT_TYPES,
    APPOINTMENT_PRIORITIES,
    CANCELLED_BY,
    PAYMENT_STATUSES
} = require('../models/AppointmentModel');

// doctorId is stored as a free-form string id in the existing schema
const doctorId = Joi.string().trim().min(1);
const dateString = Joi.string().trim().min(1); // e.g. "2025-06-01"
const timeString = Joi.string().trim().min(1); // e.g. "10:00 AM"

const createAppointmentSchema = Joi.object({
    doctorId: doctorId.required(),
    patientName: Joi.string().trim().max(50).required(),
    userEmail: Joi.string().email().required(),
    problemDescription: Joi.string().trim().required(),
    appointmentDate: dateString.required(),
    appointmentTime: timeString.required(),
    type: Joi.string().valid(...APPOINTMENT_TYPES),
    priority: Joi.string().valid(...APPOINTMENT_PRIORITIES),
    fee: Joi.number().min(0),
    notes: Joi.string().allow('').max(2000)
});

const updateAppointmentSchema = Joi.object({
    patientName: Joi.string().trim().max(50),
    problemDescription: Joi.string().trim(),
    appointmentDate: dateString,
    appointmentTime: timeString,
    type: Joi.string().valid(...APPOINTMENT_TYPES),
    priority: Joi.string().valid(...APPOINTMENT_PRIORITIES),
    fee: Joi.number().min(0),
    notes: Joi.string().allow('').max(2000),
    paymentStatus: Joi.string().valid(...PAYMENT_STATUSES),
    reminderSent: Joi.boolean()
}).min(1);

const statusUpdateSchema = Joi.object({
    status: Joi.string()
        .valid(...APPOINTMENT_STATUSES)
        .required()
});

const cancelSchema = Joi.object({
    cancellationReason: Joi.string().trim().min(1).max(500).required(),
    cancelledBy: Joi.string().valid(...CANCELLED_BY).default('patient')
});

const rescheduleSchema = Joi.object({
    appointmentDate: dateString.required(),
    appointmentTime: timeString.required()
});

const queueParamsSchema = Joi.object({
    doctorId: doctorId.required()
});

const calendarQuerySchema = Joi.object({
    doctorId: doctorId.required(),
    startDate: dateString.required(),
    endDate: dateString.required()
});

const todayQuerySchema = Joi.object({
    doctorId: doctorId.optional()
});

const statsQuerySchema = Joi.object({
    doctorId: doctorId.optional(),
    startDate: dateString.optional(),
    endDate: dateString.optional()
});

const availableSlotsQuerySchema = Joi.object({
    doctorId: doctorId.required(),
    date: dateString.required()
});

module.exports = {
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
};

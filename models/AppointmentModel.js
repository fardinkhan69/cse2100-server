const { Schema, model } = require('mongoose');

const APPOINTMENT_STATUSES = [
    'scheduled',
    'confirmed',
    'checked_in',
    'in_progress',
    'completed',
    'cancelled',
    'no_show'
];

const APPOINTMENT_TYPES = [
    'first_visit',
    'follow_up',
    'emergency',
    'routine_checkup',
    'walk_in'
];

const APPOINTMENT_PRIORITIES = ['normal', 'urgent', 'emergency'];

const CANCELLED_BY = ['patient', 'doctor', 'admin'];

const PAYMENT_STATUSES = ['pending', 'paid', 'waived'];

// Allowed forward status transitions.
// scheduled -> confirmed -> checked_in -> in_progress -> completed
const STATUS_TRANSITIONS = {
    scheduled: ['confirmed', 'checked_in', 'cancelled', 'no_show'],
    confirmed: ['checked_in', 'cancelled', 'no_show'],
    checked_in: ['in_progress', 'no_show'],
    in_progress: ['completed'],
    completed: [],
    cancelled: [],
    no_show: []
};

const appointmentSchema = new Schema(
    {
        doctorId: {
            type: String,
            required: true,
            index: true
        },
        patientName: {
            type: String,
            required: true,
            maxlength: 50
        },
        userEmail: {
            type: String,
            required: true,
            lowercase: true,
            match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
        },
        problemDescription: {
            type: String,
            required: true
        },
        appointmentDate: {
            type: String,
            required: true,
            index: true
        },
        appointmentTime: {
            type: String,
            required: true
        },
        booking: {
            type: Boolean,
            default: false
        },

        // ---- Enhanced fields ----
        status: {
            type: String,
            enum: APPOINTMENT_STATUSES,
            default: 'scheduled',
            index: true
        },
        type: {
            type: String,
            enum: APPOINTMENT_TYPES,
            default: 'first_visit'
        },
        priority: {
            type: String,
            enum: APPOINTMENT_PRIORITIES,
            default: 'normal'
        },
        cancellationReason: {
            type: String,
            maxlength: 500
        },
        cancelledBy: {
            type: String,
            enum: CANCELLED_BY
        },
        checkedInAt: { type: Date },
        startedAt: { type: Date },
        completedAt: { type: Date },
        queueNumber: { type: Number },
        notes: { type: String, maxlength: 2000 },
        reminderSent: { type: Boolean, default: false },
        // Internal tracking of which reminders have already been flagged
        reminders: {
            sent24h: { type: Boolean, default: false },
            sent1h: { type: Boolean, default: false }
        },
        fee: { type: Number, min: 0 },
        paymentStatus: {
            type: String,
            enum: PAYMENT_STATUSES,
            default: 'pending'
        },

        createdAt: {
            type: Date,
            default: Date.now
        }
    },
    { timestamps: true }
);

appointmentSchema.index({ doctorId: 1, appointmentDate: 1, appointmentTime: 1 });
appointmentSchema.index({ doctorId: 1, status: 1 });

const AppointmentModel = model('Appointment', appointmentSchema);

module.exports = AppointmentModel;
module.exports.APPOINTMENT_STATUSES = APPOINTMENT_STATUSES;
module.exports.APPOINTMENT_TYPES = APPOINTMENT_TYPES;
module.exports.APPOINTMENT_PRIORITIES = APPOINTMENT_PRIORITIES;
module.exports.CANCELLED_BY = CANCELLED_BY;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
module.exports.STATUS_TRANSITIONS = STATUS_TRANSITIONS;

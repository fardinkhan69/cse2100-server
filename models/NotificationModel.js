const { Schema, model } = require('mongoose');

const NOTIFICATION_TYPES = [
    'appointment_reminder',
    'appointment_confirmed',
    'appointment_cancelled',
    'prescription_ready',
    'payment_due',
    'lab_result_ready',
    'general',
    'follow_up_reminder'
];

const NOTIFICATION_CHANNELS = ['in_app', 'email', 'sms', 'push'];

const NOTIFICATION_STATUSES = ['pending', 'sent', 'read', 'failed'];

const notificationSchema = new Schema(
    {
        // Recipient identifier kept as String to support staff/doctor/patient ids,
        // firebase uids or emails interchangeably.
        recipientId: { type: String, trim: true, index: true },
        recipientEmail: { type: String, trim: true, lowercase: true, index: true },
        type: {
            type: String,
            enum: NOTIFICATION_TYPES,
            default: 'general',
            index: true
        },
        title: { type: String, required: true, trim: true, maxlength: 200 },
        message: { type: String, required: true, trim: true, maxlength: 2000 },
        channel: {
            type: String,
            enum: NOTIFICATION_CHANNELS,
            default: 'in_app',
            index: true
        },
        status: {
            type: String,
            enum: NOTIFICATION_STATUSES,
            default: 'pending',
            index: true
        },
        metadata: { type: Schema.Types.Mixed },
        readAt: { type: Date },
        sentAt: { type: Date }
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ recipientId: 1, status: 1 });
notificationSchema.index({ recipientEmail: 1, status: 1 });
notificationSchema.index({ createdAt: -1 });

module.exports = model('Notification', notificationSchema);
module.exports.NOTIFICATION_TYPES = NOTIFICATION_TYPES;
module.exports.NOTIFICATION_CHANNELS = NOTIFICATION_CHANNELS;
module.exports.NOTIFICATION_STATUSES = NOTIFICATION_STATUSES;

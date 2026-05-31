const { Schema, model } = require('mongoose');

const AUDIT_ACTIONS = [
    'create',
    'read',
    'update',
    'delete',
    'login',
    'logout',
    'status_change'
];

const auditLogSchema = new Schema(
    {
        // Actor identifier - kept as String to support staff/doctor/firebase ids & emails
        userId: { type: String, trim: true, index: true },
        userName: { type: String, trim: true },
        userRole: { type: String, trim: true },
        action: {
            type: String,
            enum: AUDIT_ACTIONS,
            required: true,
            index: true
        },
        resource: { type: String, trim: true, index: true }, // e.g. 'appointment', 'invoice'
        resourceId: { type: String, trim: true },
        details: { type: Schema.Types.Mixed }, // what changed (request body / diff)
        ipAddress: { type: String, trim: true }
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ resource: 1, action: 1 });

module.exports = model('AuditLog', auditLogSchema);
module.exports.AUDIT_ACTIONS = AUDIT_ACTIONS;

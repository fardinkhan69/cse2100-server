const { Schema, model } = require('mongoose');
const { ROLES, PERMISSIONS } = require('../utils/permissions');

const scheduleSchema = new Schema(
    {
        workingDays: {
            type: [String],
            enum: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
            default: []
        },
        startTime: { type: String, trim: true }, // e.g. "09:00"
        endTime: { type: String, trim: true } // e.g. "17:00"
    },
    { _id: false }
);

const staffSchema = new Schema(
    {
        firebaseUid: {
            type: String,
            trim: true,
            index: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true,
            match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },
        phone: { type: String, trim: true, maxlength: 20 },
        role: {
            type: String,
            enum: ROLES,
            required: true,
            index: true
        },
        department: { type: String, trim: true, index: true },
        specialization: { type: String, trim: true }, // for doctors
        joiningDate: { type: Date, default: Date.now },
        isActive: { type: Boolean, default: true, index: true },
        permissions: {
            type: [String],
            enum: PERMISSIONS,
            default: []
        },
        schedule: scheduleSchema
    },
    { timestamps: true }
);

module.exports = model('Staff', staffSchema);

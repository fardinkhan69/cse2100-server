const { Schema, model } = require('mongoose');

const attachmentSchema = new Schema(
    {
        fileName: { type: String, trim: true, required: true },
        fileUrl: { type: String, trim: true, required: true },
        fileType: { type: String, trim: true },
        uploadedAt: { type: Date, default: Date.now }
    },
    { _id: false }
);

const MEDICAL_RECORD_TYPES = [
    'consultation',
    'lab_report',
    'imaging',
    'procedure',
    'surgery',
    'follow_up'
];

const medicalRecordSchema = new Schema(
    {
        patientId: {
            type: Schema.Types.ObjectId,
            ref: 'Patient',
            required: true,
            index: true
        },
        // Doctor identifier (Firebase UID / staff id). Kept as String for consistency
        // with the rest of the codebase (appointments / prescriptions use string ids).
        doctorId: {
            type: String,
            trim: true,
            index: true
        },
        appointmentId: {
            type: Schema.Types.ObjectId,
            ref: 'Appointment'
        },
        type: {
            type: String,
            enum: MEDICAL_RECORD_TYPES,
            required: true,
            index: true
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200
        },
        description: {
            type: String,
            trim: true,
            maxlength: 5000
        },
        diagnosis: {
            type: [String],
            default: []
        },
        attachments: {
            type: [attachmentSchema],
            default: []
        }
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

medicalRecordSchema.index({ patientId: 1, createdAt: -1 });
medicalRecordSchema.index({ patientId: 1, type: 1 });

module.exports = model('MedicalRecord', medicalRecordSchema);
module.exports.MEDICAL_RECORD_TYPES = MEDICAL_RECORD_TYPES;

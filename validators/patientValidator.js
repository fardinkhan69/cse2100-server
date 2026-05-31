const Joi = require('joi');
const { objectId, pagination } = require('./common');
const { MEDICAL_RECORD_TYPES } = require('../models/MedicalRecordModel');

const addressSchema = Joi.object({
    street: Joi.string().allow('').max(200),
    city: Joi.string().allow('').max(100),
    state: Joi.string().allow('').max(100),
    zipCode: Joi.string().allow('').max(20)
});

const emergencyContactSchema = Joi.object({
    name: Joi.string().allow('').max(100),
    phone: Joi.string().allow('').max(20),
    relationship: Joi.string().allow('').max(50)
});

const medicationSchema = Joi.object({
    name: Joi.string().max(200).required(),
    dosage: Joi.string().allow('').max(100),
    frequency: Joi.string().allow('').max(100),
    startDate: Joi.date().iso()
});

const insuranceInfoSchema = Joi.object({
    provider: Joi.string().allow('').max(150),
    policyNumber: Joi.string().allow('').max(100),
    expiryDate: Joi.date().iso()
});

const genders = ['male', 'female', 'other', 'prefer_not_to_say'];
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'];

const createPatientSchema = Joi.object({
    userId: Joi.string().trim().allow(''),
    email: Joi.string().email().required(),
    name: Joi.string().trim().min(2).max(100).required(),
    phone: Joi.string().trim().max(20),
    dateOfBirth: Joi.date().iso().less('now'),
    gender: Joi.string().valid(...genders),
    bloodGroup: Joi.string().valid(...bloodGroups),
    address: addressSchema,
    emergencyContact: emergencyContactSchema,
    allergies: Joi.array().items(Joi.string().max(200)),
    chronicConditions: Joi.array().items(Joi.string().max(200)),
    currentMedications: Joi.array().items(medicationSchema),
    insuranceInfo: insuranceInfoSchema
});

// All fields optional for update; email cannot be changed to an invalid value
const updatePatientSchema = createPatientSchema
    .fork(Object.keys(createPatientSchema.describe().keys), (s) => s.optional())
    .min(1);

const listPatientsQuerySchema = Joi.object({
    search: Joi.string().trim().allow(''),
    page: pagination.page,
    limit: pagination.limit,
    includeDeleted: Joi.boolean().default(false)
});

const createVitalSchema = Joi.object({
    recordedBy: Joi.string().trim().allow(''),
    date: Joi.date().iso(),
    bloodPressure: Joi.object({
        systolic: Joi.number().min(0).max(400),
        diastolic: Joi.number().min(0).max(300)
    }),
    heartRate: Joi.number().min(0).max(500),
    temperature: Joi.number().min(0).max(100),
    weight: Joi.number().min(0).max(1000),
    height: Joi.number().min(0).max(300),
    bmi: Joi.number().min(0).max(200),
    bloodSugar: Joi.object({
        fasting: Joi.number().min(0),
        postMeal: Joi.number().min(0)
    }),
    oxygenSaturation: Joi.number().min(0).max(100),
    notes: Joi.string().allow('').max(2000)
}).min(1);

const vitalsQuerySchema = Joi.object({
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')),
    limit: Joi.number().integer().min(1).max(500).default(50)
});

const attachmentSchema = Joi.object({
    fileName: Joi.string().required(),
    fileUrl: Joi.string().uri({ allowRelative: true }).required(),
    fileType: Joi.string().allow(''),
    uploadedAt: Joi.date().iso()
});

const createMedicalRecordSchema = Joi.object({
    doctorId: Joi.string().trim().allow(''),
    appointmentId: objectId(),
    type: Joi.string().valid(...MEDICAL_RECORD_TYPES).required(),
    title: Joi.string().trim().min(2).max(200).required(),
    description: Joi.string().allow('').max(5000),
    diagnosis: Joi.array().items(Joi.string().max(500)),
    attachments: Joi.array().items(attachmentSchema)
});

const medicalRecordsQuerySchema = Joi.object({
    type: Joi.string().valid(...MEDICAL_RECORD_TYPES),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')),
    page: pagination.page,
    limit: pagination.limit
});

const timelineQuerySchema = Joi.object({
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')),
    limit: Joi.number().integer().min(1).max(500).default(100)
});

module.exports = {
    createPatientSchema,
    updatePatientSchema,
    listPatientsQuerySchema,
    createVitalSchema,
    vitalsQuerySchema,
    createMedicalRecordSchema,
    medicalRecordsQuerySchema,
    timelineQuerySchema
};

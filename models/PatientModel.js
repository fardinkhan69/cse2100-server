const { Schema, model } = require('mongoose');

const addressSchema = new Schema(
    {
        street: { type: String, trim: true, maxlength: 200 },
        city: { type: String, trim: true, maxlength: 100 },
        state: { type: String, trim: true, maxlength: 100 },
        zipCode: { type: String, trim: true, maxlength: 20 }
    },
    { _id: false }
);

const emergencyContactSchema = new Schema(
    {
        name: { type: String, trim: true, maxlength: 100 },
        phone: { type: String, trim: true, maxlength: 20 },
        relationship: { type: String, trim: true, maxlength: 50 }
    },
    { _id: false }
);

const medicationSchema = new Schema(
    {
        name: { type: String, trim: true, required: true, maxlength: 200 },
        dosage: { type: String, trim: true, maxlength: 100 },
        frequency: { type: String, trim: true, maxlength: 100 },
        startDate: { type: Date }
    },
    { _id: false }
);

const insuranceInfoSchema = new Schema(
    {
        provider: { type: String, trim: true, maxlength: 150 },
        policyNumber: { type: String, trim: true, maxlength: 100 },
        expiryDate: { type: Date }
    },
    { _id: false }
);

const patientSchema = new Schema(
    {
        // Reference to the Firebase UID of the owning user account.
        userId: {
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
        phone: {
            type: String,
            trim: true,
            maxlength: 20
        },
        dateOfBirth: {
            type: Date
        },
        gender: {
            type: String,
            enum: ['male', 'female', 'other', 'prefer_not_to_say']
        },
        bloodGroup: {
            type: String,
            enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'],
            default: 'unknown'
        },
        address: addressSchema,
        emergencyContact: emergencyContactSchema,
        allergies: {
            type: [String],
            default: []
        },
        chronicConditions: {
            type: [String],
            default: []
        },
        currentMedications: {
            type: [medicationSchema],
            default: []
        },
        insuranceInfo: insuranceInfoSchema,
        // Soft-delete support
        isDeleted: {
            type: Boolean,
            default: false,
            index: true
        },
        deletedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

// Text index to support search by name / email / phone
patientSchema.index({ name: 'text', email: 'text', phone: 'text' });

module.exports = model('Patient', patientSchema);

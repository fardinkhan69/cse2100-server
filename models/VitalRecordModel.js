const { Schema, model } = require('mongoose');

const vitalRecordSchema = new Schema(
    {
        patientId: {
            type: Schema.Types.ObjectId,
            ref: 'Patient',
            required: true,
            index: true
        },
        // Identifier of the doctor / nurse who recorded the vitals (Firebase UID or staff id)
        recordedBy: {
            type: String,
            trim: true
        },
        date: {
            type: Date,
            default: Date.now,
            index: true
        },
        bloodPressure: {
            systolic: { type: Number, min: 0, max: 400 },
            diastolic: { type: Number, min: 0, max: 300 }
        },
        heartRate: { type: Number, min: 0, max: 500 },
        temperature: { type: Number, min: 0, max: 100 }, // celsius
        weight: { type: Number, min: 0, max: 1000 }, // kg
        height: { type: Number, min: 0, max: 300 }, // cm
        bmi: { type: Number, min: 0, max: 200 },
        bloodSugar: {
            fasting: { type: Number, min: 0 },
            postMeal: { type: Number, min: 0 }
        },
        oxygenSaturation: { type: Number, min: 0, max: 100 }, // SpO2 percentage
        notes: { type: String, trim: true, maxlength: 2000 }
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

// Auto-compute BMI from weight (kg) and height (cm) when not explicitly provided
vitalRecordSchema.pre('save', function computeBmi(next) {
    if ((this.bmi === undefined || this.bmi === null) && this.weight && this.height) {
        const heightInMeters = this.height / 100;
        if (heightInMeters > 0) {
            this.bmi = Number((this.weight / (heightInMeters * heightInMeters)).toFixed(1));
        }
    }
    next();
});

vitalRecordSchema.index({ patientId: 1, date: -1 });

module.exports = model('VitalRecord', vitalRecordSchema);

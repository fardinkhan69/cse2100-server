const { Schema, model } = require('mongoose');

const MEDICINE_CATEGORIES = [
    'tablet',
    'capsule',
    'syrup',
    'injection',
    'cream',
    'drops',
    'inhaler',
    'other'
];

const MEDICINE_UNITS = ['strip', 'bottle', 'vial', 'tube', 'piece'];

const medicineSchema = new Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 200, index: true },
        genericName: { type: String, trim: true, maxlength: 200 },
        category: {
            type: String,
            enum: MEDICINE_CATEGORIES,
            default: 'other',
            index: true
        },
        manufacturer: { type: String, trim: true },
        batchNumber: { type: String, trim: true },
        expiryDate: { type: Date, index: true },
        quantity: { type: Number, default: 0, min: 0 }, // current stock
        minStockLevel: { type: Number, default: 0, min: 0 }, // alert threshold
        unitPrice: { type: Number, default: 0, min: 0 }, // selling price
        costPrice: { type: Number, default: 0, min: 0 }, // purchase price
        unit: { type: String, enum: MEDICINE_UNITS, default: 'strip' },
        location: { type: String, trim: true }, // shelf / rack number
        isActive: { type: Boolean, default: true, index: true }
    },
    { timestamps: true }
);

// Virtuals for stock alerts and valuation
medicineSchema.virtual('isLowStock').get(function isLowStock() {
    return this.quantity <= this.minStockLevel;
});
medicineSchema.virtual('stockValue').get(function stockValue() {
    return Number(((this.costPrice || 0) * (this.quantity || 0)).toFixed(2));
});

medicineSchema.set('toJSON', { virtuals: true });
medicineSchema.set('toObject', { virtuals: true });

medicineSchema.index({ name: 'text', genericName: 'text', manufacturer: 'text' });

module.exports = model('Medicine', medicineSchema);
module.exports.MEDICINE_CATEGORIES = MEDICINE_CATEGORIES;
module.exports.MEDICINE_UNITS = MEDICINE_UNITS;

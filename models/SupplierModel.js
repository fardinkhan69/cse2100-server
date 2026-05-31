const { Schema, model } = require('mongoose');

const supplierSchema = new Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 200, index: true },
        email: { type: String, trim: true, lowercase: true },
        phone: { type: String, trim: true, maxlength: 20 },
        address: { type: String, trim: true, maxlength: 500 },
        contactPerson: { type: String, trim: true, maxlength: 100 },
        isActive: { type: Boolean, default: true, index: true }
    },
    { timestamps: { createdAt: true, updatedAt: true } }
);

module.exports = model('Supplier', supplierSchema);

const { Schema, model } = require('mongoose');

const SERVICE_CATEGORIES = [
    'consultation',
    'procedure',
    'lab_test',
    'imaging',
    'pharmacy',
    'other'
];

const serviceCatalogSchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200
        },
        category: {
            type: String,
            enum: SERVICE_CATEGORIES,
            default: 'other',
            index: true
        },
        price: {
            type: Number,
            required: true,
            min: 0
        },
        description: {
            type: String,
            trim: true,
            maxlength: 1000
        },
        duration: {
            type: Number, // minutes
            min: 0
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true
        }
    },
    { timestamps: true }
);

module.exports = model('ServiceCatalog', serviceCatalogSchema);
module.exports.SERVICE_CATEGORIES = SERVICE_CATEGORIES;

const { Schema, model } = require('mongoose');

const STOCK_TRANSACTION_TYPES = ['purchase', 'sale', 'adjustment', 'expired', 'return'];

const stockTransactionSchema = new Schema(
    {
        medicineId: {
            type: Schema.Types.ObjectId,
            ref: 'Medicine',
            required: true,
            index: true
        },
        type: {
            type: String,
            enum: STOCK_TRANSACTION_TYPES,
            required: true,
            index: true
        },
        // Positive for stock-in (purchase/return), negative for stock-out (sale/expired)
        quantity: { type: Number, required: true },
        previousStock: { type: Number },
        newStock: { type: Number },
        unitPrice: { type: Number, min: 0 },
        totalAmount: { type: Number },
        referenceId: { type: String, trim: true }, // e.g. prescriptionId / purchaseOrderId
        performedBy: { type: String, trim: true }, // staff id / email
        notes: { type: String, trim: true, maxlength: 1000 }
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

stockTransactionSchema.index({ medicineId: 1, createdAt: -1 });
stockTransactionSchema.index({ type: 1, createdAt: -1 });

module.exports = model('StockTransaction', stockTransactionSchema);
module.exports.STOCK_TRANSACTION_TYPES = STOCK_TRANSACTION_TYPES;

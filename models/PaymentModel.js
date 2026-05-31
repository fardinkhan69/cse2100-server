const { Schema, model } = require('mongoose');
const { PAYMENT_METHODS } = require('./InvoiceModel');

const paymentSchema = new Schema(
    {
        invoiceId: {
            type: Schema.Types.ObjectId,
            ref: 'Invoice',
            required: true,
            index: true
        },
        patientId: {
            type: Schema.Types.ObjectId,
            ref: 'Patient',
            index: true
        },
        amount: {
            type: Number,
            required: true,
            min: 0
        },
        paymentMethod: {
            type: String,
            enum: PAYMENT_METHODS,
            required: true
        },
        transactionId: { type: String, trim: true },
        // Identifier of the staff member who received the payment (Firebase UID / email)
        receivedBy: { type: String, trim: true },
        notes: { type: String, trim: true, maxlength: 1000 }
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

paymentSchema.index({ invoiceId: 1, createdAt: -1 });
paymentSchema.index({ patientId: 1, createdAt: -1 });

module.exports = model('Payment', paymentSchema);

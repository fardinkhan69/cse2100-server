const { Schema, model } = require('mongoose');

const INVOICE_STATUSES = [
    'draft',
    'issued',
    'paid',
    'partially_paid',
    'overdue',
    'cancelled',
    'refunded'
];

const PAYMENT_METHODS = ['cash', 'card', 'upi', 'insurance', 'online', 'other'];

const invoiceItemSchema = new Schema(
    {
        serviceId: { type: Schema.Types.ObjectId, ref: 'ServiceCatalog' },
        serviceName: { type: String, required: true, trim: true },
        quantity: { type: Number, required: true, min: 1, default: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        discount: { type: Number, min: 0, default: 0 }, // absolute amount on the line
        total: { type: Number, min: 0, default: 0 }
    },
    { _id: false }
);

const invoiceSchema = new Schema(
    {
        invoiceNumber: {
            type: String,
            unique: true,
            index: true
        },
        patientId: { type: Schema.Types.ObjectId, ref: 'Patient', index: true },
        patientName: { type: String, trim: true },
        patientEmail: { type: String, trim: true, lowercase: true },
        patientPhone: { type: String, trim: true },
        appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
        doctorId: { type: String, trim: true, index: true },
        doctorName: { type: String, trim: true },

        items: { type: [invoiceItemSchema], default: [] },

        subtotal: { type: Number, min: 0, default: 0 },
        taxRate: { type: Number, min: 0, max: 100, default: 0 }, // percentage
        taxAmount: { type: Number, min: 0, default: 0 },
        discountTotal: { type: Number, min: 0, default: 0 },
        grandTotal: { type: Number, min: 0, default: 0 },

        status: {
            type: String,
            enum: INVOICE_STATUSES,
            default: 'draft',
            index: true
        },
        paymentMethod: {
            type: String,
            enum: PAYMENT_METHODS
        },
        paidAmount: { type: Number, min: 0, default: 0 },
        dueAmount: { type: Number, default: 0 },
        dueDate: { type: Date },
        paidAt: { type: Date },
        notes: { type: String, trim: true, maxlength: 2000 }
    },
    { timestamps: true }
);

/**
 * Recompute all monetary totals from the current items / taxRate / paidAmount.
 * Line total = quantity * unitPrice - discount.
 */
invoiceSchema.methods.computeTotals = function computeTotals() {
    let subtotal = 0;
    let discountTotal = 0;

    this.items = (this.items || []).map((item) => {
        const lineGross = (item.quantity || 0) * (item.unitPrice || 0);
        const lineDiscount = item.discount || 0;
        const lineTotal = Math.max(lineGross - lineDiscount, 0);
        subtotal += lineGross;
        discountTotal += lineDiscount;
        return { ...(item.toObject ? item.toObject() : item), total: lineTotal };
    });

    const taxableBase = Math.max(subtotal - discountTotal, 0);
    const taxAmount = Number(((taxableBase * (this.taxRate || 0)) / 100).toFixed(2));
    const grandTotal = Number((taxableBase + taxAmount).toFixed(2));

    this.subtotal = Number(subtotal.toFixed(2));
    this.discountTotal = Number(discountTotal.toFixed(2));
    this.taxAmount = taxAmount;
    this.grandTotal = grandTotal;
    this.dueAmount = Number((grandTotal - (this.paidAmount || 0)).toFixed(2));
    return this;
};

/**
 * Derive payment status from paid vs grand total.
 * Does not override terminal statuses (cancelled / refunded / draft).
 */
invoiceSchema.methods.syncPaymentStatus = function syncPaymentStatus() {
    if (['cancelled', 'refunded', 'draft'].includes(this.status)) return this;

    const paid = this.paidAmount || 0;
    if (paid <= 0) {
        // keep 'issued' / 'overdue' as-is when nothing paid
        if (this.status === 'paid' || this.status === 'partially_paid') {
            this.status = 'issued';
        }
    } else if (paid >= this.grandTotal) {
        this.status = 'paid';
        this.paidAt = this.paidAt || new Date();
    } else {
        this.status = 'partially_paid';
    }
    return this;
};

/**
 * Generate the next invoice number for today: INV-YYYYMMDD-XXXX
 */
invoiceSchema.statics.generateInvoiceNumber = async function generateInvoiceNumber() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const datePart = `${y}${m}${d}`;
    const prefix = `INV-${datePart}-`;

    const last = await this.findOne({ invoiceNumber: { $regex: `^${prefix}` } })
        .sort({ invoiceNumber: -1 })
        .select('invoiceNumber');

    let seq = 1;
    if (last?.invoiceNumber) {
        const lastSeq = parseInt(last.invoiceNumber.slice(prefix.length), 10);
        if (!Number.isNaN(lastSeq)) seq = lastSeq + 1;
    }
    return `${prefix}${String(seq).padStart(4, '0')}`;
};

module.exports = model('Invoice', invoiceSchema);
module.exports.INVOICE_STATUSES = INVOICE_STATUSES;
module.exports.PAYMENT_METHODS = PAYMENT_METHODS;

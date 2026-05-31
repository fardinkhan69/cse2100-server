const Invoice = require('../models/InvoiceModel');
const { sendSuccess, sendError } = require('../utils/response');
const { streamInvoicePdf } = require('../utils/pdfGenerator');
const notifications = require('../services/notificationService');

// POST /invoices
const createInvoice = async (req, res) => {
    try {
        const invoice = new Invoice(req.body);
        invoice.invoiceNumber = await Invoice.generateInvoiceNumber();
        invoice.computeTotals();
        await invoice.save();

        // Notify patient if an issued invoice has an outstanding balance
        if (invoice.status === 'issued' && invoice.dueAmount > 0) {
            notifications.onPaymentDue(invoice);
        }

        return sendSuccess(res, invoice, {
            statusCode: 201,
            message: 'Invoice created successfully'
        });
    } catch (err) {
        if (err.code === 11000) {
            // Extremely rare invoice-number race; retry once with a fresh number
            try {
                const invoice = new Invoice(req.body);
                invoice.invoiceNumber = await Invoice.generateInvoiceNumber();
                invoice.computeTotals();
                await invoice.save();
                return sendSuccess(res, invoice, {
                    statusCode: 201,
                    message: 'Invoice created successfully'
                });
            } catch (retryErr) {
                return sendError(res, retryErr.message);
            }
        }
        return sendError(res, err.message);
    }
};

// GET /invoices/:id
const getInvoiceById = async (req, res) => {
    try {
        const invoice = await Invoice.findById(req.params.id);
        if (!invoice) {
            return sendError(res, 'Invoice not found', { statusCode: 404 });
        }
        return sendSuccess(res, invoice);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /invoices?patientId=&status=&startDate=&endDate=&page=&limit=
const listInvoices = async (req, res) => {
    try {
        const { patientId, status, doctorId, startDate, endDate, page, limit } = req.query;
        const filter = {};
        if (patientId) filter.patientId = patientId;
        if (status) filter.status = status;
        if (doctorId) filter.doctorId = doctorId;
        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) filter.createdAt.$gte = new Date(startDate);
            if (endDate) filter.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        const [invoices, total] = await Promise.all([
            Invoice.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Invoice.countDocuments(filter)
        ]);

        return sendSuccess(res, invoices, {
            meta: {
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PUT /invoices/:id
const updateInvoice = async (req, res) => {
    try {
        const invoice = await Invoice.findById(req.params.id);
        if (!invoice) {
            return sendError(res, 'Invoice not found', { statusCode: 404 });
        }
        if (['paid', 'refunded', 'cancelled'].includes(invoice.status)) {
            return sendError(res, `Cannot edit an invoice in '${invoice.status}' status`, {
                statusCode: 400
            });
        }

        Object.assign(invoice, req.body);
        invoice.computeTotals();
        invoice.syncPaymentStatus();
        await invoice.save();

        return sendSuccess(res, invoice, { message: 'Invoice updated successfully' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PATCH /invoices/:id/status
const updateInvoiceStatus = async (req, res) => {
    try {
        const { status, paymentMethod, paidAmount } = req.body;
        const invoice = await Invoice.findById(req.params.id);
        if (!invoice) {
            return sendError(res, 'Invoice not found', { statusCode: 404 });
        }

        if (paymentMethod) invoice.paymentMethod = paymentMethod;
        if (typeof paidAmount === 'number') {
            invoice.paidAmount = paidAmount;
            invoice.dueAmount = Number((invoice.grandTotal - paidAmount).toFixed(2));
        }

        invoice.status = status;
        if (status === 'paid') {
            invoice.paidAmount = invoice.grandTotal;
            invoice.dueAmount = 0;
            invoice.paidAt = invoice.paidAt || new Date();
        }
        await invoice.save();

        return sendSuccess(res, invoice, { message: `Invoice status updated to '${status}'` });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /invoices/:id/pdf
const getInvoicePdf = async (req, res) => {
    try {
        const invoice = await Invoice.findById(req.params.id);
        if (!invoice) {
            return sendError(res, 'Invoice not found', { statusCode: 404 });
        }
        return streamInvoicePdf(invoice, res);
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    createInvoice,
    getInvoiceById,
    listInvoices,
    updateInvoice,
    updateInvoiceStatus,
    getInvoicePdf
};

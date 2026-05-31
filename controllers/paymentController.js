const Payment = require('../models/PaymentModel');
const Invoice = require('../models/InvoiceModel');
const mongoose = require('mongoose');
const { sendSuccess, sendError } = require('../utils/response');

// POST /payments
// Records a payment and auto-updates the invoice's paidAmount / dueAmount / status.
const createPayment = async (req, res) => {
    try {
        const { invoiceId, amount, paymentMethod, transactionId, notes } = req.body;

        const invoice = await Invoice.findById(invoiceId);
        if (!invoice) {
            return sendError(res, 'Invoice not found', { statusCode: 404 });
        }
        if (['cancelled', 'refunded'].includes(invoice.status)) {
            return sendError(res, `Cannot record a payment for a '${invoice.status}' invoice`, {
                statusCode: 400
            });
        }

        const newPaid = Number((invoice.paidAmount + amount).toFixed(2));
        if (newPaid > invoice.grandTotal + 0.001) {
            return sendError(
                res,
                `Payment of ${amount} exceeds the outstanding due amount of ${invoice.dueAmount}`,
                { statusCode: 400 }
            );
        }

        const receivedBy = req.body.receivedBy || req.decoded?.email;

        const payment = await Payment.create({
            invoiceId,
            patientId: req.body.patientId || invoice.patientId,
            amount,
            paymentMethod,
            transactionId,
            receivedBy,
            notes
        });

        // Update the invoice
        invoice.paidAmount = newPaid;
        invoice.paymentMethod = paymentMethod;
        invoice.computeTotals(); // refresh dueAmount based on new paidAmount
        invoice.syncPaymentStatus();
        await invoice.save();

        return sendSuccess(
            res,
            { payment, invoice },
            { statusCode: 201, message: 'Payment recorded successfully' }
        );
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /payments?invoiceId=&patientId=&startDate=&endDate=
const listPayments = async (req, res) => {
    try {
        const { invoiceId, patientId, startDate, endDate, page, limit } = req.query;
        const filter = {};
        if (invoiceId) filter.invoiceId = invoiceId;
        if (patientId) filter.patientId = patientId;
        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) filter.createdAt.$gte = new Date(startDate);
            if (endDate) filter.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;

        // Aggregation $match does not auto-cast string ids to ObjectId (find() does),
        // so build a separately-casted match for the totals pipeline.
        const aggMatch = {};
        if (invoiceId) aggMatch.invoiceId = new mongoose.Types.ObjectId(invoiceId);
        if (patientId) aggMatch.patientId = new mongoose.Types.ObjectId(patientId);
        if (filter.createdAt) aggMatch.createdAt = filter.createdAt;

        const [payments, total, totals] = await Promise.all([
            Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Payment.countDocuments(filter),
            Payment.aggregate([
                { $match: aggMatch },
                { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
            ])
        ]);

        return sendSuccess(res, payments, {
            meta: {
                totalAmount: totals[0]?.totalAmount || 0,
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = { createPayment, listPayments };

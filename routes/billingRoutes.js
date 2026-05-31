const express = require('express');
const router = express.Router();

const {
    createInvoice,
    getInvoiceById,
    listInvoices,
    updateInvoice,
    updateInvoiceStatus,
    getInvoicePdf
} = require('../controllers/invoiceController');
const { createPayment, listPayments } = require('../controllers/paymentController');
const { getBillingStats, getRevenueChart } = require('../controllers/billingStatsController');

const verifyToken = require('../middlewares/verifytoken.middleware');
const verifyAdmin = require('../middlewares/verifyAdmin.middleware');
const validate = require('../middlewares/validate.middleware');
const { idParamSchema } = require('../validators/common');
const {
    createInvoiceSchema,
    updateInvoiceSchema,
    invoiceStatusSchema,
    listInvoicesQuerySchema,
    createPaymentSchema,
    listPaymentsQuerySchema,
    billingStatsQuerySchema,
    revenueChartQuerySchema
} = require('../validators/billingValidator');

// Everything in this router requires authentication
router.use(['/invoices', '/payments', '/billing'], verifyToken);

// ---- Billing statistics (admin only) ----
router.get('/billing/stats', verifyAdmin, validate(billingStatsQuerySchema, 'query'), getBillingStats);
router.get(
    '/billing/revenue-chart',
    verifyAdmin,
    validate(revenueChartQuerySchema, 'query'),
    getRevenueChart
);

// ---- Invoices ----
// Admins & doctors can create / edit invoices (both map to a registered doctor here)
router.post('/invoices', verifyAdmin, validate(createInvoiceSchema), createInvoice);
router.get('/invoices', validate(listInvoicesQuerySchema, 'query'), listInvoices);
router.get('/invoices/:id/pdf', validate(idParamSchema, 'params'), getInvoicePdf);
router.get('/invoices/:id', validate(idParamSchema, 'params'), getInvoiceById);
router.put(
    '/invoices/:id',
    verifyAdmin,
    validate(idParamSchema, 'params'),
    validate(updateInvoiceSchema),
    updateInvoice
);
router.patch(
    '/invoices/:id/status',
    verifyAdmin,
    validate(idParamSchema, 'params'),
    validate(invoiceStatusSchema),
    updateInvoiceStatus
);

// ---- Payments ----
router.post('/payments', verifyAdmin, validate(createPaymentSchema), createPayment);
router.get('/payments', validate(listPaymentsQuerySchema, 'query'), listPayments);

module.exports = router;

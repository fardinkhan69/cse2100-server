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
const checkPermission = require('../middlewares/checkPermission.middleware');
const checkRole = require('../middlewares/checkRole.middleware');
const auditLog = require('../middlewares/auditLog.middleware');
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

// Everything in this router requires authentication; writes are audited per-resource
router.use('/invoices', verifyToken, auditLog('invoice'));
router.use('/payments', verifyToken, auditLog('payment'));
router.use('/billing', verifyToken);

// ---- Billing statistics (admin only) ----
router.get('/billing/stats', checkRole(['admin']), validate(billingStatsQuerySchema, 'query'), getBillingStats);
router.get(
    '/billing/revenue-chart',
    checkRole(['admin']),
    validate(revenueChartQuerySchema, 'query'),
    getRevenueChart
);

// ---- Invoices ----
// manage_billing => admins, doctors, receptionists; view_billing for reads
router.post('/invoices', checkPermission('manage_billing'), validate(createInvoiceSchema), createInvoice);
router.get('/invoices', checkPermission('view_billing'), validate(listInvoicesQuerySchema, 'query'), listInvoices);
router.get('/invoices/:id/pdf', checkPermission('view_billing'), validate(idParamSchema, 'params'), getInvoicePdf);
router.get('/invoices/:id', checkPermission('view_billing'), validate(idParamSchema, 'params'), getInvoiceById);
router.put(
    '/invoices/:id',
    checkPermission('manage_billing'),
    validate(idParamSchema, 'params'),
    validate(updateInvoiceSchema),
    updateInvoice
);
router.patch(
    '/invoices/:id/status',
    checkPermission('manage_billing'),
    validate(idParamSchema, 'params'),
    validate(invoiceStatusSchema),
    updateInvoiceStatus
);

// ---- Payments ----
router.post('/payments', checkPermission('manage_billing'), validate(createPaymentSchema), createPayment);
router.get('/payments', checkPermission('view_billing'), validate(listPaymentsQuerySchema, 'query'), listPayments);

module.exports = router;

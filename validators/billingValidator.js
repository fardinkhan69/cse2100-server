const Joi = require('joi');
const { objectId, pagination } = require('./common');
const { SERVICE_CATEGORIES } = require('../models/ServiceCatalogModel');
const { INVOICE_STATUSES, PAYMENT_METHODS } = require('../models/InvoiceModel');

// ---- Service Catalog ----
const createServiceSchema = Joi.object({
    name: Joi.string().trim().min(2).max(200).required(),
    category: Joi.string().valid(...SERVICE_CATEGORIES),
    price: Joi.number().min(0).required(),
    description: Joi.string().allow('').max(1000),
    duration: Joi.number().min(0),
    isActive: Joi.boolean()
});

const updateServiceSchema = Joi.object({
    name: Joi.string().trim().min(2).max(200),
    category: Joi.string().valid(...SERVICE_CATEGORIES),
    price: Joi.number().min(0),
    description: Joi.string().allow('').max(1000),
    duration: Joi.number().min(0),
    isActive: Joi.boolean()
}).min(1);

const servicesQuerySchema = Joi.object({
    category: Joi.string().valid(...SERVICE_CATEGORIES),
    isActive: Joi.boolean(),
    search: Joi.string().trim().allow(''),
    page: pagination.page,
    limit: pagination.limit
});

// ---- Invoices ----
const invoiceItemSchema = Joi.object({
    serviceId: objectId(),
    serviceName: Joi.string().trim().required(),
    quantity: Joi.number().integer().min(1).default(1),
    unitPrice: Joi.number().min(0).required(),
    discount: Joi.number().min(0).default(0)
});

const createInvoiceSchema = Joi.object({
    patientId: objectId(),
    patientName: Joi.string().trim().allow(''),
    patientEmail: Joi.string().email().allow(''),
    patientPhone: Joi.string().trim().allow(''),
    appointmentId: objectId(),
    doctorId: Joi.string().trim().allow(''),
    doctorName: Joi.string().trim().allow(''),
    items: Joi.array().items(invoiceItemSchema).min(1).required(),
    taxRate: Joi.number().min(0).max(100).default(0),
    status: Joi.string().valid('draft', 'issued').default('draft'),
    paymentMethod: Joi.string().valid(...PAYMENT_METHODS),
    dueDate: Joi.date().iso(),
    notes: Joi.string().allow('').max(2000)
});

const updateInvoiceSchema = Joi.object({
    patientName: Joi.string().trim().allow(''),
    patientEmail: Joi.string().email().allow(''),
    patientPhone: Joi.string().trim().allow(''),
    appointmentId: objectId(),
    doctorId: Joi.string().trim().allow(''),
    doctorName: Joi.string().trim().allow(''),
    items: Joi.array().items(invoiceItemSchema).min(1),
    taxRate: Joi.number().min(0).max(100),
    paymentMethod: Joi.string().valid(...PAYMENT_METHODS),
    dueDate: Joi.date().iso(),
    notes: Joi.string().allow('').max(2000)
}).min(1);

const invoiceStatusSchema = Joi.object({
    status: Joi.string().valid(...INVOICE_STATUSES).required(),
    paymentMethod: Joi.string().valid(...PAYMENT_METHODS),
    paidAmount: Joi.number().min(0)
}).min(1);

const listInvoicesQuerySchema = Joi.object({
    patientId: objectId(),
    status: Joi.string().valid(...INVOICE_STATUSES),
    doctorId: Joi.string().trim(),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')),
    page: pagination.page,
    limit: pagination.limit
});

// ---- Payments ----
const createPaymentSchema = Joi.object({
    invoiceId: objectId().required(),
    patientId: objectId(),
    amount: Joi.number().greater(0).required(),
    paymentMethod: Joi.string().valid(...PAYMENT_METHODS).required(),
    transactionId: Joi.string().trim().allow(''),
    receivedBy: Joi.string().trim().allow(''),
    notes: Joi.string().allow('').max(1000)
});

const listPaymentsQuerySchema = Joi.object({
    invoiceId: objectId(),
    patientId: objectId(),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')),
    page: pagination.page,
    limit: pagination.limit
});

// ---- Billing stats ----
const billingStatsQuerySchema = Joi.object({
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate'))
});

const revenueChartQuerySchema = Joi.object({
    period: Joi.string().valid('daily', 'weekly', 'monthly').default('daily'),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate'))
});

module.exports = {
    createServiceSchema,
    updateServiceSchema,
    servicesQuerySchema,
    createInvoiceSchema,
    updateInvoiceSchema,
    invoiceStatusSchema,
    listInvoicesQuerySchema,
    createPaymentSchema,
    listPaymentsQuerySchema,
    billingStatsQuerySchema,
    revenueChartQuerySchema
};

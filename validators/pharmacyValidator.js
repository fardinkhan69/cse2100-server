const Joi = require('joi');
const { objectId, pagination } = require('./common');
const { MEDICINE_CATEGORIES, MEDICINE_UNITS } = require('../models/MedicineModel');

// ---- Medicines ----
const createMedicineSchema = Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    genericName: Joi.string().trim().allow('').max(200),
    category: Joi.string().valid(...MEDICINE_CATEGORIES),
    manufacturer: Joi.string().trim().allow(''),
    batchNumber: Joi.string().trim().allow(''),
    expiryDate: Joi.date().iso(),
    quantity: Joi.number().min(0),
    minStockLevel: Joi.number().min(0),
    unitPrice: Joi.number().min(0),
    costPrice: Joi.number().min(0),
    unit: Joi.string().valid(...MEDICINE_UNITS),
    location: Joi.string().trim().allow(''),
    isActive: Joi.boolean()
});

const updateMedicineSchema = createMedicineSchema
    .fork(Object.keys(createMedicineSchema.describe().keys), (s) => s.optional())
    .min(1);

const listMedicinesQuerySchema = Joi.object({
    search: Joi.string().trim().allow(''),
    category: Joi.string().valid(...MEDICINE_CATEGORIES),
    lowStock: Joi.boolean(),
    expiringSoon: Joi.boolean(),
    isActive: Joi.boolean(),
    page: pagination.page,
    limit: pagination.limit
});

const expiringQuerySchema = Joi.object({
    days: Joi.number().integer().min(1).max(3650).default(30)
});

// ---- Inventory ----
const stockInSchema = Joi.object({
    medicineId: objectId().required(),
    quantity: Joi.number().integer().greater(0).required(),
    unitPrice: Joi.number().min(0),
    type: Joi.string().valid('purchase', 'return').default('purchase'),
    referenceId: Joi.string().trim().allow(''),
    notes: Joi.string().trim().allow('').max(1000),
    performedBy: Joi.string().trim().allow('')
});

const dispenseSchema = Joi.object({
    medicineId: objectId().required(),
    quantity: Joi.number().integer().greater(0).required(),
    referenceId: Joi.string().trim().allow(''), // prescriptionId
    notes: Joi.string().trim().allow('').max(1000),
    performedBy: Joi.string().trim().allow('')
});

const transactionsQuerySchema = Joi.object({
    medicineId: objectId(),
    type: Joi.string().valid('purchase', 'sale', 'adjustment', 'expired', 'return'),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')),
    page: pagination.page,
    limit: pagination.limit
});

// ---- Suppliers ----
const createSupplierSchema = Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    email: Joi.string().email().allow(''),
    phone: Joi.string().trim().max(20).allow(''),
    address: Joi.string().trim().allow('').max(500),
    contactPerson: Joi.string().trim().allow('').max(100),
    isActive: Joi.boolean()
});

const updateSupplierSchema = createSupplierSchema
    .fork(Object.keys(createSupplierSchema.describe().keys), (s) => s.optional())
    .min(1);

const listSuppliersQuerySchema = Joi.object({
    search: Joi.string().trim().allow(''),
    isActive: Joi.boolean(),
    page: pagination.page,
    limit: pagination.limit
});

module.exports = {
    createMedicineSchema,
    updateMedicineSchema,
    listMedicinesQuerySchema,
    expiringQuerySchema,
    stockInSchema,
    dispenseSchema,
    transactionsQuerySchema,
    createSupplierSchema,
    updateSupplierSchema,
    listSuppliersQuerySchema
};

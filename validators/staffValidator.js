const Joi = require('joi');
const { pagination } = require('./common');
const { ROLES, PERMISSIONS } = require('../utils/permissions');
const { AUDIT_ACTIONS } = require('../models/AuditLogModel');

const scheduleSchema = Joi.object({
    workingDays: Joi.array().items(
        Joi.string().valid('Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat')
    ),
    startTime: Joi.string().pattern(/^\d{2}:\d{2}$/).message('startTime must be HH:MM'),
    endTime: Joi.string().pattern(/^\d{2}:\d{2}$/).message('endTime must be HH:MM')
});

const createStaffSchema = Joi.object({
    firebaseUid: Joi.string().trim().allow(''),
    email: Joi.string().email().required(),
    name: Joi.string().trim().min(2).max(100).required(),
    phone: Joi.string().trim().max(20).allow(''),
    role: Joi.string().valid(...ROLES).required(),
    department: Joi.string().trim().allow(''),
    specialization: Joi.string().trim().allow(''),
    joiningDate: Joi.date().iso(),
    isActive: Joi.boolean(),
    permissions: Joi.array().items(Joi.string().valid(...PERMISSIONS)),
    schedule: scheduleSchema
});

const updateStaffSchema = Joi.object({
    firebaseUid: Joi.string().trim().allow(''),
    name: Joi.string().trim().min(2).max(100),
    phone: Joi.string().trim().max(20).allow(''),
    role: Joi.string().valid(...ROLES),
    department: Joi.string().trim().allow(''),
    specialization: Joi.string().trim().allow(''),
    joiningDate: Joi.date().iso(),
    isActive: Joi.boolean(),
    permissions: Joi.array().items(Joi.string().valid(...PERMISSIONS)),
    schedule: scheduleSchema
}).min(1);

const updatePermissionsSchema = Joi.object({
    permissions: Joi.array().items(Joi.string().valid(...PERMISSIONS)).required()
});

const listStaffQuerySchema = Joi.object({
    role: Joi.string().valid(...ROLES),
    department: Joi.string().trim(),
    isActive: Joi.boolean(),
    search: Joi.string().trim().allow(''),
    page: pagination.page,
    limit: pagination.limit
});

const roleParamSchema = Joi.object({
    role: Joi.string().valid(...ROLES).required()
});

const auditLogsQuerySchema = Joi.object({
    userId: Joi.string().trim(),
    action: Joi.string().valid(...AUDIT_ACTIONS),
    resource: Joi.string().trim(),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')),
    page: pagination.page,
    limit: pagination.limit
});

module.exports = {
    createStaffSchema,
    updateStaffSchema,
    updatePermissionsSchema,
    listStaffQuerySchema,
    roleParamSchema,
    auditLogsQuerySchema
};

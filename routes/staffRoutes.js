const express = require('express');
const router = express.Router();

const {
    createStaff,
    listStaff,
    getStaffById,
    updateStaff,
    updatePermissions,
    deactivateStaff,
    getStaffByRole
} = require('../controllers/staffController');
const { listAuditLogs } = require('../controllers/auditLogController');

const verifyToken = require('../middlewares/verifytoken.middleware');
const checkPermission = require('../middlewares/checkPermission.middleware');
const checkRole = require('../middlewares/checkRole.middleware');
const auditLog = require('../middlewares/auditLog.middleware');
const validate = require('../middlewares/validate.middleware');
const { idParamSchema } = require('../validators/common');
const {
    createStaffSchema,
    updateStaffSchema,
    updatePermissionsSchema,
    listStaffQuerySchema,
    roleParamSchema,
    auditLogsQuerySchema
} = require('../validators/staffValidator');

// All staff routes require auth; writes are audited; management requires manage_staff
router.use('/staff', verifyToken, auditLog('staff'));

router.post('/staff', checkPermission('manage_staff'), validate(createStaffSchema), createStaff);
router.get('/staff', checkPermission('manage_staff'), validate(listStaffQuerySchema, 'query'), listStaff);
router.get(
    '/staff/role/:role',
    checkPermission('manage_staff'),
    validate(roleParamSchema, 'params'),
    getStaffByRole
);
router.get(
    '/staff/:id',
    checkPermission('manage_staff'),
    validate(idParamSchema, 'params'),
    getStaffById
);
router.put(
    '/staff/:id',
    checkPermission('manage_staff'),
    validate(idParamSchema, 'params'),
    validate(updateStaffSchema),
    updateStaff
);
router.patch(
    '/staff/:id/permissions',
    checkPermission('manage_staff'),
    validate(idParamSchema, 'params'),
    validate(updatePermissionsSchema),
    updatePermissions
);
router.patch(
    '/staff/:id/deactivate',
    checkPermission('manage_staff'),
    validate(idParamSchema, 'params'),
    deactivateStaff
);

// ---- Audit logs (admin only) ----
router.get(
    '/audit-logs',
    verifyToken,
    checkRole(['admin']),
    validate(auditLogsQuerySchema, 'query'),
    listAuditLogs
);

module.exports = router;

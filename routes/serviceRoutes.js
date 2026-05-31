const express = require('express');
const router = express.Router();

const {
    createService,
    listServices,
    getServiceById,
    updateService,
    deleteService
} = require('../controllers/serviceController');

const verifyToken = require('../middlewares/verifytoken.middleware');
const checkPermission = require('../middlewares/checkPermission.middleware');
const checkRole = require('../middlewares/checkRole.middleware');
const auditLog = require('../middlewares/auditLog.middleware');
const validate = require('../middlewares/validate.middleware');
const { idParamSchema } = require('../validators/common');
const {
    createServiceSchema,
    updateServiceSchema,
    servicesQuerySchema
} = require('../validators/billingValidator');

// All service routes require authentication; writes are audited
router.use('/services', verifyToken, auditLog('service'));

router.get('/services', checkPermission('view_billing'), validate(servicesQuerySchema, 'query'), listServices);
router.get('/services/:id', checkPermission('view_billing'), validate(idParamSchema, 'params'), getServiceById);

// Create/update require manage_billing; delete is admin-only
router.post('/services', checkPermission('manage_billing'), validate(createServiceSchema), createService);
router.put(
    '/services/:id',
    checkPermission('manage_billing'),
    validate(idParamSchema, 'params'),
    validate(updateServiceSchema),
    updateService
);
router.delete('/services/:id', checkRole(['admin']), validate(idParamSchema, 'params'), deleteService);

module.exports = router;

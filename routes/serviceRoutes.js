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
const verifyAdmin = require('../middlewares/verifyAdmin.middleware');
const validate = require('../middlewares/validate.middleware');
const { idParamSchema } = require('../validators/common');
const {
    createServiceSchema,
    updateServiceSchema,
    servicesQuerySchema
} = require('../validators/billingValidator');

// All service routes require authentication
router.use('/services', verifyToken);

router.get('/services', validate(servicesQuerySchema, 'query'), listServices);
router.get('/services/:id', validate(idParamSchema, 'params'), getServiceById);

// Mutations restricted to admins (registered doctors)
router.post('/services', verifyAdmin, validate(createServiceSchema), createService);
router.put(
    '/services/:id',
    verifyAdmin,
    validate(idParamSchema, 'params'),
    validate(updateServiceSchema),
    updateService
);
router.delete('/services/:id', verifyAdmin, validate(idParamSchema, 'params'), deleteService);

module.exports = router;

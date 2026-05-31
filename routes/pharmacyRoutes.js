const express = require('express');
const router = express.Router();

const {
    createMedicine,
    listMedicines,
    getLowStock,
    getExpiring,
    getMedicineById,
    updateMedicine,
    deleteMedicine
} = require('../controllers/medicineController');
const {
    stockIn,
    dispense,
    getTransactions,
    getStats
} = require('../controllers/inventoryController');
const {
    createSupplier,
    listSuppliers,
    getSupplierById,
    updateSupplier,
    deleteSupplier
} = require('../controllers/supplierController');

const verifyToken = require('../middlewares/verifytoken.middleware');
const checkPermission = require('../middlewares/checkPermission.middleware');
const auditLog = require('../middlewares/auditLog.middleware');
const validate = require('../middlewares/validate.middleware');
const { idParamSchema } = require('../validators/common');
const {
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
} = require('../validators/pharmacyValidator');

// Auth + audit for each resource group
router.use('/medicines', verifyToken, auditLog('medicine'));
router.use('/inventory', verifyToken, auditLog('inventory'));
router.use('/suppliers', verifyToken, auditLog('supplier'));

// ---- Medicines (specific routes before /:id) ----
router.get('/medicines/low-stock', checkPermission('view_inventory'), getLowStock);
router.get(
    '/medicines/expiring',
    checkPermission('view_inventory'),
    validate(expiringQuerySchema, 'query'),
    getExpiring
);
router.get(
    '/medicines',
    checkPermission('view_inventory'),
    validate(listMedicinesQuerySchema, 'query'),
    listMedicines
);
router.post('/medicines', checkPermission('manage_inventory'), validate(createMedicineSchema), createMedicine);
router.get('/medicines/:id', checkPermission('view_inventory'), validate(idParamSchema, 'params'), getMedicineById);
router.put(
    '/medicines/:id',
    checkPermission('manage_inventory'),
    validate(idParamSchema, 'params'),
    validate(updateMedicineSchema),
    updateMedicine
);
router.delete(
    '/medicines/:id',
    checkPermission('manage_inventory'),
    validate(idParamSchema, 'params'),
    deleteMedicine
);

// ---- Inventory ----
router.post('/inventory/stock-in', checkPermission('manage_inventory'), validate(stockInSchema), stockIn);
router.post('/inventory/dispense', checkPermission('manage_inventory'), validate(dispenseSchema), dispense);
router.get(
    '/inventory/transactions',
    checkPermission('view_inventory'),
    validate(transactionsQuerySchema, 'query'),
    getTransactions
);
router.get('/inventory/stats', checkPermission('view_inventory'), getStats);

// ---- Suppliers ----
router.get(
    '/suppliers',
    checkPermission('view_inventory'),
    validate(listSuppliersQuerySchema, 'query'),
    listSuppliers
);
router.post('/suppliers', checkPermission('manage_inventory'), validate(createSupplierSchema), createSupplier);
router.get('/suppliers/:id', checkPermission('view_inventory'), validate(idParamSchema, 'params'), getSupplierById);
router.put(
    '/suppliers/:id',
    checkPermission('manage_inventory'),
    validate(idParamSchema, 'params'),
    validate(updateSupplierSchema),
    updateSupplier
);
router.delete(
    '/suppliers/:id',
    checkPermission('manage_inventory'),
    validate(idParamSchema, 'params'),
    deleteSupplier
);

module.exports = router;

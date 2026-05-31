const express = require('express');
const router = express.Router();

const verifyToken = require('../middlewares/verifytoken.middleware');
const checkPermission = require('../middlewares/checkPermission.middleware');
const auditLog = require('../middlewares/auditLog.middleware');
const validate = require('../middlewares/validate.middleware');

const {
    createPatient,
    getPatientById,
    listPatients,
    updatePatient,
    deletePatient,
    getPatientTimeline
} = require('../controllers/patientController');
const {
    createVital,
    getVitalsHistory,
    getLatestVitals
} = require('../controllers/vitalController');
const {
    createMedicalRecord,
    getMedicalRecords
} = require('../controllers/medicalRecordController');

const {
    createPatientSchema,
    updatePatientSchema,
    listPatientsQuerySchema,
    createVitalSchema,
    vitalsQuerySchema,
    createMedicalRecordSchema,
    medicalRecordsQuerySchema,
    timelineQuerySchema
} = require('../validators/patientValidator');
const { idParamSchema } = require('../validators/common');

const canView = checkPermission('view_patients');
const canManage = checkPermission('manage_patients');

// All patient routes require authentication; writes are audited
router.use('/patients', verifyToken, auditLog('patient'));

// ---- Patient CRUD & search ----
router.post('/patients', canManage, validate(createPatientSchema), createPatient);
router.get('/patients', canView, validate(listPatientsQuerySchema, 'query'), listPatients);

// ---- Vitals (declared before /patients/:id so static segments are unambiguous) ----
router.post(
    '/patients/:id/vitals',
    canManage,
    validate(idParamSchema, 'params'),
    validate(createVitalSchema),
    createVital
);
router.get(
    '/patients/:id/vitals/latest',
    canView,
    validate(idParamSchema, 'params'),
    getLatestVitals
);
router.get(
    '/patients/:id/vitals',
    canView,
    validate(idParamSchema, 'params'),
    validate(vitalsQuerySchema, 'query'),
    getVitalsHistory
);

// ---- Medical records ----
router.post(
    '/patients/:id/medical-records',
    canManage,
    validate(idParamSchema, 'params'),
    validate(createMedicalRecordSchema),
    createMedicalRecord
);
router.get(
    '/patients/:id/medical-records',
    canView,
    validate(idParamSchema, 'params'),
    validate(medicalRecordsQuerySchema, 'query'),
    getMedicalRecords
);

// ---- Timeline ----
router.get(
    '/patients/:id/timeline',
    canView,
    validate(idParamSchema, 'params'),
    validate(timelineQuerySchema, 'query'),
    getPatientTimeline
);

// ---- Single patient by id (generic, last) ----
router.get('/patients/:id', canView, validate(idParamSchema, 'params'), getPatientById);
router.put(
    '/patients/:id',
    canManage,
    validate(idParamSchema, 'params'),
    validate(updatePatientSchema),
    updatePatient
);
router.delete('/patients/:id', canManage, validate(idParamSchema, 'params'), deletePatient);

module.exports = router;

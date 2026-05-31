const express = require('express');
const router = express.Router();

const verifyToken = require('../middlewares/verifytoken.middleware');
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

// All patient routes require authentication
router.use('/patients', verifyToken);

// ---- Patient CRUD & search ----
router.post('/patients', validate(createPatientSchema), createPatient);
router.get('/patients', validate(listPatientsQuerySchema, 'query'), listPatients);

// ---- Vitals (declared before /patients/:id so static segments are unambiguous) ----
router.post(
    '/patients/:id/vitals',
    validate(idParamSchema, 'params'),
    validate(createVitalSchema),
    createVital
);
router.get(
    '/patients/:id/vitals/latest',
    validate(idParamSchema, 'params'),
    getLatestVitals
);
router.get(
    '/patients/:id/vitals',
    validate(idParamSchema, 'params'),
    validate(vitalsQuerySchema, 'query'),
    getVitalsHistory
);

// ---- Medical records ----
router.post(
    '/patients/:id/medical-records',
    validate(idParamSchema, 'params'),
    validate(createMedicalRecordSchema),
    createMedicalRecord
);
router.get(
    '/patients/:id/medical-records',
    validate(idParamSchema, 'params'),
    validate(medicalRecordsQuerySchema, 'query'),
    getMedicalRecords
);

// ---- Timeline ----
router.get(
    '/patients/:id/timeline',
    validate(idParamSchema, 'params'),
    validate(timelineQuerySchema, 'query'),
    getPatientTimeline
);

// ---- Single patient by id (generic, last) ----
router.get('/patients/:id', validate(idParamSchema, 'params'), getPatientById);
router.put(
    '/patients/:id',
    validate(idParamSchema, 'params'),
    validate(updatePatientSchema),
    updatePatient
);
router.delete('/patients/:id', validate(idParamSchema, 'params'), deletePatient);

module.exports = router;

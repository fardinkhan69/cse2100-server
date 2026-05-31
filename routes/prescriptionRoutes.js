const express = require('express');
const router = express.Router();
const {
    createPrescription,
    getPrescriptionsByPatient,
    getPrescriptionsByDoctor,
    getPrescriptionById,
    updatePrescription,
    deletePrescription
} = require('../controllers/prescriptionController');
const verifyToken = require('../middlewares/verifytoken.middleware');
const checkPermission = require('../middlewares/checkPermission.middleware');
const auditLog = require('../middlewares/auditLog.middleware');

// All prescription routes require auth; writes are audited
router.use('/prescriptions', verifyToken, auditLog('prescription'));

const canView = checkPermission('view_prescriptions');
const canManage = checkPermission('manage_prescriptions');

// Create prescription
router.post('/prescriptions', canManage, createPrescription);

// Get prescriptions by patient ID
router.get('/prescriptions/patient/:patientId', canView, getPrescriptionsByPatient);

// Get prescriptions by doctor ID
router.get('/prescriptions/doctor/:doctorId', canView, getPrescriptionsByDoctor);

// Get single prescription by ID
router.get('/prescriptions/:id', canView, getPrescriptionById);

// Update prescription
router.put('/prescriptions/:id', canManage, updatePrescription);

// Delete prescription
router.delete('/prescriptions/:id', canManage, deletePrescription);

module.exports = router;

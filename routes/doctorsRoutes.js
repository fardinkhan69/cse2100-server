const express = require('express');
const router = express.Router();
const { createDoctor, getDoctors, getDoctorById, updateDoctor, deleteDoctor, checkAdminStatus } = require('../controllers/doctorsController');
const verifyToken = require('../middlewares/verifytoken.middleware');
const checkRole = require('../middlewares/checkRole.middleware');
const auditLog = require('../middlewares/auditLog.middleware');

// Create doctor (public registration - kept open to avoid an admin bootstrap deadlock)
router.post('/doctors', createDoctor);

// Get all doctors
router.get('/doctors', getDoctors);

// Check admin status (if user is a doctor)
router.get('/doctors/admin/:email', verifyToken, checkAdminStatus);

// Get single doctor
router.get('/doctors/:id', getDoctorById);

// Update doctor (admins & doctors); audited
router.put('/doctors/:id', verifyToken, auditLog('doctor'), checkRole(['admin', 'doctor']), updateDoctor);

// Delete doctor (admins only); audited
router.delete('/doctors/:id', verifyToken, auditLog('doctor'), checkRole(['admin']), deleteDoctor);

module.exports = router;

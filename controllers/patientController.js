const Patient = require('../models/PatientModel');
const VitalRecord = require('../models/VitalRecordModel');
const MedicalRecord = require('../models/MedicalRecordModel');
const Appointment = require('../models/AppointmentModel');
const Prescription = require('../models/PrescriptionModel');
const { sendSuccess, sendError } = require('../utils/response');

// Escape user input before using it inside a RegExp
const escapeRegex = (text = '') => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// POST /patients
const createPatient = async (req, res) => {
    try {
        const existing = await Patient.findOne({ email: req.body.email });
        if (existing) {
            return sendError(res, 'A patient with this email already exists', { statusCode: 409 });
        }

        const patient = await Patient.create(req.body);
        return sendSuccess(res, patient, {
            statusCode: 201,
            message: 'Patient profile created successfully'
        });
    } catch (err) {
        if (err.code === 11000) {
            return sendError(res, 'A patient with this email already exists', { statusCode: 409 });
        }
        return sendError(res, err.message);
    }
};

// GET /patients/:id
const getPatientById = async (req, res) => {
    try {
        const patient = await Patient.findOne({ _id: req.params.id, isDeleted: false });
        if (!patient) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }
        return sendSuccess(res, patient);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /patients?search=&page=&limit=
const listPatients = async (req, res) => {
    try {
        const { search, page, limit, includeDeleted } = req.query;

        const filter = {};
        if (!includeDeleted) filter.isDeleted = false;

        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i');
            filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
        }

        const skip = (page - 1) * limit;
        const [patients, total] = await Promise.all([
            Patient.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Patient.countDocuments(filter)
        ]);

        return sendSuccess(res, patients, {
            meta: {
                pagination: {
                    total,
                    page,
                    limit,
                    totalPages: Math.ceil(total / limit) || 0
                }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PUT /patients/:id
const updatePatient = async (req, res) => {
    try {
        // Prevent email collisions when email is being changed
        if (req.body.email) {
            const clash = await Patient.findOne({
                email: req.body.email,
                _id: { $ne: req.params.id }
            });
            if (clash) {
                return sendError(res, 'Another patient already uses this email', { statusCode: 409 });
            }
        }

        const patient = await Patient.findOneAndUpdate(
            { _id: req.params.id, isDeleted: false },
            req.body,
            { new: true, runValidators: true }
        );

        if (!patient) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }
        return sendSuccess(res, patient, { message: 'Patient profile updated successfully' });
    } catch (err) {
        if (err.code === 11000) {
            return sendError(res, 'Another patient already uses this email', { statusCode: 409 });
        }
        return sendError(res, err.message);
    }
};

// DELETE /patients/:id  (soft delete)
const deletePatient = async (req, res) => {
    try {
        const patient = await Patient.findOneAndUpdate(
            { _id: req.params.id, isDeleted: false },
            { isDeleted: true, deletedAt: new Date() },
            { new: true }
        );

        if (!patient) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }
        return sendSuccess(res, { id: patient._id }, { message: 'Patient deleted successfully' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /patients/:id/timeline
// Combines appointments + prescriptions + vitals + medical records, sorted by date desc.
const getPatientTimeline = async (req, res) => {
    try {
        const patientId = req.params.id;
        const { startDate, endDate, limit } = req.query;

        const patient = await Patient.findOne({ _id: patientId, isDeleted: false });
        if (!patient) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }

        const inRange = (date) => {
            if (!date) return false;
            const d = new Date(date);
            if (startDate && d < new Date(startDate)) return false;
            if (endDate && d > new Date(endDate)) return false;
            return true;
        };

        // Appointments & prescriptions are linked to patients by email / patientId string
        // in the existing schema, so we match on the patient's email and id.
        const [vitals, records, appointments, prescriptions] = await Promise.all([
            VitalRecord.find({ patientId }).lean(),
            MedicalRecord.find({ patientId }).lean(),
            Appointment.find({ userEmail: patient.email }).lean(),
            Prescription.find({ patientId: patient.email }).lean()
        ]);

        const events = [];

        for (const v of vitals) {
            const date = v.date || v.createdAt;
            if (!inRange(date)) continue;
            events.push({ kind: 'vital', date, id: v._id, data: v });
        }

        for (const r of records) {
            const date = r.createdAt;
            if (!inRange(date)) continue;
            events.push({ kind: 'medical_record', date, id: r._id, recordType: r.type, title: r.title, data: r });
        }

        for (const a of appointments) {
            // appointmentDate is stored as a string; fall back to createdAt
            const date = a.appointmentDate ? new Date(a.appointmentDate) : a.createdAt;
            if (!inRange(date)) continue;
            events.push({ kind: 'appointment', date, id: a._id, status: a.status, data: a });
        }

        for (const p of prescriptions) {
            const date = p.date || p.createdAt;
            if (!inRange(date)) continue;
            events.push({ kind: 'prescription', date, id: p._id, data: p });
        }

        events.sort((a, b) => new Date(b.date) - new Date(a.date));
        const limited = events.slice(0, limit);

        return sendSuccess(res, {
            patient: { _id: patient._id, name: patient.name, email: patient.email },
            count: limited.length,
            totalEvents: events.length,
            timeline: limited
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    createPatient,
    getPatientById,
    listPatients,
    updatePatient,
    deletePatient,
    getPatientTimeline
};

const VitalRecord = require('../models/VitalRecordModel');
const Patient = require('../models/PatientModel');
const { sendSuccess, sendError } = require('../utils/response');

const ensurePatient = async (id) => Patient.exists({ _id: id, isDeleted: false });

// POST /patients/:id/vitals
const createVital = async (req, res) => {
    try {
        const patientId = req.params.id;
        if (!(await ensurePatient(patientId))) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }

        const recordedBy = req.body.recordedBy || req.decoded?.email;
        const vital = await VitalRecord.create({ ...req.body, recordedBy, patientId });

        return sendSuccess(res, vital, {
            statusCode: 201,
            message: 'Vitals recorded successfully'
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /patients/:id/vitals?startDate=&endDate=&limit=
const getVitalsHistory = async (req, res) => {
    try {
        const patientId = req.params.id;
        if (!(await ensurePatient(patientId))) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }

        const { startDate, endDate, limit } = req.query;
        const filter = { patientId };
        if (startDate || endDate) {
            filter.date = {};
            if (startDate) filter.date.$gte = new Date(startDate);
            if (endDate) filter.date.$lte = new Date(endDate);
        }

        const vitals = await VitalRecord.find(filter).sort({ date: -1 }).limit(limit);
        return sendSuccess(res, vitals, { meta: { count: vitals.length } });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /patients/:id/vitals/latest
const getLatestVitals = async (req, res) => {
    try {
        const patientId = req.params.id;
        if (!(await ensurePatient(patientId))) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }

        const latest = await VitalRecord.findOne({ patientId }).sort({ date: -1 });
        if (!latest) {
            return sendError(res, 'No vitals recorded for this patient', { statusCode: 404 });
        }
        return sendSuccess(res, latest);
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = { createVital, getVitalsHistory, getLatestVitals };

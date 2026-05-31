const MedicalRecord = require('../models/MedicalRecordModel');
const Patient = require('../models/PatientModel');
const { sendSuccess, sendError } = require('../utils/response');

const ensurePatient = async (id) => Patient.exists({ _id: id, isDeleted: false });

// POST /patients/:id/medical-records
const createMedicalRecord = async (req, res) => {
    try {
        const patientId = req.params.id;
        if (!(await ensurePatient(patientId))) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }

        const doctorId = req.body.doctorId || req.decoded?.email;
        const record = await MedicalRecord.create({ ...req.body, doctorId, patientId });

        return sendSuccess(res, record, {
            statusCode: 201,
            message: 'Medical record added successfully'
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /patients/:id/medical-records?type=&startDate=&endDate=
const getMedicalRecords = async (req, res) => {
    try {
        const patientId = req.params.id;
        if (!(await ensurePatient(patientId))) {
            return sendError(res, 'Patient not found', { statusCode: 404 });
        }

        const { type, startDate, endDate, page, limit } = req.query;
        const filter = { patientId };
        if (type) filter.type = type;
        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) filter.createdAt.$gte = new Date(startDate);
            if (endDate) filter.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        const [records, total] = await Promise.all([
            MedicalRecord.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            MedicalRecord.countDocuments(filter)
        ]);

        return sendSuccess(res, records, {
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

module.exports = { createMedicalRecord, getMedicalRecords };

const AuditLog = require('../models/AuditLogModel');
const { sendSuccess, sendError } = require('../utils/response');

// GET /audit-logs?userId=&action=&resource=&startDate=&endDate=&page=&limit=
const listAuditLogs = async (req, res) => {
    try {
        const { userId, action, resource, startDate, endDate, page, limit } = req.query;
        const filter = {};
        if (userId) filter.userId = userId;
        if (action) filter.action = action;
        if (resource) filter.resource = resource;
        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) filter.createdAt.$gte = new Date(startDate);
            if (endDate) filter.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        const [logs, total] = await Promise.all([
            AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            AuditLog.countDocuments(filter)
        ]);

        return sendSuccess(res, logs, {
            meta: {
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = { listAuditLogs };

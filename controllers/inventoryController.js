const StockTransaction = require('../models/StockTransactionModel');
const {
    recordStockIn,
    dispenseMedicine,
    getInventoryStats
} = require('../services/inventoryService');
const { sendSuccess, sendError } = require('../utils/response');

// POST /inventory/stock-in
const stockIn = async (req, res) => {
    try {
        const performedBy = req.body.performedBy || req.decoded?.email;
        const { medicine, transaction } = await recordStockIn({ ...req.body, performedBy });
        return sendSuccess(
            res,
            { medicine, transaction },
            { statusCode: 201, message: 'Stock added successfully' }
        );
    } catch (err) {
        return sendError(res, err.message, { statusCode: err.statusCode || 500 });
    }
};

// POST /inventory/dispense
const dispense = async (req, res) => {
    try {
        const performedBy = req.body.performedBy || req.decoded?.email;
        const result = await dispenseMedicine({ ...req.body, performedBy });
        return sendSuccess(res, result, {
            statusCode: 201,
            message: result.lowStock
                ? 'Dispensed. Warning: stock is at or below minimum level'
                : 'Medicine dispensed successfully'
        });
    } catch (err) {
        return sendError(res, err.message, { statusCode: err.statusCode || 500 });
    }
};

// GET /inventory/transactions?medicineId=&type=&startDate=&endDate=
const getTransactions = async (req, res) => {
    try {
        const { medicineId, type, startDate, endDate, page, limit } = req.query;
        const filter = {};
        if (medicineId) filter.medicineId = medicineId;
        if (type) filter.type = type;
        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) filter.createdAt.$gte = new Date(startDate);
            if (endDate) filter.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        const [transactions, total] = await Promise.all([
            StockTransaction.find(filter)
                .populate('medicineId', 'name genericName unit')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            StockTransaction.countDocuments(filter)
        ]);

        return sendSuccess(res, transactions, {
            meta: {
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /inventory/stats
const getStats = async (_req, res) => {
    try {
        const stats = await getInventoryStats();
        return sendSuccess(res, stats);
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = { stockIn, dispense, getTransactions, getStats };

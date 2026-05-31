const Medicine = require('../models/MedicineModel');
const { sendSuccess, sendError } = require('../utils/response');

const escapeRegex = (text = '') => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// POST /medicines
const createMedicine = async (req, res) => {
    try {
        const medicine = await Medicine.create(req.body);
        return sendSuccess(res, medicine, { statusCode: 201, message: 'Medicine created' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /medicines?search=&category=&lowStock=true&expiringSoon=true&page=&limit=
const listMedicines = async (req, res) => {
    try {
        const { search, category, lowStock, expiringSoon, isActive, page, limit } = req.query;
        const filter = {};
        if (typeof isActive === 'boolean') filter.isActive = isActive;
        if (category) filter.category = category;
        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i');
            filter.$or = [{ name: regex }, { genericName: regex }, { manufacturer: regex }];
        }
        if (lowStock) filter.$expr = { $lte: ['$quantity', '$minStockLevel'] };
        if (expiringSoon) {
            const in30 = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            filter.expiryDate = { $gte: new Date(), $lte: in30 };
        }

        const skip = (page - 1) * limit;
        const [medicines, total] = await Promise.all([
            Medicine.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
            Medicine.countDocuments(filter)
        ]);

        return sendSuccess(res, medicines, {
            meta: {
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /medicines/low-stock
const getLowStock = async (req, res) => {
    try {
        const medicines = await Medicine.find({
            isActive: true,
            $expr: { $lte: ['$quantity', '$minStockLevel'] }
        }).sort({ quantity: 1 });
        return sendSuccess(res, medicines, { meta: { count: medicines.length } });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /medicines/expiring?days=30
const getExpiring = async (req, res) => {
    try {
        const days = req.query.days;
        const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        const medicines = await Medicine.find({
            isActive: true,
            expiryDate: { $gte: new Date(), $lte: until }
        }).sort({ expiryDate: 1 });
        return sendSuccess(res, medicines, {
            meta: { count: medicines.length, withinDays: days }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /medicines/:id
const getMedicineById = async (req, res) => {
    try {
        const medicine = await Medicine.findById(req.params.id);
        if (!medicine) return sendError(res, 'Medicine not found', { statusCode: 404 });
        return sendSuccess(res, medicine);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PUT /medicines/:id
const updateMedicine = async (req, res) => {
    try {
        const medicine = await Medicine.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
            runValidators: true
        });
        if (!medicine) return sendError(res, 'Medicine not found', { statusCode: 404 });
        return sendSuccess(res, medicine, { message: 'Medicine updated' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// DELETE /medicines/:id
const deleteMedicine = async (req, res) => {
    try {
        const medicine = await Medicine.findByIdAndDelete(req.params.id);
        if (!medicine) return sendError(res, 'Medicine not found', { statusCode: 404 });
        return sendSuccess(res, { id: medicine._id }, { message: 'Medicine deleted' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    createMedicine,
    listMedicines,
    getLowStock,
    getExpiring,
    getMedicineById,
    updateMedicine,
    deleteMedicine
};

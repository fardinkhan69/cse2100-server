const Supplier = require('../models/SupplierModel');
const { sendSuccess, sendError } = require('../utils/response');

const escapeRegex = (text = '') => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// POST /suppliers
const createSupplier = async (req, res) => {
    try {
        const supplier = await Supplier.create(req.body);
        return sendSuccess(res, supplier, { statusCode: 201, message: 'Supplier created' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /suppliers?search=&isActive=
const listSuppliers = async (req, res) => {
    try {
        const { search, isActive, page, limit } = req.query;
        const filter = {};
        if (typeof isActive === 'boolean') filter.isActive = isActive;
        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i');
            filter.$or = [{ name: regex }, { contactPerson: regex }, { email: regex }];
        }

        const skip = (page - 1) * limit;
        const [suppliers, total] = await Promise.all([
            Supplier.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
            Supplier.countDocuments(filter)
        ]);

        return sendSuccess(res, suppliers, {
            meta: {
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /suppliers/:id
const getSupplierById = async (req, res) => {
    try {
        const supplier = await Supplier.findById(req.params.id);
        if (!supplier) return sendError(res, 'Supplier not found', { statusCode: 404 });
        return sendSuccess(res, supplier);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PUT /suppliers/:id
const updateSupplier = async (req, res) => {
    try {
        const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
            runValidators: true
        });
        if (!supplier) return sendError(res, 'Supplier not found', { statusCode: 404 });
        return sendSuccess(res, supplier, { message: 'Supplier updated' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// DELETE /suppliers/:id
const deleteSupplier = async (req, res) => {
    try {
        const supplier = await Supplier.findByIdAndDelete(req.params.id);
        if (!supplier) return sendError(res, 'Supplier not found', { statusCode: 404 });
        return sendSuccess(res, { id: supplier._id }, { message: 'Supplier deleted' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    createSupplier,
    listSuppliers,
    getSupplierById,
    updateSupplier,
    deleteSupplier
};

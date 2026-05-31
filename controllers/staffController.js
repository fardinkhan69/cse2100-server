const Staff = require('../models/StaffModel');
const { sendSuccess, sendError } = require('../utils/response');
const { effectivePermissions } = require('../utils/permissions');

const escapeRegex = (text = '') => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// POST /staff
const createStaff = async (req, res) => {
    try {
        const existing = await Staff.findOne({ email: req.body.email });
        if (existing) {
            return sendError(res, 'A staff member with this email already exists', {
                statusCode: 409
            });
        }
        const staff = await Staff.create(req.body);
        return sendSuccess(res, staff, { statusCode: 201, message: 'Staff member created' });
    } catch (err) {
        if (err.code === 11000) {
            return sendError(res, 'A staff member with this email already exists', {
                statusCode: 409
            });
        }
        return sendError(res, err.message);
    }
};

// GET /staff?role=&department=&isActive=
const listStaff = async (req, res) => {
    try {
        const { role, department, isActive, search, page, limit } = req.query;
        const filter = {};
        if (role) filter.role = role;
        if (department) filter.department = department;
        if (typeof isActive === 'boolean') filter.isActive = isActive;
        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i');
            filter.$or = [{ name: regex }, { email: regex }];
        }

        const skip = (page - 1) * limit;
        const [staff, total] = await Promise.all([
            Staff.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Staff.countDocuments(filter)
        ]);

        return sendSuccess(res, staff, {
            meta: {
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /staff/:id
const getStaffById = async (req, res) => {
    try {
        const staff = await Staff.findById(req.params.id);
        if (!staff) return sendError(res, 'Staff member not found', { statusCode: 404 });
        // include resolved effective permissions for convenience
        const data = staff.toObject();
        data.effectivePermissions = effectivePermissions(staff);
        return sendSuccess(res, data);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PUT /staff/:id
const updateStaff = async (req, res) => {
    try {
        const staff = await Staff.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
            runValidators: true
        });
        if (!staff) return sendError(res, 'Staff member not found', { statusCode: 404 });
        return sendSuccess(res, staff, { message: 'Staff member updated' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PATCH /staff/:id/permissions
const updatePermissions = async (req, res) => {
    try {
        const staff = await Staff.findByIdAndUpdate(
            req.params.id,
            { permissions: req.body.permissions },
            { new: true, runValidators: true }
        );
        if (!staff) return sendError(res, 'Staff member not found', { statusCode: 404 });
        return sendSuccess(res, staff, { message: 'Permissions updated' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PATCH /staff/:id/deactivate
const deactivateStaff = async (req, res) => {
    try {
        const staff = await Staff.findByIdAndUpdate(
            req.params.id,
            { isActive: false },
            { new: true }
        );
        if (!staff) return sendError(res, 'Staff member not found', { statusCode: 404 });
        return sendSuccess(res, staff, { message: 'Staff account deactivated' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /staff/role/:role
const getStaffByRole = async (req, res) => {
    try {
        const staff = await Staff.find({ role: req.params.role, isActive: true }).sort({ name: 1 });
        return sendSuccess(res, staff, { meta: { count: staff.length } });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    createStaff,
    listStaff,
    getStaffById,
    updateStaff,
    updatePermissions,
    deactivateStaff,
    getStaffByRole
};

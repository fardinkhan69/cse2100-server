const ServiceCatalog = require('../models/ServiceCatalogModel');
const { sendSuccess, sendError } = require('../utils/response');

const escapeRegex = (text = '') => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// POST /services
const createService = async (req, res) => {
    try {
        const service = await ServiceCatalog.create(req.body);
        return sendSuccess(res, service, {
            statusCode: 201,
            message: 'Service created successfully'
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /services?category=&isActive=true&search=&page=&limit=
const listServices = async (req, res) => {
    try {
        const { category, isActive, search, page, limit } = req.query;
        const filter = {};
        if (category) filter.category = category;
        if (typeof isActive === 'boolean') filter.isActive = isActive;
        if (search) filter.name = new RegExp(escapeRegex(search), 'i');

        const skip = (page - 1) * limit;
        const [services, total] = await Promise.all([
            ServiceCatalog.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
            ServiceCatalog.countDocuments(filter)
        ]);

        return sendSuccess(res, services, {
            meta: {
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /services/:id
const getServiceById = async (req, res) => {
    try {
        const service = await ServiceCatalog.findById(req.params.id);
        if (!service) {
            return sendError(res, 'Service not found', { statusCode: 404 });
        }
        return sendSuccess(res, service);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PUT /services/:id
const updateService = async (req, res) => {
    try {
        const service = await ServiceCatalog.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
            runValidators: true
        });
        if (!service) {
            return sendError(res, 'Service not found', { statusCode: 404 });
        }
        return sendSuccess(res, service, { message: 'Service updated successfully' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// DELETE /services/:id
const deleteService = async (req, res) => {
    try {
        const service = await ServiceCatalog.findByIdAndDelete(req.params.id);
        if (!service) {
            return sendError(res, 'Service not found', { statusCode: 404 });
        }
        return sendSuccess(res, { id: service._id }, { message: 'Service deleted successfully' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    createService,
    listServices,
    getServiceById,
    updateService,
    deleteService
};

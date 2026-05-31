const Joi = require('joi');

// Reusable Joi rule for a Mongo ObjectId (24-char hex string)
const objectId = () =>
    Joi.string()
        .pattern(/^[0-9a-fA-F]{24}$/)
        .message('must be a valid id');

// Reusable id param schema: { id: <ObjectId> }
const idParamSchema = Joi.object({
    id: objectId().required()
});

// Reusable pagination fields
const pagination = {
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
};

module.exports = { objectId, idParamSchema, pagination };

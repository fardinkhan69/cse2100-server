const Joi = require('joi');

const groupBy = Joi.string().valid('day', 'week', 'month').default('day');

const rangeGroupByQuerySchema = Joi.object({
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')),
    groupBy
});

const rangeQuerySchema = Joi.object({
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate'))
});

const exportQuerySchema = Joi.object({
    type: Joi.string().valid('appointments', 'revenue', 'patients').required(),
    format: Joi.string().valid('csv', 'json').default('json'),
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate'))
});

module.exports = {
    rangeGroupByQuerySchema,
    rangeQuerySchema,
    exportQuerySchema
};

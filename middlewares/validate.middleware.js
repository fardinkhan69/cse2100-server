const { sendError } = require('../utils/response');

/**
 * Joi validation middleware factory.
 * Validates a given request property against a Joi schema, strips unknown keys,
 * and replaces the request property with the sanitized value.
 *
 * @param {import('joi').Schema} schema - Joi schema to validate against
 * @param {'body'|'query'|'params'} [property='body'] - request property to validate
 */
const validate = (schema, property = 'body') => (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
        abortEarly: false,
        stripUnknown: true,
        convert: true
    });

    if (error) {
        const errors = error.details.map((d) => ({
            field: d.path.join('.'),
            message: d.message.replace(/['"]/g, '')
        }));
        return sendError(res, 'Validation failed', { statusCode: 400, errors });
    }

    // Express 5: req.query is a getter-only property on the prototype, so a plain
    // assignment throws. Redefine it on the request instance instead.
    if (property === 'query') {
        Object.defineProperty(req, 'query', {
            value,
            writable: true,
            configurable: true,
            enumerable: true
        });
    } else {
        req[property] = value;
    }
    next();
};

module.exports = validate;

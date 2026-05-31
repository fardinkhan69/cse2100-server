// Standardized API response helpers
// All responses follow the shape: { success: boolean, data?: T, message?: string, ... }

/**
 * Send a successful response.
 * @param {import('express').Response} res
 * @param {*} data - payload to return under `data`
 * @param {object} [options]
 * @param {number} [options.statusCode=200]
 * @param {string} [options.message]
 * @param {object} [options.meta] - extra top-level fields (e.g. pagination)
 */
const sendSuccess = (res, data, { statusCode = 200, message, meta } = {}) => {
    const body = { success: true, data };
    if (message) body.message = message;
    if (meta && typeof meta === 'object') Object.assign(body, meta);
    return res.status(statusCode).json(body);
};

/**
 * Send an error response.
 * @param {import('express').Response} res
 * @param {string} message
 * @param {object} [options]
 * @param {number} [options.statusCode=500]
 * @param {*} [options.errors] - optional validation/details array
 */
const sendError = (res, message, { statusCode = 500, errors } = {}) => {
    const body = { success: false, message };
    if (errors) body.errors = errors;
    return res.status(statusCode).json(body);
};

module.exports = { sendSuccess, sendError };

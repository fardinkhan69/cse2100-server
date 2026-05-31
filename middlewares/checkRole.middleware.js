const resolveActor = require('./resolveActor');
const { sendError } = require('../utils/response');

/**
 * Role-based access middleware. Usage: checkRole(['admin', 'doctor'])
 * Must run after verifyToken. Admins always pass (superuser).
 */
const checkRole = (allowedRoles = []) => async (req, res, next) => {
    try {
        if (!req.decoded || !req.decoded.email) {
            return sendError(res, 'Unauthorized - no valid token', { statusCode: 401 });
        }

        const actor = await resolveActor(req);

        if (actor.source === 'staff' && actor.isActive === false) {
            return sendError(res, 'Forbidden - account is deactivated', { statusCode: 403 });
        }

        if (actor.role === 'admin' || allowedRoles.includes(actor.role)) {
            return next();
        }

        return sendError(
            res,
            `Forbidden - requires one of role(s): ${allowedRoles.join(', ')}`,
            { statusCode: 403 }
        );
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = checkRole;

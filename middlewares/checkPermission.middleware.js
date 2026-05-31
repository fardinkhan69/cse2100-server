const resolveActor = require('./resolveActor');
const { sendError } = require('../utils/response');

/**
 * Permission-based access middleware. Usage: checkPermission('manage_appointments')
 * Must run after verifyToken. Admins always pass (they hold every permission).
 */
const checkPermission = (requiredPermission) => async (req, res, next) => {
    try {
        if (!req.decoded || !req.decoded.email) {
            return sendError(res, 'Unauthorized - no valid token', { statusCode: 401 });
        }

        const actor = await resolveActor(req);

        if (actor.source === 'staff' && actor.isActive === false) {
            return sendError(res, 'Forbidden - account is deactivated', { statusCode: 403 });
        }

        if (actor.role === 'admin' || actor.permissions.includes(requiredPermission)) {
            return next();
        }

        return sendError(
            res,
            `Forbidden - missing required permission: ${requiredPermission}`,
            { statusCode: 403 }
        );
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = checkPermission;

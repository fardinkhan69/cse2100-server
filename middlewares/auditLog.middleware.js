const AuditLog = require('../models/AuditLogModel');
const resolveActor = require('./resolveActor');

const METHOD_ACTION = {
    POST: 'create',
    PUT: 'update',
    PATCH: 'update',
    DELETE: 'delete'
};

/**
 * Auto-log write operations (POST/PUT/PATCH/DELETE) to the AuditLog collection.
 * Usage: router.use('/appointments', verifyToken, auditLog('appointment'))
 *
 * Logs only after a successful (2xx/3xx) response, fire-and-forget so it never
 * blocks or fails the request.
 *
 * @param {string} resource - logical resource name (e.g. 'appointment')
 */
const auditLog = (resource) => (req, res, next) => {
    if (!METHOD_ACTION[req.method]) return next();

    // Capture the JSON payload so we can extract the created/affected resource id
    let payload;
    const originalJson = res.json.bind(res);
    res.json = (body) => {
        payload = body;
        return originalJson(body);
    };

    res.on('finish', () => {
        // Only log successful writes
        if (res.statusCode >= 400) return;

        let action = METHOD_ACTION[req.method];
        const path = req.path || req.originalUrl || '';
        if (req.method === 'PATCH' && (/\/status$/.test(path) || /\/deactivate$/.test(path))) {
            action = 'status_change';
        }

        const data = payload && payload.data;
        const resourceId =
            req.params.id ||
            (data && (data._id || data.id)) ||
            (data && data.invoice && data.invoice._id) ||
            undefined;

        // Resolve actor (cached if already resolved by RBAC middleware)
        Promise.resolve(resolveActor(req))
            .then((actor) =>
                AuditLog.create({
                    userId: req.decoded?.staffId || actor.email || req.decoded?.email,
                    userName: req.decoded?.name || actor.email,
                    userRole: actor.role,
                    action,
                    resource,
                    resourceId: resourceId ? String(resourceId) : undefined,
                    details: sanitizeDetails(req.body),
                    ipAddress: req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress
                })
            )
            .catch((err) => console.error('[auditLog] failed to write log:', err.message));
    });

    next();
};

// Strip obviously sensitive fields before persisting request bodies
const SENSITIVE_KEYS = ['password', 'token', 'secret', 'authorization'];
const sanitizeDetails = (body) => {
    if (!body || typeof body !== 'object') return undefined;
    const clone = {};
    for (const [k, v] of Object.entries(body)) {
        clone[k] = SENSITIVE_KEYS.includes(k.toLowerCase()) ? '[redacted]' : v;
    }
    return clone;
};

module.exports = auditLog;

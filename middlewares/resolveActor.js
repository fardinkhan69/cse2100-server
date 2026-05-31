const Staff = require('../models/StaffModel');
const Doctor = require('../models/DoctorsModel');
const {
    ROLE_DEFAULT_PERMISSIONS,
    PATIENT_BASELINE_PERMISSIONS,
    effectivePermissions
} = require('../utils/permissions');

/**
 * Resolve the acting user's role + effective permissions for the current request.
 *
 * Resolution order (freshest source wins so permission changes apply without re-login):
 *   1. Staff record matched by email  -> staff.role + effective permissions
 *   2. Legacy Doctor record by email   -> role 'doctor' with doctor defaults
 *   3. Token claims / patient baseline -> keeps patient self-service working
 *
 * The result is cached on req.actor so chained middlewares don't re-query.
 * @returns {Promise<{email:string, role:string, permissions:string[], isActive:boolean, source:string, staff?:object}>}
 */
const resolveActor = async (req) => {
    if (req.actor) return req.actor;

    const decoded = req.decoded || {};
    const email = (decoded.email || '').toLowerCase();

    if (email) {
        const staff = await Staff.findOne({ email });
        if (staff) {
            req.actor = {
                email,
                role: staff.role,
                permissions: effectivePermissions(staff),
                isActive: staff.isActive,
                staff,
                source: 'staff'
            };
            return req.actor;
        }

        const doctor = await Doctor.findOne({ email });
        if (doctor) {
            req.actor = {
                email,
                role: 'doctor',
                permissions: ROLE_DEFAULT_PERMISSIONS.doctor,
                isActive: true,
                source: 'doctor'
            };
            return req.actor;
        }
    }

    // Fallback: trust token role/permissions, else treat as a patient
    const tokenRole = decoded.role;
    if (tokenRole && tokenRole !== 'patient') {
        req.actor = {
            email,
            role: tokenRole,
            permissions: effectivePermissions({ role: tokenRole, permissions: decoded.permissions }),
            isActive: true,
            source: 'token'
        };
    } else {
        req.actor = {
            email,
            role: tokenRole || 'patient',
            permissions:
                Array.isArray(decoded.permissions) && decoded.permissions.length
                    ? decoded.permissions
                    : PATIENT_BASELINE_PERMISSIONS,
            isActive: true,
            source: 'token'
        };
    }
    return req.actor;
};

module.exports = resolveActor;

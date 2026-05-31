require('dotenv').config();
const jwt = require('jsonwebtoken');
const Staff = require('../models/StaffModel');
const Doctor = require('../models/DoctorsModel');
const AuditLog = require('../models/AuditLogModel');
const {
    ROLE_DEFAULT_PERMISSIONS,
    PATIENT_BASELINE_PERMISSIONS,
    effectivePermissions
} = require('../utils/permissions');

/**
 * Issue a JWT. The payload now includes the resolved role + permissions so the
 * RBAC middleware can authorize requests. Resolution order:
 *   Staff record -> legacy Doctor record -> patient baseline.
 */
const getJwt = async (req, res) => {
    try {
        const user = req.body || {};
        const email = (user.email || '').toLowerCase();

        let role = null;
        let permissions = [];
        let staffId;
        let name = user.name;

        if (email) {
            const staff = await Staff.findOne({ email });
            if (staff) {
                role = staff.role;
                permissions = effectivePermissions(staff);
                staffId = staff._id.toString();
                name = staff.name;
            } else {
                const doctor = await Doctor.findOne({ email });
                if (doctor) {
                    role = 'doctor';
                    permissions = ROLE_DEFAULT_PERMISSIONS.doctor;
                    name = doctor.name;
                }
            }
        }

        if (!role) {
            role = 'patient';
            permissions = PATIENT_BASELINE_PERMISSIONS;
        }

        const payload = { ...user, email, role, permissions };
        if (staffId) payload.staffId = staffId;
        if (name) payload.name = name;

        const token = jwt.sign(payload, process.env.ACCESS_TOKEN_SECRET, { expiresIn: '1d' });

        // Best-effort login audit (never blocks token issuance)
        AuditLog.create({
            userId: staffId || email,
            userName: name || email,
            userRole: role,
            action: 'login',
            resource: 'auth',
            ipAddress: req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress
        }).catch(() => {});

        res.send({ token, role, permissions });
    } catch (err) {
        res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

module.exports = { getJwt };

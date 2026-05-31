// Central definition of roles and granular permissions used by the RBAC middleware.

const ROLES = ['admin', 'doctor', 'receptionist', 'nurse', 'pharmacist'];

const PERMISSIONS = [
    'manage_appointments',
    'view_appointments',
    'manage_patients',
    'view_patients',
    'manage_billing',
    'view_billing',
    'manage_prescriptions',
    'view_prescriptions',
    'manage_inventory',
    'view_inventory',
    'manage_staff', // admin only
    'view_reports',
    'manage_settings'
];

// Default permissions granted to each role. Explicit per-staff permissions are
// merged on top of these (see effectivePermissions).
const ROLE_DEFAULT_PERMISSIONS = {
    admin: [...PERMISSIONS], // admins implicitly have everything
    doctor: [
        'manage_appointments',
        'view_appointments',
        'manage_patients',
        'view_patients',
        'manage_prescriptions',
        'view_prescriptions',
        'manage_billing',
        'view_billing',
        'view_inventory',
        'view_reports'
    ],
    receptionist: [
        'manage_appointments',
        'view_appointments',
        'manage_patients',
        'view_patients',
        'manage_billing',
        'view_billing',
        'view_inventory'
    ],
    nurse: [
        'view_appointments',
        'manage_patients',
        'view_patients',
        'view_prescriptions',
        'view_inventory'
    ],
    pharmacist: [
        'view_prescriptions',
        'manage_inventory',
        'view_inventory',
        'view_patients',
        'manage_billing',
        'view_billing'
    ]
};

// Baseline permissions for an authenticated user that is not a staff member
// (i.e. a patient). Keeps existing self-service flows (booking / viewing) working.
const PATIENT_BASELINE_PERMISSIONS = [
    'view_appointments',
    'manage_appointments',
    'view_prescriptions',
    'view_billing'
];

/**
 * Compute the effective permission set for a staff-like object.
 * Merges role defaults with any explicit permissions.
 * @param {{ role?: string, permissions?: string[] }} actor
 * @returns {string[]}
 */
const effectivePermissions = (actor = {}) => {
    const fromRole = ROLE_DEFAULT_PERMISSIONS[actor.role] || [];
    const explicit = Array.isArray(actor.permissions) ? actor.permissions : [];
    return [...new Set([...fromRole, ...explicit])];
};

module.exports = {
    ROLES,
    PERMISSIONS,
    ROLE_DEFAULT_PERMISSIONS,
    PATIENT_BASELINE_PERMISSIONS,
    effectivePermissions
};

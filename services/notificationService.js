const nodemailer = require('nodemailer');
const mongoose = require('mongoose');
const Notification = require('../models/NotificationModel');
const Doctor = require('../models/DoctorsModel');
const templates = require('../utils/emailTemplates');

// ---------------------------------------------------------------------------
// Email transport
// ---------------------------------------------------------------------------
let cachedTransporter;
let transporterMode = 'none';

/**
 * Lazily build a nodemailer transport.
 * - SMTP_* env vars  -> real SMTP server
 * - GMAIL_USER/PASS  -> Gmail service
 * - otherwise        -> jsonTransport (no network; logs message) for dev/test
 */
const getTransporter = () => {
    if (cachedTransporter) return cachedTransporter;

    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
        cachedTransporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT) || 587,
            secure: String(process.env.SMTP_SECURE) === 'true',
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        });
        transporterMode = 'smtp';
    } else if (process.env.GMAIL_USER && process.env.GMAIL_PASS) {
        cachedTransporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS }
        });
        transporterMode = 'gmail';
    } else {
        // Dev/test fallback: doesn't actually send, just serializes the message.
        cachedTransporter = nodemailer.createTransport({ jsonTransport: true });
        transporterMode = 'json';
    }
    return cachedTransporter;
};

const EMAIL_FROM = process.env.EMAIL_FROM || 'Clinic OS <no-reply@clinicos.local>';

const sendEmail = async ({ to, subject, html }) => {
    if (!to) throw new Error('Missing recipient email');
    const transporter = getTransporter();
    const info = await transporter.sendMail({ from: EMAIL_FROM, to, subject, html });
    if (transporterMode === 'json') {
        console.log(`[notifications] (dev) email to ${to}: ${subject}`);
    }
    return info;
};

// ---------------------------------------------------------------------------
// Core create + deliver
// ---------------------------------------------------------------------------

/**
 * Create a single notification (one channel) and attempt delivery.
 * @returns {Promise<import('mongoose').Document>}
 */
const createAndSend = async ({
    recipientId,
    recipientEmail,
    type = 'general',
    title,
    message,
    channel = 'in_app',
    metadata,
    emailContent // optional { subject, html } for email channel
}) => {
    const notification = await Notification.create({
        recipientId,
        recipientEmail,
        type,
        title,
        message,
        channel,
        metadata,
        status: 'pending'
    });

    try {
        if (channel === 'in_app') {
            // Stored = delivered for in-app
            notification.status = 'sent';
            notification.sentAt = new Date();
        } else if (channel === 'email') {
            const content = emailContent || templates.generic({ title, message });
            await sendEmail({
                to: recipientEmail,
                subject: content.subject,
                html: content.html
            });
            notification.status = 'sent';
            notification.sentAt = new Date();
        } else if (channel === 'sms' || channel === 'push') {
            // Placeholder: integration point for Twilio / FCM etc.
            console.log(`[notifications] ${channel} placeholder -> ${recipientEmail || recipientId}: ${title}`);
            notification.status = 'sent';
            notification.sentAt = new Date();
            notification.metadata = { ...(metadata || {}), placeholder: true };
        }
    } catch (err) {
        notification.status = 'failed';
        notification.metadata = { ...(metadata || {}), error: err.message };
        console.error(`[notifications] delivery failed (${channel}):`, err.message);
    }

    await notification.save();
    return notification;
};

/**
 * Notify a recipient across multiple channels (in_app + email by default).
 */
const notifyRecipient = async ({
    recipientId,
    recipientEmail,
    type,
    title,
    message,
    metadata,
    emailContent,
    channels = ['in_app', 'email']
}) => {
    const created = [];
    for (const channel of channels) {
        if (channel === 'email' && !recipientEmail) continue; // skip email w/o address
        // eslint-disable-next-line no-await-in-loop
        created.push(
            await createAndSend({
                recipientId,
                recipientEmail,
                type,
                title,
                message,
                channel,
                metadata,
                emailContent: channel === 'email' ? emailContent : undefined
            })
        );
    }
    return created;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const getDoctorContact = async (doctorId) => {
    if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) return null;
    const doctor = await Doctor.findById(doctorId).select('name email');
    return doctor ? { name: doctor.name, email: doctor.email } : null;
};

// Wrap a trigger so it never throws into the caller's main flow
const safe = (fn) => async (...args) => {
    try {
        return await fn(...args);
    } catch (err) {
        console.error('[notifications] trigger error:', err.message);
        return [];
    }
};

// ---------------------------------------------------------------------------
// Triggers
// ---------------------------------------------------------------------------

const onAppointmentBooked = safe(async (appointment) => {
    const doctor = await getDoctorContact(appointment.doctorId);
    const meta = {
        appointmentId: String(appointment._id),
        doctorName: doctor?.name,
        appointmentDate: appointment.appointmentDate,
        appointmentTime: appointment.appointmentTime
    };
    const results = [];

    // Patient
    results.push(
        ...(await notifyRecipient({
            recipientId: appointment.userEmail,
            recipientEmail: appointment.userEmail,
            type: 'general',
            title: 'Appointment booked',
            message: `Your appointment${doctor ? ` with ${doctor.name}` : ''} on ${appointment.appointmentDate} at ${appointment.appointmentTime} has been booked.`,
            metadata: meta,
            emailContent: templates.appointmentConfirmation({
                patientName: appointment.patientName,
                doctorName: doctor?.name,
                appointmentDate: appointment.appointmentDate,
                appointmentTime: appointment.appointmentTime,
                problemDescription: appointment.problemDescription
            })
        }))
    );

    // Doctor (in-app + email if we have address)
    if (doctor) {
        results.push(
            ...(await notifyRecipient({
                recipientId: String(appointment.doctorId),
                recipientEmail: doctor.email,
                type: 'general',
                title: 'New appointment booked',
                message: `${appointment.patientName} booked an appointment on ${appointment.appointmentDate} at ${appointment.appointmentTime}.`,
                metadata: meta
            }))
        );
    }
    return results;
});

const onAppointmentConfirmed = safe(async (appointment) => {
    const doctor = await getDoctorContact(appointment.doctorId);
    return notifyRecipient({
        recipientId: appointment.userEmail,
        recipientEmail: appointment.userEmail,
        type: 'appointment_confirmed',
        title: 'Appointment confirmed',
        message: `Your appointment${doctor ? ` with ${doctor.name}` : ''} on ${appointment.appointmentDate} at ${appointment.appointmentTime} is confirmed.`,
        metadata: { appointmentId: String(appointment._id), doctorName: doctor?.name },
        emailContent: templates.appointmentConfirmation({
            patientName: appointment.patientName,
            doctorName: doctor?.name,
            appointmentDate: appointment.appointmentDate,
            appointmentTime: appointment.appointmentTime,
            problemDescription: appointment.problemDescription
        })
    });
});

const onAppointmentCancelled = safe(async (appointment) => {
    const doctor = await getDoctorContact(appointment.doctorId);
    const meta = { appointmentId: String(appointment._id), doctorName: doctor?.name };
    const results = [];

    results.push(
        ...(await notifyRecipient({
            recipientId: appointment.userEmail,
            recipientEmail: appointment.userEmail,
            type: 'appointment_cancelled',
            title: 'Appointment cancelled',
            message: `Your appointment on ${appointment.appointmentDate} at ${appointment.appointmentTime} was cancelled.${appointment.cancellationReason ? ` Reason: ${appointment.cancellationReason}` : ''}`,
            metadata: meta,
            emailContent: templates.appointmentCancelled({
                recipientName: appointment.patientName,
                patientName: appointment.patientName,
                doctorName: doctor?.name,
                appointmentDate: appointment.appointmentDate,
                appointmentTime: appointment.appointmentTime,
                cancellationReason: appointment.cancellationReason
            })
        }))
    );

    if (doctor) {
        results.push(
            ...(await notifyRecipient({
                recipientId: String(appointment.doctorId),
                recipientEmail: doctor.email,
                type: 'appointment_cancelled',
                title: 'Appointment cancelled',
                message: `${appointment.patientName}'s appointment on ${appointment.appointmentDate} at ${appointment.appointmentTime} was cancelled.`,
                metadata: meta
            }))
        );
    }
    return results;
});

const onPrescriptionCreated = safe(async (prescription) => {
    return notifyRecipient({
        recipientId: prescription.patientId, // patient email in this codebase
        recipientEmail: prescription.patientId,
        type: 'prescription_ready',
        title: 'Prescription ready',
        message: `A new prescription from ${prescription.doctorName} is ready.`,
        metadata: {
            prescriptionId: String(prescription._id),
            doctorName: prescription.doctorName
        },
        emailContent: templates.prescriptionReady({
            patientName: prescription.patientName,
            doctorName: prescription.doctorName,
            diagnosis: prescription.diagnosis
        })
    });
});

const onPaymentDue = safe(async (invoice) => {
    if (!invoice.patientEmail) return [];
    return notifyRecipient({
        recipientId: invoice.patientId ? String(invoice.patientId) : invoice.patientEmail,
        recipientEmail: invoice.patientEmail,
        type: 'payment_due',
        title: `Payment due for invoice ${invoice.invoiceNumber}`,
        message: `Invoice ${invoice.invoiceNumber} has an outstanding balance of ${invoice.dueAmount}.`,
        metadata: { invoiceId: String(invoice._id), invoiceNumber: invoice.invoiceNumber },
        emailContent: templates.paymentDue({
            patientName: invoice.patientName,
            invoiceNumber: invoice.invoiceNumber,
            dueAmount: invoice.dueAmount,
            dueDate: invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : undefined
        })
    });
});

const onAppointmentReminder = safe(async (appointment, when = '1h') => {
    const doctor = await getDoctorContact(appointment.doctorId);
    return notifyRecipient({
        recipientId: appointment.userEmail,
        recipientEmail: appointment.userEmail,
        type: 'appointment_reminder',
        title: `Appointment reminder (${when})`,
        message: `Reminder: your appointment${doctor ? ` with ${doctor.name}` : ''} is on ${appointment.appointmentDate} at ${appointment.appointmentTime}.`,
        metadata: { appointmentId: String(appointment._id), when, doctorName: doctor?.name },
        emailContent: templates.appointmentReminder({
            patientName: appointment.patientName,
            doctorName: doctor?.name,
            appointmentDate: appointment.appointmentDate,
            appointmentTime: appointment.appointmentTime,
            when: when === '24h' ? 'in 24 hours' : 'in 1 hour'
        })
    });
});

module.exports = {
    getTransporter,
    sendEmail,
    createAndSend,
    notifyRecipient,
    onAppointmentBooked,
    onAppointmentConfirmed,
    onAppointmentCancelled,
    onPrescriptionCreated,
    onPaymentDue,
    onAppointmentReminder
};

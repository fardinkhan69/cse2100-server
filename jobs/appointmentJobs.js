const cron = require('node-cron');
const Appointment = require('../models/AppointmentModel');
const { parseAppointmentDateTime } = require('../utils/datetime');
const notifications = require('../services/notificationService');

const NO_SHOW_GRACE_MINUTES = 30;
const MINUTE = 60 * 1000;

/**
 * Mark appointments as 'no_show' when the patient has not checked in within
 * NO_SHOW_GRACE_MINUTES of the scheduled appointment time.
 * Only applies to appointments still in scheduled / confirmed status.
 */
const markNoShows = async () => {
    const now = Date.now();
    const candidates = await Appointment.find({
        status: { $in: ['scheduled', 'confirmed'] }
    });

    const toFlag = [];
    for (const appt of candidates) {
        const when = parseAppointmentDateTime(appt.appointmentDate, appt.appointmentTime);
        if (!when) continue;
        if (now - when.getTime() > NO_SHOW_GRACE_MINUTES * MINUTE) {
            toFlag.push(appt._id);
        }
    }

    if (toFlag.length) {
        await Appointment.updateMany(
            { _id: { $in: toFlag } },
            { $set: { status: 'no_show' } }
        );
    }
    return toFlag.length;
};

/**
 * Flag reminders that should be sent 24h and 1h before an appointment.
 * Sets reminders.sent24h / reminders.sent1h and the top-level reminderSent flag.
 */
const flagReminders = async () => {
    const now = Date.now();
    const upcoming = await Appointment.find({
        status: { $in: ['scheduled', 'confirmed'] }
    });

    let flagged = 0;
    for (const appt of upcoming) {
        const when = parseAppointmentDateTime(appt.appointmentDate, appt.appointmentTime);
        if (!when) continue;

        const minutesUntil = (when.getTime() - now) / MINUTE;
        let changed = false;

        // 24h reminder window: between 23h and 24h before the appointment
        if (!appt.reminders?.sent24h && minutesUntil <= 24 * 60 && minutesUntil > 60) {
            appt.reminders.sent24h = true;
            appt.reminderSent = true;
            changed = true;
            notifications.onAppointmentReminder(appt, '24h');
        }

        // 1h reminder window: within the last hour before the appointment
        if (!appt.reminders?.sent1h && minutesUntil <= 60 && minutesUntil > 0) {
            appt.reminders.sent1h = true;
            appt.reminderSent = true;
            changed = true;
            notifications.onAppointmentReminder(appt, '1h');
        }

        if (changed) {
            await appt.save();
            flagged += 1;
        }
    }
    return flagged;
};

const runAppointmentMaintenance = async () => {
    try {
        const [noShows, reminders] = await Promise.all([markNoShows(), flagReminders()]);
        if (noShows || reminders) {
            console.log(
                `[appointmentJobs] marked ${noShows} no-show(s), flagged ${reminders} reminder(s)`
            );
        }
    } catch (err) {
        console.error('[appointmentJobs] maintenance error:', err.message);
    }
};

/**
 * Schedule the maintenance job to run every 5 minutes.
 * Returns the scheduled task so callers can stop it if needed.
 */
const startAppointmentJobs = () => {
    const task = cron.schedule('*/5 * * * *', runAppointmentMaintenance);
    console.log('[appointmentJobs] scheduled (every 5 minutes)');
    return task;
};

module.exports = {
    startAppointmentJobs,
    runAppointmentMaintenance,
    markNoShows,
    flagReminders
};

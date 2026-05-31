const Appointment = require('../models/AppointmentModel');
const { STATUS_TRANSITIONS } = require('../models/AppointmentModel');
const Doctor = require('../models/DoctorsModel');
const mongoose = require('mongoose');
const { sendSuccess, sendError } = require('../utils/response');
const { dayRange } = require('../utils/datetime');
const notifications = require('../services/notificationService');

// Statuses that still occupy a slot (i.e. block re-booking)
const ACTIVE_STATUSES = ['scheduled', 'confirmed', 'checked_in', 'in_progress', 'completed'];

// Find an existing booking that occupies the given doctor/date/time slot.
const findSlotConflict = (doctorId, appointmentDate, appointmentTime, excludeId) => {
    const query = {
        doctorId,
        appointmentDate,
        appointmentTime,
        status: { $in: ACTIVE_STATUSES }
    };
    if (excludeId) query._id = { $ne: excludeId };
    return Appointment.findOne(query);
};

// Next queue number for a doctor on a particular date.
const nextQueueNumber = async (doctorId, appointmentDate) => {
    const last = await Appointment.findOne({ doctorId, appointmentDate, queueNumber: { $ne: null } })
        .sort({ queueNumber: -1 })
        .select('queueNumber');
    return (last?.queueNumber || 0) + 1;
};

// ---- Create ----
const createAppointments = async (req, res) => {
    try {
        const {
            doctorId,
            patientName,
            userEmail,
            problemDescription,
            appointmentDate,
            appointmentTime,
            type,
            priority,
            fee,
            notes
        } = req.body;

        // Rule: cannot book the same slot twice for the same doctor
        const conflict = await findSlotConflict(doctorId, appointmentDate, appointmentTime);
        if (conflict) {
            return sendError(res, 'This slot is already booked for the selected doctor', {
                statusCode: 409
            });
        }

        const appointment = new Appointment({
            doctorId,
            patientName,
            userEmail,
            problemDescription,
            appointmentDate,
            appointmentTime,
            type,
            priority,
            fee,
            notes,
            booking: true
        });

        // Rule: walk-in appointments are automatically checked in
        if (type === 'walk_in') {
            appointment.status = 'checked_in';
            appointment.checkedInAt = new Date();
            appointment.queueNumber = await nextQueueNumber(doctorId, appointmentDate);
        }

        await appointment.save();

        // Fire-and-forget: notify doctor + patient
        notifications.onAppointmentBooked(appointment);

        return sendSuccess(res, appointment, {
            statusCode: 201,
            message: 'Appointment created successfully'
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- List (existing, with optional filters) ----
const getAppointments = async (req, res) => {
    try {
        const { email, doctorId, status } = req.query;
        const filter = {};
        if (email) filter.userEmail = email;
        if (doctorId) filter.doctorId = doctorId;
        if (status) filter.status = status;

        const appointments = await Appointment.find(filter).sort({ createdAt: -1 });
        return sendSuccess(res, appointments, { meta: { count: appointments.length } });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- Generic update ----
const updateAppointments = async (req, res) => {
    try {
        const { id } = req.params;

        // If date/time is being changed, guard against slot conflicts
        if (req.body.appointmentDate || req.body.appointmentTime) {
            const current = await Appointment.findById(id);
            if (!current) {
                return sendError(res, 'Appointment not found', { statusCode: 404 });
            }
            const newDate = req.body.appointmentDate || current.appointmentDate;
            const newTime = req.body.appointmentTime || current.appointmentTime;
            const conflict = await findSlotConflict(current.doctorId, newDate, newTime, id);
            if (conflict) {
                return sendError(res, 'This slot is already booked for the selected doctor', {
                    statusCode: 409
                });
            }
        }

        const updated = await Appointment.findByIdAndUpdate(id, req.body, {
            new: true,
            runValidators: true
        });
        if (!updated) {
            return sendError(res, 'Appointment not found', { statusCode: 404 });
        }
        return sendSuccess(res, updated, { message: 'Appointment updated' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- Delete ----
const deleteAppointments = async (req, res) => {
    try {
        const deleted = await Appointment.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return sendError(res, 'Appointment not found', { statusCode: 404 });
        }
        return sendSuccess(res, { id: deleted._id }, { message: 'Appointment deleted' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- PATCH /appointments/:id/status ----
const updateAppointmentStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) {
            return sendError(res, 'Appointment not found', { statusCode: 404 });
        }

        const allowed = STATUS_TRANSITIONS[appointment.status] || [];
        if (appointment.status === status) {
            return sendError(res, `Appointment is already '${status}'`, { statusCode: 400 });
        }
        if (!allowed.includes(status)) {
            return sendError(
                res,
                `Invalid status transition from '${appointment.status}' to '${status}'. Allowed: ${
                    allowed.length ? allowed.join(', ') : 'none'
                }`,
                { statusCode: 400 }
            );
        }

        // Side effects per target status
        if (status === 'checked_in') {
            appointment.checkedInAt = appointment.checkedInAt || new Date();
            if (!appointment.queueNumber) {
                appointment.queueNumber = await nextQueueNumber(
                    appointment.doctorId,
                    appointment.appointmentDate
                );
            }
        } else if (status === 'in_progress') {
            appointment.startedAt = appointment.startedAt || new Date();
        } else if (status === 'completed') {
            appointment.completedAt = appointment.completedAt || new Date();
        }

        appointment.status = status;
        await appointment.save();

        // Notify on confirmation
        if (status === 'confirmed') {
            notifications.onAppointmentConfirmed(appointment);
        }

        return sendSuccess(res, appointment, { message: `Status updated to '${status}'` });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- GET /appointments/queue/:doctorId ----
const getDoctorQueue = async (req, res) => {
    try {
        const { doctorId } = req.params;
        const queue = await Appointment.find({ doctorId, status: 'checked_in' }).sort({
            checkedInAt: 1
        });
        return sendSuccess(res, queue, { meta: { count: queue.length } });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- GET /appointments/calendar?doctorId=&startDate=&endDate= ----
const getCalendar = async (req, res) => {
    try {
        const { doctorId, startDate, endDate } = req.query;
        const appointments = await Appointment.find({
            doctorId,
            appointmentDate: { $gte: startDate, $lte: endDate }
        }).sort({ appointmentDate: 1, appointmentTime: 1 });

        // Group by date for an easy calendar view
        const calendar = {};
        for (const appt of appointments) {
            const key = appt.appointmentDate;
            if (!calendar[key]) calendar[key] = [];
            calendar[key].push(appt);
        }

        return sendSuccess(res, {
            doctorId,
            startDate,
            endDate,
            totalAppointments: appointments.length,
            days: calendar
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- GET /appointments/today?doctorId= ----
const getTodayAppointments = async (req, res) => {
    try {
        const { doctorId } = req.query;
        const { start, end } = dayRange(new Date());

        // appointmentDate is a string; match on createdAt range OR the date string.
        // We compare against the string YYYY-MM-DD form as primary key.
        const todayKey = start.toISOString().slice(0, 10);
        const filter = {
            $or: [
                { appointmentDate: todayKey },
                { appointmentDate: { $regex: `^${todayKey}` } }
            ]
        };
        if (doctorId) filter.doctorId = doctorId;

        const appointments = await Appointment.find(filter).sort({ appointmentTime: 1 });
        return sendSuccess(res, appointments, {
            meta: { date: todayKey, count: appointments.length }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- GET /appointments/stats?doctorId=&startDate=&endDate= ----
const getAppointmentStats = async (req, res) => {
    try {
        const { doctorId, startDate, endDate } = req.query;
        const match = {};
        if (doctorId) match.doctorId = doctorId;
        if (startDate || endDate) {
            match.appointmentDate = {};
            if (startDate) match.appointmentDate.$gte = startDate;
            if (endDate) match.appointmentDate.$lte = endDate;
        }

        const [byStatus, byType, totals] = await Promise.all([
            Appointment.aggregate([
                { $match: match },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]),
            Appointment.aggregate([
                { $match: match },
                { $group: { _id: '$type', count: { $sum: 1 } } }
            ]),
            Appointment.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: null,
                        total: { $sum: 1 },
                        totalRevenue: {
                            $sum: {
                                $cond: [{ $eq: ['$paymentStatus', 'paid'] }, { $ifNull: ['$fee', 0] }, 0]
                            }
                        }
                    }
                }
            ])
        ]);

        const statusCounts = byStatus.reduce((acc, s) => ({ ...acc, [s._id]: s.count }), {});
        const typeCounts = byType.reduce((acc, t) => ({ ...acc, [t._id || 'unspecified']: t.count }), {});

        return sendSuccess(res, {
            filters: { doctorId: doctorId || null, startDate: startDate || null, endDate: endDate || null },
            total: totals[0]?.total || 0,
            totalRevenue: totals[0]?.totalRevenue || 0,
            byStatus: statusCounts,
            byType: typeCounts
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- POST /appointments/:id/cancel ----
const cancelAppointment = async (req, res) => {
    try {
        const { cancellationReason, cancelledBy } = req.body;
        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) {
            return sendError(res, 'Appointment not found', { statusCode: 404 });
        }

        // Rule: cancellation allowed only from scheduled / confirmed
        if (!['scheduled', 'confirmed'].includes(appointment.status)) {
            return sendError(
                res,
                `Cannot cancel an appointment in '${appointment.status}' status. Only scheduled or confirmed appointments can be cancelled.`,
                { statusCode: 400 }
            );
        }

        appointment.status = 'cancelled';
        appointment.cancellationReason = cancellationReason;
        appointment.cancelledBy = cancelledBy;
        await appointment.save();

        // Notify patient + doctor of cancellation
        notifications.onAppointmentCancelled(appointment);

        return sendSuccess(res, appointment, { message: 'Appointment cancelled' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- POST /appointments/:id/reschedule ----
const rescheduleAppointment = async (req, res) => {
    try {
        const { appointmentDate, appointmentTime } = req.body;
        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) {
            return sendError(res, 'Appointment not found', { statusCode: 404 });
        }

        if (['completed', 'cancelled', 'no_show'].includes(appointment.status)) {
            return sendError(
                res,
                `Cannot reschedule an appointment in '${appointment.status}' status`,
                { statusCode: 400 }
            );
        }

        // Validate slot availability for the new date/time
        const conflict = await findSlotConflict(
            appointment.doctorId,
            appointmentDate,
            appointmentTime,
            appointment._id
        );
        if (conflict) {
            return sendError(res, 'The requested slot is already booked', { statusCode: 409 });
        }

        appointment.appointmentDate = appointmentDate;
        appointment.appointmentTime = appointmentTime;
        // Reschedule resets the lifecycle back to scheduled
        appointment.status = 'scheduled';
        appointment.checkedInAt = undefined;
        appointment.startedAt = undefined;
        appointment.queueNumber = undefined;
        appointment.reminderSent = false;
        appointment.reminders = { sent24h: false, sent1h: false };
        await appointment.save();

        return sendSuccess(res, appointment, { message: 'Appointment rescheduled' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---- GET /appointments/available-slots?doctorId=&date= ----
const getAvailableSlots = async (req, res) => {
    try {
        const { doctorId, date } = req.query;

        const doctor = mongoose.Types.ObjectId.isValid(doctorId)
            ? await Doctor.findById(doctorId)
            : null;
        if (!doctor) {
            return sendError(res, 'Doctor not found', { statusCode: 404 });
        }

        const allSlots = doctor.availableSlots || [];
        const booked = await Appointment.find({
            doctorId,
            appointmentDate: date,
            status: { $in: ACTIVE_STATUSES }
        }).select('appointmentTime');

        const bookedTimes = new Set(booked.map((b) => b.appointmentTime));
        const available = allSlots.filter((slot) => !bookedTimes.has(slot));

        return sendSuccess(res, {
            doctorId,
            date,
            totalSlots: allSlots.length,
            bookedSlots: [...bookedTimes],
            availableSlots: available
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    createAppointments,
    getAppointments,
    updateAppointments,
    deleteAppointments,
    updateAppointmentStatus,
    getDoctorQueue,
    getCalendar,
    getTodayAppointments,
    getAppointmentStats,
    cancelAppointment,
    rescheduleAppointment,
    getAvailableSlots
};

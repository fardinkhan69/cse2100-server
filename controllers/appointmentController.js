const Appointment = require('../models/AppointmentModel');

// CREATE appointment
const createAppointments = async (req, res) => {
    try {
        const {
            doctorId,
            patientName,
            userEmail,
            problemDescription,
            appointmentDate,
            appointmentTime
        } = req.body;

        // Basic required-field validation
        if (!doctorId || !patientName || !userEmail || !problemDescription || !appointmentDate || !appointmentTime) {
            return res.status(400).json({
                success: false,
                message: 'Required fields missing: doctorId, patientName, userEmail, problemDescription, appointmentDate, appointmentTime'
            });
        }

        const newAppointment = new Appointment({
            doctorId,
            patientName,
            userEmail,
            problemDescription,
            appointmentDate,
            appointmentTime
        });

        await newAppointment.save();

        return res.status(201).json({
            success: true,
            data: newAppointment
        });
    } catch (err) {
        if (err.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: Object.values(err.errors).map(e => e.message)
            });
        }
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

// READ appointments (optionally filtered by user email)
const getAppointments = async (req, res) => {
    try {
        const { email } = req.query;
        const filter = email ? { userEmail: String(email).toLowerCase() } : {};

        const appointments = await Appointment.find(filter).sort({ createdAt: -1 });

        // An empty list is a valid result, not an error.
        return res.status(200).json({
            success: true,
            count: appointments.length,
            data: appointments
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

// UPDATE appointment
const updateAppointments = async (req, res) => {
    try {
        const { id } = req.params;
        const updateData = { ...req.body };

        // Strip undefined values to allow true partial updates
        Object.keys(updateData).forEach(key => {
            if (updateData[key] === undefined) {
                delete updateData[key];
            }
        });

        const updatedAppointment = await Appointment.findByIdAndUpdate(
            id,
            updateData,
            { new: true, runValidators: true }
        );

        if (!updatedAppointment) {
            return res.status(404).json({
                success: false,
                message: 'Appointment not found'
            });
        }

        return res.status(200).json({
            success: true,
            data: updatedAppointment
        });
    } catch (err) {
        if (err.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: Object.values(err.errors).map(e => e.message)
            });
        }
        if (err.name === 'CastError') {
            return res.status(400).json({
                success: false,
                message: 'Invalid appointment id'
            });
        }
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

// DELETE appointment
const deleteAppointments = async (req, res) => {
    try {
        const { id } = req.params;

        const deletedAppointment = await Appointment.findByIdAndDelete(id);

        if (!deletedAppointment) {
            return res.status(404).json({
                success: false,
                message: 'Appointment not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Appointment deleted',
            data: deletedAppointment
        });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(400).json({
                success: false,
                message: 'Invalid appointment id'
            });
        }
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

module.exports = {
    getAppointments,
    updateAppointments,
    createAppointments,
    deleteAppointments
};

const Notification = require('../models/NotificationModel');
const { notifyRecipient, createAndSend } = require('../services/notificationService');
const { sendSuccess, sendError } = require('../utils/response');

// Build a recipient filter that matches by id or email
const recipientFilter = ({ recipientId, recipientEmail }) => {
    if (recipientId) return { recipientId };
    if (recipientEmail) return { recipientEmail: recipientEmail.toLowerCase() };
    return null;
};

// GET /notifications?recipientId=&status=&type=&page=&limit=
const listNotifications = async (req, res) => {
    try {
        const { recipientId, recipientEmail, status, type, page, limit } = req.query;
        const filter = {};
        if (recipientId) filter.recipientId = recipientId;
        if (recipientEmail) filter.recipientEmail = recipientEmail.toLowerCase();
        if (status) filter.status = status;
        if (type) filter.type = type;

        const skip = (page - 1) * limit;
        const [notifications, total] = await Promise.all([
            Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Notification.countDocuments(filter)
        ]);

        return sendSuccess(res, notifications, {
            meta: {
                pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 0 }
            }
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /notifications/unread-count?recipientId=
const getUnreadCount = async (req, res) => {
    try {
        const filter = recipientFilter(req.query);
        if (!filter) {
            return sendError(res, 'recipientId or recipientEmail is required', { statusCode: 400 });
        }
        filter.status = { $ne: 'read' };
        const count = await Notification.countDocuments(filter);
        return sendSuccess(res, { count });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PATCH /notifications/:id/read
const markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findByIdAndUpdate(
            req.params.id,
            { status: 'read', readAt: new Date() },
            { new: true }
        );
        if (!notification) return sendError(res, 'Notification not found', { statusCode: 404 });
        return sendSuccess(res, notification, { message: 'Marked as read' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// PATCH /notifications/read-all?recipientId=
const markAllAsRead = async (req, res) => {
    try {
        const filter = recipientFilter(req.query);
        if (!filter) {
            return sendError(res, 'recipientId or recipientEmail is required', { statusCode: 400 });
        }
        filter.status = { $ne: 'read' };
        const result = await Notification.updateMany(filter, {
            status: 'read',
            readAt: new Date()
        });
        return sendSuccess(res, { modified: result.modifiedCount }, { message: 'All marked as read' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// DELETE /notifications/:id
const deleteNotification = async (req, res) => {
    try {
        const notification = await Notification.findByIdAndDelete(req.params.id);
        if (!notification) return sendError(res, 'Notification not found', { statusCode: 404 });
        return sendSuccess(res, { id: notification._id }, { message: 'Notification deleted' });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// POST /notifications/send  (internal use / admin)
const sendNotification = async (req, res) => {
    try {
        const { recipientId, recipientEmail, type, title, message, channel, channels, metadata } =
            req.body;

        let created;
        if (Array.isArray(channels) && channels.length) {
            created = await notifyRecipient({
                recipientId,
                recipientEmail,
                type,
                title,
                message,
                metadata,
                channels
            });
        } else {
            created = [
                await createAndSend({
                    recipientId,
                    recipientEmail,
                    type,
                    title,
                    message,
                    channel,
                    metadata
                })
            ];
        }

        return sendSuccess(res, created, {
            statusCode: 201,
            message: 'Notification(s) created'
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    listNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    sendNotification
};

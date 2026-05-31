const Joi = require('joi');
const { pagination } = require('./common');
const {
    NOTIFICATION_TYPES,
    NOTIFICATION_CHANNELS,
    NOTIFICATION_STATUSES
} = require('../models/NotificationModel');

const listNotificationsQuerySchema = Joi.object({
    recipientId: Joi.string().trim(),
    recipientEmail: Joi.string().trim(),
    status: Joi.string().valid(...NOTIFICATION_STATUSES),
    type: Joi.string().valid(...NOTIFICATION_TYPES),
    page: pagination.page,
    limit: pagination.limit
});

const recipientQuerySchema = Joi.object({
    recipientId: Joi.string().trim(),
    recipientEmail: Joi.string().trim()
}).or('recipientId', 'recipientEmail');

const sendNotificationSchema = Joi.object({
    recipientId: Joi.string().trim(),
    recipientEmail: Joi.string().email(),
    type: Joi.string().valid(...NOTIFICATION_TYPES).default('general'),
    title: Joi.string().trim().min(1).max(200).required(),
    message: Joi.string().trim().min(1).max(2000).required(),
    channel: Joi.string().valid(...NOTIFICATION_CHANNELS).default('in_app'),
    channels: Joi.array().items(Joi.string().valid(...NOTIFICATION_CHANNELS)),
    metadata: Joi.object()
}).or('recipientId', 'recipientEmail');

module.exports = {
    listNotificationsQuerySchema,
    recipientQuerySchema,
    sendNotificationSchema
};

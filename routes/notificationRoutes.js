const express = require('express');
const router = express.Router();

const {
    listNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    sendNotification
} = require('../controllers/notificationController');

const verifyToken = require('../middlewares/verifytoken.middleware');
const checkRole = require('../middlewares/checkRole.middleware');
const auditLog = require('../middlewares/auditLog.middleware');
const validate = require('../middlewares/validate.middleware');
const { idParamSchema } = require('../validators/common');
const {
    listNotificationsQuerySchema,
    recipientQuerySchema,
    sendNotificationSchema
} = require('../validators/notificationValidator');

// All notification routes require auth; writes are audited
router.use('/notifications', verifyToken, auditLog('notification'));

// Static routes before param routes
router.get('/notifications/unread-count', validate(recipientQuerySchema, 'query'), getUnreadCount);
router.patch('/notifications/read-all', validate(recipientQuerySchema, 'query'), markAllAsRead);

router.get('/notifications', validate(listNotificationsQuerySchema, 'query'), listNotifications);

// Create + send (internal use / admin)
router.post(
    '/notifications/send',
    checkRole(['admin']),
    validate(sendNotificationSchema),
    sendNotification
);

router.patch('/notifications/:id/read', validate(idParamSchema, 'params'), markAsRead);
router.delete('/notifications/:id', validate(idParamSchema, 'params'), deleteNotification);

module.exports = router;

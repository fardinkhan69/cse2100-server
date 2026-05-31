const Invoice = require('../models/InvoiceModel');
const Payment = require('../models/PaymentModel');
const { sendSuccess, sendError } = require('../utils/response');

const buildDateMatch = (startDate, endDate) => {
    const match = {};
    if (startDate || endDate) {
        match.createdAt = {};
        if (startDate) match.createdAt.$gte = new Date(startDate);
        if (endDate) match.createdAt.$lte = new Date(endDate);
    }
    return match;
};

// GET /billing/stats?startDate=&endDate=
const getBillingStats = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const match = buildDateMatch(startDate, endDate);

        const [summary, byStatus, monthly, collected] = await Promise.all([
            Invoice.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: null,
                        totalInvoices: { $sum: 1 },
                        totalBilled: { $sum: '$grandTotal' },
                        totalCollected: { $sum: '$paidAmount' },
                        totalPending: {
                            $sum: {
                                $cond: [
                                    { $in: ['$status', ['cancelled', 'refunded']] },
                                    0,
                                    '$dueAmount'
                                ]
                            }
                        }
                    }
                }
            ]),
            Invoice.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 },
                        amount: { $sum: '$grandTotal' }
                    }
                }
            ]),
            // Monthly breakdown of billed amount
            Invoice.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
                        billed: { $sum: '$grandTotal' },
                        collected: { $sum: '$paidAmount' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ]),
            // Daily collected amount from actual payments
            Payment.aggregate([
                { $match: buildDateMatch(startDate, endDate) },
                {
                    $group: {
                        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                        collected: { $sum: '$amount' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ])
        ]);

        const statusBreakdown = byStatus.reduce(
            (acc, s) => ({ ...acc, [s._id]: { count: s.count, amount: s.amount } }),
            {}
        );

        return sendSuccess(res, {
            range: { startDate: startDate || null, endDate: endDate || null },
            totals: summary[0]
                ? {
                      totalInvoices: summary[0].totalInvoices,
                      totalBilled: Number((summary[0].totalBilled || 0).toFixed(2)),
                      totalCollected: Number((summary[0].totalCollected || 0).toFixed(2)),
                      totalPending: Number((summary[0].totalPending || 0).toFixed(2))
                  }
                : { totalInvoices: 0, totalBilled: 0, totalCollected: 0, totalPending: 0 },
            byStatus: statusBreakdown,
            monthlyBreakdown: monthly.map((m) => ({
                month: m._id,
                billed: Number((m.billed || 0).toFixed(2)),
                collected: Number((m.collected || 0).toFixed(2)),
                invoices: m.count
            })),
            dailyCollected: collected.map((d) => ({
                date: d._id,
                collected: Number((d.collected || 0).toFixed(2)),
                payments: d.count
            }))
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

// GET /billing/revenue-chart?period=daily|weekly|monthly&startDate=&endDate=
const getRevenueChart = async (req, res) => {
    try {
        const { period, startDate, endDate } = req.query;
        const match = buildDateMatch(startDate, endDate);

        const formats = {
            daily: '%Y-%m-%d',
            weekly: '%G-W%V', // ISO week-year and week number
            monthly: '%Y-%m'
        };
        const format = formats[period] || formats.daily;

        const data = await Payment.aggregate([
            { $match: match },
            {
                $group: {
                    _id: { $dateToString: { format, date: '$createdAt' } },
                    revenue: { $sum: '$amount' },
                    transactions: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        return sendSuccess(res, {
            period,
            range: { startDate: startDate || null, endDate: endDate || null },
            points: data.map((d) => ({
                period: d._id,
                revenue: Number((d.revenue || 0).toFixed(2)),
                transactions: d.transactions
            }))
        });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = { getBillingStats, getRevenueChart };

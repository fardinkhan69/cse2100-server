const Patient = require('../models/PatientModel');
const Appointment = require('../models/AppointmentModel');
const Invoice = require('../models/InvoiceModel');
const Payment = require('../models/PaymentModel');
const Doctor = require('../models/DoctorsModel');
const MedicalRecord = require('../models/MedicalRecordModel');
const { sendSuccess, sendError } = require('../utils/response');
const { getOrSet, keyFromRequest } = require('../utils/cache');
const { toDateKey } = require('../utils/datetime');

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------
const startOfDay = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
};
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const startOfWeek = (d) => {
    // Week starts on Monday
    const x = startOfDay(d);
    const day = x.getDay();
    const diff = day === 0 ? 6 : day - 1;
    x.setDate(x.getDate() - diff);
    return x;
};
const addDays = (d, n) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
};

// $dateToString format per groupBy
const FORMAT = { day: '%Y-%m-%d', week: '%Y-%m-%d', month: '%Y-%m' };

// Build a createdAt range match
const createdAtMatch = (startDate, endDate) => {
    const m = {};
    if (startDate) m.$gte = new Date(startDate);
    if (endDate) m.$lte = new Date(endDate);
    return Object.keys(m).length ? { createdAt: m } : {};
};

// Default range: last 30 days if not provided
const resolveRange = (startDate, endDate) => {
    const end = endDate ? new Date(endDate) : new Date();
    const start = startDate ? new Date(startDate) : addDays(end, -30);
    return { start, end };
};

const sumPayments = async (start, end) => {
    const res = await Payment.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end } } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    return res[0]?.total || 0;
};

const pctChange = (current, previous) => {
    if (!previous) return current ? 100 : 0;
    return Number((((current - previous) / previous) * 100).toFixed(2));
};

// ---------------------------------------------------------------------------
// GET /analytics/dashboard
// ---------------------------------------------------------------------------
const getDashboard = async (req, res) => {
    try {
        const data = await getOrSet(keyFromRequest(req), async () => {
            const now = new Date();
            const todayKey = toDateKey(now);
            const weekStart = startOfWeek(now);
            const monthStart = startOfMonth(now);

            const weekStartKey = toDateKey(weekStart);
            const weekEndKey = toDateKey(addDays(weekStart, 6));
            const monthEndKey = toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));
            const monthStartKey = toDateKey(monthStart);

            const [
                totalPatients,
                newPatientsThisMonth,
                apptToday,
                apptThisWeek,
                apptThisMonth,
                activeDoctors,
                pending
            ] = await Promise.all([
                Patient.countDocuments({ isDeleted: false }),
                Patient.countDocuments({ isDeleted: false, createdAt: { $gte: monthStart } }),
                Appointment.countDocuments({ appointmentDate: todayKey }),
                Appointment.countDocuments({
                    appointmentDate: { $gte: weekStartKey, $lte: weekEndKey }
                }),
                Appointment.countDocuments({
                    appointmentDate: { $gte: monthStartKey, $lte: monthEndKey }
                }),
                Doctor.countDocuments(),
                Invoice.aggregate([
                    { $match: { status: { $nin: ['cancelled', 'refunded'] } } },
                    { $group: { _id: null, total: { $sum: '$dueAmount' } } }
                ])
            ]);

            // Revenue (collected) for current vs previous periods
            const [revToday, revWeek, revMonth] = await Promise.all([
                sumPayments(startOfDay(now), now),
                sumPayments(weekStart, now),
                sumPayments(monthStart, now)
            ]);
            const [prevDay, prevWeek, prevMonth] = await Promise.all([
                sumPayments(addDays(startOfDay(now), -1), startOfDay(now)),
                sumPayments(addDays(weekStart, -7), weekStart),
                sumPayments(startOfMonth(addDays(monthStart, -1)), monthStart)
            ]);

            return {
                patients: {
                    total: totalPatients,
                    newThisMonth: newPatientsThisMonth
                },
                appointments: {
                    today: apptToday,
                    thisWeek: apptThisWeek,
                    thisMonth: apptThisMonth
                },
                revenue: {
                    today: Number(revToday.toFixed(2)),
                    thisWeek: Number(revWeek.toFixed(2)),
                    thisMonth: Number(revMonth.toFixed(2)),
                    change: {
                        todayPct: pctChange(revToday, prevDay),
                        weekPct: pctChange(revWeek, prevWeek),
                        monthPct: pctChange(revMonth, prevMonth)
                    }
                },
                pendingPaymentsTotal: Number((pending[0]?.total || 0).toFixed(2)),
                activeDoctors,
                avgAppointmentsPerDoctor: activeDoctors
                    ? Number((apptThisMonth / activeDoctors).toFixed(2))
                    : 0
            };
        });

        return sendSuccess(res, data);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---------------------------------------------------------------------------
// GET /analytics/appointments
// ---------------------------------------------------------------------------
const getAppointmentAnalytics = async (req, res) => {
    try {
        const data = await getOrSet(keyFromRequest(req), async () => {
            const { groupBy } = req.query;
            const { start, end } = resolveRange(req.query.startDate, req.query.endDate);
            const startKey = toDateKey(start);
            const endKey = toDateKey(end);
            const unit = groupBy;
            const format = FORMAT[groupBy];

            const dateMatch = { appointmentDate: { $gte: startKey, $lte: endKey } };

            const [overTime, byStatus, byType, waitTime, totals] = await Promise.all([
                Appointment.aggregate([
                    { $match: dateMatch },
                    {
                        $addFields: {
                            _d: {
                                $dateFromString: {
                                    dateString: '$appointmentDate',
                                    onError: null,
                                    onNull: null
                                }
                            }
                        }
                    },
                    { $match: { _d: { $ne: null } } },
                    { $group: { _id: { $dateTrunc: { date: '$_d', unit } }, count: { $sum: 1 } } },
                    { $sort: { _id: 1 } },
                    {
                        $project: {
                            _id: 0,
                            period: { $dateToString: { date: '$_id', format } },
                            count: 1
                        }
                    }
                ]),
                Appointment.aggregate([
                    { $match: dateMatch },
                    { $group: { _id: '$status', count: { $sum: 1 } } }
                ]),
                Appointment.aggregate([
                    { $match: dateMatch },
                    { $group: { _id: '$type', count: { $sum: 1 } } }
                ]),
                Appointment.aggregate([
                    {
                        $match: {
                            ...dateMatch,
                            checkedInAt: { $ne: null },
                            startedAt: { $ne: null }
                        }
                    },
                    {
                        $group: {
                            _id: null,
                            avgMs: { $avg: { $subtract: ['$startedAt', '$checkedInAt'] } }
                        }
                    }
                ]),
                Appointment.aggregate([
                    { $match: dateMatch },
                    {
                        $group: {
                            _id: null,
                            total: { $sum: 1 },
                            cancelled: {
                                $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
                            },
                            noShow: { $sum: { $cond: [{ $eq: ['$status', 'no_show'] }, 1, 0] } }
                        }
                    }
                ])
            ]);

            const t = totals[0] || { total: 0, cancelled: 0, noShow: 0 };
            const reduceCounts = (arr) =>
                arr.reduce((acc, x) => ({ ...acc, [x._id || 'unspecified']: x.count }), {});

            return {
                range: { startDate: startKey, endDate: endKey, groupBy },
                countOverTime: overTime,
                byStatus: reduceCounts(byStatus),
                byType: reduceCounts(byType),
                total: t.total,
                cancellationRate: t.total ? Number(((t.cancelled / t.total) * 100).toFixed(2)) : 0,
                noShowRate: t.total ? Number(((t.noShow / t.total) * 100).toFixed(2)) : 0,
                averageWaitTimeMinutes: waitTime[0]?.avgMs
                    ? Number((waitTime[0].avgMs / 60000).toFixed(1))
                    : 0
            };
        });

        return sendSuccess(res, data);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---------------------------------------------------------------------------
// GET /analytics/revenue
// ---------------------------------------------------------------------------
const getRevenueAnalytics = async (req, res) => {
    try {
        const data = await getOrSet(keyFromRequest(req), async () => {
            const { groupBy } = req.query;
            const { start, end } = resolveRange(req.query.startDate, req.query.endDate);
            const unit = groupBy;
            const format = FORMAT[groupBy];
            const range = { createdAt: { $gte: start, $lte: end } };

            const [overTime, byCategory, byDoctor, byMethod, outstanding] = await Promise.all([
                Payment.aggregate([
                    { $match: range },
                    {
                        $group: {
                            _id: { $dateTrunc: { date: '$createdAt', unit } },
                            revenue: { $sum: '$amount' },
                            transactions: { $sum: 1 }
                        }
                    },
                    { $sort: { _id: 1 } },
                    {
                        $project: {
                            _id: 0,
                            period: { $dateToString: { date: '$_id', format } },
                            revenue: 1,
                            transactions: 1
                        }
                    }
                ]),
                Invoice.aggregate([
                    { $match: range },
                    { $unwind: '$items' },
                    {
                        $lookup: {
                            from: 'servicecatalogs',
                            localField: 'items.serviceId',
                            foreignField: '_id',
                            as: 'svc'
                        }
                    },
                    {
                        $addFields: {
                            category: { $ifNull: [{ $first: '$svc.category' }, 'uncategorized'] }
                        }
                    },
                    {
                        $group: {
                            _id: '$category',
                            revenue: { $sum: '$items.total' },
                            items: { $sum: 1 }
                        }
                    },
                    { $sort: { revenue: -1 } }
                ]),
                Invoice.aggregate([
                    { $match: range },
                    {
                        $group: {
                            _id: { doctorId: '$doctorId', doctorName: '$doctorName' },
                            revenue: { $sum: '$grandTotal' },
                            collected: { $sum: '$paidAmount' },
                            invoices: { $sum: 1 }
                        }
                    },
                    { $sort: { revenue: -1 } }
                ]),
                Payment.aggregate([
                    { $match: range },
                    {
                        $group: {
                            _id: '$paymentMethod',
                            amount: { $sum: '$amount' },
                            count: { $sum: 1 }
                        }
                    },
                    { $sort: { amount: -1 } }
                ]),
                Invoice.aggregate([
                    { $match: { status: { $nin: ['cancelled', 'refunded'] } } },
                    { $group: { _id: null, total: { $sum: '$dueAmount' } } }
                ])
            ]);

            return {
                range: { startDate: toDateKey(start), endDate: toDateKey(end), groupBy },
                revenueOverTime: overTime.map((p) => ({
                    period: p.period,
                    revenue: Number((p.revenue || 0).toFixed(2)),
                    transactions: p.transactions
                })),
                byServiceCategory: byCategory.map((c) => ({
                    category: c._id,
                    revenue: Number((c.revenue || 0).toFixed(2)),
                    items: c.items
                })),
                byDoctor: byDoctor.map((d) => ({
                    doctorId: d._id.doctorId || null,
                    doctorName: d._id.doctorName || 'Unknown',
                    revenue: Number((d.revenue || 0).toFixed(2)),
                    collected: Number((d.collected || 0).toFixed(2)),
                    invoices: d.invoices
                })),
                paymentMethodDistribution: byMethod.map((m) => ({
                    method: m._id || 'unspecified',
                    amount: Number((m.amount || 0).toFixed(2)),
                    count: m.count
                })),
                outstandingAmount: Number((outstanding[0]?.total || 0).toFixed(2))
            };
        });

        return sendSuccess(res, data);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---------------------------------------------------------------------------
// GET /analytics/patients
// ---------------------------------------------------------------------------
const getPatientAnalytics = async (req, res) => {
    try {
        const data = await getOrSet(keyFromRequest(req), async () => {
            const { start, end } = resolveRange(req.query.startDate, req.query.endDate);
            const range = { createdAt: { $gte: start, $lte: end }, isDeleted: false };

            const [newOverTime, ageGroups, byGender, topConditions, topDiagnoses, retention] =
                await Promise.all([
                    Patient.aggregate([
                        { $match: range },
                        {
                            $group: {
                                _id: { $dateTrunc: { date: '$createdAt', unit: 'day' } },
                                count: { $sum: 1 }
                            }
                        },
                        { $sort: { _id: 1 } },
                        {
                            $project: {
                                _id: 0,
                                period: { $dateToString: { date: '$_id', format: '%Y-%m-%d' } },
                                count: 1
                            }
                        }
                    ]),
                    Patient.aggregate([
                        { $match: { isDeleted: false } },
                        {
                            $addFields: {
                                age: {
                                    $cond: [
                                        { $ifNull: ['$dateOfBirth', false] },
                                        {
                                            $dateDiff: {
                                                startDate: '$dateOfBirth',
                                                endDate: '$$NOW',
                                                unit: 'year'
                                            }
                                        },
                                        null
                                    ]
                                }
                            }
                        },
                        {
                            $bucket: {
                                groupBy: '$age',
                                boundaries: [0, 18, 30, 45, 60, 200],
                                default: 'unknown',
                                output: { count: { $sum: 1 } }
                            }
                        }
                    ]),
                    Patient.aggregate([
                        { $match: { isDeleted: false } },
                        { $group: { _id: '$gender', count: { $sum: 1 } } }
                    ]),
                    Patient.aggregate([
                        { $match: { isDeleted: false } },
                        { $unwind: '$chronicConditions' },
                        { $group: { _id: '$chronicConditions', count: { $sum: 1 } } },
                        { $sort: { count: -1 } },
                        { $limit: 10 }
                    ]),
                    MedicalRecord.aggregate([
                        { $unwind: '$diagnosis' },
                        { $group: { _id: '$diagnosis', count: { $sum: 1 } } },
                        { $sort: { count: -1 } },
                        { $limit: 10 }
                    ]),
                    Appointment.aggregate([
                        { $group: { _id: '$userEmail', visits: { $sum: 1 } } },
                        {
                            $group: {
                                _id: null,
                                patientsWithVisits: { $sum: 1 },
                                returningPatients: {
                                    $sum: { $cond: [{ $gte: ['$visits', 2] }, 1, 0] }
                                }
                            }
                        }
                    ])
                ]);

            const ageLabels = {
                0: '0-17',
                18: '18-29',
                30: '30-44',
                45: '45-59',
                60: '60+',
                unknown: 'unknown'
            };
            const r = retention[0] || { patientsWithVisits: 0, returningPatients: 0 };

            return {
                range: { startDate: toDateKey(start), endDate: toDateKey(end) },
                newPatientsOverTime: newOverTime,
                demographics: {
                    ageGroups: ageGroups.map((b) => ({
                        group: ageLabels[b._id] ?? String(b._id),
                        count: b.count
                    })),
                    gender: byGender.reduce(
                        (acc, g) => ({ ...acc, [g._id || 'unspecified']: g.count }),
                        {}
                    )
                },
                topConditions: topConditions.map((c) => ({ condition: c._id, count: c.count })),
                topDiagnoses: topDiagnoses.map((d) => ({ diagnosis: d._id, count: d.count })),
                retentionRate: r.patientsWithVisits
                    ? Number(((r.returningPatients / r.patientsWithVisits) * 100).toFixed(2))
                    : 0
            };
        });

        return sendSuccess(res, data);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---------------------------------------------------------------------------
// GET /analytics/doctors
// ---------------------------------------------------------------------------
const getDoctorAnalytics = async (req, res) => {
    try {
        const data = await getOrSet(keyFromRequest(req), async () => {
            const { start, end } = resolveRange(req.query.startDate, req.query.endDate);
            const startKey = toDateKey(start);
            const endKey = toDateKey(end);
            const apptMatch = { appointmentDate: { $gte: startKey, $lte: endKey } };
            const invMatch = { createdAt: { $gte: start, $lte: end } };

            const [apptAgg, revAgg, doctors] = await Promise.all([
                Appointment.aggregate([
                    { $match: apptMatch },
                    {
                        $group: {
                            _id: '$doctorId',
                            appointments: { $sum: 1 },
                            avgConsultationMs: {
                                $avg: {
                                    $cond: [
                                        {
                                            $and: [
                                                { $ne: ['$startedAt', null] },
                                                { $ne: ['$completedAt', null] }
                                            ]
                                        },
                                        { $subtract: ['$completedAt', '$startedAt'] },
                                        null
                                    ]
                                }
                            }
                        }
                    }
                ]),
                Invoice.aggregate([
                    { $match: invMatch },
                    { $group: { _id: '$doctorId', revenue: { $sum: '$grandTotal' } } }
                ]),
                Doctor.find().select('name rating')
            ]);

            const apptMap = new Map(apptAgg.map((a) => [String(a._id), a]));
            const revMap = new Map(revAgg.map((r) => [String(r._id), r.revenue]));

            // Union of doctor ids from the registry + those seen in data
            const ids = new Set([
                ...doctors.map((d) => String(d._id)),
                ...apptMap.keys(),
                ...revMap.keys()
            ]);

            const doctorInfo = new Map(
                doctors.map((d) => [String(d._id), { name: d.name, rating: d.rating }])
            );

            const rows = [...ids].map((id) => {
                const appt = apptMap.get(id);
                const info = doctorInfo.get(id) || {};
                return {
                    doctorId: id,
                    doctorName: info.name || 'Unknown',
                    appointments: appt?.appointments || 0,
                    revenue: Number((revMap.get(id) || 0).toFixed(2)),
                    avgConsultationMinutes: appt?.avgConsultationMs
                        ? Number((appt.avgConsultationMs / 60000).toFixed(1))
                        : 0,
                    rating: info.rating ?? null
                };
            });

            rows.sort((a, b) => b.appointments - a.appointments);

            return { range: { startDate: startKey, endDate: endKey }, doctors: rows };
        });

        return sendSuccess(res, data);
    } catch (err) {
        return sendError(res, err.message);
    }
};

// ---------------------------------------------------------------------------
// GET /reports/export?type=&format=&startDate=&endDate=
// ---------------------------------------------------------------------------
const toCsv = (rows) => {
    if (!rows.length) return '';
    const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const escape = (v) => {
        if (v === null || v === undefined) return '';
        const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [headers.join(',')];
    for (const row of rows) lines.push(headers.map((h) => escape(row[h])).join(','));
    return lines.join('\n');
};

const exportReport = async (req, res) => {
    try {
        const { type, format } = req.query;
        const { start, end } = resolveRange(req.query.startDate, req.query.endDate);

        let rows = [];
        if (type === 'appointments') {
            const startKey = toDateKey(start);
            const endKey = toDateKey(end);
            rows = await Appointment.find({
                appointmentDate: { $gte: startKey, $lte: endKey }
            }).lean();
        } else if (type === 'revenue') {
            rows = await Invoice.find({ createdAt: { $gte: start, $lte: end } }).lean();
        } else if (type === 'patients') {
            rows = await Patient.find({
                isDeleted: false,
                createdAt: { $gte: start, $lte: end }
            }).lean();
        }

        if (format === 'csv') {
            const csv = toCsv(rows.map((r) => ({ ...r, _id: String(r._id) })));
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader(
                'Content-Disposition',
                `attachment; filename="${type}-${toDateKey(start)}-to-${toDateKey(end)}.csv"`
            );
            return res.status(200).send(csv);
        }

        return sendSuccess(res, rows, { meta: { type, count: rows.length } });
    } catch (err) {
        return sendError(res, err.message);
    }
};

module.exports = {
    getDashboard,
    getAppointmentAnalytics,
    getRevenueAnalytics,
    getPatientAnalytics,
    getDoctorAnalytics,
    exportReport
};

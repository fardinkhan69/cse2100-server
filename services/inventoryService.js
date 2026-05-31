const Medicine = require('../models/MedicineModel');
const StockTransaction = require('../models/StockTransactionModel');

/** Error carrying an HTTP status code so controllers can map it cleanly. */
class InventoryError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
    }
}

/**
 * Add stock to a medicine (purchase / return). Atomic via $inc.
 */
const recordStockIn = async ({
    medicineId,
    quantity,
    unitPrice,
    type = 'purchase',
    referenceId,
    notes,
    performedBy
}) => {
    const medicine = await Medicine.findByIdAndUpdate(
        medicineId,
        { $inc: { quantity } },
        { new: true }
    );
    if (!medicine) throw new InventoryError('Medicine not found', 404);

    const previousStock = medicine.quantity - quantity;
    const effectiveUnitPrice = typeof unitPrice === 'number' ? unitPrice : medicine.costPrice;

    const transaction = await StockTransaction.create({
        medicineId: medicine._id,
        type,
        quantity, // positive (in)
        previousStock,
        newStock: medicine.quantity,
        unitPrice: effectiveUnitPrice,
        totalAmount: Number((effectiveUnitPrice * quantity).toFixed(2)),
        referenceId,
        performedBy,
        notes
    });

    return { medicine, transaction };
};

/**
 * Dispense (sell) medicine. Checks availability atomically: the update only
 * succeeds when quantity >= requested, preventing overselling under concurrency.
 */
const dispenseMedicine = async ({ medicineId, quantity, referenceId, notes, performedBy }) => {
    const existing = await Medicine.findById(medicineId);
    if (!existing) throw new InventoryError('Medicine not found', 404);

    const medicine = await Medicine.findOneAndUpdate(
        { _id: medicineId, quantity: { $gte: quantity } },
        { $inc: { quantity: -quantity } },
        { new: true }
    );
    if (!medicine) {
        throw new InventoryError(
            `Insufficient stock: ${existing.quantity} available, ${quantity} requested`,
            400
        );
    }

    const previousStock = medicine.quantity + quantity;
    const unitPrice = medicine.unitPrice;

    const transaction = await StockTransaction.create({
        medicineId: medicine._id,
        type: 'sale',
        quantity: -quantity, // negative (out)
        previousStock,
        newStock: medicine.quantity,
        unitPrice,
        totalAmount: Number((unitPrice * quantity).toFixed(2)),
        referenceId,
        performedBy,
        notes
    });

    return { medicine, transaction, lowStock: medicine.quantity <= medicine.minStockLevel };
};

/**
 * Best-effort: dispense one unit per medication on a prescription when a
 * matching active medicine is found and has stock. Never throws; returns a
 * per-medication report. Intended for optional auto-dispense.
 */
const dispenseForPrescription = async (prescription, performedBy) => {
    const results = [];
    const meds = Array.isArray(prescription.medications) ? prescription.medications : [];

    for (const med of meds) {
        const name = (med.name || '').trim();
        if (!name) continue;
        const qty = Number(med.quantity) > 0 ? Number(med.quantity) : 1;

        const medicine = await Medicine.findOne({
            isActive: true,
            $or: [
                { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
                { genericName: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
            ]
        });

        if (!medicine) {
            results.push({ medication: name, status: 'skipped', reason: 'not_found' });
            continue;
        }

        try {
            const { transaction } = await dispenseMedicine({
                medicineId: medicine._id,
                quantity: qty,
                referenceId: prescription._id ? String(prescription._id) : undefined,
                notes: `Auto-dispensed for prescription`,
                performedBy
            });
            results.push({
                medication: name,
                status: 'dispensed',
                quantity: qty,
                transactionId: transaction._id
            });
        } catch (err) {
            results.push({ medication: name, status: 'skipped', reason: err.message });
        }
    }
    return results;
};

/** Aggregate overall inventory statistics. */
const getInventoryStats = async () => {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [valuation, lowStock, expired, expiringSoon] = await Promise.all([
        Medicine.aggregate([
            { $match: { isActive: true } },
            {
                $group: {
                    _id: null,
                    totalItems: { $sum: 1 },
                    totalUnits: { $sum: '$quantity' },
                    inventoryValue: { $sum: { $multiply: ['$costPrice', '$quantity'] } },
                    retailValue: { $sum: { $multiply: ['$unitPrice', '$quantity'] } }
                }
            }
        ]),
        Medicine.countDocuments({
            isActive: true,
            $expr: { $lte: ['$quantity', '$minStockLevel'] }
        }),
        Medicine.countDocuments({ isActive: true, expiryDate: { $lt: now } }),
        Medicine.countDocuments({
            isActive: true,
            expiryDate: { $gte: now, $lte: in30Days }
        })
    ]);

    const v = valuation[0] || {};
    return {
        totalItems: v.totalItems || 0,
        totalUnits: v.totalUnits || 0,
        inventoryValue: Number((v.inventoryValue || 0).toFixed(2)),
        retailValue: Number((v.retailValue || 0).toFixed(2)),
        lowStockCount: lowStock,
        expiredCount: expired,
        expiringSoonCount: expiringSoon
    };
};

module.exports = {
    InventoryError,
    recordStockIn,
    dispenseMedicine,
    dispenseForPrescription,
    getInventoryStats
};

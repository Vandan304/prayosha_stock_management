import crypto from 'crypto';
import mongoose from 'mongoose';
import GoldBalanceTransaction from '../models/GoldBalanceTransaction.js';
import Jeweller from '../models/Jeweller.js';

export const ALLOWED_SELECTION_TYPES = ['Fine', 'Rate Cut', 'Both'];

export const round3 = (v) => Number((Number(v) || 0).toFixed(3));
export const round2 = (v) => Number((Number(v) || 0).toFixed(2));

const createError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const makeTxnId = (prefix = 'GB') => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
};

const parseNonNegativeNumber = (value, label) => {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw createError(`${label} must be a valid non-negative number.`, 400);
  }
  return num;
};

/**
 * Validates Fine / Rate Cut / Both selection and returns normalized values.
 * Hidden/unselected fields are strictly zeroed out.
 */
export const validateAndComputeSettlement = (input = {}, { requireSelection = true } = {}) => {
  const rawType = String(input.selectionType || input.settlementType || '').trim();

  if (!rawType) {
    if (requireSelection) {
      throw createError('Please select Fine / Rate Cut Type (Fine, Rate Cut, or Both).', 400);
    }
    return {
      selectionType: '',
      fineWeight: 0,
      todaysRate: 0,
      rateCutAmount: 0,
      rateCutWeight: 0,
      receivedFine: 0,
    };
  }

  if (!ALLOWED_SELECTION_TYPES.includes(rawType)) {
    throw createError(
      `Invalid Fine / Rate Cut Type. Must be one of: ${ALLOWED_SELECTION_TYPES.join(', ')}.`,
      400
    );
  }

  let fineWeight = 0;
  let todaysRate = 0;
  let rateCutAmount = 0;
  let rateCutWeight = 0;

  if (rawType === 'Fine' || rawType === 'Both') {
    const fw = parseNonNegativeNumber(input.fineWeight, 'Fine Weight');
    if (fw === null) {
      throw createError('Fine Weight is required when Fine or Both is selected.', 400);
    }
    fineWeight = round3(fw);
  }

  if (rawType === 'Rate Cut' || rawType === 'Both') {
    const rate = parseNonNegativeNumber(input.todaysRate, "Today's Rate");
    if (rate === null || rate <= 0) {
      throw createError("Today's Rate must be greater than zero when Rate Cut or Both is selected.", 400);
    }
    const amt = parseNonNegativeNumber(input.rateCutAmount, 'Rate Cut Amount');
    if (amt === null) {
      throw createError('Rate Cut Amount is required when Rate Cut or Both is selected.', 400);
    }
    todaysRate = round2(rate);
    rateCutAmount = round2(amt);
    rateCutWeight = rateCutAmount > 0 ? round3((rateCutAmount * 10) / todaysRate) : 0;
  }

  const receivedFine = round3(fineWeight + rateCutWeight);
  if (receivedFine < 0 || !Number.isFinite(receivedFine)) {
    throw createError('Received Fine cannot be negative or invalid.', 400);
  }

  return {
    selectionType: rawType,
    fineWeight,
    todaysRate,
    rateCutAmount,
    rateCutWeight,
    receivedFine,
  };
};

/**
 * Computes the authoritative outstanding fine balance for a jeweller
 * directly from their chronological ledger entries.
 * Opening Fine is counted EXACTLY ONCE:
 *   - If an OPENING ledger entry exists, it is already included in totalFineAdded.
 *   - Only if NO OPENING ledger entry exists (legacy jeweller), add jeweller.openingFineBalance.
 */
export const getJewellerOutstandingBalance = async (jewellerId) => {
  if (!mongoose.Types.ObjectId.isValid(jewellerId)) {
    throw createError('Invalid Jeweller ID.', 400);
  }
  const jId = new mongoose.Types.ObjectId(jewellerId);
  const jeweller = await Jeweller.findById(jId).select('openingFineBalance currentFineBalance');
  if (!jeweller) {
    throw createError('Jeweller not found.', 404);
  }

  const agg = await GoldBalanceTransaction.aggregate([
    { $match: { jeweller: jId } },
    {
      $group: {
        _id: null,
        totalFineAdded: { $sum: { $ifNull: ['$fineAdded', 0] } },
        totalReceivedFine: { $sum: { $ifNull: ['$totalReceivedFine', 0] } },
        openingCount: {
          $sum: { $cond: [{ $eq: ['$entryType', 'OPENING'] }, 1, 0] },
        },
        txnCount: { $sum: 1 },
      },
    },
  ]);

  if (!agg[0] || agg[0].txnCount === 0) {
    return round3(jeweller.openingFineBalance || 0);
  }

  const hasOpeningTxn = agg[0].openingCount > 0;
  const legacyOpening = hasOpeningTxn ? 0 : Number(jeweller.openingFineBalance || 0);
  const balance = round3(legacyOpening + agg[0].totalFineAdded - agg[0].totalReceivedFine);
  return balance;
};

/**
 * Corrects a jeweller's historical opening fine balance via an audited
 * OPENING_ADJUSTMENT ledger entry without overwriting the original OPENING entry.
 */
export const adjustOpeningFine = async (jewellerId, { newOpeningFine, reason }, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(jewellerId)) {
    throw createError('Invalid Jeweller ID.', 400);
  }
  const rawNew = Number(newOpeningFine);
  if (newOpeningFine === undefined || newOpeningFine === null || newOpeningFine === '' || !Number.isFinite(rawNew) || rawNew < 0) {
    throw createError('New Opening Fine must be a valid non-negative number.', 400);
  }
  const cleanNew = round3(rawNew);
  const cleanReason = String(reason || '').trim();
  if (!cleanReason) {
    throw createError('Reason is required for an opening fine adjustment.', 400);
  }

  const jeweller = await Jeweller.findById(jewellerId);
  if (!jeweller) {
    throw createError('Jeweller not found.', 404);
  }

  const previousOpening = round3(jeweller.openingFineBalance || 0);
  const adjustment = round3(cleanNew - previousOpening);
  if (adjustment === 0) {
    throw createError('New Opening Fine is the same as the current Opening Fine.', 400);
  }

  const balanceBefore = await getJewellerOutstandingBalance(jewellerId);
  const balanceAfter = round3(balanceBefore + adjustment);
  const datePart = new Date().toISOString().slice(0, 10);

  const txn = await GoldBalanceTransaction.create({
    transactionId: makeTxnId('OADJ'),
    jeweller: jeweller._id,
    transactionDate: datePart,
    source: 'Opening',
    bill: null,
    billNumber: '',
    entryType: 'OPENING_ADJUSTMENT',
    selectionType: 'None',
    fineAdded: adjustment > 0 ? adjustment : 0,
    fineWeight: 0,
    todaysRate: 0,
    rateCutAmount: 0,
    rateCutWeight: 0,
    totalReceivedFine: adjustment < 0 ? round3(Math.abs(adjustment)) : 0,
    balanceBefore,
    balanceAfter,
    referenceNote: `Opening Fine adjusted from ${previousOpening.toFixed(3)} to ${cleanNew.toFixed(3)} gm (${adjustment > 0 ? '+' : ''}${adjustment.toFixed(3)} gm). Reason: ${cleanReason}`,
    createdBy: adminId || null,
  });

  jeweller.openingFineBalance = cleanNew;
  jeweller.currentFineBalance = balanceAfter;
  jeweller.updatedBy = adminId || jeweller.updatedBy;
  await jeweller.save();

  return {
    transaction: txn,
    previousOpening,
    newOpening: cleanNew,
    adjustment,
    outstandingBalance: balanceAfter,
  };
};

/**
 * Returns the jeweller's transaction history (newest first for UI) with optional filters.
 */
export const getJewellerLedger = async (jewellerId, filters = {}) => {
  if (!mongoose.Types.ObjectId.isValid(jewellerId)) {
    throw createError('Invalid Jeweller ID.', 400);
  }
  const jId = new mongoose.Types.ObjectId(jewellerId);
  const query = { jeweller: jId };

  if (filters.startDate || filters.endDate) {
    query.transactionDate = {};
    if (filters.startDate && /^\d{4}-\d{2}-\d{2}$/.test(String(filters.startDate))) {
      query.transactionDate.$gte = String(filters.startDate);
    }
    if (filters.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(filters.endDate))) {
      query.transactionDate.$lte = String(filters.endDate);
    }
    if (Object.keys(query.transactionDate).length === 0) delete query.transactionDate;
  }

  if (ALLOWED_SELECTION_TYPES.includes(filters.selectionType)) {
    query.selectionType = filters.selectionType;
  }

  if (['Opening', 'Bill', 'Independent'].includes(filters.source)) {
    query.source = filters.source;
  }

  const [transactions, outstandingBalance] = await Promise.all([
    GoldBalanceTransaction.find(query)
      .sort({ transactionDate: -1, createdAt: -1 })
      .populate('createdBy', 'name email'),
    getJewellerOutstandingBalance(jewellerId),
  ]);

  return {
    outstandingBalance,
    transactions,
  };
};

/**
 * Records a standalone Fine / Rate Cut / Both receipt for a jeweller
 * without creating any fake bill.
 */
export const createIndependentTransaction = async (jewellerId, payload = {}, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(jewellerId)) {
    throw createError('Invalid Jeweller ID.', 400);
  }

  const jeweller = await Jeweller.findById(jewellerId);
  if (!jeweller) {
    throw createError('Jeweller not found.', 404);
  }

  const settlement = validateAndComputeSettlement(payload, { requireSelection: true });
  const balanceBefore = await getJewellerOutstandingBalance(jewellerId);

  if (settlement.receivedFine > balanceBefore) {
    throw createError(
      `Received Fine (${settlement.receivedFine.toFixed(3)} gm) exceeds the outstanding balance (${balanceBefore.toFixed(3)} gm). Cannot create a negative balance.`,
      400
    );
  }

  const balanceAfter = round3(balanceBefore - settlement.receivedFine);
  const transactionDate =
    payload.transactionDate && /^\d{4}-\d{2}-\d{2}$/.test(String(payload.transactionDate))
      ? String(payload.transactionDate)
      : new Date().toISOString().slice(0, 10);

  const txn = await GoldBalanceTransaction.create({
    transactionId: makeTxnId('RCPT'),
    jeweller: jeweller._id,
    transactionDate,
    source: 'Independent',
    bill: null,
    billNumber: '',
    entryType: 'RECEIPT',
    selectionType: settlement.selectionType,
    fineAdded: 0,
    fineWeight: settlement.fineWeight,
    todaysRate: settlement.todaysRate,
    rateCutAmount: settlement.rateCutAmount,
    rateCutWeight: settlement.rateCutWeight,
    totalReceivedFine: settlement.receivedFine,
    balanceBefore,
    balanceAfter,
    referenceNote: String(payload.referenceNote || '').trim(),
    createdBy: adminId || null,
  });

  jeweller.currentFineBalance = balanceAfter;
  jeweller.updatedBy = adminId || jeweller.updatedBy;
  await jeweller.save();

  return {
    transaction: txn,
    outstandingBalance: balanceAfter,
  };
};

/**
 * Records bill-linked ledger entries when a bill is finalized.
 * Uses unique partial index on { bill, entryType } for idempotency.
 */
export const recordBillLedgerEntries = async ({
  bill,
  jeweller,
  lastFine,
  currentBillFine,
  settlement,
  adminId,
}) => {
  const afterBillFine = round3(lastFine + currentBillFine);
  const billFineTxn = await GoldBalanceTransaction.create({
    transactionId: makeTxnId('BILL'),
    jeweller: jeweller._id,
    transactionDate: bill.billDate,
    source: 'Bill',
    bill: bill._id,
    billNumber: bill.billNumber,
    entryType: 'BILL_FINE',
    selectionType: 'None',
    fineAdded: round3(currentBillFine),
    fineWeight: 0,
    todaysRate: 0,
    rateCutAmount: 0,
    rateCutWeight: 0,
    totalReceivedFine: 0,
    balanceBefore: round3(lastFine),
    balanceAfter: afterBillFine,
    referenceNote: `Bill ${bill.billNumber}`,
    createdBy: adminId || null,
  });

  let receiptTxn = null;
  let finalBalance = afterBillFine;

  if (settlement.receivedFine > 0) {
    finalBalance = round3(afterBillFine - settlement.receivedFine);
    receiptTxn = await GoldBalanceTransaction.create({
      transactionId: makeTxnId('BRCT'),
      jeweller: jeweller._id,
      transactionDate: bill.billDate,
      source: 'Bill',
      bill: bill._id,
      billNumber: bill.billNumber,
      entryType: 'RECEIPT',
      selectionType: settlement.selectionType,
      fineAdded: 0,
      fineWeight: settlement.fineWeight,
      todaysRate: settlement.todaysRate,
      rateCutAmount: settlement.rateCutAmount,
      rateCutWeight: settlement.rateCutWeight,
      totalReceivedFine: settlement.receivedFine,
      balanceBefore: afterBillFine,
      balanceAfter: finalBalance,
      referenceNote: `Receipt with Bill ${bill.billNumber}`,
      createdBy: adminId || null,
    });
  }

  jeweller.currentFineBalance = finalBalance;
  jeweller.updatedBy = adminId || jeweller.updatedBy;
  await jeweller.save();

  return { billFineTxn, receiptTxn, finalBalance };
};

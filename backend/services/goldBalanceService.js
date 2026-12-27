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
  return Math.max(0, balance);
};

/**
 * Computes the authoritative gold balance summary for a jeweller:
 *   currentGoldBalance = outstandingBalance - creditFineBalance
 * Positive = outstanding fine, Negative = available Credit Fine, Zero = settled.
 * Also supports batch computation for Jeweller List so both screens always share
 * the exact same backend calculation.
 */
export const computeCurrentGoldBalance = (outstandingFine, creditFine) => {
  const cleanOutstanding = round3(Math.max(0, Number(outstandingFine) || 0));
  const cleanCredit = round3(Math.max(0, Number(creditFine) || 0));
  const balance = round3(cleanOutstanding - cleanCredit);
  return Object.is(balance, -0) ? 0 : balance;
};

export const getJewellerGoldBalanceSummary = async (jewellerId) => {
  if (!mongoose.Types.ObjectId.isValid(jewellerId)) {
    throw createError('Invalid Jeweller ID.', 400);
  }
  const jId = new mongoose.Types.ObjectId(jewellerId);
  const jeweller = await Jeweller.findById(jId).select(
    'openingFineBalance currentFineBalance creditFineBalance'
  );
  if (!jeweller) {
    throw createError('Jeweller not found.', 404);
  }

  const outstandingBalance = await getJewellerOutstandingBalance(jewellerId);
  const creditFineBalance = round3(Math.max(0, Number(jeweller.creditFineBalance) || 0));
  const currentGoldBalance = computeCurrentGoldBalance(outstandingBalance, creditFineBalance);

  return {
    outstandingBalance,
    creditFineBalance,
    currentGoldBalance,
  };
};

export const attachGoldBalancesToJewellers = async (jewellers = []) => {
  if (!Array.isArray(jewellers) || jewellers.length === 0) return [];
  const ids = jewellers.map((j) => new mongoose.Types.ObjectId(j._id));

  const aggs = await GoldBalanceTransaction.aggregate([
    { $match: { jeweller: { $in: ids } } },
    {
      $group: {
        _id: '$jeweller',
        totalFineAdded: { $sum: { $ifNull: ['$fineAdded', 0] } },
        totalReceivedFine: { $sum: { $ifNull: ['$totalReceivedFine', 0] } },
        openingCount: {
          $sum: { $cond: [{ $eq: ['$entryType', 'OPENING'] }, 1, 0] },
        },
        txnCount: { $sum: 1 },
      },
    },
  ]);

  const aggMap = new Map(aggs.map((a) => [String(a._id), a]));

  return jewellers.map((j) => {
    const obj = typeof j.toObject === 'function' ? j.toObject() : { ...j };
    const agg = aggMap.get(String(obj._id));
    let outstandingBalance;
    if (!agg || agg.txnCount === 0) {
      outstandingBalance = round3(Math.max(0, Number(obj.openingFineBalance) || 0));
    } else {
      const hasOpeningTxn = agg.openingCount > 0;
      const legacyOpening = hasOpeningTxn ? 0 : Number(obj.openingFineBalance || 0);
      outstandingBalance = round3(
        Math.max(0, legacyOpening + agg.totalFineAdded - agg.totalReceivedFine)
      );
    }
    const creditFineBalance = round3(Math.max(0, Number(obj.creditFineBalance) || 0));
    const currentGoldBalance = computeCurrentGoldBalance(outstandingBalance, creditFineBalance);

    return {
      ...obj,
      currentFineBalance: outstandingBalance,
      creditFineBalance,
      outstandingBalance,
      currentGoldBalance,
    };
  });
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

  const [transactions, summary] = await Promise.all([
    GoldBalanceTransaction.find(query)
      .sort({ transactionDate: -1, createdAt: -1 })
      .populate('createdBy', 'name email'),
    getJewellerGoldBalanceSummary(jewellerId),
  ]);

  return {
    outstandingBalance: summary.outstandingBalance,
    creditFineBalance: summary.creditFineBalance,
    currentGoldBalance: summary.currentGoldBalance,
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
  const balanceBefore = Math.max(0, await getJewellerOutstandingBalance(jewellerId));

  // Automatically split excess Received Fine into Credit Fine (never reject or go negative)
  const fineUsed = round3(Math.min(settlement.receivedFine, balanceBefore));
  const balanceAfter = round3(Math.max(0, balanceBefore - settlement.receivedFine));
  const creditFineGenerated = round3(Math.max(0, settlement.receivedFine - balanceBefore));
  const previousCreditFine = round3(jeweller.creditFineBalance || 0);
  const updatedCreditFine = round3(previousCreditFine + creditFineGenerated);

  const transactionDate =
    payload.transactionDate && /^\d{4}-\d{2}-\d{2}$/.test(String(payload.transactionDate))
      ? String(payload.transactionDate)
      : new Date().toISOString().slice(0, 10);

  const userNote = String(payload.referenceNote || '').trim();
  const autoNote =
    creditFineGenerated > 0
      ? `${userNote ? `${userNote} | ` : ''}Fine Used: ${fineUsed.toFixed(3)} gm, Credit Fine: +${creditFineGenerated.toFixed(3)} gm`
      : userNote;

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
    fineUsed,
    creditFineGenerated,
    previousCreditFine,
    updatedCreditFine,
    balanceBefore,
    balanceAfter,
    referenceNote: autoNote,
    createdBy: adminId || null,
  });

  jeweller.currentFineBalance = balanceAfter;
  jeweller.creditFineBalance = updatedCreditFine;
  jeweller.updatedBy = adminId || jeweller.updatedBy;
  await jeweller.save();

  const currentGoldBalance = computeCurrentGoldBalance(balanceAfter, updatedCreditFine);

  return {
    transaction: txn,
    outstandingBalance: balanceAfter,
    creditFineBalance: updatedCreditFine,
    currentGoldBalance,
    fineUsed,
    creditFineGenerated,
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
  remainingFine,
  creditFine = 0,
  previousCreditFine = 0,
  creditFineUsed = 0,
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

  const cleanPrevCredit = round3(Math.max(0, previousCreditFine));
  const cleanCreditUsed = round3(Math.max(0, creditFineUsed));
  const fineAfterCredit = round3(Math.max(0, afterBillFine - cleanCreditUsed));
  const computedRemaining =
    remainingFine !== undefined
      ? round3(Math.max(0, remainingFine))
      : round3(Math.max(0, fineAfterCredit - settlement.receivedFine));
  const computedCredit =
    creditFine !== undefined
      ? round3(Math.max(0, creditFine))
      : round3(Math.max(0, settlement.receivedFine - fineAfterCredit));
  const updatedCreditBalance = round3(
    Math.max(0, cleanPrevCredit - cleanCreditUsed + computedCredit)
  );

  let receiptTxn = null;
  if (settlement.receivedFine > 0 || cleanCreditUsed > 0) {
    const parts = [];
    if (cleanCreditUsed > 0) parts.push(`Credit Used: ${cleanCreditUsed.toFixed(3)} gm`);
    if (computedCredit > 0) parts.push(`Credit Fine: +${computedCredit.toFixed(3)} gm`);
    receiptTxn = await GoldBalanceTransaction.create({
      transactionId: makeTxnId('BRCT'),
      jeweller: jeweller._id,
      transactionDate: bill.billDate,
      source: 'Bill',
      bill: bill._id,
      billNumber: bill.billNumber,
      entryType: 'RECEIPT',
      selectionType: settlement.selectionType || 'None',
      fineAdded: 0,
      fineWeight: settlement.fineWeight,
      todaysRate: settlement.todaysRate,
      rateCutAmount: settlement.rateCutAmount,
      rateCutWeight: settlement.rateCutWeight,
      totalReceivedFine: round3(settlement.receivedFine + cleanCreditUsed),
      fineUsed: round3(Math.min(afterBillFine, settlement.receivedFine + cleanCreditUsed)),
      creditFineGenerated: computedCredit,
      previousCreditFine: cleanPrevCredit,
      updatedCreditFine: updatedCreditBalance,
      balanceBefore: afterBillFine,
      balanceAfter: computedRemaining,
      referenceNote:
        parts.length > 0
          ? `Bill ${bill.billNumber} (${parts.join(', ')})`
          : `Receipt with Bill ${bill.billNumber}`,
      createdBy: adminId || null,
    });
  }

  jeweller.currentFineBalance = computedRemaining;
  jeweller.creditFineBalance = updatedCreditBalance;
  jeweller.updatedBy = adminId || jeweller.updatedBy;
  await jeweller.save();

  return {
    billFineTxn,
    receiptTxn,
    finalBalance: computedRemaining,
    creditFine: computedCredit,
    creditFineUsed: cleanCreditUsed,
    creditFineBalance: updatedCreditBalance,
  };
};

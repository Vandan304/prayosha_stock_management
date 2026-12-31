import BusinessFineConfig from '../models/BusinessFineConfig.js';
import GoldBalanceTransaction from '../models/GoldBalanceTransaction.js';
import SupplierGoldTransaction from '../models/SupplierGoldTransaction.js';
import recordAuditLog from './auditLogService.js';

const CONFIG_KEY = 'BUSINESS_FINE_OPENING';
const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Kolkata';

const round3 = (v) => Number((Number(v) || 0).toFixed(3));

const createError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const toCalendarDateKey = (value) => {
  if (!value) return '0000-00-00';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return '0000-00-00';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
};

export const saveOpeningFine = async (openingFineInput, adminId) => {
  if (
    openingFineInput === undefined ||
    openingFineInput === null ||
    String(openingFineInput).trim() === ''
  ) {
    throw createError('Opening Fine (G) is required.', 400);
  }

  const parsed = Number(openingFineInput);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw createError('Opening Fine (G) must be a valid non-negative number.', 400);
  }

  const existing = await BusinessFineConfig.findOne({ configKey: CONFIG_KEY });
  if (existing && existing.isConfigured) {
    throw createError('Opening Fine has already been configured and cannot be set again.', 409);
  }

  const openingFine = round3(parsed);
  let config;
  try {
    config = await BusinessFineConfig.create({
      configKey: CONFIG_KEY,
      openingFine,
      isConfigured: true,
      configuredAt: new Date(),
      configuredBy: adminId,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      throw createError('Opening Fine has already been configured and cannot be set again.', 409);
    }
    throw err;
  }

  await recordAuditLog({
    action: 'BUSINESS_OPENING_FINE_SET',
    entityType: 'Admin',
    entityId: CONFIG_KEY,
    performedBy: adminId,
    newData: { openingFine, isConfigured: true },
  });

  return config;
};

export const getBusinessFineSummaryAndLedger = async () => {
  const [config, jewellerReceipts, supplierPayments] = await Promise.all([
    BusinessFineConfig.findOne({ configKey: CONFIG_KEY }),
    GoldBalanceTransaction.find({
      entryType: 'RECEIPT',
      source: { $in: ['Bill', 'Independent'] },
    })
      .populate('jeweller', 'jewellerName ownerName city')
      .populate('bill', 'billNumber jewellerNameSnapshot')
      .sort({ transactionDate: 1, createdAt: 1 }),
    SupplierGoldTransaction.find({
      transactionType: { $in: ['FINE_GIVEN', 'RATE_CUT_GIVEN', 'BOTH_GIVEN'] },
    })
      .populate('supplier', 'name supplierCode')
      .sort({ transactionDate: 1, createdAt: 1, sequence: 1 }),
  ]);

  const isConfigured = Boolean(config && config.isConfigured);
  const openingFine = isConfigured ? round3(Number(config.openingFine) || 0) : 0;

  const events = [];

  if (isConfigured) {
    events.push({
      sortOrder: 0,
      dateKey: toCalendarDateKey(config.configuredAt || config.createdAt),
      sortCreatedAt: new Date(config.configuredAt || config.createdAt || 0).getTime(),
      sortSequence: 0,
      id: `BUSINESS-OPENING-${config._id}`,
      transactionId: 'OPENING',
      date: config.configuredAt || config.createdAt,
      createdAt: config.configuredAt || config.createdAt,
      transactionType: 'OPENING FINE',
      description: 'Initial business gold fine balance',
      partyName: 'Business Opening',
      fineReceived: openingFine,
      fineGiven: 0,
    });
  }

  // Fine received from jewellers:
  // Use actual fineWeight + rateCutWeight to avoid double-counting reused credit fine.
  // Fallback to totalReceivedFine only if both component fields are missing/zero.
  for (const t of jewellerReceipts) {
    const fw = round3(Number(t.fineWeight) || 0);
    const rcw = round3(Number(t.rateCutWeight) || 0);
    const actualReceived = fw > 0 || rcw > 0 ? round3(fw + rcw) : round3(Number(t.totalReceivedFine) || 0);
    if (actualReceived <= 0) continue;

    const effectiveDate = t.transactionDate || t.createdAt;
    const jewellerName =
      t.jeweller?.jewellerName ||
      t.bill?.jewellerNameSnapshot ||
      'Jeweller Not Linked';
    const descParts = [];
    if (t.selectionType && t.selectionType !== 'None') descParts.push(t.selectionType);
    if (t.billNumber) descParts.push(`Bill ${t.billNumber}`);
    else if (t.source === 'Independent') descParts.push('Direct Receipt');

    events.push({
      sortOrder: 1,
      dateKey: toCalendarDateKey(effectiveDate),
      sortCreatedAt: new Date(t.createdAt || effectiveDate || 0).getTime(),
      sortSequence: 0,
      id: `JWR-${t._id}`,
      transactionId: t.transactionId,
      date: effectiveDate,
      createdAt: t.createdAt,
      transactionType: 'FINE RECEIVED FROM JEWELLER',
      description: descParts.join(' • ') || 'Fine received',
      partyName: jewellerName,
      fineReceived: actualReceived,
      fineGiven: 0,
    });
  }

  // Full actual fine given to suppliers (FINE, RATE CUT, BOTH), including excess payments.
  // Purchase Fine is strictly EXCLUDED.
  for (const t of supplierPayments) {
    const given = round3(Number(t.fineWeight) || 0);
    if (given <= 0) continue;

    const effectiveDate = t.transactionDate || t.createdAt;
    const supplierName = t.supplier?.name || 'Unknown Supplier';
    const modeLabel =
      t.transactionType === 'RATE_CUT_GIVEN'
        ? 'Rate Cut'
        : t.transactionType === 'BOTH_GIVEN'
          ? 'Fine & Rate Cut'
          : 'Fine';

    events.push({
      sortOrder: 1,
      dateKey: toCalendarDateKey(effectiveDate),
      sortCreatedAt: new Date(t.createdAt || effectiveDate || 0).getTime(),
      sortSequence: Number(t.sequence || 0),
      id: `SUP-${t._id}`,
      transactionId: t.transactionId,
      date: effectiveDate,
      createdAt: t.createdAt,
      transactionType: 'FINE GIVEN TO SUPPLIER',
      description: `${modeLabel} payment${t.todaysRate > 0 ? ` @ ₹${Number(t.todaysRate).toLocaleString('en-IN')}/10g` : ''}`,
      partyName: supplierName,
      fineReceived: 0,
      fineGiven: given,
    });
  }

  // Deterministic oldest-to-newest chronological sort
  events.sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    if ((a.sortCreatedAt || 0) !== (b.sortCreatedAt || 0)) {
      return (a.sortCreatedAt || 0) - (b.sortCreatedAt || 0);
    }
    if ((a.sortSequence || 0) !== (b.sortSequence || 0)) {
      return (a.sortSequence || 0) - (b.sortSequence || 0);
    }
    return String(a.transactionId || '').localeCompare(String(b.transactionId || ''));
  });

  let running = 0;
  let totalFineReceived = 0;
  let totalFineGiven = 0;

  const ledger = events.map((ev) => {
    running = round3(running + ev.fineReceived - ev.fineGiven);
    if (ev.transactionType === 'FINE RECEIVED FROM JEWELLER') {
      totalFineReceived = round3(totalFineReceived + ev.fineReceived);
    } else if (ev.transactionType === 'FINE GIVEN TO SUPPLIER') {
      totalFineGiven = round3(totalFineGiven + ev.fineGiven);
    }
    const { sortOrder, dateKey, sortCreatedAt, sortSequence, ...row } = ev;
    return {
      ...row,
      runningBalance: running,
    };
  });

  const currentFineBalance = round3(openingFine + totalFineReceived - totalFineGiven);

  return {
    isConfigured,
    configuredAt: config?.configuredAt || null,
    openingFine,
    totalFineReceived,
    totalFineGiven,
    currentFineBalance,
    ledger: ledger.reverse(),
  };
};

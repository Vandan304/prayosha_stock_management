import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Printer,
  Save,
  Trash2,
  Eye,
  X,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import api from '../../services/api';
import QRScannerWidget from '../../components/QRScanner';
import EstimatePrint from '../../components/EstimatePrint';
import { groupBillItems, getBillGroupKey } from '../../utils/groupBillItems';

const round3 = (v) => Number((Number(v) || 0).toFixed(3));
const round2 = (v) => Number((Number(v) || 0).toFixed(2));

const getBasePurityValue = (purity) => {
  const p = String(purity || '').trim().toUpperCase();
  if (p === '22K') return 92;
  if (p === '18K') return 76;
  const num = parseFloat(p);
  if (Number.isFinite(num) && num > 0 && num <= 24) {
    return Number(((num / 24) * 100).toFixed(2));
  }
  return 0;
};

const computeFine = (netWeight, touch, wst) => {
  const eff = (Number(touch) || 0) + (Number(wst) || 0);
  return round3(((Number(netWeight) || 0) * eff) / 100);
};

const emptyGroup = () => ({
  itemCount: 0,
  totalPcs: 0,
  totalGrossWeight: 0,
  totalLessWeight: 0,
  totalNetWeight: 0,
  totalFineWeight: 0,
});

export default function CreateBill() {
  const { jewellerId } = useParams();
  const navigate = useNavigate();

  const [jeweller, setJeweller] = useState(null);
  const [loadingJeweller, setLoadingJeweller] = useState(true);
  const [billNumber, setBillNumber] = useState('00001');
  const [billDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [billTime] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  );
  const [dueDate, setDueDate] = useState('');
  const [lastFine, setLastFine] = useState(0);
  const [availableCreditFine, setAvailableCreditFine] = useState(0);
  const [settlementType, setSettlementType] = useState('');
  const [fineWeightInput, setFineWeightInput] = useState('');

  const [items, setItems] = useState([]);
  const [expandedGroups, setExpandedGroups] = useState(() => new Set());
  const [scanError, setScanError] = useState('');
  const [scanSuccess, setScanSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [finalizedBill, setFinalizedBill] = useState(null);
  const [pendingPBItem, setPendingPBItem] = useState(null);
  const [chuniEntries, setChuniEntries] = useState([]);
  const [chuniModalOpen, setChuniModalOpen] = useState(false);
  const [editingChuniId, setEditingChuniId] = useState(null);
  const [chuniForm, setChuniForm] = useState({ grossWeight: '', netWeight: '', touch: '', wastage: '' });
  const [chuniError, setChuniError] = useState('');

  const computedChuniFine = useMemo(() => {
    const gw = Number(chuniForm.grossWeight);
    const nw = Number(chuniForm.netWeight);
    const t = Number(chuniForm.touch);
    const w = Number(chuniForm.wastage);
    if (
      !Number.isFinite(gw) || gw <= 0 ||
      !Number.isFinite(nw) || nw <= 0 ||
      nw > gw ||
      !Number.isFinite(t) || t <= 0 ||
      !Number.isFinite(w) || w < 0
    ) return 0;
    return round3((nw * (t + w)) / 100);
  }, [chuniForm.grossWeight, chuniForm.netWeight, chuniForm.touch, chuniForm.wastage]);

  const handleSaveChuni = (e) => {
    e.preventDefault();
    setChuniError('');
    const gw = Number(chuniForm.grossWeight);
    const nw = Number(chuniForm.netWeight);
    const t = Number(chuniForm.touch);
    const w = Number(chuniForm.wastage);
    if (chuniForm.grossWeight === '' || !Number.isFinite(gw) || gw <= 0) {
      setChuniError('Gross Weight must be a number greater than 0.');
      return;
    }
    if (chuniForm.netWeight === '' || !Number.isFinite(nw) || nw <= 0) {
      setChuniError('Net Weight must be a number greater than 0.');
      return;
    }
    if (nw > gw) {
      setChuniError('Net Weight cannot exceed Gross Weight.');
      return;
    }
    if (chuniForm.touch === '' || !Number.isFinite(t) || t <= 0) {
      setChuniError('Touch must be a number greater than 0.');
      return;
    }
    if (chuniForm.wastage === '' || !Number.isFinite(w) || w < 0) {
      setChuniError('Wastage must be a valid non-negative number.');
      return;
    }
    const lessWeight = round3(Math.max(0, gw - nw));
    const fineWeight = round3((nw * (t + w)) / 100);
    const entry = {
      entryType: 'CHUNI',
      description: 'CHUNI',
      grossWeight: round3(gw),
      netWeight: round3(nw),
      lessWeight,
      gram: round3(nw),
      touch: Number(t.toFixed(3)),
      wastage: Number(w.toFixed(3)),
      fineWeight,
    };
    if (editingChuniId) {
      setChuniEntries((prev) =>
        prev.map((c) => (c.id === editingChuniId ? { ...c, ...entry } : c))
      );
    } else {
      setChuniEntries((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ...entry,
        },
      ]);
    }
    setChuniModalOpen(false);
    setEditingChuniId(null);
    setChuniForm({ grossWeight: '', netWeight: '', touch: '', wastage: '' });
  };

  const [summary, setSummary] = useState({
    todaysRate: '',
    rate: '',
    rateCutWeight: '',
    rateCutAmount: '',
    fineKasar: '',
    lessKasar: '',
    hmRoOtherFine: '',
    goldBalance: '',
    amountBalance: '',
    remarks: '',
    salesman: '',
  });

  const computedRateCutWeight = useMemo(() => {
    const rateVal = Number(summary.todaysRate);
    const amtVal = Number(summary.rateCutAmount);
    if (!Number.isFinite(rateVal) || rateVal <= 0 || !Number.isFinite(amtVal) || amtVal <= 0) {
      return 0;
    }
    return round3((amtVal * 10) / rateVal);
  }, [summary.todaysRate, summary.rateCutAmount]);

  useEffect(() => {
    setLoadingJeweller(true);
    Promise.all([
      api.get(`/jewellers/${jewellerId}`),
      api.get('/bills/next-number').catch(() => ({ data: { data: { billNumber: '00001' } } })),
      api.get(`/jewellers/${jewellerId}/gold-balance`).catch(() => ({ data: { data: { outstandingBalance: 0 } } })),
    ])
      .then(([jRes, nRes, gbRes]) => {
        setJeweller(jRes.data.data);
        setBillNumber(nRes.data.data?.billNumber || '00001');
        setLastFine(round3(gbRes.data.data?.outstandingBalance || 0));
        setAvailableCreditFine(round3(gbRes.data.data?.creditFineBalance || 0));
      })
      .catch((err) => {
        setScanError(err?.response?.data?.message || 'Failed to load jeweller details.');
      })
      .finally(() => setLoadingJeweller(false));
  }, [jewellerId]);

  const handleQrScan = async (rawToken) => {
    const cleaned = String(rawToken || '').trim();
    if (!cleaned) return;
    setScanError('');
    setScanSuccess('');

    try {
      const isObjId = /^[A-Z0-9]+-\d+$/i.test(cleaned);
      const endpoint = isObjId
        ? `/qr/admin/by-object-id/${encodeURIComponent(cleaned.toUpperCase())}`
        : `/qr/admin/${encodeURIComponent(cleaned)}`;
      const res = await api.get(endpoint);
      const scannedItem = res.data.data;

      if (scannedItem.isPendalButti) {
        const pStatus = scannedItem.pendalStatus || 'AVAILABLE';
        const bStatus = scannedItem.buttiStatus || 'AVAILABLE';
        if (pStatus === 'SOLD' && bStatus === 'SOLD') {
          setScanError(
            'This Pendal Butti Set has been completely sold. No components are available for billing.'
          );
          return;
        }
        setPendingPBItem(scannedItem);
        return;
      }

      if (scannedItem.status === 'Sold') {
        setScanError(
          `This item has already been sold. It cannot be added to another bill. (${scannedItem.objectId} â€” ${scannedItem.objectName} Â· Status: SOLD)`
        );
        return;
      }

      if (scannedItem.status !== 'Available') {
        setScanError(
          `Item ${scannedItem.objectId} is not available for billing (Status: ${scannedItem.status}).`
        );
        return;
      }

      if (items.some((it) => it.objectId === scannedItem.objectId || it.item === scannedItem.id)) {
        setScanError('This item is already added to this bill.');
        return;
      }

      const purity = String(scannedItem.purity || '').trim().toUpperCase();
      const touch = getBasePurityValue(purity);
      const grossWeight = round3(scannedItem.grossWeight);
      const netWeight = round3(scannedItem.netWeight);
      const lessWeight = round3(Math.max(0, grossWeight - netWeight));
      const wst = ''; // Manual entry only â€” never assumed
      const fineWeight = computeFine(netWeight, touch, 0);
      const amount = scannedItem.rsPrice ? Number(scannedItem.rsPrice) : 0;

      const newRow = {
        srNo: items.length + 1,
        item: scannedItem.id,
        objectId: scannedItem.objectId,
        qrToken: scannedItem.qrToken || '',
        itemDescription: scannedItem.objectName,
        categoryName: scannedItem.category,
        jewelleryType: scannedItem.jewelleryType || '',
        pcs: 1,
        grossWeight,
        lessWeight,
        netWeight,
        purity,
        basePurityValue: touch,
        touch,
        wst,
        effectiveValue: touch,
        fineWeight,
        amount,
      };

      setItems((prev) => [...prev, newRow]);
      setScanSuccess(
        `Added ${scannedItem.objectId} (${scannedItem.objectName}${scannedItem.jewelleryType ? ` Â· ${scannedItem.jewelleryType}` : ''} Â· ${purity}) â€” enter Wst.`
      );
    } catch (err) {
      setScanError(err?.response?.data?.message || 'Invalid or unauthorized QR token.');
    }
  };

  const handleSelectPBComponent = (component) => {
    const scannedItem = pendingPBItem;
    if (!scannedItem) return;
    setScanError('');
    setScanSuccess('');

    const compUpper =
      component === 'BOTH' ? 'BOTH' : component === 'BUTTI' ? 'BUTTI' : 'PENDAL';
    const pStatus = scannedItem.pendalStatus || 'AVAILABLE';
    const bStatus = scannedItem.buttiStatus || 'AVAILABLE';

    if (compUpper === 'BOTH' && (pStatus === 'SOLD' || bStatus === 'SOLD')) {
      setScanError('One or both components have already been sold.');
      setPendingPBItem(null);
      return;
    }
    if (compUpper === 'PENDAL' && pStatus === 'SOLD') {
      setScanError('This component has already been sold and cannot be added to another bill.');
      setPendingPBItem(null);
      return;
    }
    if (compUpper === 'BUTTI' && bStatus === 'SOLD') {
      setScanError('This component has already been sold and cannot be added to another bill.');
      setPendingPBItem(null);
      return;
    }

    const alreadyInBill = items.some((it) => {
      if (it.objectId !== scannedItem.objectId && it.item !== scannedItem.id) return false;
      if (compUpper === 'BOTH') return true;
      return it.component === compUpper || it.component === 'BOTH';
    });
    if (alreadyInBill) {
      setScanError(`${compUpper} of ${scannedItem.objectId} is already added to this bill.`);
      setPendingPBItem(null);
      return;
    }

    const purity = String(scannedItem.purity || '').trim().toUpperCase();
    const touch = getBasePurityValue(purity);
    const grossWeight = round3(
      compUpper === 'BOTH'
        ? Number(scannedItem.pendalGrossWeight || 0) + Number(scannedItem.buttiGrossWeight || 0)
        : compUpper === 'PENDAL'
          ? scannedItem.pendalGrossWeight
          : scannedItem.buttiGrossWeight
    );
    const netWeight = round3(
      compUpper === 'BOTH'
        ? Number(scannedItem.pendalNetWeight || 0) + Number(scannedItem.buttiNetWeight || 0)
        : compUpper === 'PENDAL'
          ? scannedItem.pendalNetWeight
          : scannedItem.buttiNetWeight
    );
    const lessWeight = round3(Math.max(0, grossWeight - netWeight));
    const fineWeight = computeFine(netWeight, touch, 0);

    const itemDescription =
      compUpper === 'PENDAL'
        ? 'Pendal Butti Set Only Pendal'
        : compUpper === 'BUTTI'
          ? 'Pendal Butti Set Only Butti'
          : 'Pendal Butti Set';

    const newRow = {
      srNo: items.length + 1,
      item: scannedItem.id,
      objectId: scannedItem.objectId,
      qrToken: scannedItem.qrToken || '',
      itemDescription,
      categoryId: scannedItem.categoryId || scannedItem.category_id || '',
      categoryName: scannedItem.category,
      isPendalButti: true,
      jewelleryType: scannedItem.jewelleryType || '',
      pcs: 1,
      grossWeight,
      lessWeight,
      netWeight,
      purity,
      basePurityValue: touch,
      touch,
      wst: '',
      effectiveValue: touch,
      fineWeight,
      amount: 0,
      component: compUpper,
    };

    setItems((prev) => [...prev, newRow]);
    setScanSuccess(
      `Added ${scannedItem.objectId} â€” ${itemDescription} (${grossWeight.toFixed(3)} g Gross / ${netWeight.toFixed(3)} g Net Â· ${purity}) â€” enter Wst.`
    );
    setPendingPBItem(null);
  };

  const updateRow = (index, field, value) => {
    setItems((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const next = { ...row, [field]: value };
        if (field === 'wst') {
          const w = Number(value) || 0;
          next.effectiveValue = Number((next.touch + w).toFixed(3));
          next.fineWeight = computeFine(next.netWeight, next.touch, w);
        }
        return next;
      })
    );
  };

  const groupedItems = useMemo(() => groupBillItems(items), [items]);

  const toggleGroupExpand = (key) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const updateGroupWst = (groupKey, value) => {
    const w = Number(value) || 0;
    setItems((prev) =>
      prev.map((row) => {
        if (getBillGroupKey(row) !== groupKey) return row;
        return {
          ...row,
          wst: value,
          effectiveValue: Number((row.touch + w).toFixed(3)),
          fineWeight: computeFine(row.netWeight, row.touch, w),
        };
      })
    );
  };

  const updateGroupAmount = (groupKey, totalAmt) => {
    const num = Number(totalAmt) || 0;
    setItems((prev) => {
      const memberIndices = prev
        .map((row, idx) => (getBillGroupKey(row) === groupKey ? idx : -1))
        .filter((idx) => idx >= 0);
      if (memberIndices.length === 0) return prev;
      const perItem = round2(num / memberIndices.length);
      return prev.map((row, idx) => {
        if (!memberIndices.includes(idx)) return row;
        const isLast = idx === memberIndices[memberIndices.length - 1];
        const amt = isLast
          ? round2(num - perItem * (memberIndices.length - 1))
          : perItem;
        return { ...row, amount: amt };
      });
    });
  };

  const removeRow = (index) => {
    setItems((prev) =>
      prev.filter((_, idx) => idx !== index).map((r, i) => ({ ...r, srNo: i + 1 }))
    );
  };

  const totals = useMemo(() => {
    const g22 = emptyGroup();
    const g18 = emptyGroup();
    let totalPcs = 0;
    let totalGrossWeight = 0;
    let totalLessWeight = 0;
    let totalNetWeight = 0;
    let totalAmount = 0;

    items.forEach((it) => {
      const pcs = Number(it.pcs) || 1;
      const gw = Number(it.grossWeight) || 0;
      const lw = Number(it.lessWeight) || 0;
      const nw = Number(it.netWeight) || 0;
      const fw = Number(it.fineWeight) || 0;
      const amt = Number(it.amount) || 0;

      totalPcs += pcs;
      totalGrossWeight += gw;
      totalLessWeight += lw;
      totalNetWeight += nw;
      totalAmount += amt;

      if (it.purity === '22K') {
        g22.itemCount += 1;
        g22.totalPcs += pcs;
        g22.totalGrossWeight += gw;
        g22.totalLessWeight += lw;
        g22.totalNetWeight += nw;
        g22.totalFineWeight += fw;
      } else if (it.purity === '18K') {
        g18.itemCount += 1;
        g18.totalPcs += pcs;
        g18.totalGrossWeight += gw;
        g18.totalLessWeight += lw;
        g18.totalNetWeight += nw;
        g18.totalFineWeight += fw;
      }
    });

    const summary22K = {
      ...g22,
      totalGrossWeight: round3(g22.totalGrossWeight),
      totalLessWeight: round3(g22.totalLessWeight),
      totalNetWeight: round3(g22.totalNetWeight),
      totalFineWeight: round3(g22.totalFineWeight),
    };
    const summary18K = {
      ...g18,
      totalGrossWeight: round3(g18.totalGrossWeight),
      totalLessWeight: round3(g18.totalLessWeight),
      totalNetWeight: round3(g18.totalNetWeight),
      totalFineWeight: round3(g18.totalFineWeight),
    };
    const totalFine22K = summary22K.totalFineWeight;
    const totalFine18K = summary18K.totalFineWeight;
    const chuniFine = round3(
      chuniEntries.reduce((sum, c) => sum + (Number(c.fineWeight) || 0), 0)
    );
    const totalFineWeight = round3(totalFine22K + totalFine18K + chuniFine);
    const subTotal = round2(
      totalAmount + (Number(summary.rateCutAmount) || 0) - (Number(summary.lessKasar) || 0)
    );

    return {
      summary22K,
      summary18K,
      totalFine22K,
      totalFine18K,
      chuniFine,
      totalFineWeight,
      totalPcs,
      totalGrossWeight: round3(totalGrossWeight),
      totalLessWeight: round3(totalLessWeight),
      totalNetWeight: round3(totalNetWeight),
      totalAmount: round2(totalAmount),
      subTotal,
    };
  }, [items, chuniEntries, summary.rateCutAmount, summary.lessKasar]);

  const goldBalanceCalc = useMemo(() => {
    const currentFine = round3(totals.totalFineWeight);
    const prevCredit = round3(Math.max(0, availableCreditFine));
    const effectiveLastFine =
      lastFine === 0 && prevCredit > 0 ? round3(-prevCredit) : round3(lastFine);
    const creditFineUsed =
      lastFine === 0 && prevCredit > 0
        ? round3(Math.min(currentFine, prevCredit))
        : round3(Math.min(round3(currentFine + Math.max(0, lastFine)), prevCredit));
    const goldTotalFine = round3(Math.max(0, currentFine + effectiveLastFine));
    const fineAfterCredit = goldTotalFine;
    const activeFineWeight =
      settlementType === 'Fine' || settlementType === 'Both'
        ? Math.max(0, Number(fineWeightInput) || 0)
        : 0;
    const activeRateCutWeight =
      settlementType === 'Rate Cut' || settlementType === 'Both'
        ? computedRateCutWeight
        : 0;
    const receivedFine = round3(activeFineWeight + activeRateCutWeight);
    const remainingFine = round3(Math.max(0, fineAfterCredit - receivedFine));
    const creditFine = round3(Math.max(0, receivedFine - fineAfterCredit));
    return {
      currentFine,
      lastFine: effectiveLastFine,
      goldTotalFine,
      previousCreditFine: prevCredit,
      creditFineUsed,
      fineAfterCredit,
      activeFineWeight: round3(activeFineWeight),
      activeRateCutWeight: round3(activeRateCutWeight),
      receivedFine,
      remainingFine,
      creditFine,
    };
  }, [totals.totalFineWeight, lastFine, availableCreditFine, settlementType, fineWeightInput, computedRateCutWeight]);

  const currentBillSnapshot = useMemo(
    () => ({
      billNumber,
      billDate,
      billTime,
      dueDate,
      jewellerSnapshot: jeweller
        ? {
            jewellerName: jeweller.jewellerName,
            ownerName: jeweller.ownerName,
            mobile: jeweller.mobile,
            city: jeweller.city,
          }
        : {},
      items,
      chuniEntries,
      ...totals,
      settlementType,
      fineWeight: goldBalanceCalc.activeFineWeight,
      lastFine: goldBalanceCalc.lastFine,
      goldTotalFine: goldBalanceCalc.goldTotalFine,
      previousCreditFine: goldBalanceCalc.previousCreditFine,
      creditFineUsed: goldBalanceCalc.creditFineUsed,
      receivedFine: goldBalanceCalc.receivedFine,
      remainingFine: goldBalanceCalc.remainingFine,
      creditFine: goldBalanceCalc.creditFine,
      todaysRate:
        settlementType === 'Rate Cut' || settlementType === 'Both'
          ? Number(summary.todaysRate) || 0
          : 0,
      rate: Number(summary.rate) || 0,
      rateCutWeight: goldBalanceCalc.activeRateCutWeight,
      rateCutAmount:
        settlementType === 'Rate Cut' || settlementType === 'Both'
          ? Number(summary.rateCutAmount) || 0
          : 0,
      fineKasar: Number(summary.fineKasar) || 0,
      lessKasar: Number(summary.lessKasar) || 0,
      hmRoOtherFine: Number(summary.hmRoOtherFine) || 0,
      goldBalance: summary.goldBalance,
      amountBalance: summary.amountBalance,
      remarks: summary.remarks,
      salesman: summary.salesman,
    }),
    [billNumber, billDate, billTime, dueDate, jeweller, items, chuniEntries, totals, summary, settlementType, goldBalanceCalc]
  );

  const handleSave = async (targetStatus = 'Draft') => {
    setScanError('');
    setScanSuccess('');
    if (targetStatus === 'Finalized') {
      if (items.length === 0 && chuniEntries.length === 0) {
        setScanError('Please scan at least one jewellery item or add a Chuni entry before finalizing.');
        return;
      }
      if (!settlementType) {
        setScanError('Please select Fine / Rate Cut Type (Fine, Rate Cut, or Both).');
        return;
      }
      if ((settlementType === 'Fine' || settlementType === 'Both') && fineWeightInput === '') {
        setScanError('Fine Weight is required.');
        return;
      }
      if (settlementType === 'Rate Cut' || settlementType === 'Both') {
        if (!summary.todaysRate || Number(summary.todaysRate) <= 0) {
          setScanError("Today's Rate must be greater than zero.");
          return;
        }
        if (summary.rateCutAmount === '') {
          setScanError('Rate Cut Amount is required.');
          return;
        }
      }
    }

    setSaving(true);
    try {
      const sendFine = settlementType === 'Fine' || settlementType === 'Both';
      const sendRateCut = settlementType === 'Rate Cut' || settlementType === 'Both';
      const res = await api.post('/bills', {
        jeweller: jeweller._id,
        billDate,
        billTime,
        dueDate,
        items: items.map((it) => ({ ...it, wst: Number(it.wst) || 0 })),
        chuniEntries: chuniEntries.map((c) => ({
          entryType: 'CHUNI',
          description: 'CHUNI',
          grossWeight: Number(c.grossWeight ?? c.gram),
          netWeight: Number(c.netWeight ?? c.gram),
          lessWeight: Number(c.lessWeight ?? Math.max(0, Number(c.grossWeight ?? c.gram) - Number(c.netWeight ?? c.gram))),
          gram: Number(c.netWeight ?? c.gram),
          touch: Number(c.touch),
          wastage: Number(c.wastage),
        })),
        settlementType,
        fineWeight: sendFine ? Number(fineWeightInput) || 0 : 0,
        todaysRate: sendRateCut ? Number(summary.todaysRate) || 0 : 0,
        rate: Number(summary.rate) || 0,
        rateCutWeight: sendRateCut ? computedRateCutWeight : 0,
        rateCutAmount: sendRateCut ? Number(summary.rateCutAmount) || 0 : 0,
        fineKasar: Number(summary.fineKasar) || 0,
        lessKasar: Number(summary.lessKasar) || 0,
        hmRoOtherFine: Number(summary.hmRoOtherFine) || 0,
        subTotal: totals.subTotal,
        goldBalance: summary.goldBalance,
        amountBalance: summary.amountBalance,
        remarks: summary.remarks,
        salesman: summary.salesman,
        status: targetStatus,
      });
      setBillNumber(res.data.data.billNumber);
      if (targetStatus === 'Finalized') {
        // Stay on the same page in BILL_FINALIZED mode with its immutable snapshot.
        // Do NOT update lastFine here; it is fetched fresh when starting the next new bill.
        setFinalizedBill(res.data.data);
        setScanSuccess(`Bill ${res.data.data.billNumber} finalized successfully!`);
      } else {
        setScanSuccess(`Bill ${res.data.data.billNumber} saved as ${targetStatus}.`);
      }
    } catch (err) {
      setScanError(err?.response?.data?.message || 'Failed to save bill.');
    } finally {
      setSaving(false);
    }
  };

  if (loadingJeweller) {
    return <div className="py-16 text-center text-sm text-stone-500">Loading jeweller details...</div>;
  }

  if (!jeweller) {
    return (
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-7 w-7 text-emerald-700" />
              <div>
                <h1 className="text-xl font-bold text-stone-900">
                  Bill {finalizedBill.billNumber} Finalized Successfully
                </h1>
                <p className="text-xs text-stone-600">
                  Jeweller: {finalizedBill.jewellerSnapshot?.jewellerName} Â· Remaining Fine:{' '}
                  <strong>{Number(finalizedBill.remainingFine || 0).toFixed(3)} gm</strong> Â· Due Date:{' '}
                  <strong>{finalizedBill.dueDate ? finalizedBill.dueDate.split('-').reverse().join('-') : 'â€”'}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handlePrintSavedBill}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black"
              >
                <Printer className="h-4 w-4" /> Print / Download PDF
              </button>
              <button
                type="button"
                onClick={handleStartNewBill}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
              >
                Start New Bill
              </button>
              <Link
                to={`/admin/bills?jeweller=${finalizedBill.jeweller}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Back to Bill History
              </Link>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white p-4 shadow-sm print:border-none print:p-0 print:shadow-none">
          <EstimatePrint bill={finalizedBill} />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link to="/admin/jewellers" className="rounded-lg border border-stone-300 p-2 text-stone-600 hover:bg-stone-100">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-stone-900">Create Wholesale Bill</h1>
            <p className="text-xs text-stone-500">Separate 22K / 18K fine calculations with combined total fine.</p>
          </div>
        </div>
      </div>

      {/* SECTION 1 & 2 */}
      <div className="grid gap-4 md:grid-cols-2 print:hidden">
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-800">Selected Jeweller Details</h2>
          <p className="text-lg font-bold text-stone-900">{jeweller.jewellerName}</p>
          <div className="mt-2 grid grid-cols-2 gap-1 text-xs text-stone-700">
            <p><span className="font-semibold">Owner:</span> {jeweller.ownerName}</p>
            <p><span className="font-semibold">Mobile:</span> {jeweller.mobile}</p>
            <p><span className="font-semibold">City:</span> {jeweller.city}</p>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">Bill Details</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-stone-500">Bill Number</p>
              <p className="font-bold text-stone-900">{billNumber}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Date &amp; Time</p>
              <p className="font-medium text-stone-800">{billDate.split('-').reverse().join('-')} Â· {billTime}</p>
            </div>
            <div className="col-span-2 text-xs text-stone-500">
              Due Date is entered at the end of the bill before finalizing.
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: Integrated QR Scanner */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm print:hidden">
        <h2 className="mb-3 text-sm font-bold text-stone-900">QR Scanner</h2>
        {scanError && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{scanError}</span>
          </div>
        )}
        {scanSuccess && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><span>{scanSuccess}</span>
          </div>
        )}
        <QRScannerWidget onScanSuccess={handleQrScan} />
      </div>

      {/* SECTION 4: Scanned Items Table */}
      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm print:hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 bg-stone-50 uppercase text-stone-600">
            <tr>
              <th className="px-2 py-2.5">Sr.</th>
              <th className="px-2 py-2.5">Item Description</th>
              <th className="px-2 py-2.5">Jewellery Type</th>
              <th className="px-2 py-2.5">Pcs</th>
              <th className="px-2 py-2.5">G. Wt</th>
              <th className="px-2 py-2.5">Less Wt</th>
              <th className="px-2 py-2.5">Net Wt</th>
              <th className="px-2 py-2.5">Purity</th>
              <th className="px-2 py-2.5">Touch</th>
              <th className="px-2 py-2.5">Wst</th>
              <th className="px-2 py-2.5">Fine</th>
              <th className="px-2 py-2.5">Amt.</th>
              <th className="px-2 py-2.5 text-center">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {groupedItems.length === 0 ? (
              <tr>
                <td colSpan={13} className="px-4 py-8 text-center text-stone-400">
                  No items scanned yet. Use the QR scanner above to add jewellery items.
                </td>
              </tr>
            ) : (
              groupedItems.map((group) => {
                const isExpanded = expandedGroups.has(group.key);
                const hasMultiple = group.members.length > 1;
                const handleStartNewBill = async () => {
    setFinalizedBill(null);
    setItems([]);
    setExpandedGroups(new Set());
    setDueDate('');
    setSettlementType('');
    setFineWeightInput('');
    setScanError('');
    setScanSuccess('');
    setSummary({
      todaysRate: '',
      rate: '',
      rateCutWeight: '',
      rateCutAmount: '',
      fineKasar: '',
      lessKasar: '',
      hmRoOtherFine: '',
      goldBalance: '',
      amountBalance: '',
      remarks: '',
      salesman: '',
    });
    try {
      const [nRes, gbRes] = await Promise.all([
        api.get('/bills/next-number'),
        api.get(`/jewellers/${jewellerId}/gold-balance`),
      ]);
      if (nRes.data.data?.billNumber) setBillNumber(nRes.data.data.billNumber);
      setLastFine(round3(gbRes.data.data?.outstandingBalance || 0));
    } catch {
      // ignore
    }
  };

  const handlePrintSavedBill = () => {
    const prevTitle = document.title;
    if (finalizedBill) {
      const jName = String(finalizedBill.jewellerSnapshot?.jewellerName || 'Jeweller').replace(/\s+/g, '_');
      document.title = `Bill_${finalizedBill.billNumber}_${jName}`;
    }
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 500);
  };

  if (finalizedBill) {
    return (
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-7 w-7 text-emerald-700" />
              <div>
                <h1 className="text-xl font-bold text-stone-900">
                  Bill {finalizedBill.billNumber} Finalized Successfully
                </h1>
                <p className="text-xs text-stone-600">
                  Jeweller: {finalizedBill.jewellerSnapshot?.jewellerName} Â· Remaining Fine:{' '}
                  <strong>{Number(finalizedBill.remainingFine || 0).toFixed(3)} gm</strong> Â· Due Date:{' '}
                  <strong>{finalizedBill.dueDate ? finalizedBill.dueDate.split('-').reverse().join('-') : 'â€”'}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handlePrintSavedBill}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black"
              >
                <Printer className="h-4 w-4" /> Print / Download PDF
              </button>
              <button
                type="button"
                onClick={handleStartNewBill}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
              >
                Start New Bill
              </button>
              <Link
                to={`/admin/bills?jeweller=${finalizedBill.jeweller}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Back to Bill History
              </Link>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white p-4 shadow-sm print:border-none print:p-0 print:shadow-none">
          <EstimatePrint bill={finalizedBill} />
        </div>
      </div>
    );
  }

  return (
                  <>
                    <tr key={group.key} className={group.purity === '18K' ? 'bg-sky-50/40' : ''}>
                      <td className="px-2 py-2">{group.srNo}</td>
                      <td className="px-2 py-2 font-medium text-stone-900">
                        <div className="flex items-center gap-1.5">
                          {hasMultiple && (
                            <button
                              type="button"
                              onClick={() => toggleGroupExpand(group.key)}
                              className="rounded p-0.5 text-stone-500 hover:bg-stone-200"
                              title={isExpanded ? 'Collapse items' : 'Expand individual items'}
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          <span>
                            {group.itemDescription}{' '}
                            {hasMultiple && (
                              <span className="text-[10px] font-semibold text-amber-800">
                                ({group.pcs} items grouped)
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-2 text-stone-700">
                        {group.jewelleryType || 'â€”'}
                      </td>
                      <td className="px-2 py-2 font-semibold">{group.pcs}</td>
                      <td className="px-2 py-2">{Number(group.grossWeight).toFixed(3)}</td>
                      <td className="px-2 py-2">{Number(group.lessWeight).toFixed(3)}</td>
                      <td className="px-2 py-2 font-semibold">{Number(group.netWeight).toFixed(3)}</td>
                      <td className="px-2 py-2">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${group.purity === '22K' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'}`}>
                          {group.purity}
                        </span>
                      </td>
                      <td className="px-2 py-2 font-semibold">{group.touch}</td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={group.wst}
                          onChange={(e) => updateGroupWst(group.key, e.target.value)}
                          className="w-16 rounded border border-amber-400 px-1.5 py-0.5 text-xs focus:outline-none"
                        />
                      </td>
                      <td className="px-2 py-2 font-bold text-amber-800">{Number(group.fineWeight).toFixed(3)}</td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          step="1"
                          value={group.amount}
                          onChange={(e) => updateGroupAmount(group.key, e.target.value)}
                          className="w-20 rounded border border-stone-300 px-1.5 py-0.5 text-xs"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        {!hasMultiple ? (
                          <button
                            type="button"
                            onClick={() => removeRow(group.members[0].originalIndex)}
                            className="rounded p-1 text-red-600 hover:bg-red-50"
                            title="Remove item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleGroupExpand(group.key)}
                            className="text-[10px] font-semibold text-amber-700 underline"
                          >
                            {isExpanded ? 'Hide' : 'Manage'}
                          </button>
                        )}
                      </td>
                    </tr>
                    {hasMultiple && isExpanded && group.members.map((m) => (
                      <tr key={m.objectId} className="bg-stone-50 text-[11px] text-stone-600">
                        <td className="px-2 py-1.5" />
                        <td className="px-2 py-1.5 pl-7">
                          <span className="font-semibold text-stone-800">{m.objectId}</span> â€” {m.itemDescription}
                        </td>
                        <td className="px-2 py-1.5">{m.jewelleryType || 'â€”'}</td>
                        <td className="px-2 py-1.5">1</td>
                        <td className="px-2 py-1.5">{Number(m.grossWeight).toFixed(3)}</td>
                        <td className="px-2 py-1.5">{Number(m.lessWeight).toFixed(3)}</td>
                        <td className="px-2 py-1.5">{Number(m.netWeight).toFixed(3)}</td>
                        <td className="px-2 py-1.5">{m.purity}</td>
                        <td className="px-2 py-1.5">{m.touch}</td>
                        <td className="px-2 py-1.5">{Number(m.wst || 0).toFixed(2)}</td>
                        <td className="px-2 py-1.5">{Number(m.fineWeight).toFixed(3)}</td>
                        <td className="px-2 py-1.5">{Number(m.amount || 0).toFixed(2)}</td>
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeRow(m.originalIndex)}
                            className="rounded p-1 text-red-600 hover:bg-red-50"
                            title={`Remove ${m.objectId}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* CHUNI DETAILS (not an inventory item, no QR required) */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm print:hidden">
        <div className="mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-stone-900">CHUNI DETAILS</h2>
          <p className="text-xs text-stone-500">
            Fine = Net Weight Ã— (Touch + Wastage) / 100
          </p>
        </div>

        <form onSubmit={handleSaveChuni} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Gross Weight (G) *
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                placeholder="e.g., 5.000"
                value={chuniForm.grossWeight}
                onChange={(e) => {
                  setChuniForm({ ...chuniForm, grossWeight: e.target.value });
                  if (chuniError) setChuniError('');
                }}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Net Weight (G) *
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                placeholder="e.g., 5.000"
                value={chuniForm.netWeight}
                onChange={(e) => {
                  setChuniForm({ ...chuniForm, netWeight: e.target.value });
                  if (chuniError) setChuniError('');
                }}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Touch *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="e.g., 92"
                value={chuniForm.touch}
                onChange={(e) => {
                  setChuniForm({ ...chuniForm, touch: e.target.value });
                  if (chuniError) setChuniError('');
                }}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Wastage (Wst) *
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                required
                placeholder="e.g., 2.500"
                value={chuniForm.wastage}
                onChange={(e) => {
                  setChuniForm({ ...chuniForm, wastage: e.target.value });
                  if (chuniError) setChuniError('');
                }}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Fine (G)
              </label>
              <input
                type="text"
                readOnly
                value={computedChuniFine.toFixed(3)}
                className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900 focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-amber-700 px-3 py-2 text-xs font-bold uppercase text-white hover:bg-amber-800"
              >
                {editingChuniId ? 'Update Chuni' : 'ADD CHUNI'}
              </button>
              {editingChuniId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingChuniId(null);
                    setChuniForm({ grossWeight: '', netWeight: '', touch: '', wastage: '' });
                    setChuniError('');
                  }}
                  className="rounded-lg border border-stone-300 px-2.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {chuniError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {chuniError}
            </div>
          )}
        </form>

        {chuniEntries.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-lg border border-stone-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-stone-50 uppercase text-stone-600">
                <tr>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2 text-right">G. Wt</th>
                  <th className="px-3 py-2 text-right">Less Wt</th>
                  <th className="px-3 py-2 text-right">Net Wt</th>
                  <th className="px-3 py-2 text-right">Touch</th>
                  <th className="px-3 py-2 text-right">Wst</th>
                  <th className="px-3 py-2 text-right">Fine</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {chuniEntries.map((c) => {
                  const gw = Number(c.grossWeight ?? c.gram ?? 0);
                  const nw = Number(c.netWeight ?? c.gram ?? 0);
                  const lw = Number(c.lessWeight ?? Math.max(0, gw - nw));
                  return (
                  <tr key={c.id}>
                    <td className="px-3 py-2 font-bold text-stone-900">CHUNI</td>
                    <td className="px-3 py-2 text-right text-stone-700">{gw.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-stone-700">{lw.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-stone-700">{nw.toFixed(3)}</td>
                    <td className="px-3 py-2 text-right text-stone-700">{Number(c.touch).toFixed(0)}</td>
                    <td className="px-3 py-2 text-right text-stone-700">{Number(c.wastage).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right font-bold text-amber-800">{Number(c.fineWeight).toFixed(3)}</td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChuniId(c.id);
                            setChuniForm({
                              grossWeight: String(c.grossWeight ?? c.gram ?? ''),
                              netWeight: String(c.netWeight ?? c.gram ?? ''),
                              touch: String(c.touch),
                              wastage: String(c.wastage),
                            });
                            setChuniError('');
                          }}
                          className="text-xs font-semibold text-amber-800 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setChuniEntries((prev) => prev.filter((item) => item.id !== c.id))
                          }
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SECTION 5: Separate 22K / 18K & Combined Summaries */}
      <div className="grid gap-4 md:grid-cols-3 print:hidden">
        <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-xs">
          <h3 className="text-sm font-bold text-amber-900">22K Summary (Touch: 92)</h3>
          <div className="flex justify-between"><span>Items / Pcs</span><span className="font-semibold">{totals.summary22K.itemCount} / {totals.summary22K.totalPcs}</span></div>
          <div className="flex justify-between"><span>Gross Weight</span><span className="font-semibold">{totals.summary22K.totalGrossWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between"><span>Less Weight</span><span className="font-semibold">{totals.summary22K.totalLessWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between"><span>Net Weight</span><span className="font-semibold">{totals.summary22K.totalNetWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between border-t border-amber-200 pt-1 text-sm font-bold text-amber-900">
            <span>22K Total Fine</span><span>{totals.totalFine22K.toFixed(3)} g</span>
          </div>
        </div>

        <div className="space-y-1.5 rounded-xl border border-sky-200 bg-sky-50/40 p-4 text-xs">
          <h3 className="text-sm font-bold text-sky-900">18K Summary (Touch: 76)</h3>
          <div className="flex justify-between"><span>Items / Pcs</span><span className="font-semibold">{totals.summary18K.itemCount} / {totals.summary18K.totalPcs}</span></div>
          <div className="flex justify-between"><span>Gross Weight</span><span className="font-semibold">{totals.summary18K.totalGrossWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between"><span>Less Weight</span><span className="font-semibold">{totals.summary18K.totalLessWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between"><span>Net Weight</span><span className="font-semibold">{totals.summary18K.totalNetWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between border-t border-sky-200 pt-1 text-sm font-bold text-sky-900">
            <span>18K Total Fine</span><span>{totals.totalFine18K.toFixed(3)} g</span>
          </div>
        </div>

        <div className="space-y-1.5 rounded-xl border border-stone-300 bg-white p-4 text-xs">
          <h3 className="text-sm font-bold text-stone-900">Final Combined Summary</h3>
          <div className="flex justify-between"><span>Total Pcs</span><span className="font-semibold">{totals.totalPcs}</span></div>
          <div className="flex justify-between"><span>Total Gross Weight</span><span className="font-semibold">{totals.totalGrossWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between"><span>Total Less Weight</span><span className="font-semibold">{totals.totalLessWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between"><span>Total Net Weight</span><span className="font-semibold">{totals.totalNetWeight.toFixed(3)} g</span></div>
          <div className="flex justify-between border-t border-stone-200 pt-1 text-sm font-bold text-amber-800">
            <span>Combined Total Fine</span><span>{totals.totalFineWeight.toFixed(3)} g</span>
          </div>
          <div className="flex justify-between text-sm font-bold text-stone-900">
            <span>Total RS Amount</span><span>â‚¹ {totals.subTotal.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* GOLD BALANCE: Compulsory Fine / Rate Cut / Both Selection */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 text-xs print:hidden space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-stone-900">
            GOLD BALANCE â€” Select Fine / Rate Cut Type *
          </h2>
          <div className="flex flex-wrap gap-4">
            {['Fine', 'Rate Cut', 'Both'].map((opt) => (
              <label key={opt} className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-stone-800">
                <input
                  type="radio"
                  name="settlementType"
                  value={opt}
                  checked={settlementType === opt}
                  onChange={() => setSettlementType(opt)}
                  className="h-4 w-4 accent-amber-700"
                />
                {opt}
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* LEFT: Conditional Fine / Rate Cut Details */}
          <div className="space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-3">
            <h3 className="text-xs font-bold uppercase text-stone-600">
              Fine / Rate Cut Details
            </h3>
            {!settlementType && (
              <p className="text-xs text-stone-400">
                Select Fine, Rate Cut, or Both above to enter payment details.
              </p>
            )}
            {(settlementType === 'Fine' || settlementType === 'Both') && (
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Fine Weight (grams) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  placeholder="0.000"
                  value={fineWeightInput}
                  onChange={(e) => setFineWeightInput(e.target.value)}
                  className="w-full rounded border border-amber-400 bg-white px-2.5 py-1.5 text-sm font-semibold"
                />
              </div>
            )}
            {(settlementType === 'Rate Cut' || settlementType === 'Both') && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Today&apos;s Rate (â‚¹/10g) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 150000"
                    value={summary.todaysRate}
                    onChange={(e) => setSummary({ ...summary, todaysRate: e.target.value })}
                    className="w-full rounded border border-amber-400 bg-white px-2.5 py-1.5 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Rate Cut Amount (â‚¹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 15000"
                    value={summary.rateCutAmount}
                    onChange={(e) => setSummary({ ...summary, rateCutAmount: e.target.value })}
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Rate Cut Wt (Auto, g)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={computedRateCutWeight.toFixed(3)}
                    className="w-full rounded border border-stone-200 bg-stone-100 px-2.5 py-1.5 text-sm font-bold text-amber-800"
                  />
                </div>
              </div>
            )}
            {(settlementType === 'Rate Cut' || settlementType === 'Both') &&
              Number(summary.rateCutAmount) > 0 &&
              (!summary.todaysRate || Number(summary.todaysRate) <= 0) && (
                <p className="text-xs text-red-600">
                  Please enter a valid Today&apos;s Rate greater than 0 to calculate Rate Cut Weight.
                </p>
              )}
          </div>

          {/* RIGHT: Live Gold Balance Summary */}
          <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-xs">
            <h3 className="text-xs font-bold uppercase text-amber-900">Gold Balance</h3>
            <div className="flex justify-between">
              <span>Fine (Current Bill)</span>
              <span className="font-semibold">{goldBalanceCalc.currentFine.toFixed(3)} gm</span>
            </div>
            <div className="flex justify-between">
              <span>Last Fine (Previous Balance)</span>
              <span className="font-semibold">{goldBalanceCalc.lastFine.toFixed(3)} gm</span>
            </div>
            <div className="flex justify-between border-t border-amber-200 pt-1 font-bold text-stone-900">
              <span>Total Fine</span>
              <span>{goldBalanceCalc.goldTotalFine.toFixed(3)} gm</span>
            </div>
            <div className="flex justify-between text-emerald-800">
              <span>Received Fine</span>
              <span className="font-semibold">{goldBalanceCalc.receivedFine.toFixed(3)} gm</span>
            </div>
            <div className="flex justify-between border-t border-amber-300 pt-1 text-sm font-bold text-amber-900">
              <span>Remaining Fine</span>
              <span>{goldBalanceCalc.remainingFine.toFixed(3)} gm</span>
            </div>
            {goldBalanceCalc.creditFine > 0 && (
              <div className="flex justify-between text-xs font-bold text-emerald-700">
                <span>Credit Fine</span>
                <span>{goldBalanceCalc.creditFine.toFixed(3)} gm</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FINAL STAGE: Optional Due Date before Preview / Finalize */}
      <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-stone-900">Due Date (Optional)</h2>
            <p className="text-xs text-stone-600">
              Optionally select a payment due date. Leave blank if not required.
            </p>
          </div>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold focus:border-amber-600 focus:outline-none"
          />
        </div>
      </div>

      {/* SECTION 6: Actions */}
      <div className="flex flex-wrap justify-end gap-2 print:hidden">
        <button type="button" onClick={() => navigate('/admin/jewellers')} className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50">Cancel Bill</button>
        <button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50">
          <Eye className="h-4 w-4" /> Preview Bill
        </button>
        <button type="button" disabled={saving} onClick={() => handleSave('Draft')} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50">
          <Save className="h-4 w-4" /> Save Draft
        </button>
        <button type="button" disabled={saving} onClick={() => handleSave('Finalized')} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-50">
          <CheckCircle2 className="h-4 w-4" /> Finalize Bill
        </button>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black">
          <Printer className="h-4 w-4" /> Print A4 Estimate
        </button>
      </div>

      {pendingPBItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Select Pendal Butti Component</h3>
              <button
                type="button"
                onClick={() => setPendingPBItem(null)}
                className="rounded p-1 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-xs font-medium text-stone-600">
              {pendingPBItem.objectName} â€” Object ID:{' '}
              <span className="font-bold text-amber-800">{pendingPBItem.objectId}</span>
            </p>
            <div className="space-y-3">
              <div className="rounded-xl border border-stone-200 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-stone-900">Pendal</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      (pendingPBItem.pendalStatus || 'AVAILABLE') === 'SOLD'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {pendingPBItem.pendalStatus || 'AVAILABLE'}
                  </span>
                </div>
                {(pendingPBItem.pendalStatus || 'AVAILABLE') !== 'SOLD' && (
                  <div className="mt-2 space-y-1 text-xs text-stone-600">
                    <p>Gross Weight: <strong className="text-stone-900">{Number(pendingPBItem.pendalGrossWeight || 0).toFixed(3)} g</strong></p>
                    <p>Net Weight: <strong className="text-stone-900">{Number(pendingPBItem.pendalNetWeight || 0).toFixed(3)} g</strong></p>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-stone-200 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-stone-900">Butti</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      (pendingPBItem.buttiStatus || 'AVAILABLE') === 'SOLD'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {pendingPBItem.buttiStatus || 'AVAILABLE'}
                  </span>
                </div>
                {(pendingPBItem.buttiStatus || 'AVAILABLE') !== 'SOLD' && (
                  <div className="mt-2 space-y-1 text-xs text-stone-600">
                    <p>Gross Weight: <strong className="text-stone-900">{Number(pendingPBItem.buttiGrossWeight || 0).toFixed(3)} g</strong></p>
                    <p>Net Weight: <strong className="text-stone-900">{Number(pendingPBItem.buttiNetWeight || 0).toFixed(3)} g</strong></p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {(pendingPBItem.pendalStatus || 'AVAILABLE') !== 'SOLD' && (
                <button
                  type="button"
                  onClick={() => handleSelectPBComponent('PENDAL')}
                  className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-amber-800"
                >
                  Only Pendal
                </button>
              )}
              {(pendingPBItem.buttiStatus || 'AVAILABLE') !== 'SOLD' && (
                <button
                  type="button"
                  onClick={() => handleSelectPBComponent('BUTTI')}
                  className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-black"
                >
                  Only Butti
                </button>
              )}
              {(pendingPBItem.pendalStatus || 'AVAILABLE') !== 'SOLD' &&
                (pendingPBItem.buttiStatus || 'AVAILABLE') !== 'SOLD' && (
                  <button
                    type="button"
                    onClick={() => handleSelectPBComponent('BOTH')}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-emerald-800"
                  >
                    Both
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden">
          <div className="max-h-[92vh] w-full max-w-[210mm] overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900">A4 Portrait Estimate Preview (210 mm Ã— 297 mm)</h3>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white">
                  <Printer className="h-3.5 w-3.5" /> Print A4
                </button>
                <button type="button" onClick={() => setPreviewOpen(false)} className="rounded p-1 hover:bg-stone-100"><X className="h-5 w-5" /></button>
              </div>
            </div>
            <EstimatePrint bill={currentBillSnapshot} />
          </div>
        </div>
      )}

      <div className="hidden print:block">
        <EstimatePrint bill={currentBillSnapshot} />
      </div>

      {chuniModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">
                {editingChuniId ? 'Edit Chuni Entry' : 'Add Chuni'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setChuniModalOpen(false);
                  setEditingChuniId(null);
                  setChuniError('');
                }}
                className="rounded p-1 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {chuniError && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {chuniError}
              </div>
            )}

            <form onSubmit={handleSaveChuni} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Gross Weight (g) *</label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  value={chuniForm.grossWeight}
                  onChange={(e) => setChuniForm({ ...chuniForm, grossWeight: e.target.value })}
                  placeholder="e.g., 5.000"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Net Weight (g) *</label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  value={chuniForm.netWeight}
                  onChange={(e) => setChuniForm({ ...chuniForm, netWeight: e.target.value })}
                  placeholder="e.g., 5.000"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Touch *</label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  value={chuniForm.touch}
                  onChange={(e) => setChuniForm({ ...chuniForm, touch: e.target.value })}
                  placeholder="e.g., 92"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Wastage *</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={chuniForm.wastage}
                  onChange={(e) => setChuniForm({ ...chuniForm, wastage: e.target.value })}
                  placeholder="e.g., 2.500"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-center">
                <p className="text-[11px] font-medium text-amber-800">Calculated Chuni Fine</p>
                <p className="text-xl font-bold text-amber-900">{computedChuniFine.toFixed(3)} G</p>
                <p className="text-[10px] text-amber-700">Net Weight Ã— (Touch + Wastage) / 100</p>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setChuniModalOpen(false);
                    setEditingChuniId(null);
                    setChuniError('');
                  }}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800"
                >
                  {editingChuniId ? 'Update Chuni' : 'Add Chuni'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

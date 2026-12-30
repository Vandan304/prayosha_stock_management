const round3 = (v) => Number((Number(v) || 0).toFixed(3));
const round2 = (v) => Number((Number(v) || 0).toFixed(2));

const normalize = (v) =>
  String(v || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');

export const isPendalButtiBillItem = (item) => {
  if (item?.isPendalButti) return true;
  const comp = normalize(item?.component || '');
  return comp === 'PENDAL' || comp === 'BUTTI' || comp === 'BOTH';
};

export const getPendalButtiGroupKey = (item) => {
  const categoryRef = String(
    item?.categoryId || item?.category?._id || item?.category || item?.categoryName || ''
  ).trim();
  const jewelleryTypeRef = String(
    item?.jewelleryTypeId || item?.jewelleryType?._id || normalize(item?.jewelleryType || '')
  ).trim();
  const component = normalize(item?.component || 'BOTH');
  return `PENDAL_BUTTI|${categoryRef}|${jewelleryTypeRef}|${component}`;
};

export const getBillGroupKey = (item) => {
  if (isPendalButtiBillItem(item)) {
    return getPendalButtiGroupKey(item);
  }
  const category = normalize(item.categoryName || item.category || item.itemDescription || item.objectName || '');
  const jewelleryType = normalize(item.jewelleryType || '');
  const purity = normalize(item.purity || '');
  const touch = Number(item.touch || 0);
  return `${category}|${jewelleryType}|${purity}|${touch}`;
};

/**
 * Groups individual bill items immediately by normalized:
 *   Category + Jewellery Type + Purity + Touch
 * Preserves every individual item inside `group.members` for traceability,
 * individual removal, and Sold status updates.
 */
export const groupBillItems = (items = []) => {
  const groups = [];
  const map = new Map();

  items.forEach((item, originalIndex) => {
    const key = getBillGroupKey(item);
    const pcs = Math.max(1, Number(item.pcs) || 1);
    const gw = Number(item.grossWeight) || 0;
    const nw = Number(item.netWeight) || 0;
    const lw =
      item.lessWeight !== undefined && item.lessWeight !== null
        ? Number(item.lessWeight) || 0
        : Math.max(0, gw - nw);
    const fw = Number(item.fineWeight) || 0;
    const amt = Number(item.amount) || 0;
    const categoryLabel = item.categoryName || item.category || item.itemDescription || item.objectName || '';
    const itemDesc = item.itemDescription || item.objectName || categoryLabel;
    const jewelleryTypeLabel = String(item.jewelleryType || '').trim();

    if (!map.has(key)) {
      const group = {
        key,
        srNo: groups.length + 1,
        categoryName: categoryLabel,
        itemDescription: itemDesc,
        jewelleryType: jewelleryTypeLabel,
        purity: normalize(item.purity),
        touch: Number(item.touch) || 0,
        wst: item.wst ?? '',
        pcs: 0,
        grossWeight: 0,
        lessWeight: 0,
        netWeight: 0,
        fineWeight: 0,
        amount: 0,
        members: [],
      };
      map.set(key, group);
      groups.push(group);
    }

    const group = map.get(key);
    group.pcs += pcs;
    group.grossWeight = round3(group.grossWeight + gw);
    group.lessWeight = round3(group.lessWeight + lw);
    group.netWeight = round3(group.netWeight + nw);
    group.fineWeight = round3(group.fineWeight + fw);
    group.amount = round2(group.amount + amt);
    group.members.push({ ...item, originalIndex });
  });

  return groups;
};

export default groupBillItems;

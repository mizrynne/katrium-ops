import { listLedger } from './ledger-api';
import type { LedgerRow } from './ledger-types';
import type { CategoryType, TransactionCategory } from './types';
import type { Unit } from '@/types/unit.types';

export type MatrixScopeTier = 'overall' | 'property' | 'unit';
export type MatrixTimeGranularity = 'monthly' | 'yearly' | 'weekly' | 'daily';

export interface MatrixColumn {
  key: string;
  label: string;
  subLabel?: string;
  isTotal?: boolean;
  auditMonth?: string; // YYYY-MM when granularity === 'monthly'
  dateFrom: string; // YYYY-MM-DD
  dateTo: string; // YYYY-MM-DD
}

export interface MatrixCategoryRow {
  categoryId: number;
  name: string;
  type: CategoryType;
  sortOrder: number;
  cells: Record<string, number>;
  total: number;
}

export interface PartnerPayoutSplit {
  unitId: number;
  unitName: string;
  ownerSharePercent: number;
  ownerShare: Record<string, number>;
  kmShare: Record<string, number>;
  ownerAddbacks: Record<string, number>;
  settlementAdjustments: Record<string, number>;
  hasSettlementAdjustments: boolean;
  remittance: Record<string, number>;
  totals: {
    ownerShare: number;
    kmShare: number;
    ownerAddbacks: number;
    settlementAdjustments: number;
    remittance: number;
  };
}

export interface PnlMatrixResult {
  columns: MatrixColumn[];
  totalColumnKey: string;
  incomeCategories: MatrixCategoryRow[];
  expenseCategories: MatrixCategoryRow[];
  incomeTotals: Record<string, number>;
  expenseTotals: Record<string, number>;
  netProfit: Record<string, number>;
  incomeGrandTotal: number;
  expenseGrandTotal: number;
  netProfitGrandTotal: number;
  partnerSplit: PartnerPayoutSplit | null;
}

function toCents(val: number): number {
  return Math.round(val * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Fetches active (non-voided) ledger rows using the existing `/ledger` endpoint.
 * Isolated here so a future dedicated backend P&L matrix endpoint can drop in cleanly.
 */
export async function fetchLedgerRowsForMatrix(params: {
  propertyId?: number;
  unitId?: number;
}): Promise<LedgerRow[]> {
  const firstPage = await listLedger({
    page: 1,
    per_page: 200,
    ...(params.propertyId ? { property_id: params.propertyId } : {}),
    ...(params.unitId ? { unit_id: params.unitId } : {}),
  });

  const rows = [...(firstPage.data ?? [])];
  const lastPage = Math.min(firstPage.meta?.last_page ?? 1, 10);

  if (lastPage > 1) {
    const restPages = await Promise.all(
      Array.from({ length: lastPage - 1 }, (_, idx) =>
        listLedger({
          page: idx + 2,
          per_page: 200,
          ...(params.propertyId ? { property_id: params.propertyId } : {}),
          ...(params.unitId ? { unit_id: params.unitId } : {}),
        })
      )
    );
    for (const res of restPages) {
      if (res.data) rows.push(...res.data);
    }
  }

  return rows.filter((r) => !r.is_voided);
}

export function buildMatrixColumns(options: {
  granularity: MatrixTimeGranularity;
  year: number;
  month: number; // 1-12 (used for weekly & daily)
  rows: LedgerRow[];
}): { columns: MatrixColumn[]; totalColumnKey: string } {
  const { granularity, year, month, rows } = options;

  if (granularity === 'monthly') {
    const columns: MatrixColumn[] = MONTH_SHORT_NAMES.map((label, idx) => {
      const mStr = pad2(idx + 1);
      const lastDay = getDaysInMonth(year, idx);
      const ym = `${year}-${mStr}`;
      return {
        key: ym,
        label,
        subLabel: String(year),
        auditMonth: ym,
        dateFrom: `${ym}-01`,
        dateTo: `${ym}-${pad2(lastDay)}`,
      };
    });

    const totalKey = `ytd-${year}`;
    columns.push({
      key: totalKey,
      label: 'YTD Total',
      subLabel: String(year),
      isTotal: true,
      dateFrom: `${year}-01-01`,
      dateTo: `${year}-12-31`,
    });

    return { columns, totalColumnKey: totalKey };
  }

  if (granularity === 'yearly') {
    const yearSet = new Set<number>([year]);
    for (const row of rows) {
      const rowYear = Number((row.audit_month || row.transaction_date).slice(0, 4));
      if (rowYear >= 2000 && rowYear <= 2100) {
        yearSet.add(rowYear);
      }
    }
    const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
    // Ensure at least two comparison columns if only one year exists
    if (sortedYears.length === 1) {
      sortedYears.unshift(sortedYears[0] - 1);
    }

    const columns: MatrixColumn[] = sortedYears.map((yr) => ({
      key: String(yr),
      label: String(yr),
      dateFrom: `${yr}-01-01`,
      dateTo: `${yr}-12-31`,
    }));

    const totalKey = 'all-years-total';
    columns.push({
      key: totalKey,
      label: 'Total',
      isTotal: true,
      dateFrom: `${sortedYears[0]}-01-01`,
      dateTo: `${sortedYears[sortedYears.length - 1]}-12-31`,
    });

    return { columns, totalColumnKey: totalKey };
  }

  const mIndex0 = Math.max(0, Math.min(11, month - 1));
  const mStr = pad2(mIndex0 + 1);
  const ym = `${year}-${mStr}`;
  const daysInMonth = getDaysInMonth(year, mIndex0);
  const monthShort = MONTH_SHORT_NAMES[mIndex0];

  if (granularity === 'weekly') {
    const columns: MatrixColumn[] = [];
    let startDay = 1;
    let weekNum = 1;
    while (startDay <= daysInMonth) {
      const endDay = Math.min(daysInMonth, startDay + 6);
      const dateFrom = `${ym}-${pad2(startDay)}`;
      const dateTo = `${ym}-${pad2(endDay)}`;
      columns.push({
        key: `${ym}-w${weekNum}`,
        label: `Wk ${weekNum}`,
        subLabel:
          startDay === endDay
            ? `${monthShort} ${startDay}`
            : `${monthShort} ${startDay}–${endDay}`,
        dateFrom,
        dateTo,
      });
      startDay = endDay + 1;
      weekNum += 1;
    }

    const totalKey = `total-${ym}`;
    columns.push({
      key: totalKey,
      label: 'Total',
      subLabel: `${monthShort} ${year}`,
      isTotal: true,
      dateFrom: `${ym}-01`,
      dateTo: `${ym}-${pad2(daysInMonth)}`,
    });

    return { columns, totalColumnKey: totalKey };
  }

  // Daily
  const columns: MatrixColumn[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dayStr = `${ym}-${pad2(d)}`;
    columns.push({
      key: dayStr,
      label: `${monthShort} ${d}`,
      dateFrom: dayStr,
      dateTo: dayStr,
    });
  }

  const totalKey = `total-${ym}`;
  columns.push({
    key: totalKey,
    label: 'Total',
    subLabel: `${monthShort} ${year}`,
    isTotal: true,
    dateFrom: `${ym}-01`,
    dateTo: `${ym}-${pad2(daysInMonth)}`,
  });

  return { columns, totalColumnKey: totalKey };
}

function resolveRowColumnKey(
  row: LedgerRow,
  granularity: MatrixTimeGranularity,
  columns: MatrixColumn[]
): string | null {
  if (granularity === 'monthly') {
    const ym = (row.audit_month || row.transaction_date).slice(0, 7);
    return columns.some((c) => !c.isTotal && c.key === ym) ? ym : null;
  }

  if (granularity === 'yearly') {
    const yr = (row.audit_month || row.transaction_date).slice(0, 4);
    return columns.some((c) => !c.isTotal && c.key === yr) ? yr : null;
  }

  // Weekly & Daily use exact transaction_date
  const txDate = row.transaction_date;
  if (!txDate) return null;

  for (const col of columns) {
    if (col.isTotal) continue;
    if (txDate >= col.dateFrom && txDate <= col.dateTo) {
      return col.key;
    }
  }
  return null;
}

export function buildPnlMatrix(options: {
  rows: LedgerRow[];
  categories: TransactionCategory[];
  scopeTier: MatrixScopeTier;
  selectedUnit: Unit | null;
  granularity: MatrixTimeGranularity;
  year: number;
  month: number;
}): PnlMatrixResult {
  const {
    rows,
    categories,
    scopeTier,
    selectedUnit,
    granularity,
    year,
    month,
  } = options;

  const { columns, totalColumnKey } = buildMatrixColumns({
    granularity,
    year,
    month,
    rows,
  });

  const dataColumns = columns.filter((c) => !c.isTotal);
  const categoryMap = new Map<number, TransactionCategory>();
  for (const c of categories) categoryMap.set(c.id, c);

  // Per-category centavo accumulator
  const catBuckets = new Map<
    number,
    {
      categoryId: number;
      name: string;
      type: CategoryType;
      sortOrder: number;
      centsByCol: Record<string, number>;
      totalCents: number;
    }
  >();

  const incomeTotalCents: Record<string, number> = {};
  const expenseTotalCents: Record<string, number> = {};
  const addbacksCentsByCol: Record<string, number> = {};
  const settlementCreditsCentsByCol: Record<string, number> = {};
  const settlementDebitsCentsByCol: Record<string, number> = {};

  for (const col of dataColumns) {
    incomeTotalCents[col.key] = 0;
    expenseTotalCents[col.key] = 0;
    addbacksCentsByCol[col.key] = 0;
    settlementCreditsCentsByCol[col.key] = 0;
    settlementDebitsCentsByCol[col.key] = 0;
  }

  let incomeGrandTotalCents = 0;
  let expenseGrandTotalCents = 0;
  let addbacksGrandTotalCents = 0;
  let settlementCreditsGrandCents = 0;
  let settlementDebitsGrandCents = 0;

  for (const row of rows) {
    if (row.is_voided) continue;

    const colKey = resolveRowColumnKey(row, granularity, columns);
    if (!colKey) continue;

    const cat = categoryMap.get(row.category_id);
    const treatment = cat?.treatment ?? row.treatment;
    const flowType = cat?.type ?? row.type;
    const rowCents = toCents(row.amount);

    if (treatment === 'owner_settlement') {
      if (flowType === 'income') {
        settlementCreditsCentsByCol[colKey] =
          (settlementCreditsCentsByCol[colKey] ?? 0) + rowCents;
        settlementCreditsGrandCents += rowCents;
      } else {
        settlementDebitsCentsByCol[colKey] =
          (settlementDebitsCentsByCol[colKey] ?? 0) + rowCents;
        settlementDebitsGrandCents += rowCents;
      }
      continue;
    }

    // Operating P&L line item
    let bucket = catBuckets.get(row.category_id);
    if (!bucket) {
      bucket = {
        categoryId: row.category_id,
        name: cat?.name ?? row.category?.name ?? `Category #${row.category_id}`,
        type: flowType,
        sortOrder: cat?.sort_order ?? 999,
        centsByCol: {},
        totalCents: 0,
      };
      for (const col of dataColumns) {
        bucket.centsByCol[col.key] = 0;
      }
      catBuckets.set(row.category_id, bucket);
    }

    bucket.centsByCol[colKey] = (bucket.centsByCol[colKey] ?? 0) + rowCents;
    bucket.totalCents += rowCents;

    if (flowType === 'income') {
      incomeTotalCents[colKey] = (incomeTotalCents[colKey] ?? 0) + rowCents;
      incomeGrandTotalCents += rowCents;
    } else {
      expenseTotalCents[colKey] = (expenseTotalCents[colKey] ?? 0) + rowCents;
      expenseGrandTotalCents += rowCents;
      if (cat?.owner_addback) {
        addbacksCentsByCol[colKey] = (addbacksCentsByCol[colKey] ?? 0) + rowCents;
        addbacksGrandTotalCents += rowCents;
      }
    }
  }

  const allCategoryRows: MatrixCategoryRow[] = Array.from(catBuckets.values())
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((bucket) => {
      const cells: Record<string, number> = {};
      for (const col of dataColumns) {
        cells[col.key] = fromCents(bucket.centsByCol[col.key] ?? 0);
      }
      const total = fromCents(bucket.totalCents);
      cells[totalColumnKey] = total;
      return {
        categoryId: bucket.categoryId,
        name: bucket.name,
        type: bucket.type,
        sortOrder: bucket.sortOrder,
        cells,
        total,
      };
    });

  const incomeCategories = allCategoryRows.filter((c) => c.type === 'income');
  const expenseCategories = allCategoryRows.filter((c) => c.type === 'expense');

  const incomeTotals: Record<string, number> = {};
  const expenseTotals: Record<string, number> = {};
  const netProfit: Record<string, number> = {};

  for (const col of dataColumns) {
    const inc = incomeTotalCents[col.key] ?? 0;
    const exp = expenseTotalCents[col.key] ?? 0;
    incomeTotals[col.key] = fromCents(inc);
    expenseTotals[col.key] = fromCents(exp);
    netProfit[col.key] = fromCents(inc - exp);
  }

  const incomeGrandTotal = fromCents(incomeGrandTotalCents);
  const expenseGrandTotal = fromCents(expenseGrandTotalCents);
  const netProfitGrandTotal = fromCents(incomeGrandTotalCents - expenseGrandTotalCents);

  incomeTotals[totalColumnKey] = incomeGrandTotal;
  expenseTotals[totalColumnKey] = expenseGrandTotal;
  netProfit[totalColumnKey] = netProfitGrandTotal;

  // Unit-tier Partner Payout Split footer (hidden for KM-owned units)
  let partnerSplit: PartnerPayoutSplit | null = null;
  if (
    scopeTier === 'unit' &&
    selectedUnit &&
    selectedUnit.partner_id !== null
  ) {
    const ownerSharePercent = selectedUnit.partner_share_percent ?? 70;
    const ownerShare: Record<string, number> = {};
    const kmShare: Record<string, number> = {};
    const ownerAddbacks: Record<string, number> = {};
    const settlementAdjustments: Record<string, number> = {};
    const remittance: Record<string, number> = {};

    let totalOwnerShareCents = 0;
    let totalKmShareCents = 0;

    for (const col of dataColumns) {
      const npCents =
        (incomeTotalCents[col.key] ?? 0) - (expenseTotalCents[col.key] ?? 0);
      const oCents = Math.round((npCents * ownerSharePercent) / 100);
      const kCents = npCents - oCents;
      const addCents = addbacksCentsByCol[col.key] ?? 0;
      const adjCents =
        (settlementCreditsCentsByCol[col.key] ?? 0) -
        (settlementDebitsCentsByCol[col.key] ?? 0);
      const remCents = oCents + addCents + adjCents;

      ownerShare[col.key] = fromCents(oCents);
      kmShare[col.key] = fromCents(kCents);
      ownerAddbacks[col.key] = fromCents(addCents);
      settlementAdjustments[col.key] = fromCents(adjCents);
      remittance[col.key] = fromCents(remCents);

      totalOwnerShareCents += oCents;
      totalKmShareCents += kCents;
    }

    const totalAdjCents = settlementCreditsGrandCents - settlementDebitsGrandCents;
    const totalRemittanceCents =
      totalOwnerShareCents + addbacksGrandTotalCents + totalAdjCents;

    const totalOwnerShare = fromCents(totalOwnerShareCents);
    const totalKmShare = fromCents(totalKmShareCents);
    const totalAddbacks = fromCents(addbacksGrandTotalCents);
    const totalSettlementAdjustments = fromCents(totalAdjCents);
    const totalRemittance = fromCents(totalRemittanceCents);

    ownerShare[totalColumnKey] = totalOwnerShare;
    kmShare[totalColumnKey] = totalKmShare;
    ownerAddbacks[totalColumnKey] = totalAddbacks;
    settlementAdjustments[totalColumnKey] = totalSettlementAdjustments;
    remittance[totalColumnKey] = totalRemittance;

    partnerSplit = {
      unitId: selectedUnit.id,
      unitName: selectedUnit.name,
      ownerSharePercent,
      ownerShare,
      kmShare,
      ownerAddbacks,
      settlementAdjustments,
      hasSettlementAdjustments: totalAdjCents !== 0 ||
        dataColumns.some((c) => (settlementCreditsCentsByCol[c.key] ?? 0) !== 0 || (settlementDebitsCentsByCol[c.key] ?? 0) !== 0),
      remittance,
      totals: {
        ownerShare: totalOwnerShare,
        kmShare: totalKmShare,
        ownerAddbacks: totalAddbacks,
        settlementAdjustments: totalSettlementAdjustments,
        remittance: totalRemittance,
      },
    };
  }

  return {
    columns,
    totalColumnKey,
    incomeCategories,
    expenseCategories,
    incomeTotals,
    expenseTotals,
    netProfit,
    incomeGrandTotal,
    expenseGrandTotal,
    netProfitGrandTotal,
    partnerSplit,
  };
}

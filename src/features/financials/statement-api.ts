import { api } from '@/lib/axios';
import { useAuthStore } from '@/stores/use-auth-store';
import { getMockTransactionCategories } from './api';
import {
  generateMonthlyLedger,
  getMockBookingActivity,
  getMockLedgerSnapshot,
  getMockUnitRef,
  getMockUnitsCatalog,
  setMockStatementStatus,
  type MockUnitRef,
} from './ledger-api';
import {
  formatAuditMonthLabel,
  formatPHP,
  getCurrentYearMonth,
  normalizeAuditMonth,
} from './ledger-types';
import type {
  ApproveBatchBody,
  ApproveBatchResponse,
  ApproveBatchResultItem,
  ApproveStatementBody,
  GenerateStatementsBody,
  GenerateStatementsResponse,
  ListStatementsParams,
  ReopenStatementBody,
  SendStatementsBody,
  SendStatementsResponse,
  Statement,
  StatementAdjustmentNote,
  StatementBreakdown,
  StatementChangedCurrent,
  StatementDetail,
  StatementDetailResponse,
  StatementExpenseLine,
  StatementListResponse,
  StatementMissingCategory,
  StatementOtherIncomeLine,
  StatementPdfUrlResponse,
  StatementRentalLine,
  StatementSettlementLine,
  StatementStatus,
} from './statement-types';

// ---- Auth & Error Helpers --------------------------------------------------

function getStatementAuthContext() {
  const user = useAuthStore.getState().user;
  const isSuperadmin = Boolean(user?.roles.includes('Superadmin'));
  const isPartner = Boolean(user?.roles.includes('Partner')) && !isSuperadmin;
  const canRead =
    isSuperadmin ||
    Boolean(user?.permissions.includes('view:financials')) ||
    Boolean(user?.permissions.includes('manage:financials'));
  const canGenerate =
    !isPartner &&
    (isSuperadmin || Boolean(user?.permissions.includes('manage:financials')));
  const canApprove =
    !isPartner &&
    (isSuperadmin || Boolean(user?.permissions.includes('approve:financials')));

  return { user, isSuperadmin, isPartner, canRead, canGenerate, canApprove };
}

function makeHttpError(
  status: number,
  data: Record<string, unknown>
): Error {
  const message =
    typeof data.message === 'string' ? data.message : 'Request failed';
  const err = new Error(message);
  (err as unknown as { response: { status: number; data: Record<string, unknown> } }).response = {
    status,
    data,
  };
  return err;
}

function throw403(message: string): never {
  throw makeHttpError(403, { message });
}

function throw404(message: string): never {
  throw makeHttpError(404, { message });
}

function throw409(
  message: string,
  code?: string,
  extra?: Record<string, unknown>
): never {
  throw makeHttpError(409, {
    ...(code ? { success: false, code } : {}),
    message,
    ...(extra ?? {}),
  });
}

function throw422(
  field: string,
  message: string,
  code?: string,
  extra?: Record<string, unknown>
): never {
  throw makeHttpError(422, {
    ...(code ? { success: false, code } : {}),
    message,
    errors: { [field]: [message] },
    ...(extra ?? {}),
  });
}

function assertReadOffline() {
  const { canRead } = getStatementAuthContext();
  if (!canRead) {
    throw403(
      'This action requires view:financials or manage:financials permission.'
    );
  }
}

function assertGenerateOffline() {
  const { canGenerate, isPartner } = getStatementAuthContext();
  if (isPartner) {
    throw403('Partners cannot generate monthly statements.');
  }
  if (!canGenerate) {
    throw403('This action requires manage:financials permission.');
  }
}

function assertApproveOffline() {
  const { canApprove, isPartner } = getStatementAuthContext();
  if (isPartner) {
    throw403('Partners cannot approve, reopen, or send statements.');
  }
  if (!canApprove) {
    throw403('This action requires approve:financials permission.');
  }
}

// ---- Centavo Math & Catalog Helpers ----------------------------------------

function toCents(val: number): number {
  return Math.round(val * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

const PARTNER_NAMES: Record<number, string> = {
  3: 'David Lim',
  5: 'Roberto Tan',
};

const CHANNEL_LABELS: Record<string, string> = {
  airbnb: 'Airbnb',
  direct: 'Direct Booking',
  booking: 'Booking.com',
  agoda: 'Agoda',
  expedia: 'Expedia',
};

const STATEMENT_LINE_LABELS: Record<string, string> = {
  utilities: 'Utilities & Internet',
  commissions: 'OTA Platform Commissions',
  housekeeping: 'Housekeeping & Laundry',
  dues: 'Condo Association Dues',
  misc: 'Miscellaneous',
  maintenance: 'Repairs & Maintenance',
};

function computeLiveBreakdownForUnitMonth(
  unit: MockUnitRef,
  auditMonth: string
): {
  breakdown: StatementBreakdown;
  missingRequired: StatementMissingCategory[];
  checkIns: number;
  nights: number;
  grossIncome: number;
  totalExpenses: number;
  netProfit: number;
  partnerSharePercent: number | null;
  partnerShare: number | null;
  kmShare: number | null;
  remittance: number | null;
} {
  const normalizedMonth = normalizeAuditMonth(auditMonth);
  const categories = getMockTransactionCategories();
  const requiredCategories = categories.filter(
    (c) => c.is_active && c.requires_monthly_entry
  );

  const unitRows = getMockLedgerSnapshot().filter(
    (r) =>
      !r.is_voided &&
      r.unit_id === unit.id &&
      r.audit_month === normalizedMonth
  );

  const enteredCategoryIds = new Set<number>();

  // Rental channels (airbnb and direct always present)
  const rentalCentsMap = new Map<string, number>([
    ['airbnb', 0],
    ['direct', 0],
  ]);

  const otherIncomeMap = new Map<string, { label: string; cents: number }>();

  const expenseGroupMap = new Map<
    string,
    {
      statementLine: string;
      baseLabel: string;
      cents: number;
      categoryNames: Set<string>;
      items: { name: string; cents: number }[];
    }
  >();

  let grossIncomeCents = 0;
  let totalExpensesCents = 0;
  let addbacksCents = 0;
  const settlementCredits: { label: string; cents: number }[] = [];
  const settlementDebits: { label: string; cents: number }[] = [];
  const adjustmentNotes: StatementAdjustmentNote[] = [];

  for (const row of unitRows) {
    enteredCategoryIds.add(row.category_id);
    const cat = categories.find((c) => c.id === row.category_id);
    if (!cat) continue;

    const rowCents = toCents(row.amount);

    if (row.origin === 'adjustment') {
      const signedNoteAmount =
        cat.treatment === 'operating' && cat.type === 'expense'
          ? -row.amount
          : row.amount;
      adjustmentNotes.push({
        label: `${row.description || cat.name}${
          row.adjusts_audit_month
            ? ` (corrects ${formatAuditMonthLabel(row.adjusts_audit_month)})`
            : ''
        }`,
        amount: signedNoteAmount,
      });
    }

    if (cat.treatment === 'operating') {
      if (cat.type === 'income') {
        grossIncomeCents += rowCents;
        if (cat.statement_line === 'room_revenue') {
          const chKey = row.channel || 'direct';
          rentalCentsMap.set(chKey, (rentalCentsMap.get(chKey) ?? 0) + rowCents);
        } else {
          const key = cat.slug;
          const existing = otherIncomeMap.get(key) ?? {
            label: cat.name,
            cents: 0,
          };
          existing.cents += rowCents;
          otherIncomeMap.set(key, existing);
        }
      } else {
        totalExpensesCents += rowCents;
        if (cat.owner_addback) {
          addbacksCents += rowCents;
        }
        const sl = cat.statement_line || cat.slug;
        const baseLabel = STATEMENT_LINE_LABELS[sl] ?? cat.name;
        const group = expenseGroupMap.get(sl) ?? {
          statementLine: sl,
          baseLabel,
          cents: 0,
          categoryNames: new Set<string>(),
          items: [],
        };
        group.cents += rowCents;
        group.categoryNames.add(cat.name);
        if (sl === 'misc') {
          group.items.push({
            name: row.description?.trim() || cat.name,
            cents: rowCents,
          });
        }
        expenseGroupMap.set(sl, group);
      }
    } else {
      // owner_settlement
      if (cat.type === 'income') {
        settlementCredits.push({
          label: row.description?.trim() || cat.name,
          cents: rowCents,
        });
      } else {
        settlementDebits.push({
          label: row.description?.trim() || cat.name,
          cents: rowCents,
        });
      }
    }
  }

  const missingRequired: StatementMissingCategory[] = requiredCategories
    .filter((c) => !enteredCategoryIds.has(c.id))
    .map((c) => ({ id: c.id, slug: c.slug, name: c.name }));

  const rentalLines: StatementRentalLine[] = Array.from(
    rentalCentsMap.entries()
  ).map(([channel, cents]) => ({
    channel,
    label: CHANNEL_LABELS[channel] ?? channel.toUpperCase(),
    amount: fromCents(cents),
  }));

  const otherIncomeLines: StatementOtherIncomeLine[] = Array.from(
    otherIncomeMap.values()
  ).map((entry) => ({
    label: entry.label,
    amount: fromCents(entry.cents),
  }));

  const expenseLines: StatementExpenseLine[] = Array.from(
    expenseGroupMap.values()
  ).map((group) => {
    const subLabels = Array.from(group.categoryNames);
    const computedLabel =
      group.statementLine === 'utilities' && subLabels.length > 0
        ? `${group.baseLabel} (${subLabels
            .map((n) => n.replace(/ Bill| Utility| \/ Wi-Fi/g, ''))
            .join(', ')})`
        : group.baseLabel;

    return {
      statement_line: group.statementLine,
      base_label: group.baseLabel,
      label: computedLabel,
      amount: fromCents(group.cents),
      items: group.items.map((it) => ({
        name: it.name,
        amount: fromCents(it.cents),
      })),
    };
  });

  const netProfitCents = grossIncomeCents - totalExpensesCents;
  const activity = getMockBookingActivity(unit.id, normalizedMonth);

  const isInternal = unit.partner_id === null;
  let partnerSharePercent: number | null = null;
  let partnerShareCents: number | null = null;
  let kmShareCents: number | null;
  let remittanceCents: number | null = null;
  const settlementLines: StatementSettlementLine[] = [];

  if (isInternal) {
    kmShareCents = netProfitCents;
  } else {
    partnerSharePercent = unit.partner_share_percent ?? 70;
    partnerShareCents = Math.round(
      (netProfitCents * partnerSharePercent) / 100
    );
    kmShareCents = netProfitCents - partnerShareCents;

    settlementLines.push({
      kind: 'net_share',
      label: `Owner Share (${partnerSharePercent}%)`,
      amount: fromCents(partnerShareCents),
    });

    if (addbacksCents !== 0) {
      settlementLines.push({
        kind: 'addback',
        label: 'Prorated Condo Dues Addback',
        amount: fromCents(addbacksCents),
      });
    }

    let creditsTotal = 0;
    for (const cr of settlementCredits) {
      creditsTotal += cr.cents;
      settlementLines.push({
        kind: 'credit',
        label: cr.label,
        amount: fromCents(cr.cents),
      });
    }

    let debitsTotal = 0;
    for (const db of settlementDebits) {
      debitsTotal += db.cents;
      settlementLines.push({
        kind: 'debit',
        label: db.label,
        amount: -Math.abs(fromCents(db.cents)),
      });
    }

    remittanceCents =
      partnerShareCents + addbacksCents + creditsTotal - debitsTotal;
  }

  const monthLabel = formatAuditMonthLabel(normalizedMonth);
  const partnerName =
    unit.partner_id !== null ? PARTNER_NAMES[unit.partner_id] ?? null : null;

  const grossIncome = fromCents(grossIncomeCents);
  const totalExpenses = fromCents(totalExpensesCents);
  const netProfit = fromCents(netProfitCents);
  const partnerShare =
    partnerShareCents !== null ? fromCents(partnerShareCents) : null;
  const kmShare = kmShareCents !== null ? fromCents(kmShareCents) : null;
  const remittance =
    remittanceCents !== null ? fromCents(remittanceCents) : null;

  const remittanceLabel =
    remittance === null
      ? null
      : remittance < 0
      ? 'Balance due from owner'
      : 'Total Amount for Remittance';

  const breakdown: StatementBreakdown = {
    version: 1,
    kind: isInternal ? 'internal' : 'partner',
    audit_month: normalizedMonth,
    month_label: monthLabel,
    heading: isInternal
      ? `Internal Profit & Loss — ${monthLabel}`
      : `Owner Statement of Account — ${monthLabel}`,
    subheading: `${unit.display_code} · ${unit.name}`,
    unit: {
      id: unit.id,
      code: unit.code,
      display_code: unit.display_code,
      name: unit.name,
      property: unit.property,
    },
    partner:
      unit.partner_id !== null
        ? { id: unit.partner_id, name: partnerName }
        : null,
    rental_lines: rentalLines,
    other_income_lines: otherIncomeLines,
    gross_income: grossIncome,
    check_ins: activity.check_ins,
    nights: activity.nights,
    expense_lines: expenseLines,
    total_expenses: totalExpenses,
    net_profit: netProfit,
    partner_share_percent: partnerSharePercent,
    partner_share: partnerShare,
    km_share: kmShare,
    settlement_lines: settlementLines,
    remittance,
    remittance_label: remittanceLabel,
    adjustment_notes: adjustmentNotes,
  };

  return {
    breakdown,
    missingRequired,
    checkIns: activity.check_ins,
    nights: activity.nights,
    grossIncome,
    totalExpenses,
    netProfit,
    partnerSharePercent,
    partnerShare,
    kmShare,
    remittance,
  };
}

// ---- Mock Statement Persistence --------------------------------------------

interface MockStatementRecord {
  id: number;
  unit_id: number;
  audit_month: string;
  status: StatementStatus;
  approved_by: number | null;
  approved_at: string | null;
  sent_at: string | null;
  send_error: string | null;
  pdf_ready_at: number | null; // timestamp when PDF finishes rendering
  reopened_at: string | null;
  reopen_reason: string | null;
  updated_at: string;
  frozen_snapshot: StatementBreakdown | null;
}

function buildInitialMockStatements(): MockStatementRecord[] {
  const seed: MockStatementRecord[] = [];
  let idCounter = 1001;

  // October 2026: all 7 units locked/published (201 intentionally has a send_error for Retry Send UX)
  const octStatuses: Record<number, StatementStatus> = {
    101: 'sent',
    102: 'approved',
    103: 'sent',
    201: 'approved',
    202: 'approved',
    301: 'sent',
    302: 'approved',
  };

  for (const unit of getMockUnitsCatalog()) {
    const status = octStatuses[unit.id] ?? 'approved';
    const computed = computeLiveBreakdownForUnitMonth(unit, '2026-10-01');
    seed.push({
      id: idCounter++,
      unit_id: unit.id,
      audit_month: '2026-10-01',
      status,
      approved_by: 1,
      approved_at: '2026-11-03T09:15:00Z',
      sent_at: status === 'sent' ? '2026-11-03T10:30:00Z' : null,
      send_error:
        unit.id === 201
          ? 'SMTP delivery timed out for david.lim@pampanga-partners.ph — retry queued email.'
          : null,
      pdf_ready_at: Date.now() - 60_000,
      reopened_at: null,
      reopen_reason: null,
      updated_at: '2026-11-03T10:30:00Z',
      frozen_snapshot: computed.breakdown,
    });
  }

  // November 2026: active audit review drafts (units with activity or rules)
  for (const unit of getMockUnitsCatalog()) {
    // Leave 302 empty so Generate Statements demonstrates skipped_empty: 1
    if (unit.id === 302) continue;
    seed.push({
      id: idCounter++,
      unit_id: unit.id,
      audit_month: '2026-11-01',
      status: 'draft',
      approved_by: null,
      approved_at: null,
      sent_at: null,
      send_error: null,
      pdf_ready_at: null,
      reopened_at: null,
      reopen_reason: null,
      updated_at: '2026-12-01T08:00:00Z',
      frozen_snapshot: null,
    });
  }

  return seed;
}

let mockStatements: MockStatementRecord[] = buildInitialMockStatements();

function hydrateStatementRecord(
  record: MockStatementRecord,
  isPartner: boolean
): StatementDetail {
  const unit = getMockUnitRef(record.unit_id);
  if (!unit) {
    throw404('Unit not found for statement.');
  }

  const currentMonth = normalizeAuditMonth(getCurrentYearMonth());
  const monthEnded = record.audit_month < currentMonth;

  const isLive = record.status === 'draft';
  const live = computeLiveBreakdownForUnitMonth(unit, record.audit_month);
  const activeBreakdown =
    !isLive && record.frozen_snapshot
      ? record.frozen_snapshot
      : live.breakdown;

  const partnerObj =
    unit.partner_id !== null
      ? {
          id: unit.partner_id,
          name: PARTNER_NAMES[unit.partner_id] ?? `Partner #${unit.partner_id}`,
        }
      : null;

  const pdfAvailable =
    record.status !== 'draft' &&
    record.pdf_ready_at !== null &&
    Date.now() >= record.pdf_ready_at;

  const canApprove =
    record.status === 'draft' &&
    monthEnded &&
    live.missingRequired.length === 0;

  const base: StatementDetail = {
    id: record.id,
    unit_id: unit.id,
    unit: {
      id: unit.id,
      code: unit.code,
      display_code: unit.display_code,
      name: unit.name,
      property_id: unit.property_id,
    },
    audit_month: record.audit_month,
    status: record.status,
    is_live: isLive,
    partner: partnerObj,
    partner_share_percent: activeBreakdown.partner_share_percent,
    check_ins: activeBreakdown.check_ins,
    nights: activeBreakdown.nights,
    gross_income: activeBreakdown.gross_income,
    total_expenses: activeBreakdown.total_expenses,
    net_profit: activeBreakdown.net_profit,
    partner_share: activeBreakdown.partner_share,
    km_share: activeBreakdown.km_share,
    remittance: activeBreakdown.remittance,
    month_ended: monthEnded,
    approved_at: record.approved_at,
    sent_at: record.sent_at,
    pdf_available: pdfAvailable,
    updated_at: record.updated_at,
    breakdown: activeBreakdown,
    ...(!isPartner
      ? {
          ...(record.status === 'draft'
            ? { missing_required_categories: live.missingRequired }
            : {}),
          can_approve: canApprove,
          approved_by: record.approved_by,
          send_error: record.send_error,
          reopened_at: record.reopened_at,
          reopen_reason: record.reopen_reason,
        }
      : {}),
  };

  return base;
}

function toStatementSummary(detail: StatementDetail): Statement {
  const copy = { ...detail };
  delete (copy as { breakdown?: StatementBreakdown | null }).breakdown;
  return copy;
}

function buildPrintableStatementHtml(detail: StatementDetail): string {
  const b = detail.breakdown;
  if (!b) {
    return `<html><body><h1>Statement #${detail.id}</h1></body></html>`;
  }

  const rowsHtml = (items: { label: string; amount: number; sub?: string }[]) =>
    items
      .map(
        (it) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #e6e2da;">
          <div>${it.label}</div>
          ${it.sub ? `<div style="font-size:11px;color:#6c665d;margin-top:2px;">${it.sub}</div>` : ''}
        </td>
        <td style="padding:8px 0;border-bottom:1px solid #e6e2da;text-align:right;font-family:ui-monospace,monospace;">
          ${formatPHP(it.amount)}
        </td>
      </tr>`
      )
      .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${b.unit.display_code} — ${b.month_label}</title>
</head>
<body style="font-family:Georgia,serif;color:#1b1a18;background:#fcfaf6;margin:0;padding:40px;">
  <div style="max-width:740px;margin:0 auto;background:#ffffff;border:1px solid #e2ddd3;padding:36px;border-radius:10px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1b1a18;padding-bottom:16px;margin-bottom:24px;">
      <div>
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#746c60;">KM Staycations</div>
        <h1 style="margin:6px 0 4px;font-size:22px;">${b.heading}</h1>
        <div style="font-size:13px;color:#555048;">${b.subheading}</div>
        ${b.unit.property ? `<div style="font-size:12px;color:#746c60;margin-top:2px;">${b.unit.property.name}</div>` : ''}
      </div>
      <div style="text-align:right;font-size:12px;color:#555048;">
        <div><strong>Status:</strong> ${detail.status.toUpperCase()}</div>
        ${b.partner?.name ? `<div style="margin-top:4px;"><strong>Owner:</strong> ${b.partner.name}</div>` : '<div style="margin-top:4px;"><strong>Ownership:</strong> KM-Owned (Internal)</div>'}
        <div style="margin-top:4px;">${b.check_ins} check-ins · ${b.nights} nights</div>
      </div>
    </div>

    <h2 style="font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#555048;margin:0 0 8px;">Rental &amp; Other Income</h2>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
      ${rowsHtml([
        ...b.rental_lines.map((r) => ({ label: r.label, amount: r.amount })),
        ...b.other_income_lines,
      ])}
      <tr>
        <td style="padding:10px 0;font-weight:700;">Gross Income</td>
        <td style="padding:10px 0;text-align:right;font-weight:700;font-family:ui-monospace,monospace;">${formatPHP(b.gross_income)}</td>
      </tr>
    </table>

    <h2 style="font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#555048;margin:0 0 8px;">Operating Expenses</h2>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
      ${rowsHtml(
        b.expense_lines.map((e) => ({
          label: e.label,
          amount: e.amount,
          sub:
            e.items.length > 0
              ? e.items.map((it) => `${it.name}: ${formatPHP(it.amount)}`).join(' · ')
              : undefined,
        }))
      )}
      <tr>
        <td style="padding:10px 0;font-weight:700;">Total Expenses</td>
        <td style="padding:10px 0;text-align:right;font-weight:700;font-family:ui-monospace,monospace;">${formatPHP(b.total_expenses)}</td>
      </tr>
    </table>

    <div style="padding:14px 16px;background:#f7f4ee;border:1px solid #e2ddd3;border-radius:8px;display:flex;justify-content:space-between;font-size:15px;font-weight:700;margin-bottom:20px;">
      <span>Net Profit</span>
      <span style="font-family:ui-monospace,monospace;">${formatPHP(b.net_profit)}</span>
    </div>

    ${
      b.kind === 'partner'
        ? `
    <h2 style="font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#555048;margin:0 0 8px;">Owner Settlement &amp; Remittance</h2>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      ${rowsHtml(b.settlement_lines.map((s) => ({ label: s.label, amount: s.amount })))}
    </table>
    <div style="padding:16px;background:#1b1a18;color:#ffffff;border-radius:8px;display:flex;justify-content:space-between;font-size:16px;font-weight:700;">
      <span>${b.remittance_label ?? 'Total Amount for Remittance'}</span>
      <span style="font-family:ui-monospace,monospace;">${formatPHP(b.remittance)}</span>
    </div>`
        : ''
    }
  </div>
</body>
</html>`;
}

// ---- API Functions ---------------------------------------------------------

export async function listStatements(
  params: ListStatementsParams = {}
): Promise<StatementListResponse> {
  try {
    const res = await api.get<StatementListResponse>('/statements', {
      params,
    });
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertReadOffline();
    const { user, isPartner } = getStatementAuthContext();

    const targetMonth = params.audit_month
      ? normalizeAuditMonth(params.audit_month)
      : undefined;

    let items = mockStatements.map((rec) =>
      toStatementSummary(hydrateStatementRecord(rec, isPartner))
    );

    if (isPartner) {
      items = items.filter(
        (s) => s.status !== 'draft' && s.partner?.id === user?.id
      );
    }

    if (targetMonth) {
      items = items.filter((s) => s.audit_month === targetMonth);
    }
    if (params.status) {
      items = items.filter((s) => s.status === params.status);
    }
    if (params.unit_id) {
      items = items.filter((s) => s.unit_id === params.unit_id);
    }
    if (params.property_id) {
      items = items.filter((s) => s.unit?.property_id === params.property_id);
    }
    if (!isPartner && params.partner_id) {
      items = items.filter((s) => s.partner?.id === params.partner_id);
    }

    items.sort((a, b) => a.unit_id - b.unit_id);

    const perPage = Math.min(Math.max(params.per_page ?? 50, 1), 200);
    const total = items.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(Math.max(params.page ?? 1, 1), lastPage);
    const startIdx = (currentPage - 1) * perPage;
    const paged = items.slice(startIdx, startIdx + perPage);

    return {
      data: paged,
      links: {
        first: `/statements?page=1`,
        last: `/statements?page=${lastPage}`,
        prev: currentPage > 1 ? `/statements?page=${currentPage - 1}` : null,
        next:
          currentPage < lastPage ? `/statements?page=${currentPage + 1}` : null,
      },
      meta: {
        current_page: currentPage,
        last_page: lastPage,
        per_page: perPage,
        total,
        from: total === 0 ? null : startIdx + 1,
        to: total === 0 ? null : startIdx + paged.length,
        path: '/statements',
        links: [],
      },
    };
  }
}

export async function getStatement(id: number): Promise<StatementDetailResponse> {
  try {
    const res = await api.get<StatementDetailResponse>(`/statements/${id}`);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404) throw err;

    assertReadOffline();
    const { user, isPartner } = getStatementAuthContext();
    const record = mockStatements.find((r) => r.id === id);
    if (!record) {
      throw404('Statement not found.');
    }

    const detail = hydrateStatementRecord(record, isPartner);
    if (
      isPartner &&
      (detail.status === 'draft' || detail.partner?.id !== user?.id)
    ) {
      throw403('You do not have permission to view this statement.');
    }

    return { data: detail };
  }
}

export async function generateStatements(
  payload: GenerateStatementsBody
): Promise<GenerateStatementsResponse> {
  try {
    const res = await api.post<GenerateStatementsResponse>(
      '/statements/generate',
      payload
    );
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertGenerateOffline();

    if (
      !payload.audit_month ||
      !/^\d{4}-\d{2}/.test(payload.audit_month.trim())
    ) {
      throw422(
        'audit_month',
        'Provide a valid reporting month (YYYY-MM or YYYY-MM-DD).'
      );
    }

    const targetMonth = normalizeAuditMonth(payload.audit_month);
    const currentMonth = normalizeAuditMonth(getCurrentYearMonth());

    if (targetMonth >= currentMonth) {
      throw422(
        'audit_month',
        `${formatAuditMonthLabel(targetMonth)} has not ended yet. Statements can only be generated after the month ends.`,
        'month_not_ended'
      );
    }

    const includeMonthlyRows = payload.include_monthly_rows ?? true;
    let monthlyRowsSummary:
      | GenerateStatementsResponse['data']['monthly_rows']
      = null;

    if (includeMonthlyRows) {
      const monthlyRes = await generateMonthlyLedger({
        audit_month: targetMonth,
        ...(payload.unit_id ? { unit_id: payload.unit_id } : {}),
      });
      monthlyRowsSummary = {
        units_processed: monthlyRes.data.units_processed,
        created: monthlyRes.data.created,
        skipped_existing: monthlyRes.data.skipped_existing,
        skipped_locked: monthlyRes.data.skipped_locked,
      };
    }

    const targetUnits = payload.unit_id
      ? getMockUnitsCatalog().filter((u) => u.id === payload.unit_id)
      : getMockUnitsCatalog();

    if (payload.unit_id && targetUnits.length === 0) {
      throw422('unit_id', 'The selected unit does not exist.');
    }

    let created = 0;
    let existing = 0;
    let locked = 0;
    let skippedEmpty = 0;
    let nextId = Math.max(...mockStatements.map((s) => s.id), 1000) + 1;
    const ledgerSnapshot = getMockLedgerSnapshot();

    for (const unit of targetUnits) {
      const existingRec = mockStatements.find(
        (s) => s.unit_id === unit.id && s.audit_month === targetMonth
      );

      if (existingRec) {
        if (existingRec.status === 'draft') {
          existing += 1;
        } else {
          locked += 1;
        }
        continue;
      }

      const hasRows = ledgerSnapshot.some(
        (r) =>
          !r.is_voided &&
          r.unit_id === unit.id &&
          r.audit_month === targetMonth
      );
      const activity = getMockBookingActivity(unit.id, targetMonth);
      const hasActivity = activity.check_ins > 0 || activity.nights > 0;

      if (!hasRows && !hasActivity) {
        skippedEmpty += 1;
        continue;
      }

      const newRecord: MockStatementRecord = {
        id: nextId++,
        unit_id: unit.id,
        audit_month: targetMonth,
        status: 'draft',
        approved_by: null,
        approved_at: null,
        sent_at: null,
        send_error: null,
        pdf_ready_at: null,
        reopened_at: null,
        reopen_reason: null,
        updated_at: new Date().toISOString(),
        frozen_snapshot: null,
      };

      mockStatements = [...mockStatements, newRecord];
      setMockStatementStatus(unit.id, targetMonth, 'draft');
      created += 1;
    }

    return {
      data: {
        audit_month: targetMonth,
        created,
        existing,
        locked,
        skipped_empty: skippedEmpty,
        monthly_rows: monthlyRowsSummary,
      },
    };
  }
}

function approveSingleRecordOffline(
  record: MockStatementRecord,
  expectedNetProfit: number,
  reviewerId: number
):
  | { ok: true; detail: StatementDetail }
  | {
      ok: false;
      httpStatus: 409 | 422;
      code?: string;
      message: string;
      missing?: StatementMissingCategory[];
      current?: StatementChangedCurrent;
    } {
  const unit = getMockUnitRef(record.unit_id);
  if (!unit) {
    return { ok: false, httpStatus: 409, message: 'Unit not found.' };
  }

  const currentMonth = normalizeAuditMonth(getCurrentYearMonth());
  if (record.audit_month >= currentMonth) {
    return {
      ok: false,
      httpStatus: 422,
      code: 'month_not_ended',
      message: `${formatAuditMonthLabel(record.audit_month)} has not ended yet and cannot be approved.`,
    };
  }

  if (record.status !== 'draft') {
    return {
      ok: false,
      httpStatus: 409,
      message: `Statement is already ${record.status} and cannot be approved again.`,
    };
  }

  const live = computeLiveBreakdownForUnitMonth(unit, record.audit_month);

  if (live.missingRequired.length > 0) {
    return {
      ok: false,
      httpStatus: 422,
      code: 'missing_required_entries',
      message: `Required monthly entries are missing (${live.missingRequired
        .map((m) => m.name)
        .join(', ')}).`,
      missing: live.missingRequired,
    };
  }

  if (toCents(live.netProfit) !== toCents(expectedNetProfit)) {
    return {
      ok: false,
      httpStatus: 409,
      code: 'statement_changed',
      message:
        'Statement figures changed since you opened this view. Review the updated numbers before approving.',
      current: {
        net_profit: live.netProfit,
        partner_share: live.partnerShare,
        remittance: live.remittance,
      },
    };
  }

  const nowIso = new Date().toISOString();
  record.status = 'approved';
  record.approved_by = reviewerId;
  record.approved_at = nowIso;
  record.updated_at = nowIso;
  record.frozen_snapshot = live.breakdown;
  // Simulate brief async PDF job (~2.5s) after approval
  record.pdf_ready_at = Date.now() + 2500;
  setMockStatementStatus(record.unit_id, record.audit_month, 'approved');

  return {
    ok: true,
    detail: hydrateStatementRecord(record, false),
  };
}

export async function approveStatement(
  id: number,
  payload: ApproveStatementBody
): Promise<StatementDetailResponse> {
  try {
    const res = await api.post<StatementDetailResponse>(
      `/statements/${id}/approve`,
      payload
    );
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (
      status === 401 ||
      status === 403 ||
      status === 404 ||
      status === 409 ||
      status === 422
    ) {
      throw err;
    }

    assertApproveOffline();
    const { user } = getStatementAuthContext();

    const record = mockStatements.find((r) => r.id === id);
    if (!record) {
      throw404('Statement not found.');
    }

    const result = approveSingleRecordOffline(
      record,
      payload.expected_net_profit,
      user?.id ?? 1
    );

    if (!result.ok) {
      if (result.httpStatus === 422) {
        throw422(
          result.code === 'month_not_ended' ? 'audit_month' : 'statement',
          result.message,
          result.code,
          result.missing ? { missing: result.missing } : undefined
        );
      }
      throw409(
        result.message,
        result.code,
        result.current ? { current: result.current } : undefined
      );
    }

    return { data: result.detail };
  }
}

export async function approveStatementsBatch(
  payload: ApproveBatchBody
): Promise<ApproveBatchResponse> {
  try {
    const res = await api.post<ApproveBatchResponse>(
      '/statements/approve-batch',
      payload
    );
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertApproveOffline();
    const { user } = getStatementAuthContext();

    if (!payload.items || payload.items.length === 0) {
      throw422('items', 'Select at least one statement to approve.');
    }
    if (payload.items.length > 200) {
      throw422('items', 'Batch approval supports up to 200 statements at once.');
    }

    let approved = 0;
    let failed = 0;
    const results: ApproveBatchResultItem[] = [];

    for (const item of payload.items) {
      const record = mockStatements.find((r) => r.id === item.statement_id);
      if (!record) {
        failed += 1;
        results.push({
          statement_id: item.statement_id,
          status: 'failed',
          code: 'not_found',
          message: 'Statement not found.',
        });
        continue;
      }

      const res = approveSingleRecordOffline(
        record,
        item.expected_net_profit,
        user?.id ?? 1
      );

      if (res.ok) {
        approved += 1;
        results.push({
          statement_id: item.statement_id,
          status: 'approved',
        });
      } else {
        failed += 1;
        results.push({
          statement_id: item.statement_id,
          status: 'failed',
          code: res.code ?? 'conflict',
          message: res.message,
          ...(res.missing ? { missing: res.missing } : {}),
          ...(res.current ? { current: res.current } : {}),
        });
      }
    }

    return {
      data: {
        approved,
        failed,
        results,
      },
    };
  }
}

export async function reopenStatement(
  id: number,
  payload: ReopenStatementBody
): Promise<StatementDetailResponse> {
  try {
    const res = await api.post<StatementDetailResponse>(
      `/statements/${id}/reopen`,
      payload
    );
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (
      status === 401 ||
      status === 403 ||
      status === 404 ||
      status === 409 ||
      status === 422
    ) {
      throw err;
    }

    assertApproveOffline();

    const trimmedReason = payload.reason?.trim() ?? '';
    if (trimmedReason.length < 5 || trimmedReason.length > 255) {
      throw422(
        'reason',
        'Reopen reason must be between 5 and 255 characters.'
      );
    }

    const record = mockStatements.find((r) => r.id === id);
    if (!record) {
      throw404('Statement not found.');
    }

    if (record.status === 'sent') {
      throw409(
        'Sent statements cannot be reopened. Post an adjustment in a later open month instead.',
        'statement_sent'
      );
    }

    if (record.status !== 'approved') {
      throw409('Only approved statements can be reopened.');
    }

    const nowIso = new Date().toISOString();
    record.status = 'draft';
    record.frozen_snapshot = null;
    record.pdf_ready_at = null;
    record.send_error = null;
    record.reopened_at = nowIso;
    record.reopen_reason = trimmedReason;
    record.updated_at = nowIso;
    setMockStatementStatus(record.unit_id, record.audit_month, 'draft');

    return { data: hydrateStatementRecord(record, false) };
  }
}

export async function sendStatements(
  payload: SendStatementsBody
): Promise<SendStatementsResponse> {
  try {
    const res = await api.post<SendStatementsResponse>(
      '/statements/send',
      payload
    );
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertApproveOffline();

    if (
      !payload.audit_month ||
      !/^\d{4}-\d{2}/.test(payload.audit_month.trim())
    ) {
      throw422(
        'audit_month',
        'Provide a valid reporting month (YYYY-MM or YYYY-MM-DD).'
      );
    }

    const targetMonth = normalizeAuditMonth(payload.audit_month);
    const monthRecords = mockStatements.filter(
      (s) => s.audit_month === targetMonth
    );

    let statementsQueued = 0;
    let internalUnitsSkipped = 0;
    const queuedPartnerIds = new Set<number>();
    const draftCountsByPartner = new Map<
      number,
      { name: string | null; count: number }
    >();

    const nowIso = new Date().toISOString();

    for (const rec of monthRecords) {
      const unit = getMockUnitRef(rec.unit_id);
      if (!unit) continue;

      if (
        payload.partner_id !== undefined &&
        unit.partner_id !== payload.partner_id
      ) {
        continue;
      }

      if (rec.status === 'draft' && unit.partner_id !== null) {
        const existingDraft = draftCountsByPartner.get(unit.partner_id) ?? {
          name: PARTNER_NAMES[unit.partner_id] ?? null,
          count: 0,
        };
        existingDraft.count += 1;
        draftCountsByPartner.set(unit.partner_id, existingDraft);
        continue;
      }

      // Send eligible statements: approved (or sent with a previous send_error to retry)
      const isSendEligible =
        rec.status === 'approved' ||
        (rec.status === 'sent' && Boolean(rec.send_error));

      if (!isSendEligible) continue;

      if (unit.partner_id === null) {
        internalUnitsSkipped += 1;
        continue;
      }

      rec.status = 'sent';
      rec.sent_at = nowIso;
      rec.send_error = null;
      rec.updated_at = nowIso;
      if (rec.pdf_ready_at === null) {
        rec.pdf_ready_at = Date.now();
      }
      setMockStatementStatus(rec.unit_id, rec.audit_month, 'sent');

      statementsQueued += 1;
      queuedPartnerIds.add(unit.partner_id);
    }

    const partnersWithDrafts = Array.from(draftCountsByPartner.entries()).map(
      ([partner_id, info]) => ({
        partner_id,
        name: info.name,
        draft_units: info.count,
      })
    );

    return {
      data: {
        audit_month: targetMonth,
        partners_queued: queuedPartnerIds.size,
        statements_queued: statementsQueued,
        internal_units_skipped: internalUnitsSkipped,
        partners_with_drafts: partnersWithDrafts,
      },
    };
  }
}

export async function getStatementPdfUrl(
  id: number
): Promise<StatementPdfUrlResponse> {
  try {
    const res = await api.get<StatementPdfUrlResponse>(
      `/statements/${id}/pdf-url`
    );
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (
      status === 401 ||
      status === 403 ||
      status === 404 ||
      status === 409 ||
      status === 422
    ) {
      throw err;
    }

    assertReadOffline();
    const { user, isPartner } = getStatementAuthContext();
    const record = mockStatements.find((r) => r.id === id);
    if (!record) {
      throw404('Statement not found.');
    }

    const unit = getMockUnitRef(record.unit_id);
    if (
      isPartner &&
      (record.status === 'draft' || unit?.partner_id !== user?.id)
    ) {
      throw403('You do not have permission to download this statement.');
    }

    if (record.status === 'draft') {
      throw422(
        'statement',
        'Draft statements do not have a generated PDF. Approve the statement first.',
        'statement_not_approved'
      );
    }

    const pdfReady =
      record.pdf_ready_at !== null && Date.now() >= record.pdf_ready_at;
    if (!pdfReady) {
      throw409(
        'PDF is still being prepared. Please try again in a few seconds.',
        'pdf_pending'
      );
    }

    const detail = hydrateStatementRecord(record, isPartner);
    const html = buildPrintableStatementHtml(detail);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const code = detail.unit?.display_code ?? `UNIT-${detail.unit_id}`;
    const ym = detail.audit_month.slice(0, 7);

    return {
      data: {
        url,
        filename: `Statement-${code}-${ym}.pdf`,
        expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      },
    };
  }
}

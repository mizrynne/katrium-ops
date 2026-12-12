import type { Paginated, Item, PaginatedMeta } from '@/features/users/types';
import type { CategoryType, CategoryTreatment } from './types';

export type LedgerOrigin = 'manual' | 'booking' | 'rule' | 'adjustment';

export type LedgerSort =
  | 'transaction_date'
  | '-transaction_date'
  | 'created_at'
  | '-created_at'
  | 'amount'
  | '-amount';

export interface LedgerUnitSummary {
  id: number;
  code: string;
  display_code: string;
  name: string;
}

export interface LedgerCategorySummary {
  id: number;
  slug: string;
  name: string;
  statement_line: string;
  type: CategoryType;
  treatment: CategoryTreatment;
}

export interface LedgerRowMeta {
  price?: number | null;
  commission?: number | null;
  price_plus_commission?: number | null;
  beds24_booking_id?: string | number | null;
  beds24_modified_time?: string | null;
  [key: string]: unknown;
}

export interface LedgerRow {
  id: number;
  unit_id: number;
  unit?: LedgerUnitSummary;
  booking_id: number | null;
  category_id: number;
  category?: LedgerCategorySummary;
  type: CategoryType; // from the category
  treatment: CategoryTreatment; // operating counts toward Net Profit; owner_settlement only affects the remittance
  origin: LedgerOrigin;
  source_key?: string | null; // internal idempotency key — never display in UI
  description: string | null;
  unit_amount: number; // may be negative only on adjustments or cap rule rows
  quantity: number;
  amount: number; // unit_amount * quantity, computed by the server
  transaction_date: string; // YYYY-MM-DD
  audit_month: string; // YYYY-MM-01, the reporting month
  adjusts_audit_month: string | null; // set on adjustments: the locked month this corrects
  channel: string | null; // "direct", "airbnb", ... (null for non-booking income)
  is_overridden: boolean;
  is_voided: boolean;
  voided_at?: string | null; // staff only (key absent for partners)
  void_reason?: string | null; // staff only
  meta?: LedgerRowMeta | null; // staff only
  created_by?: number | null; // staff only
  created_at: string | null;
}

// POST /ledger
export interface StoreLedgerBody {
  unit_id: number;
  category_id: number; // must be an active category
  unit_amount: number; // max 2 decimals; negative only with adjusts_audit_month
  quantity?: number; // default 1, 0.01 to 9999.99
  transaction_date: string; // YYYY-MM-DD
  audit_month?: string | null; // "YYYY-MM" or "YYYY-MM-DD". Default: the booking's month, else transaction_date's month
  description?: string | null; // REQUIRED when category.statement_line is "misc" or "owner_other"
  booking_id?: number | null; // must belong to unit_id; channel is then derived from it
  channel?: string | null; // only when there is no booking_id
  adjusts_audit_month?: string | null; // makes this an adjustment; audit_month must be a LATER month (default: current month)
}

// POST /ledger/bulk (1-100 rows, atomic, returns { data: LedgerRow[] } with 201)
export interface BulkLedgerBody {
  defaults?: Partial<StoreLedgerBody>; // fills any field a row omits
  rows: Partial<StoreLedgerBody>[];
}

// PUT/PATCH /ledger/{id}: only these fields; unit_id, category_id, booking_id, adjusts_audit_month are immutable (422)
export type UpdateLedgerBody = Partial<
  Pick<
    StoreLedgerBody,
    'description' | 'unit_amount' | 'quantity' | 'transaction_date' | 'audit_month' | 'channel'
  >
>;

export interface ListLedgerParams {
  unit_id?: number;
  property_id?: number;
  audit_month?: string;
  category_id?: number;
  booking_id?: number;
  type?: CategoryType;
  treatment?: CategoryTreatment;
  origin?: LedgerOrigin;
  channel?: string;
  include_voided?: boolean;
  sort?: LedgerSort;
  per_page?: number; // up to 200
  page?: number;
}

export type LedgerListResponse = Paginated<LedgerRow>;
export type LedgerItemResponse = Item<LedgerRow>;
export type BulkLedgerResponse = { data: LedgerRow[] };

// POST /ledger/generate-monthly (manage:financials, staff only)
export interface GenerateMonthlyBody {
  audit_month: string; // "YYYY-MM" or "YYYY-MM-DD"; must be a month that has ended
  unit_id?: number; // optional: one unit only
}

export interface GenerateMonthlyResponse {
  data: {
    audit_month: string; // YYYY-MM-01
    units_processed: number;
    created: number; // rows posted by this call
    skipped_existing: number; // already posted (idempotent)
    skipped_locked: number; // units whose statement is approved/sent
  };
}

// ---- Financial Summary Types ---------------------------------------------

export type StatementStatus = 'draft' | 'approved' | 'sent' | null;

export interface SummaryChannelBreakdown {
  channel: string;
  amount: number;
}

export interface SummaryLine {
  category_id: number;
  slug: string;
  name: string;
  statement_line: string;
  rows: number;
  amount: number;
  channels?: SummaryChannelBreakdown[]; // income lines only; "unassigned" = no channel
  direction?: 'credit' | 'debit'; // settlement lines only
}

export interface UnitFinancialSummary {
  unit: {
    id: number;
    code: string;
    display_code: string;
    name: string;
    property_id: number;
    property: { code: string; name: string } | null;
    partner_id: number | null;
  };
  audit_month: string;
  statement_status: StatementStatus;
  is_locked: boolean; // true once approved or sent: writes into this unit-month are rejected
  check_ins: number; // confirmed/altered bookings whose check-out falls in the month
  nights: number;
  income: { total: number; lines: SummaryLine[] };
  expenses: { total: number; lines: SummaryLine[] };
  net_profit: number; // income.total - expenses.total
  partner_share_percent: number | null;
  partner_share: number | null; // null for KM-owned units
  km_share: number | null; // equals net_profit for KM-owned units
  settlement: {
    addbacks: number;
    credits: number;
    debits: number;
    lines: SummaryLine[];
  };
  remittance: number | null; // partner_share + addbacks + credits - debits; null for KM-owned units
  missing_required_categories?: { id: number; slug: string; name: string }[]; // staff only
}

export interface SummaryTotals {
  units_count: number;
  check_ins: number;
  nights: number;
  income: number;
  expenses: number;
  net_profit: number;
  partner_share: number;
  km_share: number;
  remittance: number;
}

export interface SummaryResponse {
  data: UnitFinancialSummary[];
  audit_month: string;
  totals: SummaryTotals;
}

export interface GetFinancialSummaryParams {
  audit_month: string; // YYYY-MM or YYYY-MM-DD (required)
  unit_id?: number;
  property_id?: number;
  partner_id?: number;
}

export interface FinancialRuleErrorPayload {
  success: false;
  code: 'period_locked' | 'row_voided' | string;
  message: string;
  errors?: Record<string, string[]>;
}

export const LEDGER_ORIGIN_LABELS: Record<LedgerOrigin, string> = {
  manual: 'Manual',
  booking: 'Booking',
  rule: 'Rule',
  adjustment: 'Adjustment',
};

export const STATEMENT_STATUS_LABELS: Record<Exclude<StatementStatus, null>, string> = {
  draft: 'Draft',
  approved: 'Approved',
  sent: 'Sent',
};

export const LEDGER_CHANNEL_OPTIONS = [
  { value: 'direct', label: 'Direct' },
  { value: 'airbnb', label: 'Airbnb' },
  { value: 'booking', label: 'Booking.com' },
  { value: 'agoda', label: 'Agoda' },
  { value: 'expedia', label: 'Expedia' },
] as const;

export function formatPHP(amount: number | null | undefined, showPlus = false): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  const sign = amount < 0 ? '-' : showPlus && amount > 0 ? '+' : '';
  const absVal = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absVal);
  return `${sign}${formatted}`;
}

export function normalizeAuditMonth(input: string): string {
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return `${trimmed.slice(0, 7)}-01`;
  return trimmed;
}

export function formatAuditMonthLabel(auditMonth: string): string {
  const normalized = normalizeAuditMonth(auditMonth);
  const [y, m] = normalized.split('-').map(Number);
  if (!y || !m) return auditMonth;
  const date = new Date(Date.UTC(y, m - 1, 1));
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function extractFinancialApiError(
  err: unknown,
  fallback: string
): {
  status?: number;
  code?: string;
  message: string;
  fieldErrors: Record<string, string[]>;
} {
  const axiosErr = err as {
    response?: {
      status?: number;
      data?: {
        code?: string;
        message?: string;
        errors?: Record<string, string[]>;
      };
    };
    message?: string;
  };

  const status = axiosErr?.response?.status;
  const code = axiosErr?.response?.data?.code;
  const fieldErrors = axiosErr?.response?.data?.errors ?? {};
  const firstFieldMsg = Object.values(fieldErrors).flat().find(Boolean);
  const message =
    axiosErr?.response?.data?.message ||
    firstFieldMsg ||
    axiosErr?.message ||
    fallback;

  return { status, code, message, fieldErrors };
}

export type { PaginatedMeta };

import type { Paginated, Item } from '@/features/users/types';

export type StatementStatus = 'draft' | 'approved' | 'sent';

export interface StatementRentalLine {
  channel: string;
  label: string;
  amount: number;
}

export interface StatementOtherIncomeLine {
  label: string;
  amount: number;
}

export interface StatementExpenseItem {
  name: string;
  amount: number;
}

export interface StatementExpenseLine {
  statement_line: string;
  base_label: string;
  label: string;
  amount: number;
  items: StatementExpenseItem[]; // items only on itemised lines (Miscellaneous)
}

export interface StatementSettlementLine {
  kind: 'net_share' | 'addback' | 'credit' | 'debit';
  label: string;
  amount: number; // debit amounts are negative
}

export interface StatementAdjustmentNote {
  label: string;
  amount: number;
}

export interface StatementBreakdown {
  version: number;
  kind: 'partner' | 'internal'; // internal = KM-owned unit: P&L only, no remittance
  audit_month: string;
  month_label: string; // "2026-10-01", "October 2026"
  heading: string;
  subheading: string;
  unit: {
    id: number;
    code: string;
    display_code: string;
    name: string;
    property: { code: string; name: string } | null;
  };
  partner: { id: number; name: string | null } | null;
  rental_lines: StatementRentalLine[]; // airbnb and direct always present
  other_income_lines: StatementOtherIncomeLine[]; // parking, extras, forfeited deposit
  gross_income: number;
  check_ins: number;
  nights: number;
  expense_lines: StatementExpenseLine[];
  total_expenses: number;
  net_profit: number;
  partner_share_percent: number | null;
  partner_share: number | null;
  km_share: number | null;
  settlement_lines: StatementSettlementLine[];
  remittance: number | null;
  remittance_label: string | null; // "Total Amount for Remittance" | "Balance due from owner"
  adjustment_notes: StatementAdjustmentNote[]; // already counted in lines above; informational
}

export interface StatementUnitRef {
  id: number;
  code: string;
  display_code: string;
  name: string;
  property_id: number;
}

export interface StatementMissingCategory {
  id: number;
  slug: string;
  name: string;
}

export interface Statement {
  id: number;
  unit_id: number;
  unit?: StatementUnitRef;
  audit_month: string;
  status: StatementStatus;
  is_live: boolean; // true for drafts: numbers are recomputed on every read
  partner: { id: number; name: string } | null;
  partner_share_percent: number | null;
  check_ins: number | null;
  nights: number | null;
  gross_income: number | null;
  total_expenses: number | null;
  net_profit: number | null;
  partner_share: number | null;
  km_share: number | null;
  remittance: number | null;
  month_ended: boolean;
  missing_required_categories?: StatementMissingCategory[]; // staff, drafts only
  can_approve?: boolean; // staff: draft && month_ended && nothing missing
  approved_by?: number | null; // staff
  approved_at: string | null;
  sent_at: string | null;
  send_error?: string | null; // staff
  pdf_available: boolean;
  reopened_at?: string | null; // staff
  reopen_reason?: string | null; // staff
  updated_at: string | null;
}

export interface StatementDetail extends Statement {
  breakdown: StatementBreakdown | null;
}

export interface ListStatementsParams {
  audit_month?: string;
  status?: StatementStatus;
  unit_id?: number;
  property_id?: number;
  partner_id?: number;
  per_page?: number; // up to 200
  page?: number;
}

export type StatementListResponse = Paginated<Statement>;
export type StatementDetailResponse = Item<StatementDetail>;

// POST /statements/generate
export interface GenerateStatementsBody {
  audit_month: string;
  unit_id?: number;
  include_monthly_rows?: boolean; // default true
}

export interface GenerateStatementsResponse {
  data: {
    audit_month: string;
    created: number;
    existing: number;
    locked: number;
    skipped_empty: number;
    monthly_rows: {
      units_processed: number;
      created: number;
      skipped_existing: number;
      skipped_locked: number;
    } | null;
  };
}

// POST /statements/{id}/approve
export interface ApproveStatementBody {
  expected_net_profit: number;
}

// POST /statements/approve-batch
export interface ApproveBatchItem {
  statement_id: number;
  expected_net_profit: number;
}

export interface ApproveBatchBody {
  items: ApproveBatchItem[]; // 1-200
}

export type ApproveBatchResultItem =
  | {
      statement_id: number;
      status: 'approved';
    }
  | {
      statement_id: number;
      status: 'failed';
      code: string;
      message: string;
      missing?: StatementMissingCategory[];
      current?: {
        net_profit: number;
        partner_share: number | null;
        remittance: number | null;
      };
    };

export interface ApproveBatchResponse {
  data: {
    approved: number;
    failed: number;
    results: ApproveBatchResultItem[];
  };
}

// POST /statements/{id}/reopen
export interface ReopenStatementBody {
  reason: string; // 5-255 chars
}

// POST /statements/send
export interface SendStatementsBody {
  audit_month: string;
  partner_id?: number;
}

export interface SendStatementsResponse {
  data: {
    audit_month: string;
    partners_queued: number;
    statements_queued: number;
    internal_units_skipped: number;
    partners_with_drafts: {
      partner_id: number;
      name: string | null;
      draft_units: number;
    }[];
  };
}

// GET /statements/{id}/pdf-url
export interface StatementPdfUrlResponse {
  data: {
    url: string;
    filename: string;
    expires_at: string;
  };
}

export interface StatementChangedCurrent {
  net_profit: number;
  partner_share: number | null;
  remittance: number | null;
}

export interface StatementApiErrorDetails {
  status?: number;
  code?: string;
  message: string;
  fieldErrors: Record<string, string[]>;
  missing?: StatementMissingCategory[];
  current?: StatementChangedCurrent;
}

export function extractStatementApiError(
  err: unknown,
  fallback: string
): StatementApiErrorDetails {
  const axiosErr = err as {
    response?: {
      status?: number;
      data?: {
        code?: string;
        message?: string;
        errors?: Record<string, string[]>;
        missing?: StatementMissingCategory[];
        current?: StatementChangedCurrent;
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

  return {
    status,
    code,
    message,
    fieldErrors,
    missing: axiosErr?.response?.data?.missing,
    current: axiosErr?.response?.data?.current,
  };
}

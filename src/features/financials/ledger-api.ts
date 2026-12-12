import { api } from '@/lib/axios';
import { useAuthStore } from '@/stores/use-auth-store';
import {
  getMockFinancialRules,
  getMockTransactionCategories,
} from './api';
import type { TransactionCategory } from './types';
import {
  formatAuditMonthLabel,
  getCurrentYearMonth,
  normalizeAuditMonth,
  type BulkLedgerBody,
  type BulkLedgerResponse,
  type GenerateMonthlyBody,
  type GenerateMonthlyResponse,
  type GetFinancialSummaryParams,
  type LedgerItemResponse,
  type LedgerListResponse,
  type LedgerRow,
  type ListLedgerParams,
  type StatementStatus,
  type StoreLedgerBody,
  type SummaryLine,
  type SummaryResponse,
  type UnitFinancialSummary,
  type UpdateLedgerBody,
} from './ledger-types';

// ---- Access & Error Helpers ------------------------------------------------

function getAuthContext() {
  const user = useAuthStore.getState().user;
  const isSuperadmin = Boolean(user?.roles.includes('Superadmin'));
  const isPartner = Boolean(user?.roles.includes('Partner')) && !isSuperadmin;
  const canRead =
    isSuperadmin ||
    Boolean(user?.permissions.includes('view:financials')) ||
    Boolean(user?.permissions.includes('manage:financials'));
  const canWrite =
    !isPartner &&
    (isSuperadmin || Boolean(user?.permissions.includes('manage:financials')));

  return { user, isSuperadmin, isPartner, canRead, canWrite };
}

function throw403(message: string): never {
  const err = new Error(message);
  (err as unknown as { response: { status: number; data: { message: string } } }).response = {
    status: 403,
    data: { message },
  };
  throw err;
}

function throw422(field: string, message: string, code?: string): never {
  const err = new Error(message);
  (
    err as unknown as {
      response: {
        status: number;
        data: {
          success?: boolean;
          code?: string;
          message: string;
          errors: Record<string, string[]>;
        };
      };
    }
  ).response = {
    status: 422,
    data: {
      ...(code ? { success: false, code } : {}),
      message,
      errors: { [field]: [message] },
    },
  };
  throw err;
}

function assertReadOffline() {
  const { canRead } = getAuthContext();
  if (!canRead) {
    throw403('This action requires view:financials or manage:financials permission.');
  }
}

function assertWriteOffline() {
  const { canWrite, isPartner } = getAuthContext();
  if (isPartner) {
    throw403('Partner-scoped users have read-only access to published financials.');
  }
  if (!canWrite) {
    throw403('This action requires manage:financials permission.');
  }
}

// ---- Centavo Math Helpers --------------------------------------------------

function toCents(val: number): number {
  return Math.round(val * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

function computeLineAmount(unitAmount: number, quantity: number): number {
  const unitCents = toCents(unitAmount);
  return fromCents(Math.round(unitCents * quantity));
}

// ---- Mock Reference Catalog ------------------------------------------------

export interface MockUnitRef {
  id: number;
  code: string;
  display_code: string;
  name: string;
  property_id: number;
  property: { code: string; name: string };
  partner_id: number | null;
  partner_share_percent: number | null;
}

const MOCK_UNITS: Record<number, MockUnitRef> = {
  101: {
    id: 101,
    code: 'AZSF-1204',
    display_code: 'DL-AZSF-1204',
    name: 'Bali Tower Suite 1204 (Master)',
    property_id: 1,
    property: { code: 'AZSF', name: 'Azure North San Fernando' },
    partner_id: 3,
    partner_share_percent: 70,
  },
  102: {
    id: 102,
    code: 'AZSF-1204-A',
    display_code: 'DL-AZSF-1204-A',
    name: 'Room 1204-A (Deluxe Queen)',
    property_id: 1,
    property: { code: 'AZSF', name: 'Azure North San Fernando' },
    partner_id: 3,
    partner_share_percent: 70,
  },
  103: {
    id: 103,
    code: 'AZSF-PENT',
    display_code: 'RT-AZSF-PENT',
    name: 'Monaco Tower Executive Penthouse',
    property_id: 1,
    property: { code: 'AZSF', name: 'Azure North San Fernando' },
    partner_id: 5,
    partner_share_percent: 75,
  },
  201: {
    id: 201,
    code: 'AZNP-805',
    display_code: 'DL-AZNP-805',
    name: 'Barbados Studio 805',
    property_id: 2,
    property: { code: 'AZNP', name: 'Azure North Pampanga' },
    partner_id: 3,
    partner_share_percent: 70,
  },
  202: {
    id: 202,
    code: 'AZNP-312',
    display_code: 'KM-AZNP-312',
    name: 'Kauai Garden Suite 312',
    property_id: 2,
    property: { code: 'AZNP', name: 'Azure North Pampanga' },
    partner_id: null,
    partner_share_percent: null,
  },
  301: {
    id: 301,
    code: 'MAGF-V1',
    display_code: 'RT-MAGF-V1',
    name: 'Villa Arayat Poolside Pavilion',
    property_id: 3,
    property: { code: 'MAGF', name: 'Magalang Pool & Farm' },
    partner_id: 5,
    partner_share_percent: 65,
  },
  302: {
    id: 302,
    code: 'MAGF-POD1',
    display_code: 'KM-MAGF-POD1',
    name: 'Farm Cottage Glamping Pod',
    property_id: 3,
    property: { code: 'MAGF', name: 'Magalang Pool & Farm' },
    partner_id: null,
    partner_share_percent: null,
  },
};

export function getMockUnitsCatalog(): MockUnitRef[] {
  return Object.values(MOCK_UNITS);
}

export function getMockUnitRef(unitId: number): MockUnitRef | undefined {
  return MOCK_UNITS[unitId];
}

// Mock statement status per unit & audit_month
const mockStatementStatuses: Record<string, StatementStatus> = {
  // October 2026: locked / published statements
  '101:2026-10-01': 'sent',
  '102:2026-10-01': 'approved',
  '103:2026-10-01': 'sent',
  '201:2026-10-01': 'approved',
  '202:2026-10-01': 'approved',
  '301:2026-10-01': 'sent',
  '302:2026-10-01': 'approved',
  // November 2026: open draft
  '101:2026-11-01': 'draft',
  '102:2026-11-01': 'draft',
  '103:2026-11-01': 'draft',
  '201:2026-11-01': 'draft',
  '202:2026-11-01': 'draft',
  '301:2026-11-01': 'draft',
  '302:2026-11-01': 'draft',
  // December 2026: open draft (current month)
  '101:2026-12-01': 'draft',
  '102:2026-12-01': 'draft',
  '103:2026-12-01': 'draft',
  '201:2026-12-01': 'draft',
  '202:2026-12-01': 'draft',
  '301:2026-12-01': 'draft',
  '302:2026-12-01': 'draft',
};

function getStatementStatus(unitId: number, auditMonth: string): StatementStatus {
  const normalized = normalizeAuditMonth(auditMonth);
  const explicit = mockStatementStatuses[`${unitId}:${normalized}`];
  if (explicit !== undefined) return explicit;
  if (normalized < '2026-10-01') return 'sent';
  return 'draft';
}

export function getMockStatementStatus(unitId: number, auditMonth: string): StatementStatus {
  return getStatementStatus(unitId, auditMonth);
}

export function setMockStatementStatus(
  unitId: number,
  auditMonth: string,
  status: Exclude<StatementStatus, null>
): void {
  mockStatementStatuses[`${unitId}:${normalizeAuditMonth(auditMonth)}`] = status;
}

function isStatementLocked(status: StatementStatus): boolean {
  return status === 'approved' || status === 'sent';
}

const MOCK_BOOKING_ACTIVITY: Record<string, { check_ins: number; nights: number }> = {
  '101:2026-10-01': { check_ins: 4, nights: 16 },
  '103:2026-10-01': { check_ins: 3, nights: 14 },
  '201:2026-10-01': { check_ins: 2, nights: 7 },
  '202:2026-10-01': { check_ins: 3, nights: 11 },
  '301:2026-10-01': { check_ins: 2, nights: 8 },
  '101:2026-11-01': { check_ins: 2, nights: 8 },
  '102:2026-11-01': { check_ins: 1, nights: 4 },
  '103:2026-11-01': { check_ins: 1, nights: 5 },
  '201:2026-11-01': { check_ins: 1, nights: 3 },
  '202:2026-11-01': { check_ins: 2, nights: 6 },
  '301:2026-11-01': { check_ins: 2, nights: 6 },
};

export function getMockBookingActivity(
  unitId: number,
  auditMonth: string
): { check_ins: number; nights: number } {
  return (
    MOCK_BOOKING_ACTIVITY[`${unitId}:${normalizeAuditMonth(auditMonth)}`] ?? {
      check_ins: 0,
      nights: 0,
    }
  );
}

// Mock ledger entries across Oct, Nov, Dec 2026
let mockLedgerRows: LedgerRow[] = [
  // ---- October 2026 (Locked / Published) ----
  {
    id: 1,
    unit_id: 101,
    booking_id: 901,
    category_id: 9,
    type: 'income',
    treatment: 'operating',
    origin: 'booking',
    description: 'Airbnb Stay · 5 nights',
    unit_amount: 4800,
    quantity: 5,
    amount: 24000,
    transaction_date: '2026-10-12',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: 'airbnb',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { source: 'beds24' },
    created_by: 1,
    created_at: '2026-10-12T12:00:00Z',
  },
  {
    id: 2,
    unit_id: 101,
    booking_id: 902,
    category_id: 9,
    type: 'income',
    treatment: 'operating',
    origin: 'booking',
    description: 'Direct Stay · 4 nights',
    unit_amount: 4600,
    quantity: 4,
    amount: 18400,
    transaction_date: '2026-10-22',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: 'direct',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-10-22T12:00:00Z',
  },
  {
    id: 3,
    unit_id: 101,
    booking_id: 901,
    category_id: 2,
    type: 'expense',
    treatment: 'operating',
    origin: 'rule',
    description: 'Standard OTA Fee (15%)',
    unit_amount: 3600,
    quantity: 1,
    amount: 3600,
    transaction_date: '2026-10-12',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: 'airbnb',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { rule_id: 1 },
    created_by: 1,
    created_at: '2026-10-12T12:00:00Z',
  },
  {
    id: 4,
    unit_id: 101,
    booking_id: null,
    category_id: 3,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Meralco October billing',
    unit_amount: 4120.5,
    quantity: 1,
    amount: 4120.5,
    transaction_date: '2026-10-29',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-10-29T09:00:00Z',
  },
  {
    id: 5,
    unit_id: 101,
    booking_id: null,
    category_id: 4,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'PrimeWater October billing',
    unit_amount: 640,
    quantity: 1,
    amount: 640,
    transaction_date: '2026-10-29',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-10-29T09:05:00Z',
  },
  {
    id: 6,
    unit_id: 101,
    booking_id: null,
    category_id: 5,
    type: 'expense',
    treatment: 'operating',
    origin: 'rule',
    description: 'Azure North Admin Dues (Add-back)',
    unit_amount: 3200,
    quantity: 1,
    amount: 3200,
    transaction_date: '2026-10-31',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { rule_id: 4 },
    created_by: 1,
    created_at: '2026-10-31T10:00:00Z',
  },
  {
    id: 7,
    unit_id: 103,
    booking_id: 903,
    category_id: 9,
    type: 'income',
    treatment: 'operating',
    origin: 'booking',
    description: 'Agoda Penthouse Stay · 6 nights',
    unit_amount: 6200,
    quantity: 6,
    amount: 37200,
    transaction_date: '2026-10-19',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: 'agoda',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-10-19T12:00:00Z',
  },
  {
    id: 8,
    unit_id: 103,
    booking_id: null,
    category_id: 3,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Penthouse October electricity',
    unit_amount: 5800,
    quantity: 1,
    amount: 5800,
    transaction_date: '2026-10-30',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-10-30T11:00:00Z',
  },
  {
    id: 9,
    unit_id: 103,
    booking_id: null,
    category_id: 4,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Penthouse October water',
    unit_amount: 720,
    quantity: 1,
    amount: 720,
    transaction_date: '2026-10-30',
    audit_month: '2026-10-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-10-30T11:05:00Z',
  },

  // ---- November 2026 (Draft / Open) ----
  {
    id: 10,
    unit_id: 101,
    booking_id: 1001,
    category_id: 9,
    type: 'income',
    treatment: 'operating',
    origin: 'booking',
    description: 'Booking #1001 · Sofia Mercado (Direct)',
    unit_amount: 4625,
    quantity: 4,
    amount: 18500,
    transaction_date: '2026-11-08',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: 'direct',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: {
      price: 18500,
      commission: 0,
      price_plus_commission: 18500,
      beds24_booking_id: 'B24-88912',
      beds24_modified_time: '2026-11-04T14:05:00Z',
    },
    created_by: 1,
    created_at: '2026-11-04T14:05:00Z',
  },
  {
    id: 11,
    unit_id: 101,
    booking_id: 1002,
    category_id: 9,
    type: 'income',
    treatment: 'operating',
    origin: 'booking',
    description: 'Booking #1002 · Marcus Chen (Airbnb)',
    unit_amount: 4462.5,
    quantity: 4,
    amount: 17850,
    transaction_date: '2026-11-12',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: 'airbnb',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: {
      price: 17850,
      commission: 3150,
      price_plus_commission: 21000,
      beds24_booking_id: 'B24-89045',
      beds24_modified_time: '2026-10-28T12:00:00Z',
    },
    created_by: 1,
    created_at: '2026-11-12T12:00:00Z',
  },
  {
    id: 12,
    unit_id: 101,
    booking_id: 1002,
    category_id: 2,
    type: 'expense',
    treatment: 'operating',
    origin: 'rule',
    description: 'Standard OTA Fee (15%)',
    unit_amount: 3150,
    quantity: 1,
    amount: 3150,
    transaction_date: '2026-11-12',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: 'airbnb',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { rule_id: 1 },
    created_by: 1,
    created_at: '2026-11-12T12:01:00Z',
  },
  {
    id: 13,
    unit_id: 101,
    booking_id: null,
    category_id: 10,
    type: 'income',
    treatment: 'operating',
    origin: 'manual',
    description: 'Overnight basement parking pass (3 nights)',
    unit_amount: 250,
    quantity: 3,
    amount: 750,
    transaction_date: '2026-11-10',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-10T18:00:00Z',
  },
  {
    id: 14,
    unit_id: 101,
    booking_id: null,
    category_id: 5,
    type: 'expense',
    treatment: 'operating',
    origin: 'rule',
    description: 'Azure North Admin Dues',
    unit_amount: 3200,
    quantity: 1,
    amount: 3200,
    transaction_date: '2026-11-28',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { rule_id: 4 },
    created_by: 1,
    created_at: '2026-11-28T08:00:00Z',
  },
  {
    id: 15,
    unit_id: 101,
    booking_id: null,
    category_id: 3,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Meralco November billing',
    unit_amount: 3890.25,
    quantity: 1,
    amount: 3890.25,
    transaction_date: '2026-11-29',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-29T10:00:00Z',
  },
  // Note: Unit 101 intentionally missing Water Utility (cat 4) in Nov 2026 so missing_required_categories shows!
  {
    id: 16,
    unit_id: 101,
    booking_id: null,
    category_id: 8,
    type: 'expense',
    treatment: 'owner_settlement',
    origin: 'rule',
    description: 'Co-host Caretaker Allowance',
    unit_amount: 1500,
    quantity: 1,
    amount: 1500,
    transaction_date: '2026-11-30',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { rule_id: 8 },
    created_by: 1,
    created_at: '2026-11-30T09:00:00Z',
  },
  {
    id: 32,
    unit_id: 101,
    booking_id: 1001,
    category_id: 7,
    type: 'expense',
    treatment: 'operating',
    origin: 'rule',
    description: 'Housekeeping & Laundry (Overridden rate)',
    unit_amount: 550,
    quantity: 1,
    amount: 550,
    transaction_date: '2026-11-08',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: 'direct',
    is_overridden: true,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { rule_id: 2 },
    created_by: 1,
    created_at: '2026-11-08T12:05:00Z',
  },
  {
    id: 33,
    unit_id: 103,
    booking_id: null,
    category_id: 5,
    type: 'expense',
    treatment: 'operating',
    origin: 'rule',
    description: 'Prorated Condo Dues (23 nights)',
    unit_amount: 180.61,
    quantity: 23,
    amount: 4154.03,
    transaction_date: '2026-11-30',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { rule_id: 4 },
    created_by: 1,
    created_at: '2026-11-30T09:10:00Z',
  },
  {
    id: 34,
    unit_id: 103,
    booking_id: null,
    category_id: 5,
    type: 'expense',
    treatment: 'operating',
    origin: 'rule',
    description: 'Monthly cap applied',
    unit_amount: -954.03,
    quantity: 1,
    amount: -954.03,
    transaction_date: '2026-11-30',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { rule_id: 4, monthly_cap: 3200 },
    created_by: 1,
    created_at: '2026-11-30T09:11:00Z',
  },
  {
    id: 17,
    unit_id: 101,
    booking_id: null,
    category_id: 13,
    type: 'income',
    treatment: 'owner_settlement',
    origin: 'manual',
    description: 'Guest linen replacement paid directly by owner',
    unit_amount: 950,
    quantity: 1,
    amount: 950,
    transaction_date: '2026-11-21',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-21T14:00:00Z',
  },

  // Unit 103 in Nov 2026 (Complete required entries -> ready to approve)
  {
    id: 18,
    unit_id: 103,
    booking_id: 1005,
    category_id: 9,
    type: 'income',
    treatment: 'operating',
    origin: 'booking',
    description: 'Booking #1005 · Jennifer Lee (Agoda)',
    unit_amount: 7700,
    quantity: 5,
    amount: 38500,
    transaction_date: '2026-11-15',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: 'agoda',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-15T12:00:00Z',
  },
  {
    id: 19,
    unit_id: 103,
    booking_id: 1005,
    category_id: 2,
    type: 'expense',
    treatment: 'operating',
    origin: 'rule',
    description: 'OTA Platform Commission (15%)',
    unit_amount: 5775,
    quantity: 1,
    amount: 5775,
    transaction_date: '2026-11-15',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: 'agoda',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-15T12:05:00Z',
  },
  {
    id: 20,
    unit_id: 103,
    booking_id: null,
    category_id: 3,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Penthouse November electric bill',
    unit_amount: 4650,
    quantity: 1,
    amount: 4650,
    transaction_date: '2026-11-29',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-29T10:30:00Z',
  },
  {
    id: 21,
    unit_id: 103,
    booking_id: null,
    category_id: 4,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Penthouse November water (covered in dues)',
    unit_amount: 0,
    quantity: 1,
    amount: 0,
    transaction_date: '2026-11-29',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-29T10:35:00Z',
  },

  // Unit 201 in Nov 2026 (Negative remittance example -> Balance due from owner!)
  {
    id: 22,
    unit_id: 201,
    booking_id: null,
    category_id: 9,
    type: 'income',
    treatment: 'operating',
    origin: 'booking',
    description: 'Short weekend booking',
    unit_amount: 3500,
    quantity: 2,
    amount: 7000,
    transaction_date: '2026-11-14',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: 'direct',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-14T12:00:00Z',
  },
  {
    id: 23,
    unit_id: 201,
    booking_id: null,
    category_id: 3,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Meralco November bill',
    unit_amount: 3900,
    quantity: 1,
    amount: 3900,
    transaction_date: '2026-11-28',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-28T11:00:00Z',
  },
  {
    id: 24,
    unit_id: 201,
    booking_id: null,
    category_id: 4,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Water November bill',
    unit_amount: 500,
    quantity: 1,
    amount: 500,
    transaction_date: '2026-11-28',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-28T11:05:00Z',
  },
  {
    id: 25,
    unit_id: 201,
    booking_id: null,
    category_id: 12,
    type: 'expense',
    treatment: 'owner_settlement',
    origin: 'manual',
    description: 'Aircon compressor replacement advanced by KM',
    unit_amount: 4500,
    quantity: 1,
    amount: 4500,
    transaction_date: '2026-11-18',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-18T15:00:00Z',
  },

  // Unit 202 (KM-owned) in Nov 2026
  {
    id: 26,
    unit_id: 202,
    booking_id: null,
    category_id: 9,
    type: 'income',
    treatment: 'operating',
    origin: 'booking',
    description: 'Direct corporate stay · 6 nights',
    unit_amount: 4500,
    quantity: 6,
    amount: 27000,
    transaction_date: '2026-11-20',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: 'direct',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-20T12:00:00Z',
  },
  {
    id: 27,
    unit_id: 202,
    booking_id: null,
    category_id: 3,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Meralco November bill',
    unit_amount: 3100,
    quantity: 1,
    amount: 3100,
    transaction_date: '2026-11-28',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-28T11:30:00Z',
  },
  {
    id: 28,
    unit_id: 202,
    booking_id: null,
    category_id: 4,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Water November bill',
    unit_amount: 450,
    quantity: 1,
    amount: 450,
    transaction_date: '2026-11-28',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-11-28T11:35:00Z',
  },

  // Voided row example (hidden unless include_voided=true, staff only)
  {
    id: 29,
    unit_id: 101,
    booking_id: null,
    category_id: 11,
    type: 'expense',
    treatment: 'operating',
    origin: 'manual',
    description: 'Duplicate plumber callout entry',
    unit_amount: 800,
    quantity: 1,
    amount: 800,
    transaction_date: '2026-11-16',
    audit_month: '2026-11-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: true,
    voided_at: '2026-11-16T15:20:00Z',
    void_reason: 'Entered twice under wrong invoice',
    meta: null,
    created_by: 1,
    created_at: '2026-11-16T14:00:00Z',
  },

  // ---- December 2026 (Current Open Month + Adjustment Examples) ----
  {
    id: 30,
    unit_id: 101,
    booking_id: 901,
    category_id: 2,
    type: 'expense',
    treatment: 'operating',
    origin: 'adjustment',
    description: 'Adjustment: booking #901 late OTA fee reconciliation',
    unit_amount: 450,
    quantity: 1,
    amount: 450,
    transaction_date: '2026-12-03',
    audit_month: '2026-12-01',
    adjusts_audit_month: '2026-10-01',
    channel: 'airbnb',
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: { adjustment_for: '2026-10-01' },
    created_by: 1,
    created_at: '2026-12-03T10:15:00Z',
  },
  {
    id: 31,
    unit_id: 101,
    booking_id: null,
    category_id: 10,
    type: 'income',
    treatment: 'operating',
    origin: 'manual',
    description: 'Weekend parking pass (2 nights)',
    unit_amount: 250,
    quantity: 2,
    amount: 500,
    transaction_date: '2026-12-06',
    audit_month: '2026-12-01',
    adjusts_audit_month: null,
    channel: null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: null,
    created_by: 1,
    created_at: '2026-12-06T16:00:00Z',
  },
];

function hydrateLedgerRow(row: LedgerRow, isPartner: boolean): LedgerRow {
  const categories = getMockTransactionCategories();
  const cat = categories.find((c) => c.id === row.category_id);
  const unit = MOCK_UNITS[row.unit_id];

  const base: LedgerRow = {
    id: row.id,
    unit_id: row.unit_id,
    unit: unit
      ? {
          id: unit.id,
          code: unit.code,
          display_code: unit.display_code,
          name: unit.name,
        }
      : row.unit,
    booking_id: row.booking_id,
    category_id: row.category_id,
    category: cat
      ? {
          id: cat.id,
          slug: cat.slug,
          name: cat.name,
          statement_line: cat.statement_line,
          type: cat.type,
          treatment: cat.treatment,
        }
      : row.category,
    type: cat?.type ?? row.type,
    treatment: cat?.treatment ?? row.treatment,
    origin: row.origin,
    description: row.description,
    unit_amount: row.unit_amount,
    quantity: row.quantity,
    amount: row.amount,
    transaction_date: row.transaction_date,
    audit_month: row.audit_month,
    adjusts_audit_month: row.adjusts_audit_month,
    channel: row.channel,
    is_overridden: row.is_overridden,
    is_voided: row.is_voided,
    created_at: row.created_at,
  };

  if (!isPartner) {
    base.voided_at = row.voided_at ?? null;
    base.void_reason = row.void_reason ?? null;
    base.meta = row.meta ?? null;
    base.created_by = row.created_by ?? null;
  }

  return base;
}

function validateAndPrepareNewRow(
  payload: StoreLedgerBody,
  categories: TransactionCategory[],
  nextId: number,
  userId: number | null
): LedgerRow {
  if (!payload.unit_id || !MOCK_UNITS[payload.unit_id]) {
    throw422('unit_id', 'The selected unit does not exist.');
  }

  const category = categories.find((c) => c.id === payload.category_id);
  if (!category) {
    throw422('category_id', 'The selected transaction category does not exist.');
  }
  if (!category.is_active) {
    throw422('category_id', 'Cannot post ledger entries to an inactive category.');
  }

  if (!payload.transaction_date || !/^\d{4}-\d{2}-\d{2}$/.test(payload.transaction_date)) {
    throw422('transaction_date', 'Transaction date must be in YYYY-MM-DD format.');
  }

  const hasAdjustment = Boolean(payload.adjusts_audit_month);
  const adjustsAuditMonth = payload.adjusts_audit_month
    ? normalizeAuditMonth(payload.adjusts_audit_month)
    : null;

  // Default audit_month: current month if adjustment, else transaction_date's month
  const rawAuditMonth = payload.audit_month
    ? normalizeAuditMonth(payload.audit_month)
    : hasAdjustment
    ? normalizeAuditMonth(getCurrentYearMonth())
    : `${payload.transaction_date.slice(0, 7)}-01`;

  if (adjustsAuditMonth && rawAuditMonth <= adjustsAuditMonth) {
    throw422(
      'audit_month',
      `Adjustment audit_month (${formatAuditMonthLabel(rawAuditMonth)}) must be later than ${formatAuditMonthLabel(adjustsAuditMonth)}.`
    );
  }

  const statementStatus = getStatementStatus(payload.unit_id, rawAuditMonth);
  if (isStatementLocked(statementStatus)) {
    const label = formatAuditMonthLabel(rawAuditMonth);
    throw422(
      'audit_month',
      `The ${label} statement for this unit is already ${statementStatus}. Post an adjustment (adjusts_audit_month) in an open month instead.`,
      'period_locked'
    );
  }

  if (typeof payload.unit_amount !== 'number' || Number.isNaN(payload.unit_amount)) {
    throw422('unit_amount', 'Unit amount must be a valid number.');
  }
  if (Math.round(payload.unit_amount * 100) !== payload.unit_amount * 100) {
    // Allow minor floating precision like 12.34 * 100 === 1234.0000000000002
    if (Math.abs(Math.round(payload.unit_amount * 100) - payload.unit_amount * 100) > 1e-6) {
      throw422('unit_amount', 'Unit amount may have at most 2 decimal places.');
    }
  }
  if (payload.unit_amount < 0 && !adjustsAuditMonth) {
    throw422(
      'unit_amount',
      'Negative unit_amount is only allowed on adjustments (adjusts_audit_month).'
    );
  }

  const quantity = payload.quantity ?? 1;
  if (Number.isNaN(quantity) || quantity < 0.01 || quantity > 9999.99) {
    throw422('quantity', 'Quantity must be between 0.01 and 9999.99.');
  }

  const description = payload.description?.trim() || null;
  if (
    (category.statement_line === 'misc' || category.statement_line === 'owner_other') &&
    !description
  ) {
    throw422(
      'description',
      `Description is required for "${category.name}" (${category.statement_line}).`
    );
  }

  const unitAmountRounded = fromCents(toCents(payload.unit_amount));
  const amount = computeLineAmount(unitAmountRounded, quantity);

  return {
    id: nextId,
    unit_id: payload.unit_id,
    booking_id: payload.booking_id ?? null,
    category_id: category.id,
    type: category.type,
    treatment: category.treatment,
    origin: adjustsAuditMonth ? 'adjustment' : 'manual',
    description,
    unit_amount: unitAmountRounded,
    quantity,
    amount,
    transaction_date: payload.transaction_date,
    audit_month: rawAuditMonth,
    adjusts_audit_month: adjustsAuditMonth,
    channel: payload.booking_id ? 'direct' : payload.channel?.trim() || null,
    is_overridden: false,
    is_voided: false,
    voided_at: null,
    void_reason: null,
    meta: adjustsAuditMonth ? { adjustment_for: adjustsAuditMonth } : null,
    created_by: userId,
    created_at: new Date().toISOString(),
  };
}

// ---- Ledger API Functions --------------------------------------------------

export async function listLedger(params: ListLedgerParams = {}): Promise<LedgerListResponse> {
  const page = params.page || 1;
  const perPage = Math.min(200, Math.max(1, params.per_page || 25));

  try {
    const res = await api.get<LedgerListResponse>('/ledger', {
      params: {
        page,
        per_page: perPage,
        ...(params.unit_id ? { unit_id: params.unit_id } : {}),
        ...(params.property_id ? { property_id: params.property_id } : {}),
        ...(params.audit_month ? { audit_month: params.audit_month } : {}),
        ...(params.category_id ? { category_id: params.category_id } : {}),
        ...(params.booking_id ? { booking_id: params.booking_id } : {}),
        ...(params.type ? { type: params.type } : {}),
        ...(params.treatment ? { treatment: params.treatment } : {}),
        ...(params.origin ? { origin: params.origin } : {}),
        ...(params.channel ? { channel: params.channel } : {}),
        ...(params.include_voided !== undefined ? { include_voided: params.include_voided } : {}),
        ...(params.sort ? { sort: params.sort } : {}),
      },
    });
    if (res.data?.data) return res.data;
    throw new Error('Invalid ledger response');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) throw err;

    assertReadOffline();
    const { isPartner, user } = getAuthContext();

    let rows = mockLedgerRows.map((r) => hydrateLedgerRow(r, isPartner));

    if (isPartner) {
      // Partners see only their own units' published months and never voided rows
      rows = rows.filter((r) => {
        const u = MOCK_UNITS[r.unit_id];
        if (!u || u.partner_id !== user?.id) return false;
        const st = getStatementStatus(r.unit_id, r.audit_month);
        if (!isStatementLocked(st)) return false;
        return !r.is_voided;
      });
    } else if (!params.include_voided) {
      rows = rows.filter((r) => !r.is_voided);
    }

    if (params.unit_id) rows = rows.filter((r) => r.unit_id === params.unit_id);
    if (params.property_id) {
      rows = rows.filter((r) => MOCK_UNITS[r.unit_id]?.property_id === params.property_id);
    }
    if (params.audit_month) {
      const targetMonth = normalizeAuditMonth(params.audit_month);
      rows = rows.filter((r) => r.audit_month === targetMonth);
    }
    if (params.category_id) rows = rows.filter((r) => r.category_id === params.category_id);
    if (params.booking_id) rows = rows.filter((r) => r.booking_id === params.booking_id);
    if (params.type) rows = rows.filter((r) => r.type === params.type);
    if (params.treatment) rows = rows.filter((r) => r.treatment === params.treatment);
    if (params.origin) rows = rows.filter((r) => r.origin === params.origin);
    if (params.channel) rows = rows.filter((r) => r.channel === params.channel);

    const sort = params.sort || '-transaction_date';
    rows.sort((a, b) => {
      if (sort === 'transaction_date') {
        return a.transaction_date.localeCompare(b.transaction_date) || a.id - b.id;
      }
      if (sort === '-transaction_date') {
        return b.transaction_date.localeCompare(a.transaction_date) || b.id - a.id;
      }
      if (sort === 'created_at') {
        return (a.created_at || '').localeCompare(b.created_at || '') || a.id - b.id;
      }
      if (sort === '-created_at') {
        return (b.created_at || '').localeCompare(a.created_at || '') || b.id - a.id;
      }
      if (sort === 'amount') {
        return a.amount - b.amount || a.id - b.id;
      }
      return b.amount - a.amount || b.id - a.id;
    });

    const total = rows.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const startIdx = (page - 1) * perPage;
    const items = rows.slice(startIdx, startIdx + perPage);

    return {
      data: items,
      links: {
        first: '?page=1',
        last: `?page=${lastPage}`,
        prev: page > 1 ? `?page=${page - 1}` : null,
        next: page < lastPage ? `?page=${page + 1}` : null,
      },
      meta: {
        current_page: page,
        from: total === 0 ? null : startIdx + 1,
        last_page: lastPage,
        links: [],
        path: '/ledger',
        per_page: perPage,
        to: total === 0 ? null : Math.min(startIdx + perPage, total),
        total,
      },
    };
  }
}

export async function createLedgerEntry(payload: StoreLedgerBody): Promise<LedgerItemResponse> {
  try {
    const res = await api.post<LedgerItemResponse>('/ledger', payload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertWriteOffline();
    const { user } = getAuthContext();
    const categories = getMockTransactionCategories();
    const nextId = Math.max(...mockLedgerRows.map((r) => r.id), 0) + 1;
    const newRow = validateAndPrepareNewRow(payload, categories, nextId, user?.id ?? 1);
    mockLedgerRows = [newRow, ...mockLedgerRows];
    return { data: hydrateLedgerRow(newRow, false) };
  }
}

export async function createBulkLedgerEntries(
  payload: BulkLedgerBody
): Promise<BulkLedgerResponse> {
  try {
    const res = await api.post<BulkLedgerResponse>('/ledger/bulk', payload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertWriteOffline();
    if (!payload.rows || payload.rows.length < 1 || payload.rows.length > 100) {
      throw422('rows', 'Bulk submission must include between 1 and 100 rows.');
    }

    const { user } = getAuthContext();
    const categories = getMockTransactionCategories();
    let nextId = Math.max(...mockLedgerRows.map((r) => r.id), 0) + 1;

    // Atomic: validate and prepare every row before mutating mockLedgerRows
    const preparedRows: LedgerRow[] = payload.rows.map((partialRow) => {
      const merged: StoreLedgerBody = {
        ...(payload.defaults as StoreLedgerBody),
        ...(partialRow as StoreLedgerBody),
      };
      const row = validateAndPrepareNewRow(merged, categories, nextId, user?.id ?? 1);
      nextId += 1;
      return row;
    });

    mockLedgerRows = [...preparedRows.reverse(), ...mockLedgerRows];
    return { data: preparedRows.map((r) => hydrateLedgerRow(r, false)) };
  }
}

export async function updateLedgerEntry(
  id: number,
  payload: UpdateLedgerBody
): Promise<LedgerItemResponse> {
  const safePayload: UpdateLedgerBody = {};
  if (payload.description !== undefined) safePayload.description = payload.description;
  if (payload.unit_amount !== undefined) safePayload.unit_amount = payload.unit_amount;
  if (payload.quantity !== undefined) safePayload.quantity = payload.quantity;
  if (payload.transaction_date !== undefined) safePayload.transaction_date = payload.transaction_date;
  if (payload.audit_month !== undefined) safePayload.audit_month = payload.audit_month;
  if (payload.channel !== undefined) safePayload.channel = payload.channel;

  try {
    const res = await api.patch<LedgerItemResponse>(`/ledger/${id}`, safePayload);
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404 || status === 422) throw err;

    assertWriteOffline();
    const idx = mockLedgerRows.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Ledger row #${id} not found`, { cause: err });

    const existing = mockLedgerRows[idx];
    if (existing.is_voided) {
      throw422(
        'id',
        'This ledger entry has been voided and cannot be edited.',
        'row_voided'
      );
    }

    const existingStatus = getStatementStatus(existing.unit_id, existing.audit_month);
    if (isStatementLocked(existingStatus)) {
      const label = formatAuditMonthLabel(existing.audit_month);
      throw422(
        'audit_month',
        `The ${label} statement for this unit is already ${existingStatus}. Post an adjustment (adjusts_audit_month) in an open month instead.`,
        'period_locked'
      );
    }

    const nextAuditMonth =
      safePayload.audit_month !== undefined && safePayload.audit_month
        ? normalizeAuditMonth(safePayload.audit_month)
        : existing.audit_month;

    if (nextAuditMonth !== existing.audit_month) {
      const nextStatus = getStatementStatus(existing.unit_id, nextAuditMonth);
      if (isStatementLocked(nextStatus)) {
        const label = formatAuditMonthLabel(nextAuditMonth);
        throw422(
          'audit_month',
          `The ${label} statement for this unit is already ${nextStatus}.`,
          'period_locked'
        );
      }
      if (existing.adjusts_audit_month && nextAuditMonth <= existing.adjusts_audit_month) {
        throw422(
          'audit_month',
          `Adjustment audit_month must be later than ${formatAuditMonthLabel(existing.adjusts_audit_month)}.`
        );
      }
    }

    const nextUnitAmount =
      safePayload.unit_amount !== undefined
        ? fromCents(toCents(safePayload.unit_amount))
        : existing.unit_amount;

    if (nextUnitAmount < 0 && !existing.adjusts_audit_month) {
      throw422(
        'unit_amount',
        'Negative unit_amount is only allowed on adjustments (adjusts_audit_month).'
      );
    }

    const nextQty =
      safePayload.quantity !== undefined ? safePayload.quantity : existing.quantity;
    if (Number.isNaN(nextQty) || nextQty < 0.01 || nextQty > 9999.99) {
      throw422('quantity', 'Quantity must be between 0.01 and 9999.99.');
    }

    const categories = getMockTransactionCategories();
    const cat = categories.find((c) => c.id === existing.category_id);
    const nextDescription =
      safePayload.description !== undefined
        ? safePayload.description?.trim() || null
        : existing.description;

    if (
      cat &&
      (cat.statement_line === 'misc' || cat.statement_line === 'owner_other') &&
      !nextDescription
    ) {
      throw422(
        'description',
        `Description is required for "${cat.name}" (${cat.statement_line}).`
      );
    }

    const nextAmount = computeLineAmount(nextUnitAmount, nextQty);
    const amountChanged = nextAmount !== existing.amount;

    const updated: LedgerRow = {
      ...existing,
      description: nextDescription,
      unit_amount: nextUnitAmount,
      quantity: nextQty,
      amount: nextAmount,
      transaction_date: safePayload.transaction_date ?? existing.transaction_date,
      audit_month: nextAuditMonth,
      channel: existing.booking_id
        ? existing.channel
        : safePayload.channel !== undefined
        ? safePayload.channel?.trim() || null
        : existing.channel,
      is_overridden:
        (existing.origin === 'rule' || existing.origin === 'booking') &&
        amountChanged
          ? true
          : existing.is_overridden,
    };

    mockLedgerRows[idx] = updated;
    return { data: hydrateLedgerRow(updated, false) };
  }
}

export async function voidLedgerEntry(
  id: number,
  reason?: string
): Promise<LedgerItemResponse> {
  try {
    const res = await api.delete<LedgerItemResponse>(`/ledger/${id}`, {
      data: reason?.trim() ? { reason: reason.trim() } : undefined,
    });
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 404 || status === 422) throw err;

    assertWriteOffline();
    const idx = mockLedgerRows.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Ledger row #${id} not found`, { cause: err });

    const existing = mockLedgerRows[idx];
    if (existing.is_voided) {
      throw422('id', 'This ledger entry is already voided.', 'row_voided');
    }

    const existingStatus = getStatementStatus(existing.unit_id, existing.audit_month);
    if (isStatementLocked(existingStatus)) {
      const label = formatAuditMonthLabel(existing.audit_month);
      throw422(
        'audit_month',
        `The ${label} statement for this unit is already ${existingStatus}. Post an adjustment (adjusts_audit_month) in an open month instead.`,
        'period_locked'
      );
    }

    const voided: LedgerRow = {
      ...existing,
      is_voided: true,
      voided_at: new Date().toISOString(),
      void_reason: reason?.trim() || null,
    };
    mockLedgerRows[idx] = voided;
    return { data: hydrateLedgerRow(voided, false) };
  }
}

// ---- Financial Summary API -------------------------------------------------

export async function getFinancialSummary(
  params: GetFinancialSummaryParams
): Promise<SummaryResponse> {
  const normalizedMonth = normalizeAuditMonth(params.audit_month);

  try {
    const res = await api.get<SummaryResponse>('/financial/summary', {
      params: {
        audit_month: normalizedMonth,
        ...(params.unit_id ? { unit_id: params.unit_id } : {}),
        ...(params.property_id ? { property_id: params.property_id } : {}),
        ...(params.partner_id ? { partner_id: params.partner_id } : {}),
      },
    });
    if (res.data?.data) return res.data;
    throw new Error('Invalid financial summary response');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertReadOffline();
    const { isPartner, user } = getAuthContext();
    const categories = getMockTransactionCategories();

    let targetUnits = Object.values(MOCK_UNITS);
    if (isPartner) {
      targetUnits = targetUnits.filter((u) => u.partner_id === user?.id);
    }
    if (params.unit_id) {
      targetUnits = targetUnits.filter((u) => u.id === params.unit_id);
    }
    if (params.property_id) {
      targetUnits = targetUnits.filter((u) => u.property_id === params.property_id);
    }
    if (!isPartner && params.partner_id) {
      targetUnits = targetUnits.filter((u) => u.partner_id === params.partner_id);
    }

    const requiredCategories = categories.filter(
      (c) => c.requires_monthly_entry && c.is_active
    );

    const summaries: UnitFinancialSummary[] = [];

    let totalCheckIns = 0;
    let totalNights = 0;
    let totalIncomeCents = 0;
    let totalExpensesCents = 0;
    let totalNetProfitCents = 0;
    let totalPartnerShareCents = 0;
    let totalKmShareCents = 0;
    let totalRemittanceCents = 0;

    for (const unit of targetUnits) {
      const statementStatus = getStatementStatus(unit.id, normalizedMonth);
      const locked = isStatementLocked(statementStatus);

      // Partners only see published months (approved or sent)
      if (isPartner && !locked) {
        continue;
      }

      const unitRows = mockLedgerRows.filter(
        (r) =>
          !r.is_voided &&
          r.unit_id === unit.id &&
          r.audit_month === normalizedMonth
      );

      const incomeMap = new Map<
        number,
        {
          category: TransactionCategory;
          rows: number;
          amountCents: number;
          channels: Map<string, number>;
        }
      >();
      const expenseMap = new Map<
        number,
        { category: TransactionCategory; rows: number; amountCents: number }
      >();
      const settlementMap = new Map<
        number,
        {
          category: TransactionCategory;
          rows: number;
          amountCents: number;
          direction: 'credit' | 'debit';
        }
      >();

      let unitIncomeCents = 0;
      let unitExpenseCents = 0;
      let addbacksCents = 0;
      let creditsCents = 0;
      let debitsCents = 0;

      const enteredCategoryIds = new Set<number>();

      for (const row of unitRows) {
        enteredCategoryIds.add(row.category_id);
        const cat = categories.find((c) => c.id === row.category_id);
        if (!cat) continue;
        const rowCents = toCents(row.amount);

        if (cat.treatment === 'operating') {
          if (cat.type === 'income') {
            unitIncomeCents += rowCents;
            const entry = incomeMap.get(cat.id) ?? {
              category: cat,
              rows: 0,
              amountCents: 0,
              channels: new Map<string, number>(),
            };
            entry.rows += 1;
            entry.amountCents += rowCents;
            const chKey = row.channel || 'unassigned';
            entry.channels.set(chKey, (entry.channels.get(chKey) ?? 0) + rowCents);
            incomeMap.set(cat.id, entry);
          } else {
            unitExpenseCents += rowCents;
            if (cat.owner_addback) {
              addbacksCents += rowCents;
            }
            const entry = expenseMap.get(cat.id) ?? {
              category: cat,
              rows: 0,
              amountCents: 0,
            };
            entry.rows += 1;
            entry.amountCents += rowCents;
            expenseMap.set(cat.id, entry);
          }
        } else {
          // owner_settlement
          const direction: 'credit' | 'debit' =
            cat.type === 'income' ? 'credit' : 'debit';
          if (direction === 'credit') {
            creditsCents += rowCents;
          } else {
            debitsCents += rowCents;
          }
          const entry = settlementMap.get(cat.id) ?? {
            category: cat,
            rows: 0,
            amountCents: 0,
            direction,
          };
          entry.rows += 1;
          entry.amountCents += rowCents;
          settlementMap.set(cat.id, entry);
        }
      }

      const netProfitCents = unitIncomeCents - unitExpenseCents;

      let partnerSharePercent: number | null;
      let partnerShareCents: number | null;
      let kmShareCents: number | null;
      let remittanceCents: number | null;

      if (unit.partner_id === null) {
        // KM-owned unit
        partnerSharePercent = null;
        partnerShareCents = null;
        kmShareCents = netProfitCents;
        remittanceCents = null;
      } else {
        partnerSharePercent = unit.partner_share_percent ?? 70;
        partnerShareCents = Math.round((netProfitCents * partnerSharePercent) / 100);
        kmShareCents = netProfitCents - partnerShareCents;
        remittanceCents =
          partnerShareCents + addbacksCents + creditsCents - debitsCents;
      }

      const incomeLines: SummaryLine[] = Array.from(incomeMap.values())
        .sort((a, b) => a.category.sort_order - b.category.sort_order)
        .map((e) => ({
          category_id: e.category.id,
          slug: e.category.slug,
          name: e.category.name,
          statement_line: e.category.statement_line,
          rows: e.rows,
          amount: fromCents(e.amountCents),
          channels: Array.from(e.channels.entries()).map(([channel, cents]) => ({
            channel,
            amount: fromCents(cents),
          })),
        }));

      const expenseLines: SummaryLine[] = Array.from(expenseMap.values())
        .sort((a, b) => a.category.sort_order - b.category.sort_order)
        .map((e) => ({
          category_id: e.category.id,
          slug: e.category.slug,
          name: e.category.name,
          statement_line: e.category.statement_line,
          rows: e.rows,
          amount: fromCents(e.amountCents),
        }));

      const settlementLines: SummaryLine[] = Array.from(settlementMap.values())
        .sort((a, b) => a.category.sort_order - b.category.sort_order)
        .map((e) => ({
          category_id: e.category.id,
          slug: e.category.slug,
          name: e.category.name,
          statement_line: e.category.statement_line,
          rows: e.rows,
          amount: fromCents(e.amountCents),
          direction: e.direction,
        }));

      const activity = MOCK_BOOKING_ACTIVITY[`${unit.id}:${normalizedMonth}`] ?? {
        check_ins: 0,
        nights: 0,
      };

      const missingRequired = requiredCategories
        .filter((c) => !enteredCategoryIds.has(c.id))
        .map((c) => ({ id: c.id, slug: c.slug, name: c.name }));

      const summary: UnitFinancialSummary = {
        unit: {
          id: unit.id,
          code: unit.code,
          display_code: unit.display_code,
          name: unit.name,
          property_id: unit.property_id,
          property: unit.property,
          partner_id: unit.partner_id,
        },
        audit_month: normalizedMonth,
        statement_status: statementStatus,
        is_locked: locked,
        check_ins: activity.check_ins,
        nights: activity.nights,
        income: {
          total: fromCents(unitIncomeCents),
          lines: incomeLines,
        },
        expenses: {
          total: fromCents(unitExpenseCents),
          lines: expenseLines,
        },
        net_profit: fromCents(netProfitCents),
        partner_share_percent: partnerSharePercent,
        partner_share:
          partnerShareCents !== null ? fromCents(partnerShareCents) : null,
        km_share: kmShareCents !== null ? fromCents(kmShareCents) : null,
        settlement: {
          addbacks: fromCents(addbacksCents),
          credits: fromCents(creditsCents),
          debits: fromCents(debitsCents),
          lines: settlementLines,
        },
        remittance:
          remittanceCents !== null ? fromCents(remittanceCents) : null,
        ...(!isPartner ? { missing_required_categories: missingRequired } : {}),
      };

      summaries.push(summary);

      totalCheckIns += activity.check_ins;
      totalNights += activity.nights;
      totalIncomeCents += unitIncomeCents;
      totalExpensesCents += unitExpenseCents;
      totalNetProfitCents += netProfitCents;
      totalPartnerShareCents += partnerShareCents ?? 0;
      totalKmShareCents += kmShareCents ?? 0;
      totalRemittanceCents += remittanceCents ?? 0;
    }

    return {
      data: summaries,
      audit_month: normalizedMonth,
      totals: {
        units_count: summaries.length,
        check_ins: totalCheckIns,
        nights: totalNights,
        income: fromCents(totalIncomeCents),
        expenses: fromCents(totalExpensesCents),
        net_profit: fromCents(totalNetProfitCents),
        partner_share: fromCents(totalPartnerShareCents),
        km_share: fromCents(totalKmShareCents),
        remittance: fromCents(totalRemittanceCents),
      },
    };
  }
}

export async function approveUnitStatementOfflineHint(
  unitId: number,
  auditMonth: string
): Promise<UnitFinancialSummary> {
  // Phase 4 backend endpoint placeholder: validates required entries locally for preview demo
  assertWriteOffline();
  const summaryRes = await getFinancialSummary({ audit_month: auditMonth, unit_id: unitId });
  const target = summaryRes.data[0];
  if (!target) {
    throw422('unit_id', 'No statement found for this unit and month.');
  }
  if ((target.missing_required_categories?.length ?? 0) > 0) {
    throw422(
      'missing_required_categories',
      'Cannot approve statement while required monthly entries are missing.'
    );
  }
  mockStatementStatuses[`${unitId}:${normalizeAuditMonth(auditMonth)}`] = 'approved';
  const refreshed = await getFinancialSummary({ audit_month: auditMonth, unit_id: unitId });
  return refreshed.data[0];
}

export async function generateMonthlyLedger(
  payload: GenerateMonthlyBody
): Promise<GenerateMonthlyResponse> {
  try {
    const res = await api.post<GenerateMonthlyResponse>(
      '/ledger/generate-monthly',
      payload
    );
    return res.data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403 || status === 422) throw err;

    assertWriteOffline();

    if (!payload.audit_month || !/^\d{4}-\d{2}/.test(payload.audit_month.trim())) {
      throw422('audit_month', 'Provide a valid reporting month (YYYY-MM or YYYY-MM-DD).');
    }

    const targetMonth = normalizeAuditMonth(payload.audit_month);
    const currentMonth = normalizeAuditMonth(getCurrentYearMonth());

    if (targetMonth >= currentMonth) {
      throw422(
        'audit_month',
        `${formatAuditMonthLabel(targetMonth)} has not ended yet. Monthly generation can only run after the month ends.`,
        'month_not_ended'
      );
    }

    const { user } = getAuthContext();
    const targetUnits = payload.unit_id
      ? Object.values(MOCK_UNITS).filter((u) => u.id === payload.unit_id)
      : Object.values(MOCK_UNITS);

    if (payload.unit_id && targetUnits.length === 0) {
      throw422('unit_id', 'The selected unit does not exist.');
    }

    const activeMonthlyRules = getMockFinancialRules().filter(
      (r) => r.is_active && r.rule_type === 'flat_monthly'
    );
    const categories = getMockTransactionCategories();

    let created = 0;
    let skippedExisting = 0;
    let skippedLocked = 0;
    let nextId = Math.max(...mockLedgerRows.map((r) => r.id), 0) + 1;

    const [y, m] = targetMonth.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lastDateStr = `${targetMonth.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;

    for (const unit of targetUnits) {
      const stmtStatus = getStatementStatus(unit.id, targetMonth);
      if (isStatementLocked(stmtStatus)) {
        skippedLocked += 1;
        continue;
      }

      const applicableRules = activeMonthlyRules.filter((r) => {
        if (r.scope === 'global') return true;
        if (r.scope === 'property') return r.property_id === unit.property_id;
        return r.unit_id === unit.id;
      });

      for (const rule of applicableRules) {
        const exists = mockLedgerRows.some(
          (row) =>
            !row.is_voided &&
            row.unit_id === unit.id &&
            row.audit_month === targetMonth &&
            row.origin === 'rule' &&
            row.category_id === rule.category_id
        );

        if (exists) {
          skippedExisting += 1;
          continue;
        }

        const cat = categories.find((c) => c.id === rule.category_id);
        if (!cat || !cat.is_active || rule.amount === null) continue;

        const newRow: LedgerRow = {
          id: nextId,
          unit_id: unit.id,
          booking_id: null,
          category_id: cat.id,
          type: cat.type,
          treatment: cat.treatment,
          origin: 'rule',
          description: rule.label || cat.name,
          unit_amount: rule.amount,
          quantity: 1,
          amount: rule.amount,
          transaction_date: lastDateStr,
          audit_month: targetMonth,
          adjusts_audit_month: null,
          channel: null,
          is_overridden: false,
          is_voided: false,
          voided_at: null,
          void_reason: null,
          meta: { rule_id: rule.id },
          created_by: user?.id ?? 1,
          created_at: new Date().toISOString(),
        };

        mockLedgerRows = [newRow, ...mockLedgerRows];
        nextId += 1;
        created += 1;
      }
    }

    return {
      data: {
        audit_month: targetMonth,
        units_processed: targetUnits.length,
        created,
        skipped_existing: skippedExisting,
        skipped_locked: skippedLocked,
      },
    };
  }
}

export function getMockLedgerSnapshot(): LedgerRow[] {
  return [...mockLedgerRows];
}

export function voidBookingSystemRowsOffline(
  bookingId: number,
  reason = 'Booking canceled or marked no-show'
): void {
  const nowIso = new Date().toISOString();
  mockLedgerRows = mockLedgerRows.map((row) => {
    if (
      row.booking_id === bookingId &&
      !row.is_voided &&
      (row.origin === 'booking' || row.origin === 'rule')
    ) {
      return {
        ...row,
        is_voided: true,
        voided_at: nowIso,
        void_reason: reason,
      };
    }
    return row;
  });
}

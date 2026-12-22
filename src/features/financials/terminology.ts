import type { CategoryTreatment, CategoryType } from './types';
import {
  formatAuditMonthLabel,
  normalizeAuditMonth,
  type LedgerRow,
  type LedgerRowMeta,
} from './ledger-types';

/**
 * Single source of truth for plain-English financial terminology shared across
 * Financial Reports, Financial Ledger, inline editors, and slide-over drawers.
 */
export const FINANCIAL_LABELS = {
  auditMonth: 'Audit Month',
  source: 'Source',
  channel: 'Channel',
  moneyIn: 'Money In',
  moneyOut: 'Money Out',
  partnerPayout: 'Partner Payout',
  partnerPayouts: 'Partner Payouts',
  allEntries: 'All Entries',
} as const;

export const CHANNEL_LABEL_MAP: Record<string, string> = {
  direct: 'Ktrium',
  airbnb: 'Airbnb',
  facebook: 'Facebook',
  booking: 'Booking.com',
  agoda: 'Agoda',
};

export const ZERO_AMOUNT_QUICK_PICKS = [
  'Vacant / No usage',
  'Guest-paid',
] as const;

export const ELECTRICITY_LOW_THRESHOLD_PHP = 200;

export const ELECTRICITY_LOW_WARNING_TEXT =
  'Unusually low for an active unit — confirm amount is in PHP, not kWh';

/**
 * Consistent Source badge text: Manual, Auto Rule, Airbnb Sync, Booking Sync (or Adjustment).
 */
export function formatSourceLabel(
  row: Pick<LedgerRow, 'origin' | 'channel'>
): string {
  switch (row.origin) {
    case 'manual':
      return 'Manual';
    case 'rule':
      return 'Auto Rule';
    case 'adjustment':
      return 'Adjustment';
    case 'booking':
      return row.channel?.toLowerCase() === 'airbnb'
        ? 'Airbnb Sync'
        : 'Booking Sync';
    default:
      return row.origin;
  }
}

export function formatChannelLabel(channel: string | null | undefined): string {
  if (!channel) return '—';
  return CHANNEL_LABEL_MAP[channel.toLowerCase()] ?? channel;
}

/**
 * Plain-English entry classification: Money In / Money Out / Partner Payout.
 * Replaces "Expense · Owner Settlement" and mismatched labels across views.
 */
export function formatEntryTypeLabel(
  type: CategoryType,
  treatment: CategoryTreatment
): string {
  if (treatment === 'owner_settlement') {
    return FINANCIAL_LABELS.partnerPayout;
  }
  return type === 'income'
    ? FINANCIAL_LABELS.moneyIn
    : FINANCIAL_LABELS.moneyOut;
}

/**
 * Short month label for compact table sub-lines and chips, e.g. "Nov 2026".
 */
export function formatAuditMonthShort(auditMonth: string): string {
  const normalized = normalizeAuditMonth(auditMonth);
  const [y, m] = normalized.split('-').map(Number);
  if (!y || !m) return auditMonth;
  const date = new Date(Date.UTC(y, m - 1, 1));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Explicit table sub-line format, e.g. "Audit: Nov 2026".
 */
export function formatAuditMonthSubline(auditMonth: string): string {
  return `Audit: ${formatAuditMonthShort(auditMonth)}`;
}

/**
 * Full month label for headers and drawers, e.g. "November 2026".
 */
export function formatAuditMonthLong(auditMonth: string): string {
  return formatAuditMonthLabel(auditMonth);
}

export function isElectricityCategory(
  name?: string | null,
  slug?: string | null
): boolean {
  const hay = `${name ?? ''} ${slug ?? ''}`.toLowerCase();
  return (
    hay.includes('electric') ||
    hay.includes('meralco') ||
    hay.includes('power')
  );
}

export function isLowElectricityForActiveUnit(params: {
  amount: number | null | undefined;
  categoryName?: string | null;
  categorySlug?: string | null;
  bookedNights: number;
}): boolean {
  const { amount, categoryName, categorySlug, bookedNights } = params;
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return false;
  }
  if (bookedNights <= 0) return false;
  if (!isElectricityCategory(categoryName, categorySlug)) return false;
  return amount >= 0 && amount < ELECTRICITY_LOW_THRESHOLD_PHP;
}

export function hasPayoutMeta(meta: LedgerRowMeta | null | undefined): boolean {
  if (!meta) return false;
  return (
    meta.price !== undefined ||
    meta.commission !== undefined ||
    meta.price_plus_commission !== undefined ||
    meta.beds24_booking_id !== undefined ||
    meta.beds24_modified_time !== undefined
  );
}

export function getLedgerRowEditLock(
  row: Pick<LedgerRow, 'is_voided' | 'origin' | 'channel'>,
  isPeriodLocked: boolean
): { readOnly: boolean; reason: string | null } {
  if (row.is_voided) {
    return {
      readOnly: true,
      reason: 'This entry has been voided — read-only',
    };
  }
  if (isPeriodLocked) {
    return {
      readOnly: true,
      reason: 'This audit month is locked',
    };
  }
  if (row.origin === 'booking') {
    const isAirbnb = row.channel?.toLowerCase() === 'airbnb';
    return {
      readOnly: true,
      reason: isAirbnb
        ? 'Synced from Airbnb/Beds24 — read-only'
        : 'Synced from booking channel — read-only',
    };
  }
  return { readOnly: false, reason: null };
}

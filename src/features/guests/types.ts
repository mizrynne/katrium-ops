// KatriuM API contract: Guest (CRM) management.
// Source of truth: guest-management.openapi.json
import type { Paginated, PaginatedMeta, Item, ApiError, ValidationError } from '../users/types';

export type { PaginatedMeta, ApiError, ValidationError };

export type GuestTag = 'regular' | 'vip' | 'blacklisted';
export type ViolationSeverity = 'low' | 'medium' | 'high' | 'critical';

export const GUEST_TAG_CONFIG: Record<GuestTag, { label: string; textClass: string; dotClass: string }> = {
  regular: {
    label: 'Regular',
    textClass: 'text-[var(--text-secondary)]',
    dotClass: 'bg-[var(--text-muted)]',
  },
  vip: {
    label: 'VIP',
    textClass: 'text-[var(--sage-text)] font-medium',
    dotClass: 'bg-[var(--cta)]',
  },
  blacklisted: {
    label: 'Blacklisted',
    textClass: 'text-[var(--danger-text)] font-medium',
    dotClass: 'bg-[var(--danger)]',
  },
};

export const VIOLATION_SEVERITY_CONFIG: Record<ViolationSeverity, { label: string; badgeClass: string }> = {
  low: {
    label: 'Low',
    badgeClass: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)]',
  },
  medium: {
    label: 'Medium',
    badgeClass: 'bg-[var(--warn-wash)] text-[var(--warn-text)] border-[var(--warn-border)]',
  },
  high: {
    label: 'High',
    badgeClass: 'bg-[var(--brand-nav-bg)] text-[var(--brand-nav-text)] border-[var(--brand-nav-border)]',
  },
  critical: {
    label: 'Critical',
    badgeClass: 'bg-[var(--danger-wash)] text-[var(--danger-text)] border-[var(--danger-border)] font-semibold',
  },
};

// ---- Guest ----------------------------------------------------------------

export interface Guest {
  // basic (everyone who can read guests)
  id: number;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  country: string | null;

  // staff only (manage:guests)
  /** Completed stays count */
  total_stays?: number;
  is_returning_guest?: boolean;
  email?: string | null;
  phone?: string | null;
  mobile?: string | null;
  tag?: GuestTag;
  notes?: string | null;
  /** Total bookings count (includes upcoming and canceled reservations) */
  bookings_count?: number;
  violations_count?: number;
  /** Ledger income realised to date (manage:guests callers only) */
  lifetime_value?: number;
  violations?: GuestViolation[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CreateGuestPayload {
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  mobile?: string | null;
  country?: string | null;
  tag?: GuestTag;
  notes?: string | null;
}

export type UpdateGuestPayload = Partial<CreateGuestPayload>;

export interface ListGuestsParams {
  search?: string;
  tag?: GuestTag;
  per_page?: number;
  page?: number;
}

// ---- Violations -----------------------------------------------------------

export interface GuestViolation {
  id: number;
  guest_id: number;
  unit_id: number | null;
  unit?: { id: number; name: string };
  recorded_by?: { id: number; name: string };
  severity: ViolationSeverity;
  reason: string;
  notes: string | null;
  created_at: string | null;
}

export interface CreateViolationPayload {
  severity: ViolationSeverity;
  reason: string;
  notes?: string | null;
  unit_id?: number | null;
  blacklist_guest?: boolean;
}

export interface ListViolationsParams {
  per_page?: number;
  page?: number;
}

// ---- Response shapes ------------------------------------------------------

export type GuestList = Paginated<Guest>;
export type GuestItem = Item<Guest>;
export type ViolationList = Paginated<GuestViolation>;
export type ViolationItem = Item<GuestViolation>;

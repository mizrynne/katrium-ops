// KatriuM API contract: Bookings + Gantt calendar.
// Source of truth: booking-calendar.openapi.json
import type { Paginated, ApiError, ValidationError } from '@/features/users/types';
import type { GuestTag } from '@/features/guests/types';

export type { ApiError, ValidationError, GuestTag };

export type BookingStatus = 'confirmed' | 'pending' | 'canceled' | 'altered' | 'noshow';

export const NON_BLOCKING_STATUSES: BookingStatus[] = ['canceled', 'noshow'];

export const CALENDAR_STATUSES: BookingStatus[] = ['confirmed', 'pending', 'altered'];

export type OtaSource =
  | 'direct'
  | 'airbnb'
  | 'booking'
  | 'agoda'
  | 'expedia'
  | 'trip'
  | 'traveloka'
  | 'vrbo'
  | 'tiket'
  | 'hometogo'
  | 'ota'
  | 'block'
  | (string & {});

export type SyncStatus = 'pending' | 'synced' | 'failed' | 'not_applicable';

// ---- Booking --------------------------------------------------------------

export interface Booking {
  id: number;
  unit_id: number;
  unit: { id: number; name: string; property_id: number } | null;
  guest_id: number | null;
  guest: BookingGuest | null;
  ota_source: OtaSource;
  status: BookingStatus;
  check_in: string;
  check_out: string;
  nights: number | null;
  num_adults: number;
  num_children: number;
  total_price: number;
  amount_paid: number;
  deposit: number;
  balance_due: number;
  commission_amount: number;
  channel_confirmation_code: string | null;
  sync: {
    status: SyncStatus;
    last_synced_at: string | null;
    beds24_booking_id: string | null;
    error: string | null;
  };
  created_at: string | null;
  updated_at: string | null;
}

export interface BookingGuest {
  id: number;
  first_name: string | null;
  last_name: string | null;
  full_name: string;
  tag: GuestTag | null;
  total_stays: number | null;
  email: string | null;
  phone: string | null;
}

export interface CreateBookingPayload {
  unit_id: number;
  guest_id?: number | null;
  guest?: {
    first_name: string;
    last_name?: string | null;
    email?: string | null;
    phone?: string | null;
    mobile?: string | null;
    country?: string | null;
  };
  check_in: string;
  check_out: string;
  ota_source?: OtaSource;
  status?: 'confirmed' | 'pending';
  num_adults?: number;
  num_children?: number;
  total_price: number;
  amount_paid?: number;
  deposit?: number;
}

export interface UpdateBookingPayload {
  unit_id?: number;
  guest_id?: number;
  guest?: CreateBookingPayload['guest'];
  check_in?: string;
  check_out?: string;
  status?: 'confirmed' | 'pending' | 'noshow';
  num_adults?: number;
  num_children?: number;
  total_price?: number;
  amount_paid?: number;
  deposit?: number;
}

export interface ListBookingsParams {
  unit_id?: number;
  property_id?: number;
  guest_id?: number;
  status?: BookingStatus[];
  ota_source?: string;
  sync_status?: SyncStatus;
  from?: string;
  to?: string;
  search?: string;
  sort?: 'check_in' | '-check_in' | 'created_at' | '-created_at' | 'total_price' | '-total_price';
  per_page?: number;
  page?: number;
}

// ---- Response shapes ------------------------------------------------------

export type BookingList = Paginated<Booking> & { success: true };
export interface BookingItem {
  data: Booking;
  success: true;
}
export interface BookingItemWithMessage extends BookingItem {
  message: string;
}

// ---- Errors ---------------------------------------------------------------

export type BookingRuleCode =
  | 'booking_overlap'
  | 'invalid_stay'
  | 'ota_booking_locked'
  | 'ota_cancellation_not_allowed';

export interface BookingRuleError {
  success: false;
  code: BookingRuleCode;
  message: string;
  errors: Record<string, string[]>;
  conflict: null | {
    booking_id: number;
    unit_id: number;
    check_in: string;
    check_out: string;
    ota_source: string;
    status: BookingStatus;
  };
}

// ---- Real-time (Laravel Reverb / Echo) -------------------------------------

export interface BookingChangedEvent {
  action: 'created' | 'updated' | 'cancelled' | 'synced';
  booking: {
    id: number;
    unit_id: number;
    guest_id: number | null;
    ota_source: OtaSource;
    status: BookingStatus;
    sync_status: SyncStatus;
    check_in: string | null;
    check_out: string | null;
  };
}

// ---- OTA Helpers & Visual Configuration -----------------------------------

export interface OtaSourceConfig {
  label: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  legendDot: string;
  barBg: string;
  barHoverBg: string;
  barBorder: string;
  barText: string;
}

export const OTA_CONFIG: Record<string, OtaSourceConfig> = {
  direct: {
    label: 'Direct Booking',
    badgeBg: 'bg-[var(--brand-nav-bg)]',
    badgeText: 'text-[var(--brand-nav-text)]',
    badgeBorder: 'border-[var(--brand-nav-border)]',
    legendDot: 'bg-[var(--brand-solid)] dark:bg-[var(--brand)]',
    barBg: 'bg-[oklch(0.942_0.016_50)] dark:bg-[oklch(0.252_0.022_48)]',
    barHoverBg: 'hover:bg-[oklch(0.905_0.030_50)] dark:hover:bg-[oklch(0.298_0.034_48)]',
    barBorder: 'border-[var(--border-subtle)] border-l-[3.5px] border-l-[var(--brand-solid)] dark:border-l-[var(--brand)]',
    barText: 'text-[var(--text-primary)]',
  },
  airbnb: {
    label: 'Airbnb',
    badgeBg: 'bg-[var(--brand-subtle)]',
    badgeText: 'text-[var(--brand)]',
    badgeBorder: 'border-[var(--brand-nav-border)]',
    legendDot: 'bg-[oklch(0.645_0.195_20)]',
    barBg: 'bg-[oklch(0.948_0.022_20)] dark:bg-[oklch(0.245_0.028_22)]',
    barHoverBg: 'hover:bg-[oklch(0.912_0.042_20)] dark:hover:bg-[oklch(0.290_0.042_22)]',
    barBorder: 'border-[var(--border-subtle)] border-l-[3.5px] border-l-[oklch(0.645_0.195_20)]',
    barText: 'text-[var(--text-primary)]',
  },
  booking: {
    label: 'Booking.com',
    badgeBg: 'bg-[var(--sage-wash)]',
    badgeText: 'text-[var(--sage-text)]',
    badgeBorder: 'border-[var(--sage-border)]',
    legendDot: 'bg-[oklch(0.460_0.160_258)] dark:bg-[oklch(0.620_0.155_255)]',
    barBg: 'bg-[oklch(0.942_0.018_255)] dark:bg-[oklch(0.242_0.025_255)]',
    barHoverBg: 'hover:bg-[oklch(0.906_0.034_255)] dark:hover:bg-[oklch(0.288_0.038_255)]',
    barBorder: 'border-[var(--border-subtle)] border-l-[3.5px] border-l-[oklch(0.460_0.160_258)] dark:border-l-[oklch(0.620_0.155_255)]',
    barText: 'text-[var(--text-primary)]',
  },
  agoda: {
    label: 'Agoda',
    badgeBg: 'bg-[var(--sage-wash)]',
    badgeText: 'text-[var(--sage-text)]',
    badgeBorder: 'border-[var(--sage-border)]',
    legendDot: 'bg-[oklch(0.560_0.145_162)] dark:bg-[oklch(0.650_0.140_162)]',
    barBg: 'bg-[oklch(0.944_0.020_162)] dark:bg-[oklch(0.240_0.025_162)]',
    barHoverBg: 'hover:bg-[oklch(0.908_0.036_162)] dark:hover:bg-[oklch(0.286_0.038_162)]',
    barBorder: 'border-[var(--border-subtle)] border-l-[3.5px] border-l-[oklch(0.560_0.145_162)] dark:border-l-[oklch(0.650_0.140_162)]',
    barText: 'text-[var(--text-primary)]',
  },
  expedia: {
    label: 'Expedia',
    badgeBg: 'bg-[var(--warn-wash)]',
    badgeText: 'text-[var(--warn-text)]',
    badgeBorder: 'border-[var(--warn-border)]',
    legendDot: 'bg-[oklch(0.750_0.145_82)]',
    barBg: 'bg-[oklch(0.950_0.024_82)] dark:bg-[oklch(0.248_0.028_80)]',
    barHoverBg: 'hover:bg-[oklch(0.916_0.042_82)] dark:hover:bg-[oklch(0.292_0.042_80)]',
    barBorder: 'border-[var(--border-subtle)] border-l-[3.5px] border-l-[oklch(0.750_0.145_82)]',
    barText: 'text-[var(--text-primary)]',
  },
  trip: {
    label: 'Trip.com',
    badgeBg: 'bg-[var(--bg-subtle)]',
    badgeText: 'text-[var(--brand)]',
    badgeBorder: 'border-[var(--border-strong)]',
    legendDot: 'bg-[oklch(0.580_0.165_245)]',
    barBg: 'bg-[oklch(0.944_0.018_245)] dark:bg-[oklch(0.242_0.025_245)]',
    barHoverBg: 'hover:bg-[oklch(0.908_0.034_245)] dark:hover:bg-[oklch(0.288_0.038_245)]',
    barBorder: 'border-[var(--border-subtle)] border-l-[3.5px] border-l-[oklch(0.580_0.165_245)]',
    barText: 'text-[var(--text-primary)]',
  },
  vrbo: {
    label: 'VRBO',
    badgeBg: 'bg-[var(--bg-subtle)]',
    badgeText: 'text-[var(--text-secondary)]',
    badgeBorder: 'border-[var(--border-strong)]',
    legendDot: 'bg-[oklch(0.530_0.165_275)]',
    barBg: 'bg-[oklch(0.944_0.016_275)] dark:bg-[oklch(0.242_0.022_275)]',
    barHoverBg: 'hover:bg-[oklch(0.908_0.032_275)] dark:hover:bg-[oklch(0.288_0.034_275)]',
    barBorder: 'border-[var(--border-subtle)] border-l-[3.5px] border-l-[oklch(0.530_0.165_275)]',
    barText: 'text-[var(--text-primary)]',
  },
  block: {
    label: 'Beds24 Block',
    badgeBg: 'bg-[var(--bg-subtle)]',
    badgeText: 'text-[var(--text-secondary)]',
    badgeBorder: 'border-[var(--border-strong)]',
    legendDot: 'bg-[var(--text-muted)]',
    barBg: 'bg-[var(--bg-subtle)]/90',
    barHoverBg: 'hover:bg-[var(--bg-hover)]',
    barBorder: 'border-[var(--border-strong)] border-l-[3.5px] border-l-[var(--text-muted)]',
    barText: 'text-[var(--text-secondary)]',
  },
  default: {
    label: 'OTA Channel',
    badgeBg: 'bg-[var(--bg-subtle)]',
    badgeText: 'text-[var(--text-secondary)]',
    badgeBorder: 'border-[var(--border-strong)]',
    legendDot: 'bg-[var(--text-secondary)]',
    barBg: 'bg-[var(--bg-subtle)]/80',
    barHoverBg: 'hover:bg-[var(--bg-hover)]',
    barBorder: 'border-[var(--border-subtle)] border-l-[3.5px] border-l-[var(--text-secondary)]',
    barText: 'text-[var(--text-primary)]',
  },
};

export function getOtaConfig(otaSource: string): OtaSourceConfig {
  const normalized = otaSource.toLowerCase();
  return OTA_CONFIG[normalized] || {
    ...OTA_CONFIG.default,
    label: otaSource ? `${otaSource.charAt(0).toUpperCase()}${otaSource.slice(1)}` : 'OTA',
  };
}

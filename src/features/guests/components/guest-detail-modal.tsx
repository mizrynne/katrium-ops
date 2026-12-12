import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  X,
  UserCheck,
  ShieldAlert,
  Mail,
  Phone,
  FileText,
  AlertTriangle,
  Calendar,
  Plus,
  Unlock,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import type { Guest, GuestViolation } from '../types';
import { GUEST_TAG_CONFIG, VIOLATION_SEVERITY_CONFIG } from '../types';
import { listBookings } from '@/features/bookings/api';
import { getOtaConfig } from '@/features/bookings/types';

interface GuestDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  guest: Guest | null;
  violations: GuestViolation[];
  isLoadingViolations?: boolean;
  isStaff: boolean;
  canManageGuests: boolean;
  onOpenRecordViolation: (guest: Guest) => void;
  onOpenLiftBlacklist: (guest: Guest) => void;
  onOpenEdit: (guest: Guest) => void;
}

export const GuestDetailModal: React.FC<GuestDetailModalProps> = ({
  isOpen,
  onClose,
  guest,
  violations,
  isLoadingViolations = false,
  isStaff,
  canManageGuests,
  onOpenRecordViolation,
  onOpenLiftBlacklist,
  onOpenEdit,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'violations' | 'bookings'>('profile');

  const {
    data: guestBookingsData,
    isLoading: isLoadingBookings,
  } = useQuery({
    queryKey: ['guest-bookings', guest?.id],
    queryFn: () =>
      listBookings({
        guest_id: guest!.id,
        sort: '-check_in',
        status: ['confirmed', 'pending', 'altered', 'canceled', 'noshow'],
        per_page: 50,
      }),
    enabled: Boolean(isOpen && guest && activeTab === 'bookings'),
  });

  if (!isOpen || !guest) return null;

  const displayName =
    guest.full_name ||
    [guest.first_name, guest.last_name].filter(Boolean).join(' ') ||
    'Unnamed Guest';
  const tag = guest.tag || 'regular';
  const tagMeta = GUEST_TAG_CONFIG[tag];
  const isBlacklisted = tag === 'blacklisted';
  const guestBookings = guestBookingsData?.data ?? [];

  const formatPHP = (val?: number) => {
    if (val === undefined || val === null) return '—';
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return '—';
    try {
      return new Date(isoString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Profile Card */}
        <div className="px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`size-12 rounded-full font-semibold text-sm flex items-center justify-center shrink-0 border ${
                  isStaff && tag === 'vip'
                    ? 'bg-[var(--sage-wash)] text-[var(--sage-text)] border-[var(--sage-border)]'
                    : isStaff && tag === 'blacklisted'
                    ? 'bg-[var(--danger-wash)] text-[var(--danger-text)] border-[var(--danger-border)]'
                    : 'bg-[var(--brand-solid)] text-[var(--cta-fg)] border-[var(--brand-solid)]'
                }`}
              >
                {displayName
                  .split(' ')
                  .map((n) => n[0])
                  .filter(Boolean)
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>

              <div>
                <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] tracking-tight">
                  {displayName}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[var(--text-secondary)]">
                  <span>{guest.country || 'PH'}</span>
                  {isStaff && guest.tag && (
                    <>
                      <span>·</span>
                      <span className={`inline-flex items-center gap-1.5 ${tagMeta.textClass}`}>
                        <span className={`size-1.5 rounded-full ${tagMeta.dotClass}`} />
                        {tagMeta.label}
                      </span>
                    </>
                  )}
                  {isStaff &&
                    (guest.is_returning_guest ??
                      (guest.total_stays !== undefined && guest.total_stays >= 1)) &&
                    guest.total_stays !== undefined && (
                      <>
                        <span>·</span>
                        <span className="text-[var(--sage-text)] font-medium">
                          Returning ({guest.total_stays} completed stay
                          {guest.total_stays === 1 ? '' : 's'})
                        </span>
                      </>
                    )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canManageGuests && (
                <button
                  type="button"
                  onClick={() => onOpenEdit(guest)}
                  className="px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                >
                  Edit Profile
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>

          {isStaff && (
            <div className={`grid grid-cols-2 ${canManageGuests ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5 mt-4 pt-3 border-t border-[var(--border-subtle)] text-xs`}>
              <div className="bg-[var(--bg-surface)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                <span className="text-[11px] text-[var(--text-secondary)] block">Completed Stays</span>
                <strong className="font-serif text-base font-semibold text-[var(--text-primary)] tabular-nums">
                  {guest.total_stays ?? '—'}
                </strong>
              </div>

              <div className="bg-[var(--bg-surface)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                <span className="text-[11px] text-[var(--text-secondary)] block">Total Bookings</span>
                <strong className="font-serif text-base font-semibold text-[var(--text-primary)] tabular-nums">
                  {guest.bookings_count ?? '—'}
                </strong>
              </div>

              {canManageGuests && (
                <div
                  className="bg-[var(--bg-surface)] p-2.5 rounded-xl border border-[var(--border-subtle)]"
                  title="Ledger income realised to date (excludes upcoming stays until realised)"
                >
                  <span className="text-[11px] text-[var(--text-secondary)] block">Lifetime Value</span>
                  <strong className="font-serif text-base font-semibold text-[var(--text-primary)] tabular-nums">
                    {formatPHP(guest.lifetime_value)}
                  </strong>
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    Realised to date
                  </span>
                </div>
              )}

              <div className="bg-[var(--bg-surface)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                <span className="text-[11px] text-[var(--text-secondary)] block">Violations</span>
                <strong
                  className={`font-serif text-base font-semibold tabular-nums ${
                    (guest.violations_count ?? 0) > 0 ? 'text-[var(--danger-text)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {guest.violations_count ?? 0}
                </strong>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/35 flex items-center gap-6 text-xs font-medium text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`py-3 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'profile'
                ? 'border-[var(--brand)] text-[var(--text-primary)] font-semibold'
                : 'border-transparent hover:text-[var(--text-primary)]'
            }`}
          >
            <UserCheck className="size-3.5" />
            <span>Profile &amp; Notes</span>
          </button>

          {isStaff && (
            <button
              type="button"
              onClick={() => setActiveTab('violations')}
              className={`py-3 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'violations'
                  ? 'border-[var(--brand)] text-[var(--text-primary)] font-semibold'
                  : 'border-transparent hover:text-[var(--text-primary)]'
              }`}
            >
              <AlertTriangle className="size-3.5" />
              <span>Violations</span>
              {violations.length > 0 && (
                <span className="text-[11px] text-[var(--danger-text)] font-semibold tabular-nums">
                  ({violations.length})
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className={`py-3 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'bookings'
                ? 'border-[var(--brand)] text-[var(--text-primary)] font-semibold'
                : 'border-transparent hover:text-[var(--text-primary)]'
            }`}
          >
            <Calendar className="size-3.5" />
            <span>Stays &amp; Bookings</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'profile' && (
            <div className="space-y-4 text-xs">
              {isBlacklisted && isStaff && (
                <div className="p-4 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-xl flex items-center justify-between gap-3 text-[var(--danger-text)]">
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className="size-4.5 text-[var(--danger)] shrink-0" />
                    <span className="font-medium text-xs">This guest is currently blacklisted.</span>
                  </div>

                  {canManageGuests && (
                    <button
                      type="button"
                      onClick={() => onOpenLiftBlacklist(guest)}
                      className="px-3 py-1.5 bg-[var(--bg-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] hover:bg-[var(--bg-hover)] font-medium text-xs rounded-lg transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Unlock className="size-3.5" />
                      <span>Lift Blacklist</span>
                    </button>
                  )}
                </div>
              )}

              {isStaff ? (
                <div className="bg-[var(--bg-subtle)]/50 rounded-xl p-4 border border-[var(--border-subtle)] space-y-3">
                  <h4 className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                    Contact Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="flex items-start gap-2.5">
                      <Mail className="size-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[11px] text-[var(--text-muted)] block">Email</span>
                        <span className="font-medium text-[var(--text-primary)] select-all">
                          {guest.email || '—'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Phone className="size-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[11px] text-[var(--text-muted)] block">Phone</span>
                        <span className="font-mono font-medium text-[var(--text-primary)] select-all">
                          {guest.phone || '—'}
                        </span>
                      </div>
                    </div>

                    {guest.mobile && guest.mobile !== guest.phone && (
                      <div className="flex items-start gap-2.5">
                        <Phone className="size-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                        <div>
                          <span className="text-[11px] text-[var(--text-muted)] block">Secondary Mobile</span>
                          <span className="font-mono font-medium text-[var(--text-primary)] select-all">
                            {guest.mobile}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2.5">
                      <Calendar className="size-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[11px] text-[var(--text-muted)] block">Created</span>
                        <span className="text-[var(--text-primary)] tabular-nums">{formatDate(guest.created_at)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[var(--bg-subtle)]/50 rounded-xl p-4 border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  Contact details are restricted to operations staff.
                </div>
              )}

              {isStaff && (
                <div className="bg-[var(--bg-surface)] rounded-xl p-4 border border-[var(--border-subtle)] space-y-2">
                  <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-medium text-xs">
                    <FileText className="size-3.5 text-[var(--brand)]" />
                    <span>Staff Notes</span>
                  </div>
                  {guest.notes ? (
                    <p className="text-xs text-[var(--text-primary)] bg-[var(--bg-subtle)]/40 p-3 rounded-lg border border-[var(--border-subtle)] leading-relaxed whitespace-pre-wrap">
                      {guest.notes}
                    </p>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">No notes recorded.</p>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'violations' && isStaff && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-[var(--text-primary)] text-sm">Incident Log</h4>

                {canManageGuests && (
                  <button
                    type="button"
                    onClick={() => onOpenRecordViolation(guest)}
                    className="px-3 py-1.5 bg-[var(--danger)] hover:bg-[var(--danger-hover)] text-[var(--cta-fg)] font-medium text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    <span>Record Violation</span>
                  </button>
                )}
              </div>

              {isLoadingViolations ? (
                <div className="p-8 text-center text-[var(--text-muted)]">Loading violations...</div>
              ) : violations.length === 0 ? (
                <div className="p-8 text-center bg-[var(--sage-wash)]/60 rounded-xl border border-[var(--sage-border)]">
                  <div className="size-10 rounded-full bg-[var(--sage-wash)] text-[var(--sage-text)] flex items-center justify-center mx-auto mb-2">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <h5 className="font-medium text-[var(--sage-text)] text-sm">No violations recorded</h5>
                </div>
              ) : (
                <div className="space-y-3">
                  {violations.map((violation) => {
                    const sev = VIOLATION_SEVERITY_CONFIG[violation.severity] || {
                      label: violation.severity,
                      badgeClass: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)]',
                    };

                    return (
                      <div
                        key={violation.id}
                        className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-medium border ${sev.badgeClass}`}
                            >
                              {sev.label}
                            </span>
                            <span className="font-medium text-[var(--text-primary)] text-xs">
                              {violation.reason}
                            </span>
                          </div>

                          <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap flex items-center gap-1 tabular-nums">
                            <Clock className="size-3" />
                            {formatDate(violation.created_at)}
                          </span>
                        </div>

                        {violation.notes && (
                          <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-subtle)]/40 p-2.5 rounded-lg border border-[var(--border-subtle)] leading-relaxed">
                            {violation.notes}
                          </p>
                        )}

                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                          <span>
                            Location:{' '}
                            <strong className="text-[var(--text-primary)] font-medium">
                              {violation.unit?.name || `Unit #${violation.unit_id || 'General'}`}
                            </strong>
                          </span>
                          <span>
                            By:{' '}
                            <strong className="text-[var(--text-primary)] font-medium">
                              {violation.recorded_by?.name || 'Staff'}
                            </strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'bookings' && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-[var(--text-primary)] text-sm">
                  {isStaff ? 'Reservations' : 'Reservations in Your Units'}
                </h4>
                <a
                  href={`/calendar?guest_id=${guest.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] rounded-lg text-xs font-medium transition-colors"
                >
                  <span>Open Calendar</span>
                  <ExternalLink className="size-3" />
                </a>
              </div>

              {isLoadingBookings ? (
                <div className="p-8 text-center text-[var(--text-muted)] flex flex-col items-center gap-2">
                  <RefreshCw className="size-5 animate-spin text-[var(--sage-text)]" />
                  <span>Loading stays...</span>
                </div>
              ) : guestBookings.length === 0 ? (
                <div className="bg-[var(--bg-surface)] rounded-xl p-6 border border-[var(--border-subtle)] text-center space-y-2">
                  <Calendar className="size-7 text-[var(--text-muted)] mx-auto" />
                  <h6 className="font-medium text-[var(--text-primary)] text-xs">No reservations found</h6>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {guestBookings.map((b) => {
                    const ota = getOtaConfig(b.ota_source);
                    return (
                      <div
                        key={b.id}
                        className="p-3.5 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[var(--text-primary)] truncate">
                              {b.unit?.name || `Unit #${b.unit_id}`}
                            </span>
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              {ota.label} · <span className="capitalize">{b.status}</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-2 tabular-nums">
                            <span>
                              {b.check_in.slice(0, 10)} → {b.check_out.slice(0, 10)}
                            </span>
                            {b.nights !== null && (
                              <>
                                <span>·</span>
                                <span>{b.nights} night(s)</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0 tabular-nums">
                          <div className="font-medium text-[var(--text-primary)]">
                            {formatPHP(b.total_price)}
                          </div>
                          {b.balance_due > 0 && (
                            <div className="text-[11px] text-[var(--warn-text)]">
                              Due: {formatPHP(b.balance_due)}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-end shrink-0 text-xs">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

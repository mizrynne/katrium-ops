import React from 'react';
import { Edit2, ChevronLeft, ChevronRight, Phone, Mail, UserCheck } from 'lucide-react';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import type { Guest, PaginatedMeta } from '../types';
import { GUEST_TAG_CONFIG } from '../types';

interface GuestsTableProps {
  guests: Guest[];
  isLoading: boolean;
  meta?: PaginatedMeta;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  isStaff: boolean;
  canManageGuests: boolean;
  onViewGuest: (guest: Guest) => void;
  onEditGuest: (guest: Guest) => void;
}

export const GuestsTable: React.FC<GuestsTableProps> = ({
  guests,
  isLoading,
  meta,
  onPageChange,
  onPerPageChange,
  isStaff,
  canManageGuests,
  onViewGuest,
  onEditGuest,
}) => {
  const getInitials = (guest: Guest) => {
    if (guest.full_name) {
      return guest.full_name
        .split(' ')
        .map((n) => n[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase();
    }
    return (guest.first_name?.[0] || guest.last_name?.[0] || 'G').toUpperCase();
  };

  const formatPHP = (val?: number) => {
    if (val === undefined || val === null) return '—';
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
              <th className="py-3 px-4 sm:px-6">Guest</th>
              {isStaff && <th className="py-3 px-4">Tier</th>}
              {isStaff && <th className="py-3 px-4">Contact</th>}
              {isStaff && <th className="py-3 px-4">Stays</th>}
              {isStaff && <th className="py-3 px-4">Lifetime Value</th>}
              {isStaff && <th className="py-3 px-4">Incidents</th>}
              {canManageGuests && <th className="py-3 px-4 sm:px-6 w-12" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--text-primary)]">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="py-4 px-4 sm:px-6">
                    <div className="flex items-center gap-3">
                      <div className="size-9 rounded-full bg-[var(--bg-subtle)]" />
                      <div className="space-y-1.5">
                        <div className="w-32 h-3.5 bg-[var(--bg-subtle)] rounded" />
                        <div className="w-20 h-3 bg-[var(--bg-subtle)] rounded" />
                      </div>
                    </div>
                  </td>
                  {isStaff && (
                    <td className="py-4 px-4">
                      <div className="w-20 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                  )}
                  {isStaff && (
                    <td className="py-4 px-4">
                      <div className="w-36 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                  )}
                  {isStaff && (
                    <td className="py-4 px-4">
                      <div className="w-20 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                  )}
                  {isStaff && (
                    <td className="py-4 px-4">
                      <div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                  )}
                  {isStaff && (
                    <td className="py-4 px-4">
                      <div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                  )}
                  {canManageGuests && (
                    <td className="py-4 px-4 sm:px-6 text-right">
                      <div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" />
                    </td>
                  )}
                </tr>
              ))
            ) : guests.length === 0 ? (
              <tr>
                <td
                  colSpan={(isStaff ? 6 : 1) + (canManageGuests ? 1 : 0)}
                  className="py-12 px-6 text-center"
                >
                  <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                    <UserCheck className="size-5" />
                  </div>
                  <h4 className="text-sm font-medium text-[var(--text-primary)]">No guest records found</h4>
                </td>
              </tr>
            ) : (
              guests.map((guest) => {
                const displayName =
                  guest.full_name ||
                  [guest.first_name, guest.last_name].filter(Boolean).join(' ') ||
                  'Unnamed Guest';
                const tag = guest.tag || 'regular';
                const tagMeta = GUEST_TAG_CONFIG[tag];
                const hasViolations = (guest.violations_count ?? 0) > 0;

                return (
                  <tr
                    key={guest.id}
                    onClick={() => onViewGuest(guest)}
                    className={`cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors ${
                      isStaff && tag === 'blacklisted' ? 'bg-[var(--danger-wash)]/45' : ''
                    }`}
                  >
                    {/* Guest Name & Country */}
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div
                          className={`size-9 rounded-full font-medium text-xs flex items-center justify-center shrink-0 border ${
                            isStaff && tag === 'vip'
                              ? 'bg-[var(--sage-wash)] text-[var(--sage-text)] border-[var(--sage-border)]'
                              : isStaff && tag === 'blacklisted'
                              ? 'bg-[var(--danger-wash)] text-[var(--danger-text)] border-[var(--danger-border)]'
                              : 'bg-[var(--brand-nav-bg)] text-[var(--brand-nav-text)] border-[var(--brand-nav-border)]'
                          }`}
                        >
                          {getInitials(guest)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)] truncate">
                            {displayName}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            {guest.country || 'PH'}
                            {isStaff && guest.is_returning_guest ? ' · Repeat' : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Tag (Staff only) — Unboxed status indicator */}
                    {isStaff && (
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 text-xs ${tagMeta.textClass}`}>
                          <span className={`size-1.5 rounded-full ${tagMeta.dotClass}`} />
                          <span>{tagMeta.label}</span>
                        </span>
                      </td>
                    )}

                    {/* Contact Details (Staff only) */}
                    {isStaff && (
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="space-y-0.5 text-[11.5px]">
                          {guest.email && (
                            <div className="flex items-center gap-1.5 text-[var(--text-primary)]">
                              <Mail className="size-3 text-[var(--text-muted)] shrink-0" />
                              <span className="truncate max-w-[190px]">{guest.email}</span>
                            </div>
                          )}
                          {guest.phone && (
                            <div className="flex items-center gap-1.5 text-[var(--text-secondary)] font-mono text-[11px]">
                              <Phone className="size-3 text-[var(--text-muted)] shrink-0" />
                              <span>{guest.phone}</span>
                            </div>
                          )}
                          {!guest.email && !guest.phone && (
                            <span className="text-[var(--text-muted)] text-[11px]">—</span>
                          )}
                        </div>
                      </td>
                    )}

                    {/* Stays & Bookings (Staff only) */}
                    {isStaff && (
                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                        {guest.total_stays !== undefined ? (
                          <div className="text-[var(--text-primary)] font-medium text-xs">
                            {guest.total_stays} stay{guest.total_stays === 1 ? '' : 's'}
                          </div>
                        ) : (
                          <span className="text-[var(--text-muted)] text-[11px]">—</span>
                        )}
                        {guest.bookings_count !== undefined && (
                          <span className="text-[11px] text-[var(--text-muted)] block">
                            {guest.bookings_count} booking{guest.bookings_count === 1 ? '' : 's'}
                          </span>
                        )}
                      </td>
                    )}

                    {/* Lifetime Value (Staff only) */}
                    {isStaff && (
                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                        <span className="font-medium text-[var(--text-primary)] text-xs">
                          {formatPHP(guest.lifetime_value)}
                        </span>
                      </td>
                    )}

                    {/* Violations Warning (Staff only) */}
                    {isStaff && (
                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                        {hasViolations ? (
                          <span className="text-xs font-medium text-[var(--danger-text)]">
                            {guest.violations_count} incident{guest.violations_count === 1 ? '' : 's'}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)] text-xs">Clean</span>
                        )}
                      </td>
                    )}

                    {/* Row Actions */}
                    {canManageGuests && (
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <RowActionMenu
                          label={`Actions for ${displayName}`}
                          items={[
                            {
                              label: 'Edit Profile',
                              icon: <Edit2 className="size-3.5" />,
                              onClick: () => onEditGuest(guest),
                            },
                          ]}
                        />
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {meta && (
        <div className="px-4 sm:px-6 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-3 tabular-nums">
            <span>
              <strong className="text-[var(--text-primary)]">{meta.from ?? 0}</strong>–
              <strong className="text-[var(--text-primary)]">{meta.to ?? 0}</strong> of{' '}
              <strong className="text-[var(--text-primary)]">{meta.total}</strong>
            </span>

            <div className="hidden sm:flex items-center gap-1.5">
              <span>Rows</span>
              <select
                value={meta.per_page}
                onChange={(e) => onPerPageChange(Number(e.target.value))}
                className="bg-[var(--bg-input)] border border-[var(--border-strong)] rounded px-2 py-0.5 text-xs text-[var(--text-primary)] focus:outline-none"
              >
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1 tabular-nums">
            <button
              type="button"
              onClick={() => onPageChange(meta.current_page - 1)}
              disabled={meta.current_page <= 1}
              className="p-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--text-primary)] transition-colors cursor-pointer"
              title="Previous page"
            >
              <ChevronLeft className="size-4" />
            </button>

            <span className="px-2.5 font-medium text-[var(--text-primary)]">
              {meta.current_page} / {Math.max(1, meta.last_page)}
            </span>

            <button
              type="button"
              onClick={() => onPageChange(meta.current_page + 1)}
              disabled={meta.current_page >= meta.last_page}
              className="p-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--text-primary)] transition-colors cursor-pointer"
              title="Next page"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

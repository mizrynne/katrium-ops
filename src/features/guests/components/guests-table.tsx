import React from 'react';
import { Edit2, Phone, Mail, UserCheck } from 'lucide-react';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import { TablePaginationFooter } from '@/components/ui/table-pagination-footer';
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
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(val);
  };

  return (
    <StickyHeaderTable
      bodyContainerClassName="h-[calc(100vh-24rem)] min-h-[320px]"
      tableClassName={isStaff ? 'min-w-[800px]' : 'min-w-[360px]'}
      colgroup={
        <colgroup>
          <col />
          {isStaff && <col style={{ width: '105px' }} />}
          {isStaff && <col style={{ width: '215px' }} />}
          {isStaff && <col style={{ width: '125px' }} />}
          {canManageGuests && <col style={{ width: '135px' }} />}
          {isStaff && <col style={{ width: '105px' }} />}
          {canManageGuests && <col style={{ width: '56px' }} />}
        </colgroup>
      }
      header={
        <tr className="text-xs font-semibold">
          <th className="py-3 px-4 sm:px-6 whitespace-nowrap">Guest</th>
          {isStaff && <th className="py-3 px-4 whitespace-nowrap">Tier</th>}
          {isStaff && <th className="py-3 px-4 whitespace-nowrap">Contact</th>}
          {isStaff && <th className="py-3 px-4 whitespace-nowrap">Stays &amp; Bookings</th>}
          {canManageGuests && (
            <th
              className="py-3 px-4 whitespace-nowrap"
              title="Ledger income realised to date"
            >
              Lifetime Value
            </th>
          )}
          {isStaff && <th className="py-3 px-4 whitespace-nowrap">Incidents</th>}
          {canManageGuests && <th className="py-3 px-4 sm:px-6" />}
        </tr>
      }
      body={
        isLoading ? (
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
              {canManageGuests && (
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
              colSpan={(isStaff ? 5 : 1) + (canManageGuests ? 2 : 0)}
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
                        {isStaff &&
                        (guest.is_returning_guest ??
                          (guest.total_stays !== undefined && guest.total_stays >= 1))
                          ? ' · Returning'
                          : ''}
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
                          <span className="truncate max-w-[175px]">{guest.email}</span>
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

                {/* Completed Stays & Bookings (Staff only) */}
                {isStaff && (
                  <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                    {guest.total_stays !== undefined ? (
                      <div className="text-[var(--text-primary)] font-medium text-xs">
                        {guest.total_stays} completed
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

                {/* Lifetime Value (manage:guests only) */}
                {canManageGuests && (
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
        )
      }
      footer={
        meta ? (
          <TablePaginationFooter
            from={meta.from}
            to={meta.to}
            total={meta.total}
            currentPage={meta.current_page}
            lastPage={meta.last_page}
            perPage={meta.per_page}
            onPageChange={onPageChange}
            onPerPageChange={onPerPageChange}
          />
        ) : undefined
      }
    />
  );
};

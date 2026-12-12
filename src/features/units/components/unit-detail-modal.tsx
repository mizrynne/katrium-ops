import React from 'react';
import {
  X,
  House,
  Building2,
  Users,
  GitBranch,
  Edit2,
  Archive,
  CheckCircle2,
  Tag,
} from 'lucide-react';
import type { Unit } from '@/types/unit.types';
import { formatNightlyRate, resolveUnitEffectiveRate } from '@/features/properties/rate-utils';

interface UnitDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  unit: Unit | null;
  isPartner: boolean;
  canManageUnits: boolean;
  onEdit: (unit: Unit) => void;
  onArchive: (unit: Unit) => void;
  parentPropertyBaseRate?: number | null;
  parentPropertyCurrency?: string;
}

export const UnitDetailModal: React.FC<UnitDetailModalProps> = ({
  isOpen,
  onClose,
  unit,
  isPartner,
  canManageUnits,
  onEdit,
  onArchive,
  parentPropertyBaseRate,
  parentPropertyCurrency,
}) => {
  if (!isOpen || !unit) return null;

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  const currency =
    (unit.property && 'currency' in unit.property ? unit.property.currency : undefined) ||
    parentPropertyCurrency ||
    'PHP';
  const effectiveRate = !isPartner
    ? resolveUnitEffectiveRate(unit, { base_rate: parentPropertyBaseRate })
    : null;
  const isRateInherited =
    !isPartner &&
    (unit.base_rate === null || unit.base_rate === undefined) &&
    effectiveRate !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="size-11 rounded-xl bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center shrink-0">
              <House className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] truncate">
                  {unit.name}
                </h2>
                {unit.display_code && (
                  <span className="font-mono text-xs font-semibold text-[var(--brand)] bg-[var(--brand-nav-bg)] border border-[var(--brand-nav-border)] px-2 py-0.5 rounded-md">
                    {unit.display_code}
                  </span>
                )}
                {unit.is_active ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[var(--sage-text)] text-[11px] font-medium">
                    <CheckCircle2 className="size-3" />
                    Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-strong)] text-[var(--text-muted)] text-[11px] font-medium">
                    Archived
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Building2 className="size-3.5 text-[var(--text-muted)] shrink-0" />
                <span className="truncate">
                  {unit.property?.name || `Property #${unit.property_id}`}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          <div
            className={`grid gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden ${
              isPartner ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            <div className="bg-[var(--bg-surface)] p-3.5">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                Guest Capacity
              </span>
              <span className="mt-1 block font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums">
                {unit.capacity} guests
              </span>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {unit.max_adults ?? 0}A · {unit.max_children ?? 0}C
              </span>
            </div>

            <div className="bg-[var(--bg-surface)] p-3.5">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                Inventory Qty
              </span>
              <span className="mt-1 block font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums">
                {unit.qty}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                bookable unit{unit.qty === 1 ? '' : 's'}
              </span>
            </div>

            {!isPartner && (
              <div className="bg-[var(--bg-surface)] p-3.5">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                  Nightly Rate
                </span>
                <span className="mt-1 block font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatNightlyRate(effectiveRate, currency)}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {effectiveRate === null
                    ? 'No rate set'
                    : isRateInherited
                    ? 'Inherited from property'
                    : 'Unit custom rate'}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-3 border border-[var(--border-subtle)] rounded-xl p-4 bg-[var(--bg-subtle)]/30">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
                <Tag className="size-3.5 text-[var(--text-muted)]" />
                Identifiers
              </span>
              <span className="font-mono text-[var(--text-primary)] text-right">
                {unit.code} · #{unit.unit_number} · {unit.owner_code}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
                <GitBranch className="size-3.5 text-[var(--text-muted)]" />
                Hierarchy
              </span>
              <span className="font-medium text-[var(--text-primary)] text-right">
                {unit.parent ? `Sub-room of ${unit.parent.name}` : 'Primary Unit'}
              </span>
            </div>

            {!isPartner && (
              <>
                <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
                  <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Users className="size-3.5 text-[var(--text-muted)]" />
                    Unit Owner
                  </span>
                  <span className="font-medium text-[var(--text-primary)] text-right">
                    {unit.partner
                      ? `${unit.partner.name} (${unit.partner.email})`
                      : 'KM'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
                  <span className="text-[var(--text-secondary)]">Partner Share</span>
                  <span className="font-medium text-[var(--text-primary)] tabular-nums">
                    {unit.partner_share_percent ?? 70}%
                  </span>
                </div>
              </>
            )}

            <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">Created</span>
              <span className="text-[var(--text-primary)] tabular-nums">
                {formatDate(unit.created_at)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">Last Updated</span>
              <span className="text-[var(--text-primary)] tabular-nums">
                {formatDate(unit.updated_at)}
              </span>
            </div>
          </div>

          {unit.children && unit.children.length > 0 && (
            <div>
              <h4 className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Sub-Rooms ({unit.children.length})
              </h4>
              <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                {unit.children.map((child) => (
                  <div
                    key={child.id}
                    className="px-3.5 py-2.5 bg-[var(--bg-surface)] flex items-center justify-between"
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {child.display_code ? (
                        <span className="font-mono text-[11px] text-[var(--text-secondary)] mr-2">
                          {child.display_code}
                        </span>
                      ) : null}
                      {child.name}
                    </span>
                    <span
                      className={`text-[11px] ${
                        child.is_active ? 'text-[var(--sage-text)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {child.is_active ? 'Active' : 'Archived'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-between gap-2 shrink-0">
          {canManageUnits && unit.is_active ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onArchive(unit);
              }}
              className="px-3 py-2 text-xs font-medium text-[var(--warn-text)] hover:bg-[var(--warn-wash)] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Archive className="size-3.5" />
              <span>Archive</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              Close
            </button>
            {canManageUnits && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(unit);
                }}
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Edit2 className="size-3.5" />
                <span>Edit Unit</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

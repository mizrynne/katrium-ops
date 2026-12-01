import React from 'react';
import {
  X,
  Building2,
  MapPin,
  Clock,
  Edit2,
  Archive,
  CheckCircle2,
  ArrowRight,
  Globe,
} from 'lucide-react';
import type { Property } from '@/types/property.types';

interface PropertyDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  property: Property | null;
  isPartner: boolean;
  canManageProperty: boolean;
  onEdit: (property: Property) => void;
  onArchive: (property: Property) => void;
  onViewUnits: (propertyId: number, propertyName: string) => void;
}

export const PropertyDetailModal: React.FC<PropertyDetailModalProps> = ({
  isOpen,
  onClose,
  property,
  isPartner,
  canManageProperty,
  onEdit,
  onArchive,
  onViewUnits,
}) => {
  if (!isOpen || !property) return null;

  const locationLine = [property.city, property.state, property.country]
    .filter(Boolean)
    .join(', ');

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
              <Building2 className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] truncate">
                  {property.name}
                </h2>
                {property.is_active ? (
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
                <MapPin className="size-3.5 text-[var(--text-muted)] shrink-0" />
                <span className="truncate">{locationLine || property.country || '—'}</span>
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
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="bg-[var(--bg-surface)] p-3.5">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                Units
              </span>
              <span className="mt-1 block font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums">
                {property.units_count ?? 0}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewUnits(property.id, property.name);
                }}
                className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--brand)] hover:text-[var(--sage-text)] cursor-pointer"
              >
                <span>View units</span>
                <ArrowRight className="size-3" />
              </button>
            </div>

            <div className="bg-[var(--bg-surface)] p-3.5">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                Check-in / Out
              </span>
              <span className="mt-1 block font-serif text-base font-semibold text-[var(--text-primary)] tabular-nums">
                {property.check_in_time || '14:00'} – {property.check_out_time || '12:00'}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">
                {property.timezone || 'Asia/Manila'}
              </span>
            </div>

            <div className="bg-[var(--bg-surface)] p-3.5 col-span-2 sm:col-span-1">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                {isPartner ? 'Currency' : 'Beds24 / Currency'}
              </span>
              {!isPartner ? (
                <>
                  <span
                    className={`mt-1 block font-mono text-sm font-semibold tabular-nums ${
                      property.beds24_id ? 'text-[var(--sage-text)]' : 'text-[var(--warn-text)]'
                    }`}
                  >
                    {property.beds24_id ? `#${property.beds24_id}` : 'Unlinked'}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] block mt-0.5 font-mono">
                    {property.currency || 'PHP'}
                  </span>
                </>
              ) : (
                <span className="mt-1 block font-mono text-base font-semibold text-[var(--text-primary)]">
                  {property.currency || 'PHP'}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-3 border border-[var(--border-subtle)] rounded-xl p-4 bg-[var(--bg-subtle)]/30">
            <div className="flex items-start justify-between gap-4">
              <span className="text-[var(--text-secondary)] shrink-0">Street Address</span>
              <span className="font-medium text-[var(--text-primary)] text-right">
                {property.address || '—'}
                {property.zip ? ` · ${property.zip}` : ''}
              </span>
            </div>

            {(property.latitude !== null || property.longitude !== null) && (
              <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
                <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Globe className="size-3.5 text-[var(--text-muted)]" />
                  Coordinates
                </span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">
                  {property.latitude?.toFixed(5)}, {property.longitude?.toFixed(5)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
                <Clock className="size-3.5 text-[var(--text-muted)]" />
                Created
              </span>
              <span className="text-[var(--text-primary)] tabular-nums">
                {formatDate(property.created_at)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">Last Updated</span>
              <span className="text-[var(--text-primary)] tabular-nums">
                {formatDate(property.updated_at)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-between gap-2 shrink-0">
          {canManageProperty && property.is_active ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onArchive(property);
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
            {canManageProperty && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(property);
                }}
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Edit2 className="size-3.5" />
                <span>Edit Property</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

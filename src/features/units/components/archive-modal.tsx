import React, { useState } from 'react';
import { Archive, X, AlertTriangle, AlertCircle, ArrowRight } from 'lucide-react';
import type { Property, Unit } from '../types';

interface ArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  target: { type: 'property'; item: Property } | { type: 'unit'; item: Unit } | null;
  onConfirm: () => Promise<void>;
  onFilterUnitsByProperty?: (propertyId: number) => void;
}

export const ArchiveModal: React.FC<ArchiveModalProps> = ({
  isOpen,
  onClose,
  target,
  onConfirm,
  onFilterUnitsByProperty,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictError, setConflictError] = useState<{ status: number; message: string } | null>(null);

  if (!isOpen || !target) return null;

  const isProperty = target.type === 'property';
  const itemName = target.item.name;
  const propertyHasActiveUnits = isProperty && ((target.item as Property).units_count ?? 0) > 0;

  const handleArchive = async () => {
    setIsSubmitting(true);
    setConflictError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err: unknown) {
      console.error('Archive error:', err);
      const resData = (err as { response?: { status?: number; data?: { message?: string } } })?.response;
      if (resData?.status === 409) {
        setConflictError({
          status: 409,
          message: resData.data?.message || 'Cannot archive property while it still has active units.',
        });
      } else {
        setConflictError({
          status: resData?.status || 500,
          message: resData?.data?.message || (err as Error)?.message || 'Failed to archive item.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-neutral-200/80 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start justify-between">
            <div className="size-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shrink-0">
              <Archive className="size-5" />
            </div>
            <button
              onClick={onClose}
              className="p-1 text-neutral-400 hover:text-neutral-700 rounded-lg hover:bg-neutral-100"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4">
            <h3 className="text-base font-semibold text-neutral-900 tracking-tight">
              Archive {isProperty ? 'Property' : 'Unit'}
            </h3>
            <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">
              Are you sure you want to archive <strong className="text-neutral-900">{itemName}</strong>?
            </p>

            {isProperty ? (
              <div className="mt-3 p-3 bg-neutral-50 rounded-lg border border-neutral-200/60 text-xs text-neutral-600 space-y-1">
                <p>• The property will be marked as inactive (`is_active = false`).</p>
                <p>• Existing bookings remain recorded for historical ledgers.</p>
                <p>• Properties with active units cannot be archived (returns 409 conflict).</p>
              </div>
            ) : (
              <div className="mt-3 p-3 bg-neutral-50 rounded-lg border border-neutral-200/60 text-xs text-neutral-600 space-y-1">
                <p>• The unit will be marked as inactive (`is_active = false`).</p>
                <p>• It will no longer take new bookings or sync to Beds24.</p>
                <p>• You can reactivate this unit anytime from the edit form.</p>
              </div>
            )}

            {propertyHasActiveUnits && (
              <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Notice:</strong> This property currently has active units. Archiving it will be rejected until all its units are archived first.
                </div>
              </div>
            )}

            {conflictError && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="size-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="font-medium">{conflictError.message}</span>
                </div>
                {isProperty && onFilterUnitsByProperty && (
                  <button
                    onClick={() => {
                      onFilterUnitsByProperty(target.item.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-900 rounded-md font-semibold text-xs transition-colors cursor-pointer"
                  >
                    <span>View & archive units of this property</span>
                    <ArrowRight className="size-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-3.5 bg-neutral-50/70 border-t border-neutral-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleArchive}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <div className="size-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Archiving...</span>
              </>
            ) : (
              <>
                <Archive className="size-3.5" />
                <span>Confirm Archive</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

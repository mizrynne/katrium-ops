import React from 'react';
import { Building2, Home, Link2, AlertTriangle } from 'lucide-react';
import type { Property, Unit } from '../types';

interface UnitsSummaryCardsProps {
  properties: Property[];
  units: Unit[];
  isStaff: boolean;
}

export const UnitsSummaryCards: React.FC<UnitsSummaryCardsProps> = ({
  properties,
  units,
  isStaff,
}) => {
  const activeProperties = properties.filter((p) => p.is_active).length;
  const activeUnits = units.filter((u) => u.is_active).length;
  const beds24Linked = units.filter((u) => u.is_active && u.beds24_room_id).length;
  const unlinkedUnits = units.filter((u) => u.is_active && !u.beds24_room_id).length;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* Active Properties */}
      <div className="bg-white border border-neutral-200/80 rounded-xl p-3.5 sm:p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-neutral-500">Properties</span>
          <div className="size-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Building2 className="size-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-xl sm:text-2xl font-bold text-neutral-900">{activeProperties}</span>
          <span className="text-[11px] text-neutral-400">active sites</span>
        </div>
      </div>

      {/* Active Units */}
      <div className="bg-white border border-neutral-200/80 rounded-xl p-3.5 sm:p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-neutral-500">Total Units</span>
          <div className="size-7 rounded-lg bg-orange-50 text-[#e36f3c] flex items-center justify-center">
            <Home className="size-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-xl sm:text-2xl font-bold text-neutral-900">{activeUnits}</span>
          <span className="text-[11px] text-neutral-400">rooms & villas</span>
        </div>
      </div>

      {/* Beds24 Sync status (Staff only) */}
      {isStaff ? (
        <>
          <div className="bg-white border border-neutral-200/80 rounded-xl p-3.5 sm:p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">Beds24 Linked</span>
              <div className="size-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                <Link2 className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-bold text-neutral-900">{beds24Linked}</span>
              <span className="text-[11px] text-neutral-400">synced</span>
            </div>
          </div>

          <div className="bg-white border border-neutral-200/80 rounded-xl p-3.5 sm:p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">Unlinked Units</span>
              <div className={`size-7 rounded-lg flex items-center justify-center ${unlinkedUnits > 0 ? 'bg-amber-50 text-amber-700' : 'bg-neutral-50 text-neutral-400'}`}>
                <AlertTriangle className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className={`text-xl sm:text-2xl font-bold ${unlinkedUnits > 0 ? 'text-amber-700' : 'text-neutral-900'}`}>
                {unlinkedUnits}
              </span>
              <span className="text-[11px] text-neutral-400">cannot take bookings</span>
            </div>
          </div>
        </>
      ) : (
        <div className="col-span-2 bg-blue-50/50 border border-blue-200/60 rounded-xl p-3.5 sm:p-4 flex items-center gap-3">
          <div className="size-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <Home className="size-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-blue-900">Partner Portfolio Access</h4>
            <p className="text-[11px] text-blue-700 mt-0.5">
              You are viewing the units and properties registered to your partner account.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

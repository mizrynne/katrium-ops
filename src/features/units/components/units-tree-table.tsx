import React from 'react';
import { Edit2, Archive, Plus, Users, AlertTriangle, CheckCircle2, Home, CornerDownRight } from 'lucide-react';
import type { Unit } from '../types';

interface UnitsTreeTableProps {
  units: Unit[];
  isLoading: boolean;
  canManageUnits: boolean;
  isStaff: boolean;
  onEditUnit: (unit: Unit) => void;
  onAddSubUnit: (parentUnit: Unit) => void;
  onArchiveUnit: (unit: Unit) => void;
}

export const UnitsTreeTable: React.FC<UnitsTreeTableProps> = ({
  units,
  isLoading,
  canManageUnits,
  isStaff,
  onEditUnit,
  onAddSubUnit,
  onArchiveUnit,
}) => {
  // Organize units hierarchically: top-level units first, then immediately their children
  const hierarchicalUnits = React.useMemo(() => {
    const topLevel = units.filter((u) => !u.parent_id);
    const childrenMap = new Map<number, Unit[]>();

    units.forEach((u) => {
      if (u.parent_id) {
        const arr = childrenMap.get(u.parent_id) || [];
        arr.push(u);
        childrenMap.set(u.parent_id, arr);
      }
    });

    const result: { unit: Unit; depth: number }[] = [];

    // Helper to traverse
    const addUnit = (unit: Unit, depth: number) => {
      result.push({ unit, depth });
      const children = childrenMap.get(unit.id) || [];
      children.forEach((c) => addUnit(c, depth + 1));
    };

    topLevel.forEach((unit) => addUnit(unit, 0));

    // Also include any orphan units whose parent might not be in the current slice
    const visitedIds = new Set(result.map((r) => r.unit.id));
    units.forEach((u) => {
      if (!visitedIds.has(u.id)) {
        result.push({ unit: u, depth: u.parent_id ? 1 : 0 });
      }
    });

    return result;
  }, [units]);

  return (
    <div className="bg-white border border-neutral-200/80 rounded-2xl shadow-2xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-200/80 bg-neutral-50/75 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
              <th className="py-3 px-4 sm:px-6">Unit / Room</th>
              <th className="py-3 px-4">Property</th>
              <th className="py-3 px-4">Capacity & Qty</th>
              {isStaff && <th className="py-3 px-4">Beds24 Sync</th>}
              <th className="py-3 px-4">Partner</th>
              <th className="py-3 px-4">Status</th>
              {canManageUnits && <th className="py-3 px-4 sm:px-6 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-xs text-neutral-700">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="py-4 px-4 sm:px-6">
                    <div className="w-44 h-4 bg-neutral-200 rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-28 h-4 bg-neutral-100 rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-24 h-4 bg-neutral-100 rounded" />
                  </td>
                  {isStaff && (
                    <td className="py-4 px-4">
                      <div className="w-24 h-4 bg-neutral-200 rounded" />
                    </td>
                  )}
                  <td className="py-4 px-4">
                    <div className="w-20 h-4 bg-neutral-100 rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-16 h-4 bg-neutral-200 rounded" />
                  </td>
                  {canManageUnits && (
                    <td className="py-4 px-4 sm:px-6 text-right">
                      <div className="w-16 h-6 bg-neutral-200 rounded ml-auto" />
                    </td>
                  )}
                </tr>
              ))
            ) : hierarchicalUnits.length === 0 ? (
              <tr>
                <td colSpan={isStaff ? 7 : 6} className="py-12 px-6 text-center">
                  <div className="size-12 rounded-full bg-neutral-100 text-neutral-400 flex items-center justify-center mx-auto mb-3">
                    <Home className="size-6" />
                  </div>
                  <h4 className="text-sm font-semibold text-neutral-900">No units found</h4>
                  <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                    No units match the selected property or filter criteria. Create a new unit to get started.
                  </p>
                </td>
              </tr>
            ) : (
              hierarchicalUnits.map(({ unit, depth }) => {
                const isSubUnit = depth > 0;
                const hasBeds24 = !!unit.beds24_room_id;
                const isBookingReady = unit.is_active && hasBeds24;

                return (
                  <tr
                    key={unit.id}
                    className={`hover:bg-neutral-50/70 transition-colors ${
                      isSubUnit ? 'bg-neutral-50/30' : ''
                    }`}
                  >
                    {/* Unit Name and hierarchy */}
                    <td className="py-3.5 px-4 sm:px-6">
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft: `${depth * 20}px` }}
                      >
                        {isSubUnit ? (
                          <CornerDownRight className="size-3.5 text-neutral-400 shrink-0" />
                        ) : (
                          <div className="size-7 rounded-lg bg-orange-50 text-[#e36f3c] flex items-center justify-center shrink-0 border border-orange-100">
                            <Home className="size-3.5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-neutral-900 truncate">
                              {unit.name}
                            </span>
                            {isSubUnit && (
                              <span className="text-[10px] text-neutral-500 bg-neutral-100 px-1.5 py-0.2 rounded border border-neutral-200/60">
                                Sub-unit
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-neutral-400 font-mono">
                            ID: #{unit.id}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Property */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-neutral-800 font-medium truncate max-w-[160px] block">
                        {unit.property?.name || `Property #${unit.property_id}`}
                      </span>
                    </td>

                    {/* Capacity & Qty */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-xs text-neutral-700">
                        <Users className="size-3.5 text-neutral-400 shrink-0" />
                        <span>
                          <strong>{unit.capacity}</strong> guests
                        </span>
                        <span className="text-neutral-300">·</span>
                        <span className="text-neutral-500 text-[11px]">
                          Qty: {unit.qty}
                        </span>
                      </div>
                      {(unit.max_adults !== null || unit.max_children !== null) && (
                        <div className="text-[10.5px] text-neutral-400 mt-0.5">
                          {unit.max_adults !== null ? `${unit.max_adults} adults` : ''}
                          {unit.max_adults !== null && unit.max_children !== null ? ' / ' : ''}
                          {unit.max_children !== null ? `${unit.max_children} children` : ''}
                        </div>
                      )}
                    </td>

                    {/* Beds24 link (Staff only) */}
                    {isStaff && (
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isBookingReady ? (
                          <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200/60 text-[11px] font-mono">
                            <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                            <span>{unit.beds24_room_id}</span>
                          </div>
                        ) : (
                          <div
                            className="inline-flex items-center gap-1.5 text-amber-800 bg-amber-50 px-2 py-0.8 rounded-md border border-amber-200/70 text-[10.5px] font-medium"
                            title="A unit without Beds24 Room ID or archived cannot take bookings or sync."
                          >
                            <AlertTriangle className="size-3 text-amber-600 shrink-0" />
                            <span>Not linked to Beds24</span>
                          </div>
                        )}
                      </td>
                    )}

                    {/* Partner owner */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {unit.partner ? (
                        <div>
                          <span className="font-semibold text-neutral-800 block text-[11.5px]">
                            {unit.partner.name}
                          </span>
                          <span className="text-neutral-400 text-[10.5px]">
                            {unit.partner.email}
                          </span>
                        </div>
                      ) : (
                        <span className="text-neutral-400 text-[11px] italic">Unassigned</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {unit.is_active ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded-md border border-neutral-200">
                          Archived
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    {canManageUnits && (
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onAddSubUnit(unit)}
                            className="p-1.5 text-neutral-500 hover:text-orange-600 rounded-lg hover:bg-orange-50 transition-colors cursor-pointer"
                            title="Add sub-unit under this room"
                          >
                            <Plus className="size-3.5" />
                          </button>
                          <button
                            onClick={() => onEditUnit(unit)}
                            className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
                            title="Edit unit"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          {unit.is_active && (
                            <button
                              onClick={() => onArchiveUnit(unit)}
                              className="p-1.5 text-neutral-500 hover:text-amber-700 rounded-lg hover:bg-amber-50 transition-colors cursor-pointer"
                              title="Archive unit"
                            >
                              <Archive className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

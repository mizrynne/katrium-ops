import React from 'react';
import { Edit2, Archive, Building2, MapPin, Clock, ArrowRight } from 'lucide-react';
import type { Property } from '../types';

interface PropertiesTableProps {
  properties: Property[];
  isLoading: boolean;
  canManageProperty: boolean;
  isStaff: boolean;
  onEditProperty: (property: Property) => void;
  onArchiveProperty: (property: Property) => void;
  onViewUnitsOfProperty: (propertyId: number) => void;
}

export const PropertiesTable: React.FC<PropertiesTableProps> = ({
  properties,
  isLoading,
  canManageProperty,
  isStaff,
  onEditProperty,
  onArchiveProperty,
  onViewUnitsOfProperty,
}) => {
  return (
    <div className="bg-white border border-neutral-200/80 rounded-2xl shadow-2xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-200/80 bg-neutral-50/75 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
              <th className="py-3 px-4 sm:px-6">Property</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Units Count</th>
              <th className="py-3 px-4">Default Schedule</th>
              {isStaff && <th className="py-3 px-4">Beds24 ID</th>}
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 sm:px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-xs text-neutral-700">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="py-4 px-4 sm:px-6">
                    <div className="w-48 h-4 bg-neutral-200 rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-32 h-4 bg-neutral-100 rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-16 h-4 bg-neutral-200 rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="w-24 h-4 bg-neutral-100 rounded" />
                  </td>
                  {isStaff && (
                    <td className="py-4 px-4">
                      <div className="w-20 h-4 bg-neutral-100 rounded" />
                    </td>
                  )}
                  <td className="py-4 px-4">
                    <div className="w-14 h-4 bg-neutral-200 rounded" />
                  </td>
                  <td className="py-4 px-4 sm:px-6 text-right">
                    <div className="w-16 h-6 bg-neutral-200 rounded ml-auto" />
                  </td>
                </tr>
              ))
            ) : properties.length === 0 ? (
              <tr>
                <td colSpan={isStaff ? 7 : 6} className="py-12 px-6 text-center">
                  <div className="size-12 rounded-full bg-neutral-100 text-neutral-400 flex items-center justify-center mx-auto mb-3">
                    <Building2 className="size-6" />
                  </div>
                  <h4 className="text-sm font-semibold text-neutral-900">No properties found</h4>
                  <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                    No property found matching the criteria. Create a property to register units.
                  </p>
                </td>
              </tr>
            ) : (
              properties.map((property) => (
                <tr key={property.id} className="hover:bg-neutral-50/70 transition-colors">
                  {/* Property Name & Currency */}
                  <td className="py-3.5 px-4 sm:px-6">
                    <div className="flex items-center gap-3">
                      <div className="size-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
                        <Building2 className="size-4" />
                      </div>
                      <div>
                        <span className="font-semibold text-neutral-900 block truncate">
                          {property.name}
                        </span>
                        <span className="text-[10.5px] text-neutral-400 font-mono">
                          {property.currency} · {property.timezone || 'Asia/Manila'}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Location */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-start gap-1.5 text-neutral-600">
                      <MapPin className="size-3.5 text-neutral-400 shrink-0 mt-0.5" />
                      <div className="text-[11.5px] min-w-0">
                        <span className="block truncate">
                          {property.city || property.address || '—'}
                        </span>
                        <span className="text-[10.5px] text-neutral-400 block">
                          {[property.state, property.country].filter(Boolean).join(', ')}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Units Count */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <button
                      onClick={() => onViewUnitsOfProperty(property.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold text-orange-950 bg-orange-50 hover:bg-orange-100/80 border border-orange-200/80 transition-colors cursor-pointer"
                    >
                      <span>{property.units_count ?? 0} unit{(property.units_count ?? 0) === 1 ? '' : 's'}</span>
                      <ArrowRight className="size-3 text-[#e36f3c]" />
                    </button>
                  </td>

                  {/* Schedule */}
                  <td className="py-3.5 px-4 whitespace-nowrap text-neutral-600 text-[11.5px]">
                    <div className="flex items-center gap-1.5">
                      <Clock className="size-3 text-neutral-400 shrink-0" />
                      <span>In: {property.check_in_time || '14:00'}</span>
                      <span className="text-neutral-300">/</span>
                      <span>Out: {property.check_out_time || '12:00'}</span>
                    </div>
                  </td>

                  {/* Beds24 ID (Staff only) */}
                  {isStaff && (
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {property.beds24_id ? (
                        <span className="font-mono text-[11px] text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded">
                          {property.beds24_id}
                        </span>
                      ) : (
                        <span className="text-neutral-400 text-[11px] italic">Not set</span>
                      )}
                    </td>
                  )}

                  {/* Status */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {property.is_active ? (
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
                  <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {canManageProperty && (
                        <button
                          onClick={() => onEditProperty(property)}
                          className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
                          title="Edit property"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                      )}
                      {canManageProperty && property.is_active && (
                        <button
                          onClick={() => onArchiveProperty(property)}
                          className="p-1.5 text-neutral-500 hover:text-amber-700 rounded-lg hover:bg-amber-50 transition-colors cursor-pointer"
                          title="Archive property"
                        >
                          <Archive className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

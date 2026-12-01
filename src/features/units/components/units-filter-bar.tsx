import React from 'react';
import { Search, X, Plus, RefreshCw, Building2, Home } from 'lucide-react';
import type { Property } from '../types';

interface UnitsFilterBarProps {
  viewMode: 'units' | 'properties';
  onViewModeChange: (mode: 'units' | 'properties') => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedPropertyId: number | 'ALL';
  onPropertyChange: (propertyId: number | 'ALL') => void;
  statusFilter: 'ALL' | 'ACTIVE' | 'ARCHIVED';
  onStatusFilterChange: (status: 'ALL' | 'ACTIVE' | 'ARCHIVED') => void;
  properties: Property[];
  canManageUnits: boolean;
  canManageProperty: boolean;
  onOpenCreateUnit: () => void;
  onOpenCreateProperty: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const UnitsFilterBar: React.FC<UnitsFilterBarProps> = ({
  viewMode,
  onViewModeChange,
  searchTerm,
  onSearchChange,
  selectedPropertyId,
  onPropertyChange,
  statusFilter,
  onStatusFilterChange,
  properties,
  canManageUnits,
  canManageProperty,
  onOpenCreateUnit,
  onOpenCreateProperty,
  onRefresh,
  isRefreshing = false,
}) => {
  return (
    <div className="flex flex-col gap-3">
      {/* Top Row: Search, View Mode Tabs, and Action Buttons */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Left: View Mode Segmented Controls */}
        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 bg-neutral-200/70 rounded-xl border border-neutral-200">
            <button
              onClick={() => onViewModeChange('units')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'units'
                  ? 'bg-white text-neutral-900 shadow-2xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Home className="size-3.5" />
              <span>Units & Rooms</span>
            </button>
            <button
              onClick={() => onViewModeChange('properties')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'properties'
                  ? 'bg-white text-neutral-900 shadow-2xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Building2 className="size-3.5" />
              <span>Properties</span>
            </button>
          </div>
        </div>

        {/* Center: Search input */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-neutral-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={viewMode === 'units' ? 'Search units by name or Beds24 ID...' : 'Search properties by name or city...'}
            className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e36f3c]/20 focus:border-[#e36f3c] transition-colors placeholder:text-neutral-400"
          />
          {searchTerm && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-600 rounded-md hover:bg-neutral-100"
              title="Clear search"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="h-10 px-3 border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
            title="Refresh list"
          >
            <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin text-[#e36f3c]' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {canManageProperty && (
            <button
              onClick={onOpenCreateProperty}
              className="h-10 px-3.5 bg-white border border-neutral-300 hover:bg-neutral-50 text-neutral-800 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
            >
              <Building2 className="size-3.5 text-neutral-600" />
              <span>Add Property</span>
            </button>
          )}

          {canManageUnits && (
            <button
              onClick={onOpenCreateUnit}
              className="h-10 px-4 bg-[#e36f3c] hover:bg-[#cf6030] text-white text-xs sm:text-sm font-semibold rounded-lg flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <Plus className="size-4" />
              <span>Add Unit</span>
            </button>
          )}
        </div>
      </div>

      {/* Secondary Filter Row: Property selector and Active/Archived filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {viewMode === 'units' && (
            <div className="flex items-center gap-2">
              <span className="text-neutral-500 font-medium">Property:</span>
              <select
                value={selectedPropertyId}
                onChange={(e) => {
                  const val = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                  onPropertyChange(val);
                }}
                className="h-8 px-2.5 text-xs bg-white border border-neutral-200 rounded-lg text-neutral-800 focus:outline-none focus:ring-1 focus:ring-[#e36f3c]"
              >
                <option value="ALL">All Properties ({properties.length})</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {!p.is_active ? '(Archived)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <span className="text-neutral-500 font-medium ml-1">Status:</span>
            <div className="inline-flex p-0.5 bg-neutral-100 rounded-lg border border-neutral-200/70">
              {(['ALL', 'ACTIVE', 'ARCHIVED'] as const).map((status) => {
                const label = status === 'ALL' ? 'All' : status === 'ACTIVE' ? 'Active' : 'Archived';
                const isActive = statusFilter === status;
                return (
                  <button
                    key={status}
                    onClick={() => onStatusFilterChange(status)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                      isActive
                        ? 'bg-white text-neutral-900 shadow-2xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="text-neutral-400 text-xs">
          Showing {viewMode === 'units' ? 'units structure' : 'properties catalogue'}
        </div>
      </div>
    </div>
  );
};

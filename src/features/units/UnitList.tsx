import React, { useState, useMemo } from 'react';
import {
  House,
  Search,
  X,
  Plus,
  RefreshCw,
  Edit2,
  Archive,
  Users,
  Building2,
  GitBranch,
  ArrowUpDown,
} from 'lucide-react';
import type { Unit, StoreUnitRequest, UpdateUnitRequest } from '@/types/unit.types';
import type { Property } from '@/types/property.types';
import { CreateUnitModal } from './CreateUnitModal';
import { EditUnitDrawer } from './EditUnitDrawer';
import { UnitDetailModal } from './components/unit-detail-modal';
import { FilterPopover } from '@/components/ui/filter-popover';
import { RowActionMenu } from '@/components/ui/row-action-menu';

interface UnitListProps {
  units: Unit[];
  properties: Property[];
  isLoading: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  canManageUnits: boolean;
  canManageUsers: boolean;
  isPartner: boolean;
  currentUserId?: number;
  onCreateUnit: (data: StoreUnitRequest) => Promise<void>;
  onUpdateUnit: (id: number, data: UpdateUnitRequest) => Promise<void>;
  onArchiveUnit: (id: number) => Promise<void>;
  initialPropertyFilter?: number | null;
  onClearPropertyFilter?: () => void;
}

type SortField = 'name' | 'property' | 'capacity' | 'qty' | 'is_active';

export const UnitList: React.FC<UnitListProps> = ({
  units,
  properties,
  isLoading,
  isFetching,
  onRefresh,
  canManageUnits,
  canManageUsers,
  isPartner,
  currentUserId,
  onCreateUnit,
  onUpdateUnit,
  onArchiveUnit,
  initialPropertyFilter = null,
  onClearPropertyFilter,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [propertyFilter, setPropertyFilter] = useState<number | null>(initialPropertyFilter);
  const [partnerFilter, setPartnerFilter] = useState<number | null | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'ARCHIVED'>('ALL');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [viewingUnit, setViewingUnit] = useState<Unit | null>(null);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [archivingUnit, setArchivingUnit] = useState<Unit | null>(null);
  const [isArchiveSubmitting, setIsArchiveSubmitting] = useState(false);

  // Distinct list of partners for filter dropdown
  const partnerOptions = useMemo(() => {
    const map = new Map<number, { id: number; name: string }>();
    units.forEach((u) => {
      if (u.partner) {
        map.set(u.partner.id, { id: u.partner.id, name: u.partner.name });
      }
    });
    return Array.from(map.values());
  }, [units]);

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // Filtering and Sorting
  const processedUnits = useMemo(() => {
    const list = units.filter((unit) => {
      if (isPartner && currentUserId && unit.partner_id !== currentUserId) {
        return false;
      }

      if (propertyFilter && unit.property_id !== propertyFilter) return false;

      if (partnerFilter !== 'ALL') {
        if (partnerFilter === null && unit.partner_id !== null) return false;
        if (typeof partnerFilter === 'number' && unit.partner_id !== partnerFilter) return false;
      }

      if (statusFilter === 'ACTIVE' && !unit.is_active) return false;
      if (statusFilter === 'ARCHIVED' && unit.is_active) return false;

      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchName = unit.name.toLowerCase().includes(q);
        const matchProperty = unit.property?.name?.toLowerCase().includes(q) ?? false;
        const matchPartner = unit.partner?.name?.toLowerCase().includes(q) ?? false;
        const matchBeds24 = !isPartner && unit.beds24_room_id ? String(unit.beds24_room_id).includes(q) : false;
        if (!matchName && !matchProperty && !matchPartner && !matchBeds24) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === 'property') {
        comparison = (a.property?.name || '').localeCompare(b.property?.name || '');
      } else if (sortField === 'capacity') {
        comparison = a.capacity - b.capacity;
      } else if (sortField === 'qty') {
        comparison = a.qty - b.qty;
      } else if (sortField === 'is_active') {
        comparison = (a.is_active ? 1 : 0) - (b.is_active ? 1 : 0);
      }
      return sortAsc ? comparison : -comparison;
    });

    return list;
  }, [units, isPartner, currentUserId, propertyFilter, partnerFilter, statusFilter, searchTerm, sortField, sortAsc]);

  const handleArchiveConfirm = async () => {
    if (!archivingUnit) return;
    setIsArchiveSubmitting(true);
    try {
      await onArchiveUnit(archivingUnit.id);
      setArchivingUnit(null);
    } finally {
      setIsArchiveSubmitting(false);
    }
  };

  const selectedPropertyName = properties.find((p) => p.id === propertyFilter)?.name;
  const activeFilterCount =
    (propertyFilter ? 1 : 0) +
    (partnerFilter !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0);

  const handleResetFilters = () => {
    setPropertyFilter(null);
    onClearPropertyFilter?.();
    setPartnerFilter('ALL');
    setStatusFilter('ALL');
  };

  return (
    <div className="space-y-4">
      {propertyFilter && (
        <div className="px-4 py-2.5 bg-[var(--brand-nav-bg)] border border-[var(--brand-nav-border)] rounded-xl flex items-center justify-between text-xs text-[var(--brand-nav-text)]">
          <div className="flex items-center gap-2">
            <Building2 className="size-4 text-[var(--brand)]" />
            <span>
              Property:{' '}
              <strong className="font-semibold">{selectedPropertyName || `Property #${propertyFilter}`}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setPropertyFilter(null);
              onClearPropertyFilter?.();
            }}
            className="text-[var(--brand-nav-text)] hover:text-[var(--text-primary)] font-medium flex items-center gap-1 cursor-pointer"
          >
            <X className="size-3.5" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.slice(0, 100))}
            placeholder="Search units by name, property, or partner..."
            maxLength={100}
            className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors placeholder:text-[var(--text-muted)]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          <FilterPopover
            activeCount={activeFilterCount}
            onReset={handleResetFilters}
          >
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                Property
              </label>
              <select
                value={propertyFilter ?? ''}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  setPropertyFilter(val);
                  if (!val) onClearPropertyFilter?.();
                }}
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
              >
                <option value="">All Properties</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {!isPartner && (
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                  Business Partner
                </label>
                <select
                  value={partnerFilter === null ? 'house' : partnerFilter === 'ALL' ? 'ALL' : String(partnerFilter)}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'ALL') setPartnerFilter('ALL');
                    else if (val === 'house') setPartnerFilter(null);
                    else setPartnerFilter(Number(val));
                  }}
                  className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                >
                  <option value="ALL">All Partners</option>
                  <option value="house">House / Unassigned</option>
                  {partnerOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <span className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-2">
                Status
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['ALL', 'ACTIVE', 'ARCHIVED'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      statusFilter === status
                        ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)] font-semibold'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {status === 'ALL' ? 'All' : status === 'ACTIVE' ? 'Active' : 'Archived'}
                  </button>
                ))}
              </div>
            </div>
          </FilterPopover>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="h-10 px-3 border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
            title="Refresh units"
          >
            <RefreshCw className={`size-3.5 ${isFetching ? 'animate-spin text-[var(--sage-text)]' : 'text-[var(--text-secondary)]'}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {canManageUnits && (
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="h-10 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2 transition-colors shadow-xs cursor-pointer shrink-0"
            >
              <Plus className="size-4" />
              <span>Create Unit</span>
            </button>
          )}
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                <th className="py-3 px-4 sm:px-6">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('name')}
                    className="flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>Unit Name</span>
                    <ArrowUpDown className="size-3 text-[var(--text-muted)]" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('property')}
                    className="flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>Property</span>
                    <ArrowUpDown className="size-3 text-[var(--text-muted)]" />
                  </button>
                </th>
                {!isPartner && <th className="py-3 px-4">Business Partner</th>}
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('capacity')}
                    className="flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>Capacity</span>
                    <ArrowUpDown className="size-3 text-[var(--text-muted)]" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('qty')}
                    className="flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>Qty</span>
                    <ArrowUpDown className="size-3 text-[var(--text-muted)]" />
                  </button>
                </th>
                {!isPartner && <th className="py-3 px-4">Beds24</th>}
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('is_active')}
                    className="flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>Status</span>
                    <ArrowUpDown className="size-3 text-[var(--text-muted)]" />
                  </button>
                </th>
                {canManageUnits && <th className="py-3 px-4 sm:px-6 w-12" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--text-primary)]">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="size-8 rounded-lg bg-[var(--bg-subtle)]" />
                        <div className="w-36 h-3.5 bg-[var(--bg-subtle)] rounded" />
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                    {!isPartner && (
                      <td className="py-4 px-4">
                        <div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" />
                      </td>
                    )}
                    <td className="py-4 px-4">
                      <div className="w-20 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="w-8 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                    {!isPartner && (
                      <td className="py-4 px-4">
                        <div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" />
                      </td>
                    )}
                    <td className="py-4 px-4">
                      <div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" />
                    </td>
                    {canManageUnits && (
                      <td className="py-4 px-4 sm:px-6 text-right">
                        <div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" />
                      </td>
                    )}
                  </tr>
                ))
              ) : processedUnits.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageUnits ? (!isPartner ? 8 : 6) : (!isPartner ? 7 : 5)}
                    className="py-12 px-6 text-center"
                  >
                    <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                      <House className="size-5" />
                    </div>
                    <h4 className="text-sm font-medium text-[var(--text-primary)]">No units found</h4>
                  </td>
                </tr>
              ) : (
                processedUnits.map((unit) => {
                  const isLinkedToBeds24 = unit.beds24_room_id && unit.is_active;

                  return (
                    <tr
                      key={unit.id}
                      onClick={() => setViewingUnit(unit)}
                      className={`cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors ${
                        !unit.is_active ? 'bg-[var(--bg-subtle)]/40 text-[var(--text-muted)]' : ''
                      }`}
                    >
                      {/* Name & Hierarchy */}
                      <td className="py-3.5 px-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] flex items-center justify-center border border-[var(--brand-nav-border)] shrink-0">
                            <House className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--text-primary)] truncate">
                              {unit.name}
                            </div>
                            {unit.parent && (
                              <div className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] mt-0.5">
                                <GitBranch className="size-3 text-[var(--text-muted)]" />
                                <span>Sub-room of {unit.parent.name}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Property */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-[var(--text-secondary)]">
                        {unit.property?.name || `Property #${unit.property_id}`}
                      </td>

                      {/* Business Partner (staff only) */}
                      {!isPartner && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {unit.partner ? (
                            <div>
                              <span className="font-medium text-[var(--text-primary)] block leading-tight">
                                {unit.partner.name}
                              </span>
                              <span className="text-[11px] text-[var(--text-muted)] block">
                                {unit.partner.email}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[var(--text-muted)]">House</span>
                          )}
                        </td>
                      )}

                      {/* Capacity */}
                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                        <div className="flex items-center gap-1.5 text-[var(--text-primary)]">
                          <Users className="size-3.5 text-[var(--text-muted)] shrink-0" />
                          <span>
                            {unit.capacity} guests{' '}
                            <span className="text-[var(--text-muted)] font-normal">
                              ({unit.max_adults ?? 0}A · {unit.max_children ?? 0}C)
                            </span>
                          </span>
                        </div>
                      </td>

                      {/* Quantity */}
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[var(--text-primary)] tabular-nums">
                        {unit.qty}
                      </td>

                      {/* Beds24 Integration Status (Staff only) */}
                      {!isPartner && (
                        <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                          {isLinkedToBeds24 ? (
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--sage-text)]">
                              <span className="size-1.5 rounded-full bg-[var(--sage-text)]" />
                              Room #{unit.beds24_room_id}
                            </span>
                          ) : (
                            <span className="text-[11px] text-[var(--warn-text)]">Unlinked</span>
                          )}
                        </td>
                      )}

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {unit.is_active ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--sage-text)]">
                            <span className="size-1.5 rounded-full bg-[var(--sage-text)]" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                            <span className="size-1.5 rounded-full bg-[var(--border-strong)]" />
                            Archived
                          </span>
                        )}
                      </td>

                      {/* Row Actions */}
                      {canManageUnits && (
                        <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                          <RowActionMenu
                            label={`Actions for ${unit.name}`}
                            items={[
                              {
                                label: 'Edit Unit',
                                icon: <Edit2 className="size-3.5" />,
                                onClick: () => setEditingUnit(unit),
                              },
                              ...(unit.is_active
                                ? [
                                    {
                                      label: 'Archive Unit',
                                      icon: <Archive className="size-3.5" />,
                                      tone: 'warn' as const,
                                      onClick: () => setArchivingUnit(unit),
                                    },
                                  ]
                                : []),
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
      </div>

      {/* Unit Detail Modal */}
      <UnitDetailModal
        isOpen={!!viewingUnit}
        onClose={() => setViewingUnit(null)}
        unit={viewingUnit}
        isPartner={isPartner}
        canManageUnits={canManageUnits}
        onEdit={(unit) => setEditingUnit(unit)}
        onArchive={(unit) => setArchivingUnit(unit)}
      />

      {/* Create Modal */}
      {isCreateModalOpen && (
        <CreateUnitModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={onCreateUnit}
          properties={properties}
          existingUnits={units}
          canManageUsers={canManageUsers}
          isPartner={isPartner}
          initialPropertyId={propertyFilter ?? undefined}
        />
      )}

      {/* Edit Drawer */}
      {editingUnit && (
        <EditUnitDrawer
          key={editingUnit.id}
          isOpen={!!editingUnit}
          onClose={() => setEditingUnit(null)}
          unit={editingUnit}
          onSubmit={onUpdateUnit}
          existingUnits={units}
          canManageUsers={canManageUsers}
          isPartner={isPartner}
        />
      )}

      {/* Archive Unit Confirmation Dialog */}
      {archivingUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] p-6">
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-[var(--warn-wash)] text-[var(--warn-text)] flex items-center justify-center border border-[var(--warn-border)] shrink-0">
                <Archive className="size-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                  Archive Unit
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Archive <strong className="text-[var(--text-primary)]">{archivingUnit.name}</strong>? It will no longer appear in public reservation searches.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setArchivingUnit(null)}
                disabled={isArchiveSubmitting}
                className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleArchiveConfirm}
                disabled={isArchiveSubmitting}
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
              >
                {isArchiveSubmitting ? (
                  <>
                    <div className="size-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    <span>Archiving...</span>
                  </>
                ) : (
                  <>
                    <Archive className="size-3.5" />
                    <span>Archive Unit</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

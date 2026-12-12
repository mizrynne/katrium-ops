import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router';
import {
  House,
  Search,
  X,
  Plus,
  RefreshCw,
  Edit2,
  Archive,
  Building2,
  ArrowUpDown,
} from 'lucide-react';
import type { Unit, StoreUnitRequest, UpdateUnitRequest } from '@/types/unit.types';
import type { Property } from '@/types/property.types';
import { CreateUnitModal } from './CreateUnitModal';
import { EditUnitDrawer } from './EditUnitDrawer';
import { UnitDetailModal } from './components/unit-detail-modal';
import { FilterPopover } from '@/components/ui/filter-popover';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import { TablePaginationFooter } from '@/components/ui/table-pagination-footer';
import { formatNightlyRate, resolveUnitEffectiveRate } from '@/features/properties/rate-utils';

interface UnitListProps {
  units: Unit[];
  properties: Property[];
  allUnitsForParentPicker?: Unit[];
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
  searchTerm?: string;
  onSearchChange?: (value: string) => void;
}

type SortField = 'code' | 'name' | 'property' | 'owner' | 'rate' | 'capacity' | 'is_active';

interface HierarchicalUnitRow {
  unit: Unit;
  depth: number;
  propertyName: string;
  propertyCurrency: string;
  propertyBaseRate?: number | null;
}

export const UnitList: React.FC<UnitListProps> = ({
  units,
  properties,
  allUnitsForParentPicker,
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
  searchTerm: controlledSearch,
  onSearchChange,
}) => {
  const navigate = useNavigate();
  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const searchTerm = controlledSearch !== undefined ? controlledSearch : localSearchTerm;
  const setSearchTerm = (val: string) => {
    if (onSearchChange) onSearchChange(val);
    else setLocalSearchTerm(val);
  };

  const [propertyFilter, setPropertyFilter] = useState<number | null>(initialPropertyFilter);
  const [partnerFilter, setPartnerFilter] = useState<number | null | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ALL' | 'ARCHIVED'>('ACTIVE');
  const [sortField, setSortField] = useState<SortField>('property');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [prevSearchTerm, setPrevSearchTerm] = useState(searchTerm);

  if (prevSearchTerm !== searchTerm) {
    setPrevSearchTerm(searchTerm);
    setPage(1);
  }

  const [createModalState, setCreateModalState] = useState<{
    open: boolean;
    propertyId?: number;
    parentId?: number | null;
  }>({ open: false });
  const [viewingUnit, setViewingUnit] = useState<Unit | null>(null);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [archivingUnit, setArchivingUnit] = useState<Unit | null>(null);
  const [isArchiveSubmitting, setIsArchiveSubmitting] = useState(false);

  const partnerOptions = useMemo(() => {
    const map = new Map<number, { id: number; name: string }>();
    units.forEach((u) => {
      if (u.partner) {
        map.set(u.partner.id, { id: u.partner.id, name: u.partner.name });
      }
    });
    return Array.from(map.values());
  }, [units]);

  const propertiesById = useMemo(() => {
    return new Map<number, Property>(properties.map((p) => [p.id, p]));
  }, [properties]);

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
    setPage(1);
  };

  // Build flat list with parent -> child nesting directly beneath parent row (no grouping header rows)
  const hierarchicalRows = useMemo<HierarchicalUnitRow[]>(() => {
    const filtered = units.filter((unit) => {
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
        const propMeta = propertiesById.get(unit.property_id);
        const propName = propMeta?.name ?? unit.property?.name ?? '';
        const propCode = propMeta?.code ?? unit.property?.code ?? '';
        const matchName = unit.name.toLowerCase().includes(q);
        const matchCode = unit.code ? unit.code.toLowerCase().includes(q) : false;
        const matchOwnerCode = unit.owner_code ? unit.owner_code.toLowerCase().includes(q) : false;
        const matchDisplayCode = unit.display_code ? unit.display_code.toLowerCase().includes(q) : false;
        const matchProperty = propName.toLowerCase().includes(q) || propCode.toLowerCase().includes(q);
        const matchPartner = unit.partner?.name?.toLowerCase().includes(q) ?? false;
        if (!matchName && !matchCode && !matchOwnerCode && !matchDisplayCode && !matchProperty && !matchPartner) {
          return false;
        }
      }

      return true;
    });

    const getPropMeta = (unit: Unit) => {
      const propMeta = propertiesById.get(unit.property_id);
      const embeddedProp = unit.property;
      return {
        propertyName: propMeta?.name || embeddedProp?.name || `Property #${unit.property_id}`,
        propertyCurrency:
          propMeta?.currency ||
          (embeddedProp && 'currency' in embeddedProp ? embeddedProp.currency : undefined) ||
          'PHP',
        propertyBaseRate:
          propMeta?.base_rate ??
          (embeddedProp && 'base_rate' in embeddedProp ? embeddedProp.base_rate : undefined) ??
          null,
      };
    };

    const compareUnits = (a: Unit, b: Unit) => {
      if (sortField !== 'is_active' && a.is_active !== b.is_active) {
        return a.is_active ? -1 : 1;
      }

      let comparison = 0;
      if (sortField === 'code') {
        const codeA = a.display_code || a.code || '';
        const codeB = b.display_code || b.code || '';
        comparison = codeA.localeCompare(codeB);
      } else if (sortField === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === 'property') {
        const propA = getPropMeta(a).propertyName;
        const propB = getPropMeta(b).propertyName;
        comparison = propA.localeCompare(propB);
        if (comparison === 0) {
          comparison = a.name.localeCompare(b.name);
        }
      } else if (sortField === 'owner') {
        const ownerA = a.partner?.name || 'KM';
        const ownerB = b.partner?.name || 'KM';
        comparison = ownerA.localeCompare(ownerB);
        if (comparison === 0) {
          comparison = a.name.localeCompare(b.name);
        }
      } else if (sortField === 'rate') {
        const aRate = resolveUnitEffectiveRate(a, propertiesById.get(a.property_id)) ?? -1;
        const bRate = resolveUnitEffectiveRate(b, propertiesById.get(b.property_id)) ?? -1;
        comparison = aRate - bRate;
      } else if (sortField === 'capacity') {
        comparison = a.capacity - b.capacity;
      } else if (sortField === 'is_active') {
        comparison = (b.is_active ? 1 : 0) - (a.is_active ? 1 : 0);
      }
      return sortAsc ? comparison : -comparison;
    };

    const byId = new Map<number, Unit>(filtered.map((u) => [u.id, u]));
    const childrenMap = new Map<number, Unit[]>();

    for (const u of filtered) {
      if (u.parent_id && byId.has(u.parent_id)) {
        const children = childrenMap.get(u.parent_id) ?? [];
        children.push(u);
        childrenMap.set(u.parent_id, children);
      }
    }

    for (const [, children] of childrenMap) {
      children.sort(compareUnits);
    }

    const roots = filtered
      .filter((u) => !u.parent_id || !byId.has(u.parent_id))
      .sort(compareUnits);

    const rows: HierarchicalUnitRow[] = [];
    const visited = new Set<number>();

    const visit = (u: Unit, depth: number) => {
      if (visited.has(u.id)) return;
      visited.add(u.id);
      const meta = getPropMeta(u);
      rows.push({
        unit: u,
        depth,
        ...meta,
      });
      const children = childrenMap.get(u.id) ?? [];
      for (const child of children) {
        visit(child, depth + 1);
      }
    };

    for (const root of roots) {
      visit(root, 0);
    }

    return rows;
  }, [
    units,
    propertiesById,
    isPartner,
    currentUserId,
    propertyFilter,
    partnerFilter,
    statusFilter,
    searchTerm,
    sortField,
    sortAsc,
  ]);

  const handleArchiveConfirm = async () => {
    if (!archivingUnit) return;
    setIsArchiveSubmitting(true);
    try {
      await onArchiveUnit(archivingUnit.id);
      setArchivingUnit(null);
    } catch {
      setArchivingUnit(null);
    } finally {
      setIsArchiveSubmitting(false);
    }
  };

  const selectedPropertyName = properties.find((p) => p.id === propertyFilter)?.name;
  const activeFilterCount =
    (propertyFilter ? 1 : 0) +
    (partnerFilter !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'ACTIVE' ? 1 : 0);

  const handleResetFilters = () => {
    setPropertyFilter(null);
    onClearPropertyFilter?.();
    setPartnerFilter('ALL');
    setStatusFilter('ACTIVE');
    setPage(1);
  };

  const total = hierarchicalRows.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const currentPage = Math.min(page, lastPage);
  const startIdx = (currentPage - 1) * perPage;
  const paginatedRows = hierarchicalRows.slice(startIdx, startIdx + perPage);
  const fromCount = total === 0 ? 0 : startIdx + 1;
  const toCount = total === 0 ? 0 : Math.min(startIdx + perPage, total);

  // Columns: Code, Unit, Property, (Unit Owner, Nightly Rate if !isPartner), Capacity, Status, (Actions)
  const colCount = 5 + (!isPartner ? 2 : 0) + (canManageUnits ? 1 : 0);
  const parentPickerUnits = allUnitsForParentPicker ?? units;

  const tableColgroup = (
    <colgroup>
      <col style={{ width: '120px' }} />
      <col />
      <col style={{ width: '185px' }} />
      {!isPartner && <col style={{ width: '122px' }} />}
      {!isPartner && <col style={{ width: '116px' }} />}
      <col style={{ width: '96px' }} />
      <col style={{ width: '88px' }} />
      {canManageUnits && <col style={{ width: '48px' }} />}
    </colgroup>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      {propertyFilter && (
        <div className="shrink-0 px-4 py-2.5 bg-[var(--brand-nav-bg)] border border-[var(--brand-nav-border)] rounded-xl flex items-center justify-between text-xs text-[var(--brand-nav-text)]">
          <div className="flex items-center gap-2">
            <Building2 className="size-4 text-[var(--brand)]" />
            <span>
              Property:{' '}
              <strong className="font-semibold">
                {selectedPropertyName || `Property #${propertyFilter}`}
              </strong>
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
      <div className="shrink-0 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.slice(0, 100))}
            placeholder="Search units by name or code (e.g. KM-AZNP-201)..."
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
          <FilterPopover activeCount={activeFilterCount} onReset={handleResetFilters}>
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                Property
              </label>
              <select
                value={propertyFilter ?? ''}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  setPropertyFilter(val);
                  setPage(1);
                  if (!val) onClearPropertyFilter?.();
                }}
                className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
              >
                <option value="">All Properties</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code ? `[${p.code}] ` : ''}{p.name}
                  </option>
                ))}
              </select>
            </div>

            {!isPartner && (
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                  Unit Owner
                </label>
                <select
                  value={
                    partnerFilter === null
                      ? 'house'
                      : partnerFilter === 'ALL'
                      ? 'ALL'
                      : String(partnerFilter)
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'ALL') setPartnerFilter('ALL');
                    else if (val === 'house') setPartnerFilter(null);
                    else setPartnerFilter(Number(val));
                    setPage(1);
                  }}
                  className="w-full h-9 px-2.5 text-xs bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] cursor-pointer"
                >
                  <option value="ALL">All Owners</option>
                  <option value="house">KM</option>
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
                {(['ACTIVE', 'ALL', 'ARCHIVED'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      setStatusFilter(status);
                      setPage(1);
                    }}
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
            <RefreshCw
              className={`size-3.5 ${
                isFetching ? 'animate-spin text-[var(--sage-text)]' : 'text-[var(--text-secondary)]'
              }`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {canManageUnits && (
            <button
              type="button"
              onClick={() =>
                setCreateModalState({
                  open: true,
                  propertyId: propertyFilter ?? undefined,
                  parentId: null,
                })
              }
              className="h-10 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2 transition-colors shadow-xs cursor-pointer shrink-0"
            >
              <Plus className="size-4" />
              <span>Add Unit</span>
            </button>
          )}
        </div>
      </div>

      {/* Directory Table */}
      <StickyHeaderTable
        tableKey="units-table"
        wrapperClassName="flex-1 min-h-[340px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter"
        bodyContainerClassName="min-h-[220px]"
        tableClassName={isPartner ? 'min-w-[620px]' : 'min-w-[840px]'}
        colgroup={tableColgroup}
        header={
          <tr className="text-xs font-semibold">
            <th className="py-3 px-4 sm:px-5 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleToggleSort('code')}
                className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Code</span>
                <ArrowUpDown className="size-3 opacity-65 shrink-0" />
              </button>
            </th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleToggleSort('name')}
                className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Unit</span>
                <ArrowUpDown className="size-3 opacity-65 shrink-0" />
              </button>
            </th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleToggleSort('property')}
                className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Property</span>
                <ArrowUpDown className="size-3 opacity-65 shrink-0" />
              </button>
            </th>
            {!isPartner && (
              <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleToggleSort('owner')}
                  className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                >
                  <span>Unit Owner</span>
                  <ArrowUpDown className="size-3 opacity-65 shrink-0" />
                </button>
              </th>
            )}
            {!isPartner && (
              <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleToggleSort('rate')}
                  className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                >
                  <span>Nightly Rate</span>
                  <ArrowUpDown className="size-3 opacity-65 shrink-0" />
                </button>
              </th>
            )}
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleToggleSort('capacity')}
                className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Capacity</span>
                <ArrowUpDown className="size-3 opacity-65 shrink-0" />
              </button>
            </th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleToggleSort('is_active')}
                className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Status</span>
                <ArrowUpDown className="size-3 opacity-65 shrink-0" />
              </button>
            </th>
            {canManageUnits && <th className="py-3 px-3 sm:px-4" />}
          </tr>
        }
        body={
          isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="animate-pulse">
                <td className="py-4 px-4 sm:px-5">
                  <div className="w-20 h-3.5 bg-[var(--bg-subtle)] rounded" />
                </td>
                <td className="py-4 px-3 sm:px-4">
                  <div className="w-40 h-3.5 bg-[var(--bg-subtle)] rounded" />
                </td>
                <td className="py-4 px-3 sm:px-4">
                  <div className="w-32 h-4 bg-[var(--bg-subtle)] rounded" />
                </td>
                {!isPartner && (
                  <td className="py-4 px-3 sm:px-4">
                    <div className="w-24 h-4 bg-[var(--bg-subtle)] rounded" />
                  </td>
                )}
                {!isPartner && (
                  <td className="py-4 px-3 sm:px-4">
                    <div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" />
                  </td>
                )}
                <td className="py-4 px-3 sm:px-4">
                  <div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" />
                </td>
                <td className="py-4 px-3 sm:px-4">
                  <div className="w-14 h-4 bg-[var(--bg-subtle)] rounded" />
                </td>
                {canManageUnits && (
                  <td className="py-4 px-3 sm:px-4 text-right">
                    <div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" />
                  </td>
                )}
              </tr>
            ))
          ) : hierarchicalRows.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="py-16 px-6 text-center">
                <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                  <House className="size-5" />
                </div>
                <h4 className="text-sm font-medium text-[var(--text-primary)]">No units found</h4>
              </td>
            </tr>
          ) : (
            paginatedRows.map(({ unit, depth, propertyName, propertyCurrency, propertyBaseRate }) => {
              const isChild = depth > 0;
              const effectiveRate = !isPartner
                ? resolveUnitEffectiveRate(unit, { base_rate: propertyBaseRate })
                : null;

              return (
                <tr
                  key={unit.id}
                  onClick={() => setViewingUnit(unit)}
                  className={`cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors ${
                    !unit.is_active
                      ? 'bg-[var(--bg-subtle)]/40 text-[var(--text-muted)]'
                      : isChild
                      ? 'bg-[var(--bg-subtle)]/20'
                      : ''
                  }`}
                >
                  {/* Code Column (hidden for sub-units) */}
                  <td className="py-3.5 px-4 sm:px-5 whitespace-nowrap">
                    {!isChild && (
                      <span className="font-mono text-xs font-semibold text-[var(--brand)]">
                        {unit.display_code || unit.code || '—'}
                      </span>
                    )}
                  </td>

                  {/* Unit Name (indented beneath parent when child) */}
                  <td className="py-3.5 px-3 sm:px-4">
                    <div
                      className="min-w-0"
                      style={{ paddingLeft: `${depth * 24}px` }}
                    >
                      <div
                        className={`flex items-center gap-2 ${
                          isChild ? 'border-l-2 border-[var(--sage-border)] pl-3' : ''
                        }`}
                      >
                        <span className="font-medium text-[var(--text-primary)] truncate">
                          {unit.name}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Property Column */}
                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/units/properties/${unit.property_id}`);
                      }}
                      className="font-medium text-[var(--text-primary)] text-left hover:underline cursor-pointer truncate max-w-full block"
                    >
                      {propertyName}
                    </button>
                  </td>

                  {/* Unit Owner (staff only) */}
                  {!isPartner && (
                    <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap truncate">
                      {unit.partner ? (
                        <span className="font-medium text-[var(--text-primary)]">
                          {unit.partner.name}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">KM</span>
                      )}
                    </td>
                  )}

                  {/* Nightly Rate (staff only) */}
                  {!isPartner && (
                    <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap tabular-nums">
                      <span className="font-medium text-[var(--text-primary)]">
                        {formatNightlyRate(effectiveRate, propertyCurrency)}
                      </span>
                    </td>
                  )}

                  {/* Capacity */}
                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap tabular-nums text-[var(--text-primary)]">
                    {unit.capacity} {unit.capacity === 1 ? 'guest' : 'guests'}
                  </td>

                  {/* Status */}
                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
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
                    <td className="py-3.5 px-3 sm:px-4 text-right whitespace-nowrap">
                      <RowActionMenu
                        label={`Actions for ${unit.name}`}
                        items={[
                          ...(!unit.parent_id && unit.is_active
                            ? [
                                {
                                  label: 'Add Sub-unit',
                                  icon: <Plus className="size-3.5" />,
                                  onClick: () =>
                                    setCreateModalState({
                                      open: true,
                                      propertyId: unit.property_id,
                                      parentId: unit.id,
                                    }),
                                },
                              ]
                            : []),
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
          )
        }
        footer={
          <TablePaginationFooter
            from={fromCount}
            to={toCount}
            total={total}
            currentPage={currentPage}
            lastPage={lastPage}
            perPage={perPage}
            onPageChange={setPage}
            onPerPageChange={(nextPerPage) => {
              setPerPage(nextPerPage);
              setPage(1);
            }}
          />
        }
      />

      {/* Unit Detail Modal */}
      <UnitDetailModal
        isOpen={!!viewingUnit}
        onClose={() => setViewingUnit(null)}
        unit={viewingUnit}
        isPartner={isPartner}
        canManageUnits={canManageUnits}
        onEdit={(unit) => setEditingUnit(unit)}
        onArchive={(unit) => setArchivingUnit(unit)}
        parentPropertyBaseRate={
          viewingUnit ? propertiesById.get(viewingUnit.property_id)?.base_rate : undefined
        }
        parentPropertyCurrency={
          viewingUnit ? propertiesById.get(viewingUnit.property_id)?.currency : undefined
        }
      />

      {/* Create Modal */}
      {createModalState.open && (
        <CreateUnitModal
          isOpen={createModalState.open}
          onClose={() => setCreateModalState({ open: false })}
          onSubmit={onCreateUnit}
          properties={properties}
          existingUnits={parentPickerUnits}
          canManageUsers={canManageUsers}
          isPartner={isPartner}
          initialPropertyId={createModalState.propertyId ?? propertyFilter ?? undefined}
          initialParentId={createModalState.parentId ?? null}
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
          existingUnits={parentPickerUnits}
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
                  Archive{' '}
                  <strong className="text-[var(--text-primary)]">
                    {archivingUnit.display_code
                      ? `${archivingUnit.display_code} · ${archivingUnit.name}`
                      : archivingUnit.name}
                  </strong>
                  ? It will no longer appear in public reservation searches.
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

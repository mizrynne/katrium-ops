import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router';
import {
  Building2,
  Search,
  X,
  Plus,
  RefreshCw,
  Edit2,
  Archive,
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
} from 'lucide-react';
import type { Property, StorePropertyRequest, UpdatePropertyRequest } from '@/types/property.types';
import { CreatePropertyModal } from './CreatePropertyModal';
import { EditPropertyDrawer } from './EditPropertyDrawer';
import { FilterPopover } from '@/components/ui/filter-popover';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import { TablePaginationFooter } from '@/components/ui/table-pagination-footer';
import { formatNightlyRate } from './rate-utils';

interface PropertyListProps {
  properties: Property[];
  isLoading: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  canManageProperty: boolean;
  isPartner: boolean;
  onCreateProperty: (data: StorePropertyRequest) => Promise<void>;
  onUpdateProperty: (id: number, data: UpdatePropertyRequest) => Promise<void>;
  onArchiveProperty: (id: number) => Promise<void>;
  onNavigateToUnitsForProperty: (propertyId: number, propertyName: string) => void;
  archiveConflict: { propertyId: number; propertyName: string; message: string } | null;
  onClearArchiveConflict: () => void;
  searchTerm?: string;
  onSearchChange?: (value: string) => void;
}

type SortField = 'code' | 'name' | 'city' | 'units_count' | 'base_rate' | 'is_active';

export const PropertyList: React.FC<PropertyListProps> = ({
  properties,
  isLoading,
  isFetching,
  onRefresh,
  canManageProperty,
  isPartner,
  onCreateProperty,
  onUpdateProperty,
  onArchiveProperty,
  onNavigateToUnitsForProperty,
  archiveConflict,
  onClearArchiveConflict,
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

  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ALL' | 'ARCHIVED'>('ACTIVE');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [prevSearchTerm, setPrevSearchTerm] = useState(searchTerm);

  if (prevSearchTerm !== searchTerm) {
    setPrevSearchTerm(searchTerm);
    setPage(1);
  }

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [archivingProperty, setArchivingProperty] = useState<Property | null>(null);
  const [isArchiveSubmitting, setIsArchiveSubmitting] = useState(false);

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
    setPage(1);
  };

  const processedProperties = useMemo(() => {
    const list = properties.filter((prop) => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchName = prop.name.toLowerCase().includes(q);
        const matchCode = prop.code ? prop.code.toLowerCase().includes(q) : false;
        const matchCity = prop.city ? prop.city.toLowerCase().includes(q) : false;
        const matchAddress = prop.address ? prop.address.toLowerCase().includes(q) : false;
        if (!matchName && !matchCode && !matchCity && !matchAddress) return false;
      }
      if (statusFilter === 'ACTIVE') return prop.is_active;
      if (statusFilter === 'ARCHIVED') return !prop.is_active;
      return true;
    });

    list.sort((a, b) => {
      if (sortField !== 'is_active' && a.is_active !== b.is_active) {
        return a.is_active ? -1 : 1;
      }

      let comparison = 0;
      if (sortField === 'code') {
        comparison = (a.code || '').localeCompare(b.code || '');
      } else if (sortField === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === 'city') {
        comparison = (a.city || '').localeCompare(b.city || '');
      } else if (sortField === 'units_count') {
        comparison = (a.units_count ?? 0) - (b.units_count ?? 0);
      } else if (sortField === 'base_rate') {
        comparison = (a.base_rate ?? -1) - (b.base_rate ?? -1);
      } else if (sortField === 'is_active') {
        comparison = (b.is_active ? 1 : 0) - (a.is_active ? 1 : 0);
      }
      return sortAsc ? comparison : -comparison;
    });

    return list;
  }, [properties, searchTerm, statusFilter, sortField, sortAsc]);

  const handleArchiveConfirm = async () => {
    if (!archivingProperty) return;
    setIsArchiveSubmitting(true);
    try {
      await onArchiveProperty(archivingProperty.id);
      setArchivingProperty(null);
    } catch {
      setArchivingProperty(null);
    } finally {
      setIsArchiveSubmitting(false);
    }
  };

  const total = processedProperties.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const currentPage = Math.min(page, lastPage);
  const startIdx = (currentPage - 1) * perPage;
  const paginatedProperties = processedProperties.slice(startIdx, startIdx + perPage);
  const fromCount = total === 0 ? 0 : startIdx + 1;
  const toCount = total === 0 ? 0 : Math.min(startIdx + perPage, total);

  const colCount = 5 + (!isPartner ? 1 : 0) + (canManageProperty ? 1 : 0);

  const tableColgroup = (
    <colgroup>
      <col style={{ width: '108px' }} />
      <col />
      <col style={{ width: '195px' }} />
      <col style={{ width: '100px' }} />
      {!isPartner && <col style={{ width: '112px' }} />}
      <col style={{ width: '96px' }} />
      {canManageProperty && <col style={{ width: '48px' }} />}
    </colgroup>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      {archiveConflict && (
        <div className="shrink-0 p-4 bg-[var(--warn-wash)] border border-[var(--warn-border)] rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--warn-text)]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span>{archiveConflict.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => {
                onNavigateToUnitsForProperty(archiveConflict.propertyId, archiveConflict.propertyName);
                onClearArchiveConflict();
              }}
              className="px-3 py-1.5 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>View Active Units</span>
              <ArrowRight className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={onClearArchiveConflict}
              className="p-1 text-[var(--warn-text)] hover:text-[var(--text-primary)] rounded hover:bg-[var(--bg-hover)] cursor-pointer"
              title="Dismiss"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.slice(0, 100))}
            placeholder="Search properties by name or code..."
            maxLength={100}
            className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors placeholder:text-[var(--text-muted)] text-[var(--text-primary)]"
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

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <FilterPopover
            activeCount={statusFilter !== 'ACTIVE' ? 1 : 0}
            onReset={() => {
              setStatusFilter('ACTIVE');
              setPage(1);
            }}
          >
            <div>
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
            className="h-10 px-3 border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`size-3.5 ${isFetching ? 'animate-spin text-[var(--sage-text)]' : 'text-[var(--text-secondary)]'}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {canManageProperty && (
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="h-10 px-4 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="size-4" />
              <span>Add Property</span>
            </button>
          )}
        </div>
      </div>

      <StickyHeaderTable
        tableKey="properties-table"
        wrapperClassName="flex-1 min-h-[340px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col animate-table-enter"
        bodyContainerClassName="min-h-[220px]"
        tableClassName={isPartner ? 'min-w-[580px]' : 'min-w-[700px]'}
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
                <span>Property</span>
                <ArrowUpDown className="size-3 opacity-65 shrink-0" />
              </button>
            </th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleToggleSort('city')}
                className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Location</span>
                <ArrowUpDown className="size-3 opacity-65 shrink-0" />
              </button>
            </th>
            <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleToggleSort('units_count')}
                className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Units</span>
                <ArrowUpDown className="size-3 opacity-65 shrink-0" />
              </button>
            </th>
            {!isPartner && (
              <th className="py-3 px-3 sm:px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleToggleSort('base_rate')}
                  className="flex items-center gap-1 font-semibold text-inherit hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <span>Base Rate</span>
                  <ArrowUpDown className="size-3 opacity-65 shrink-0" />
                </button>
              </th>
            )}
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
            {canManageProperty && <th className="py-3 px-3 sm:px-4" />}
          </tr>
        }
        body={
          isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <tr key={i} className="animate-pulse">
                <td className="py-4 px-4 sm:px-5">
                  <div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" />
                </td>
                <td className="py-4 px-3 sm:px-4">
                  <div className="w-36 h-4 bg-[var(--bg-subtle)] rounded" />
                </td>
                <td className="py-4 px-3 sm:px-4"><div className="w-28 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                <td className="py-4 px-3 sm:px-4"><div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                {!isPartner && (
                  <td className="py-4 px-3 sm:px-4"><div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                )}
                <td className="py-4 px-3 sm:px-4"><div className="w-16 h-5 bg-[var(--bg-subtle)] rounded-md" /></td>
                {canManageProperty && <td className="py-4 px-3 sm:px-4 text-right"><div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" /></td>}
              </tr>
            ))
          ) : processedProperties.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="py-16 px-6 text-center">
                <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                  <Building2 className="size-5" />
                </div>
                <h4 className="text-sm font-medium text-[var(--text-primary)]">No properties found</h4>
              </td>
            </tr>
          ) : (
            paginatedProperties.map((prop) => {
              const locationText =
                [prop.city, prop.state].filter(Boolean).join(', ') || prop.country || '—';

              return (
                <tr
                  key={prop.id}
                  onClick={() => navigate(`/units/properties/${prop.id}`)}
                  className={`cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors ${
                    !prop.is_active ? 'text-[var(--text-muted)]' : ''
                  }`}
                >
                  <td className="py-3.5 px-4 sm:px-5 whitespace-nowrap">
                    <span className="font-mono text-xs font-semibold text-[var(--brand)]">
                      {prop.code || '—'}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 sm:px-4">
                    <span className="font-medium text-[var(--text-primary)] block truncate">
                      {prop.name}
                    </span>
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap truncate text-[var(--text-secondary)]">
                    {locationText}
                  </td>

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigateToUnitsForProperty(prop.id, prop.name);
                      }}
                      className="text-xs font-medium text-[var(--brand)] hover:text-[var(--sage-text)] hover:underline transition-colors cursor-pointer tabular-nums"
                    >
                      {prop.units_count ?? 0} unit{(prop.units_count ?? 0) !== 1 ? 's' : ''}
                    </button>
                  </td>

                  {!isPartner && (
                    <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap font-medium text-[var(--text-primary)] tabular-nums">
                      {formatNightlyRate(prop.base_rate, prop.currency)}
                    </td>
                  )}

                  <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                    {prop.is_active ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--sage-text)] font-medium">
                        <span className="size-1.5 rounded-full bg-[var(--sage-text)]" />
                        <span>Active</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <span className="size-1.5 rounded-full bg-[var(--border-strong)]" />
                        <span>Archived</span>
                      </span>
                    )}
                  </td>

                  {canManageProperty && (
                    <td className="py-3.5 px-3 sm:px-4 text-right whitespace-nowrap">
                      <RowActionMenu
                        label={`Actions for ${prop.name}`}
                        items={[
                          {
                            label: 'Edit Property',
                            icon: <Edit2 className="size-3.5" />,
                            onClick: () => setEditingProperty(prop),
                          },
                          ...(prop.is_active
                            ? [
                                {
                                  label: 'Archive Property',
                                  icon: <Archive className="size-3.5" />,
                                  tone: 'warn' as const,
                                  onClick: () => setArchivingProperty(prop),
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

      {isCreateModalOpen && (
        <CreatePropertyModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={onCreateProperty}
          isPartner={isPartner}
        />
      )}

      {editingProperty && (
        <EditPropertyDrawer
          key={editingProperty.id}
          isOpen={!!editingProperty}
          onClose={() => setEditingProperty(null)}
          property={editingProperty}
          onSubmit={onUpdateProperty}
          isPartner={isPartner}
        />
      )}

      {archivingProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] p-6">
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-[var(--warn-wash)] text-[var(--warn-text)] flex items-center justify-center border border-[var(--warn-border)] shrink-0">
                <Archive className="size-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                  Archive Property
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Archive <strong className="text-[var(--text-primary)]">{archivingProperty.name}</strong> and mark it inactive?
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setArchivingProperty(null)}
                disabled={isArchiveSubmitting}
                className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleArchiveConfirm}
                disabled={isArchiveSubmitting}
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Archive className="size-3.5" />
                <span>{isArchiveSubmitting ? 'Archiving...' : 'Archive'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

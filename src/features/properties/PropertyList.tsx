import React, { useState, useMemo } from 'react';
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
  MapPin,
  CheckCircle2,
  ArrowUpDown,
} from 'lucide-react';
import type { Property, StorePropertyRequest, UpdatePropertyRequest } from '@/types/property.types';
import { CreatePropertyModal } from './CreatePropertyModal';
import { EditPropertyDrawer } from './EditPropertyDrawer';
import { PropertyDetailModal } from './components/property-detail-modal';
import { FilterPopover } from '@/components/ui/filter-popover';
import { RowActionMenu } from '@/components/ui/row-action-menu';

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
}

type SortField = 'name' | 'city' | 'units_count' | 'is_active';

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
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'ARCHIVED'>('ALL');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [viewingProperty, setViewingProperty] = useState<Property | null>(null);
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
  };

  const processedProperties = useMemo(() => {
    const list = properties.filter((prop) => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchName = prop.name.toLowerCase().includes(q);
        const matchCity = prop.city ? prop.city.toLowerCase().includes(q) : false;
        const matchAddress = prop.address ? prop.address.toLowerCase().includes(q) : false;
        if (!matchName && !matchCity && !matchAddress) return false;
      }
      if (statusFilter === 'ACTIVE') return prop.is_active;
      if (statusFilter === 'ARCHIVED') return !prop.is_active;
      return true;
    });

    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === 'city') {
        comparison = (a.city || '').localeCompare(b.city || '');
      } else if (sortField === 'units_count') {
        comparison = (a.units_count ?? 0) - (b.units_count ?? 0);
      } else if (sortField === 'is_active') {
        comparison = (a.is_active ? 1 : 0) - (b.is_active ? 1 : 0);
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
      // 409 conflict handled by parent
    } finally {
      setIsArchiveSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {archiveConflict && (
        <div className="p-4 bg-[var(--warn-wash)] border border-[var(--warn-border)] rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--warn-text)]">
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

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.slice(0, 100))}
            placeholder="Search properties..."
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
            activeCount={statusFilter !== 'ALL' ? 1 : 0}
            onReset={() => setStatusFilter('ALL')}
          >
            <div>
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

      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <th className="py-3 px-4 sm:px-6">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('name')}
                    className="flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>Property</span>
                    <ArrowUpDown className="size-3 text-[var(--text-muted)]" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('city')}
                    className="flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>Location</span>
                    <ArrowUpDown className="size-3 text-[var(--text-muted)]" />
                  </button>
                </th>
                <th className="py-3 px-4">Currency</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('units_count')}
                    className="flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>Units</span>
                    <ArrowUpDown className="size-3 text-[var(--text-muted)]" />
                  </button>
                </th>
                <th className="py-3 px-4">Hours</th>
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
                {canManageProperty && <th className="py-3 px-4 sm:px-6 w-12" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--text-primary)]">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="size-8 rounded-lg bg-[var(--bg-subtle)]" />
                        <div className="space-y-1.5">
                          <div className="w-32 h-3.5 bg-[var(--bg-subtle)] rounded" />
                          <div className="w-24 h-3 bg-[var(--bg-hover)] rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4"><div className="w-20 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                    <td className="py-4 px-4"><div className="w-12 h-4 bg-[var(--bg-hover)] rounded" /></td>
                    <td className="py-4 px-4"><div className="w-16 h-4 bg-[var(--bg-subtle)] rounded" /></td>
                    <td className="py-4 px-4"><div className="w-24 h-4 bg-[var(--bg-hover)] rounded" /></td>
                    {!isPartner && <td className="py-4 px-4"><div className="w-16 h-4 bg-[var(--bg-hover)] rounded" /></td>}
                    <td className="py-4 px-4"><div className="w-16 h-5 bg-[var(--bg-subtle)] rounded-md" /></td>
                    {canManageProperty && <td className="py-4 px-4 sm:px-6 text-right"><div className="size-7 bg-[var(--bg-subtle)] rounded-lg ml-auto" /></td>}
                  </tr>
                ))
              ) : processedProperties.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageProperty ? (!isPartner ? 8 : 7) : (!isPartner ? 7 : 6)}
                    className="py-12 px-6 text-center"
                  >
                    <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                      <Building2 className="size-5" />
                    </div>
                    <h4 className="text-sm font-medium text-[var(--text-primary)]">No properties found</h4>
                  </td>
                </tr>
              ) : (
                processedProperties.map((prop) => (
                  <tr
                    key={prop.id}
                    onClick={() => setViewingProperty(prop)}
                    className={`cursor-pointer hover:bg-[var(--bg-hover)]/60 transition-colors ${
                      !prop.is_active ? 'text-[var(--text-muted)]' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="size-8 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center shrink-0">
                          <Building2 className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="font-medium text-[var(--text-primary)] block truncate">
                            {prop.name}
                          </span>
                          <span className="text-[11px] text-[var(--text-secondary)] block truncate">
                            {prop.address || '—'}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <MapPin className="size-3.5 text-[var(--text-muted)] shrink-0" />
                        <span>
                          {prop.city ? `${prop.city}, ${prop.country}` : prop.country}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-xs text-[var(--text-secondary)]">
                      {prop.currency || 'PHP'}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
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

                    <td className="py-3.5 px-4 whitespace-nowrap text-[var(--text-secondary)] tabular-nums">
                      {prop.check_in_time || '14:00'} – {prop.check_out_time || '12:00'}
                    </td>

                    {!isPartner && (
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {prop.beds24_id ? (
                          <span className="font-mono text-xs text-[var(--sage-text)] tabular-nums">
                            #{prop.beds24_id}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)] text-xs">Unlinked</span>
                        )}
                      </td>
                    )}

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {prop.is_active ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--sage-text)] font-medium">
                          <CheckCircle2 className="size-3.5" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                          <Archive className="size-3.5 text-[var(--text-muted)]" />
                          <span>Archived</span>
                        </span>
                      )}
                    </td>

                    {canManageProperty && (
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PropertyDetailModal
        isOpen={!!viewingProperty}
        onClose={() => setViewingProperty(null)}
        property={viewingProperty}
        isPartner={isPartner}
        canManageProperty={canManageProperty}
        onEdit={(prop) => setEditingProperty(prop)}
        onArchive={(prop) => setArchivingProperty(prop)}
        onViewUnits={onNavigateToUnitsForProperty}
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

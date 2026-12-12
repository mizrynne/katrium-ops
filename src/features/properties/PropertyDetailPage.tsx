import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Clock,
  Edit2,
  Archive,
  CheckCircle2,
  Globe,
  House,
  Plus,
  Search,
  X,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';
import {
  fetchProperties,
  updateProperty,
  archiveProperty,
} from '@/features/properties/api';
import {
  listUnits,
  createUnit,
  updateUnit,
  archiveUnit,
} from '@/features/units/api';
import type { Property, UpdatePropertyRequest } from '@/types/property.types';
import type { Unit, StoreUnitRequest, UpdateUnitRequest } from '@/types/unit.types';
import { EditPropertyDrawer } from './EditPropertyDrawer';
import { CreateUnitModal } from '@/features/units/CreateUnitModal';
import { EditUnitDrawer } from '@/features/units/EditUnitDrawer';
import { UnitDetailModal } from '@/features/units/components/unit-detail-modal';
import { RowActionMenu } from '@/components/ui/row-action-menu';
import { StickyHeaderTable } from '@/components/ui/sticky-header-table';
import { TablePaginationFooter } from '@/components/ui/table-pagination-footer';
import { formatNightlyRate, resolveUnitEffectiveRate } from './rate-utils';

interface PropertyDetailPageProps {
  propertyId: number;
}

interface HierarchicalUnitRow {
  unit: Unit;
  depth: number;
  parentName?: string;
}

function buildHierarchicalUnits(units: Unit[]): HierarchicalUnitRow[] {
  const byId = new Map<number, Unit>(units.map((u) => [u.id, u]));
  const childrenMap = new Map<number, Unit[]>();

  for (const unit of units) {
    if (unit.parent_id && byId.has(unit.parent_id)) {
      const list = childrenMap.get(unit.parent_id) ?? [];
      list.push(unit);
      childrenMap.set(unit.parent_id, list);
    }
  }

  for (const [, children] of childrenMap) {
    children.sort((a, b) => {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }

  const roots = units
    .filter((u) => !u.parent_id || !byId.has(u.parent_id))
    .sort((a, b) => {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  const rows: HierarchicalUnitRow[] = [];
  const visited = new Set<number>();

  const visit = (unit: Unit, depth: number) => {
    if (visited.has(unit.id)) return;
    visited.add(unit.id);
    const parentUnit = unit.parent_id ? byId.get(unit.parent_id) : undefined;
    rows.push({
      unit,
      depth,
      parentName: parentUnit?.name ?? unit.parent?.name,
    });
    const children = childrenMap.get(unit.id) ?? [];
    for (const child of children) {
      visit(child, depth + 1);
    }
  };

  for (const root of roots) {
    visit(root, 0);
  }

  return rows;
}

export const PropertyDetailPage: React.FC<PropertyDetailPageProps> = ({ propertyId }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const isSuperadmin = currentUser?.roles.includes('Superadmin') ?? false;
  const isPartner = currentUser?.roles.includes('Partner') ?? false;
  const canManageProperty = isSuperadmin || (currentUser?.permissions.includes('manage:property') ?? false);
  const canManageUnits = isSuperadmin || (currentUser?.permissions.includes('manage:units') ?? false);
  const canManageUsers = isSuperadmin || (currentUser?.permissions.includes('manage:users') ?? false);

  const [unitSearch, setUnitSearch] = useState('');
  const [unitPage, setUnitPage] = useState(1);
  const [unitPerPage, setUnitPerPage] = useState(15);
  const [isEditingProperty, setIsEditingProperty] = useState(false);
  const [isArchivingProperty, setIsArchivingProperty] = useState(false);
  const [isArchivePropSubmitting, setIsArchivePropSubmitting] = useState(false);

  const [createModalState, setCreateModalState] = useState<{
    open: boolean;
    parentId?: number | null;
  }>({ open: false });
  const [viewingUnit, setViewingUnit] = useState<Unit | null>(null);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [archivingUnit, setArchivingUnit] = useState<Unit | null>(null);
  const [isArchiveUnitSubmitting, setIsArchiveUnitSubmitting] = useState(false);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const showNotification = (type: 'success' | 'error' | 'warning', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 5500);
  };

  const { data: propertiesData, isLoading: isPropertiesLoading } = useQuery({
    queryKey: ['properties'],
    queryFn: () => fetchProperties({ per_page: 100 }),
  });

  const { data: unitsData, isLoading: isUnitsLoading } = useQuery({
    queryKey: ['units'],
    queryFn: () => listUnits({ per_page: 100 }),
  });

  const currentUserId = currentUser?.id;

  const propertiesList: Property[] = useMemo(
    () => propertiesData?.data ?? [],
    [propertiesData?.data]
  );
  const allUnitsList: Unit[] = useMemo(
    () => (unitsData?.data ?? []) as unknown as Unit[],
    [unitsData?.data]
  );

  const property = useMemo(
    () => propertiesList.find((p) => p.id === propertyId) ?? null,
    [propertiesList, propertyId]
  );

  const propertyUnits = useMemo(() => {
    return allUnitsList.filter((u) => {
      if (u.property_id !== propertyId) return false;
      if (isPartner && currentUserId && u.partner_id !== currentUserId) return false;
      return true;
    });
  }, [allUnitsList, propertyId, isPartner, currentUserId]);

  const filteredHierarchicalUnits = useMemo(() => {
    const q = unitSearch.toLowerCase();
    const filtered = q
      ? propertyUnits.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            (u.code ? u.code.toLowerCase().includes(q) : false) ||
            (u.owner_code ? u.owner_code.toLowerCase().includes(q) : false) ||
            (u.display_code ? u.display_code.toLowerCase().includes(q) : false) ||
            (u.partner?.name?.toLowerCase().includes(q) ?? false)
        )
      : propertyUnits;

    return buildHierarchicalUnits(filtered);
  }, [propertyUnits, unitSearch]);

  const updatePropertyMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdatePropertyRequest }) =>
      updateProperty(id, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({ queryKey: ['units'] });
      showNotification('success', `Property "${res.data.name}" updated.`);
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
      const msg = axiosErr.response?.data?.message || 'Failed to update property.';
      showNotification(axiosErr.response?.status === 409 ? 'warning' : 'error', msg);
    },
  });

  const archivePropertyMutation = useMutation({
    mutationFn: (id: number) => archiveProperty(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({ queryKey: ['units'] });
      showNotification('success', `Property "${property?.name || 'Property'}" archived.`);
      setIsArchivingProperty(false);
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
      const msg =
        axiosErr.response?.data?.message ||
        'Property still has active units. Deactivate or reassign them first.';
      showNotification(axiosErr.response?.status === 409 ? 'warning' : 'error', msg);
      setIsArchivingProperty(false);
    },
  });

  const createUnitMutation = useMutation({
    mutationFn: (payload: StoreUnitRequest) =>
      createUnit(payload as unknown as Parameters<typeof createUnit>[0]),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['units'] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      const codeLabel = res.data.display_code
        ? ` (${res.data.display_code})`
        : res.data.code
        ? ` (${res.data.code})`
        : '';
      showNotification('success', `Unit "${res.data.name}" created${codeLabel}.`);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showNotification('error', msg || 'Failed to create unit.');
    },
  });

  const updateUnitMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateUnitRequest }) =>
      updateUnit(id, payload as unknown as Parameters<typeof updateUnit>[1]),
    onSuccess: (res) => {
      queryClient.setQueriesData<{ data?: Unit[] }>({ queryKey: ['units'] }, (old) => {
        if (!old?.data) return old;
        return {
          ...old,
          data: old.data.map((u) => (u.id === res.data.id ? res.data : u)),
        };
      });
      queryClient.invalidateQueries({ queryKey: ['units'] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      showNotification('success', `Unit "${res.data.name}" updated.`);
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
      const msg = axiosErr.response?.data?.message || 'Failed to update unit.';
      showNotification(axiosErr.response?.status === 409 ? 'warning' : 'error', msg);
    },
  });

  const archiveUnitMutation = useMutation({
    mutationFn: (id: number) => archiveUnit(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['units'] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      showNotification('success', `Unit "${res.data.name}" archived.`);
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
      const msg = axiosErr.response?.data?.message || 'Failed to archive unit.';
      showNotification(axiosErr.response?.status === 409 ? 'warning' : 'error', msg);
    },
  });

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

  const activeUnitsCount = propertyUnits.filter((u) => u.is_active).length;

  const handleBack = () => {
    navigate('/units');
  };

  if (isPropertiesLoading) {
    return (
      <div className="space-y-6 pb-8 animate-pulse">
        <div className="h-9 w-48 bg-[var(--bg-subtle)] rounded-lg" />
        <div className="h-56 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl" />
        <div className="h-64 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="space-y-6 pb-8">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Properties</span>
        </button>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-12 text-center">
          <div className="size-12 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
            <Building2 className="size-6" />
          </div>
          <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            Property not found
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1.5">
            The requested property could not be found or is no longer available.
          </p>
        </div>
      </div>
    );
  }

  const locationLine = [property.city, property.state, property.country].filter(Boolean).join(', ');
  const unitColCount = 4 + (!isPartner ? 2 : 0) + (canManageUnits ? 1 : 0);
  const unitTotal = filteredHierarchicalUnits.length;
  const unitLastPage = Math.max(1, Math.ceil(unitTotal / unitPerPage));
  const unitCurrentPage = Math.min(unitPage, unitLastPage);
  const unitStartIdx = (unitCurrentPage - 1) * unitPerPage;
  const paginatedHierarchicalUnits = filteredHierarchicalUnits.slice(
    unitStartIdx,
    unitStartIdx + unitPerPage
  );
  const unitFrom = unitTotal === 0 ? 0 : unitStartIdx + 1;
  const unitTo = unitTotal === 0 ? 0 : Math.min(unitStartIdx + unitPerPage, unitTotal);

  return (
    <div className="space-y-6 pb-8">
      {notification && (
        <div
          className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
            notification.type === 'success'
              ? 'bg-[var(--sage-wash)] border-[var(--sage-border)] text-[var(--sage-text)]'
              : notification.type === 'warning'
              ? 'bg-[var(--warn-wash)] border-[var(--warn-border)] text-[var(--warn-text)]'
              : 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {notification.type === 'success' && (
              <CheckCircle2 className="size-4 text-[var(--sage-text)] shrink-0 mt-0.5" />
            )}
            {notification.type === 'warning' && (
              <ShieldAlert className="size-4 text-[var(--warn-text)] shrink-0 mt-0.5" />
            )}
            {notification.type === 'error' && (
              <AlertCircle className="size-4 text-[var(--danger-text)] shrink-0 mt-0.5" />
            )}
            <p className="text-xs font-medium leading-relaxed">{notification.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="p-1 hover:bg-[var(--bg-hover)] rounded-md transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Top Spatial Back Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer shrink-0 shadow-2xs"
          >
            <ArrowLeft className="size-3.5 text-[var(--text-secondary)]" />
            <span>Back to Properties</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[var(--text-muted)] truncate">
            <span>Property Management</span>
            <span>/</span>
            <span className="text-[var(--text-primary)] font-medium truncate">
              {property.code ? `${property.code} · ${property.name}` : property.name}
            </span>
          </div>
        </div>

        {canManageProperty && (
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {property.is_active && (
              <button
                type="button"
                onClick={() => setIsArchivingProperty(true)}
                className="h-9 px-3.5 text-xs font-medium text-[var(--warn-text)] bg-[var(--bg-surface)] border border-[var(--border-strong)] hover:bg-[var(--warn-wash)] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Archive className="size-3.5" />
                <span>Archive</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsEditingProperty(true)}
              className="h-9 px-4 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <Edit2 className="size-3.5" />
              <span>Edit Property</span>
            </button>
          </div>
        )}
      </div>

      {/* Property Details Section */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="size-12 rounded-xl bg-[var(--brand-nav-bg)] text-[var(--brand)] border border-[var(--brand-nav-border)] flex items-center justify-center shrink-0">
              <Building2 className="size-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {property.name}
                </h1>
                {property.code && (
                  <span className="font-mono text-xs font-semibold text-[var(--brand)] bg-[var(--brand-nav-bg)] border border-[var(--brand-nav-border)] px-2 py-0.5 rounded-md">
                    {property.code}
                  </span>
                )}
                {property.is_active ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[var(--sage-text)] text-xs font-medium">
                    <CheckCircle2 className="size-3.5" />
                    Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-strong)] text-[var(--text-muted)] text-xs font-medium">
                    <Archive className="size-3.5" />
                    Archived
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-[var(--text-muted)] shrink-0" />
                  <span>{locationLine || property.country || '—'}</span>
                </span>
                {property.address && (
                  <span className="text-[var(--text-muted)]">
                    {property.address}
                    {property.zip ? ` · ${property.zip}` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Metrics Strip */}
        <div
          className={`grid gap-px bg-[var(--border-subtle)] border-b border-[var(--border-subtle)] grid-cols-1 ${
            isPartner ? 'sm:grid-cols-3' : 'sm:grid-cols-4'
          }`}
        >
          <div className="bg-[var(--bg-surface)] px-5 py-4">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider block">
              Owned Units
            </span>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums leading-none">
                {propertyUnits.length}
              </span>
              <span className="text-xs text-[var(--sage-text)] tabular-nums">
                {activeUnitsCount} active
              </span>
            </div>
          </div>

          {!isPartner && (
            <div className="bg-[var(--bg-surface)] px-5 py-4">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider block">
                Default Nightly Rate
              </span>
              <span className="mt-1.5 block font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums leading-none">
                {formatNightlyRate(property.base_rate, property.currency)}
              </span>
              <span className="mt-1 block text-[11px] text-[var(--text-muted)]">
                Fallback for units without custom rate
              </span>
            </div>
          )}

          <div className="bg-[var(--bg-surface)] px-5 py-4">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider block">
              Check-in / Check-out
            </span>
            <span className="mt-1.5 block font-serif text-xl font-semibold text-[var(--text-primary)] tabular-nums leading-none">
              {property.check_in_time || '14:00'} – {property.check_out_time || '12:00'}
            </span>
            <span className="mt-1 block text-[11px] text-[var(--text-muted)]">
              {property.timezone || 'Asia/Manila'}
            </span>
          </div>

          <div className="bg-[var(--bg-surface)] px-5 py-4">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider block">
              Currency &amp; Region
            </span>
            <span className="mt-1.5 block font-mono text-lg font-semibold text-[var(--text-primary)] leading-none">
              {property.currency || 'PHP'}
            </span>
            <span className="mt-1 block text-[11px] text-[var(--text-muted)]">
              Country: {property.country || 'PH'}
            </span>
          </div>
        </div>

        {/* Extended Metadata */}
        <div className="px-5 sm:px-6 py-3.5 bg-[var(--bg-subtle)]/25 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {(property.latitude !== null || property.longitude !== null) && (
              <div className="flex items-center gap-1.5">
                <Globe className="size-3.5 text-[var(--text-muted)]" />
                <span>Coordinates:</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">
                  {property.latitude?.toFixed(5)}, {property.longitude?.toFixed(5)}
                </span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Clock className="size-3.5 text-[var(--text-muted)]" />
              <span>Created:</span>
              <span className="text-[var(--text-primary)] tabular-nums">
                {formatDate(property.created_at)}
              </span>
            </div>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
            Last updated {formatDate(property.updated_at)}
          </div>
        </div>
      </section>

      {/* Units Owned Under This Property */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] tracking-tight">
              Units Under {property.name}
            </h2>
            <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[var(--sage-text)] tabular-nums">
              {propertyUnits.length}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)] pointer-events-none" />
              <input
                type="text"
                value={unitSearch}
                onChange={(e) => {
                  setUnitSearch(e.target.value.slice(0, 100));
                  setUnitPage(1);
                }}
                placeholder="Filter by name or code..."
                className="w-full h-9 pl-9 pr-8 text-xs bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
              />
              {unitSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setUnitSearch('');
                    setUnitPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded cursor-pointer"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>

            {canManageUnits && property.is_active && (
              <button
                type="button"
                onClick={() => setCreateModalState({ open: true, parentId: null })}
                className="h-9 px-3.5 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                <Plus className="size-3.5" />
                <span>Add Unit</span>
              </button>
            )}
          </div>
        </div>

        <StickyHeaderTable
          bodyContainerClassName="h-[340px] min-h-[240px]"
          tableClassName={isPartner ? 'min-w-[560px]' : 'min-w-[740px]'}
          colgroup={
            <colgroup>
              <col style={{ width: '120px' }} />
              <col />
              {!isPartner && <col style={{ width: '140px' }} />}
              {!isPartner && <col style={{ width: '116px' }} />}
              <col style={{ width: '100px' }} />
              <col style={{ width: '96px' }} />
              {canManageUnits && <col style={{ width: '48px' }} />}
            </colgroup>
          }
          header={
            <tr className="text-xs font-semibold">
              <th className="py-3 px-4 sm:px-5 whitespace-nowrap">Code</th>
              <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Unit</th>
              {!isPartner && <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Unit Owner</th>}
              {!isPartner && <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Nightly Rate</th>}
              <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Capacity</th>
              <th className="py-3 px-3 sm:px-4 whitespace-nowrap">Status</th>
              {canManageUnits && <th className="py-3 px-3 sm:px-4" />}
            </tr>
          }
          body={
            isUnitsLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="py-4 px-4 sm:px-5">
                    <div className="w-20 h-4 bg-[var(--bg-subtle)] rounded" />
                  </td>
                  <td className="py-4 px-3 sm:px-4">
                    <div className="w-40 h-4 bg-[var(--bg-subtle)] rounded" />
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
                    <td className="py-4 px-3 sm:px-4">
                      <div className="size-7 bg-[var(--bg-subtle)] rounded ml-auto" />
                    </td>
                  )}
                </tr>
              ))
            ) : filteredHierarchicalUnits.length === 0 ? (
              <tr>
                <td colSpan={unitColCount} className="py-12 px-6 text-center">
                  <div className="size-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto mb-3">
                    <House className="size-5" />
                  </div>
                  <h4 className="text-sm font-medium text-[var(--text-primary)]">
                    {unitSearch ? 'No matching units' : 'No units registered yet'}
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    {unitSearch
                      ? 'Try adjusting your unit filter.'
                      : 'Add a unit to start managing inventory for this property.'}
                  </p>
                </td>
              </tr>
            ) : (
              paginatedHierarchicalUnits.map(({ unit, depth }) => {
                const isChild = depth > 0;
                const resolvedRate = !isPartner
                  ? resolveUnitEffectiveRate(unit, property)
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
                    <td className="py-3.5 px-4 sm:px-5 whitespace-nowrap">
                      {!isChild && (
                        <span className="font-mono text-xs font-semibold text-[var(--brand)]">
                          {unit.display_code || unit.code || '—'}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 sm:px-4">
                      <div style={{ paddingLeft: `${depth * 24}px` }}>
                        <div
                          className={`min-w-0 ${
                            isChild ? 'border-l-2 border-[var(--sage-border)] pl-3' : ''
                          }`}
                        >
                          <span className="font-medium text-[var(--text-primary)] truncate block">
                            {unit.name}
                          </span>
                        </div>
                      </div>
                    </td>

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

                    {!isPartner && (
                      <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap tabular-nums">
                        <span className="font-medium text-[var(--text-primary)]">
                          {formatNightlyRate(resolvedRate, property.currency)}
                        </span>
                      </td>
                    )}

                    <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap tabular-nums">
                      <span className="text-[var(--text-primary)]">
                        {unit.capacity} {unit.capacity === 1 ? 'guest' : 'guests'}
                      </span>
                    </td>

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
                                      setCreateModalState({ open: true, parentId: unit.id }),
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
              from={unitFrom}
              to={unitTo}
              total={unitTotal}
              currentPage={unitCurrentPage}
              lastPage={unitLastPage}
              perPage={unitPerPage}
              onPageChange={setUnitPage}
              onPerPageChange={(nextPerPage) => {
                setUnitPerPage(nextPerPage);
                setUnitPage(1);
              }}
            />
          }
        />
      </section>

      {/* Modals & Drawers */}
      {isEditingProperty && (
        <EditPropertyDrawer
          key={property.id}
          isOpen={isEditingProperty}
          onClose={() => setIsEditingProperty(false)}
          property={property}
          onSubmit={async (id, payload) => {
            await updatePropertyMutation.mutateAsync({ id, payload });
          }}
          isPartner={isPartner}
        />
      )}

      {isArchivingProperty && (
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
                  Archive <strong className="text-[var(--text-primary)]">{property.name}</strong> and mark it inactive?
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsArchivingProperty(false)}
                disabled={isArchivePropSubmitting}
                className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setIsArchivePropSubmitting(true);
                  try {
                    await archivePropertyMutation.mutateAsync(property.id);
                  } catch {
                    // Handled by mutation onError
                  } finally {
                    setIsArchivePropSubmitting(false);
                  }
                }}
                disabled={isArchivePropSubmitting}
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Archive className="size-3.5" />
                <span>{isArchivePropSubmitting ? 'Archiving...' : 'Archive'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <UnitDetailModal
        isOpen={!!viewingUnit}
        onClose={() => setViewingUnit(null)}
        unit={viewingUnit}
        isPartner={isPartner}
        canManageUnits={canManageUnits}
        onEdit={(u) => setEditingUnit(u)}
        onArchive={(u) => setArchivingUnit(u)}
        parentPropertyBaseRate={property.base_rate}
        parentPropertyCurrency={property.currency}
      />

      {createModalState.open && (
        <CreateUnitModal
          isOpen={createModalState.open}
          onClose={() => setCreateModalState({ open: false })}
          onSubmit={async (payload) => {
            await createUnitMutation.mutateAsync(payload);
          }}
          properties={propertiesList}
          existingUnits={allUnitsList}
          canManageUsers={canManageUsers}
          isPartner={isPartner}
          initialPropertyId={property.id}
          initialParentId={createModalState.parentId ?? null}
        />
      )}

      {editingUnit && (
        <EditUnitDrawer
          key={editingUnit.id}
          isOpen={!!editingUnit}
          onClose={() => setEditingUnit(null)}
          unit={editingUnit}
          onSubmit={async (id, payload) => {
            await updateUnitMutation.mutateAsync({ id, payload });
          }}
          existingUnits={allUnitsList}
          canManageUsers={canManageUsers}
          isPartner={isPartner}
        />
      )}

      {archivingUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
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
                disabled={isArchiveUnitSubmitting}
                className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setIsArchiveUnitSubmitting(true);
                  try {
                    await archiveUnitMutation.mutateAsync(archivingUnit.id);
                    setArchivingUnit(null);
                  } catch {
                    // Close dialog so notification displays exact 409 message
                    setArchivingUnit(null);
                  } finally {
                    setIsArchiveUnitSubmitting(false);
                  }
                }}
                disabled={isArchiveUnitSubmitting}
                className="px-4 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Archive className="size-3.5" />
                <span>{isArchiveUnitSubmitting ? 'Archiving...' : 'Archive Unit'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/use-auth-store';
import {
  fetchProperties,
  createProperty,
  updateProperty,
  archiveProperty,
} from '@/features/properties/api';
import {
  listUnits,
  createUnit,
  updateUnit,
  archiveUnit,
} from '@/features/units/api';
import type {
  Property,
  StorePropertyRequest,
  UpdatePropertyRequest,
} from '@/types/property.types';
import type {
  Unit,
  StoreUnitRequest,
  UpdateUnitRequest,
} from '@/types/unit.types';
import { PropertyList } from '@/features/properties/PropertyList';
import { UnitList } from '@/features/units/UnitList';
import {
  TactilePropertyBuildingIcon,
  TactileSofaUnitIcon,
  TactileChannelLinkIcon,
  TactileUnlinkedAlertIcon,
} from '@/components/icons/tactile-micro-icons';
import {
  Building2,
  House,
  CheckCircle2,
  AlertCircle,
  X,
  ShieldAlert,
} from 'lucide-react';

export default function UnitManagement() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const isSuperadmin = currentUser?.roles.includes('Superadmin') ?? false;
  const isPartner = currentUser?.roles.includes('Partner') ?? false;

  const canManageProperty = isSuperadmin || (currentUser?.permissions.includes('manage:property') ?? false);
  const canManageUnits = isSuperadmin || (currentUser?.permissions.includes('manage:units') ?? false);
  const canManageUsers = isSuperadmin || (currentUser?.permissions.includes('manage:users') ?? false);

  const [viewMode, setViewMode] = useState<'units' | 'properties'>('units');
  const [unitPropertyFilter, setUnitPropertyFilter] = useState<number | null>(null);

  const [archiveConflict, setArchiveConflict] = useState<{
    propertyId: number;
    propertyName: string;
    message: string;
  } | null>(null);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const showNotification = (type: 'success' | 'error' | 'warning', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  };

  const {
    data: propertiesData,
    isLoading: isPropertiesLoading,
    isFetching: isPropertiesFetching,
    refetch: refetchProperties,
  } = useQuery({
    queryKey: ['properties'],
    queryFn: () => fetchProperties({ per_page: 100 }),
  });

  const propertiesList: Property[] = propertiesData?.data ?? [];

  const {
    data: unitsData,
    isLoading: isUnitsLoading,
    isFetching: isUnitsFetching,
    refetch: refetchUnits,
  } = useQuery({
    queryKey: ['units'],
    queryFn: () => listUnits({ per_page: 100 }),
  });

  const unitsList: Unit[] = (unitsData?.data ?? []) as unknown as Unit[];

  const createPropertyMutation = useMutation({
    mutationFn: (payload: StorePropertyRequest) => createProperty(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      showNotification('success', `Property "${res.data.name}" registered.`);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showNotification('error', msg || 'Failed to create property.');
    },
  });

  const updatePropertyMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdatePropertyRequest }) =>
      updateProperty(id, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({ queryKey: ['units'] });
      showNotification('success', `Property "${res.data.name}" updated.`);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showNotification('error', msg || 'Failed to update property.');
    },
  });

  const archivePropertyMutation = useMutation({
    mutationFn: (id: number) => archiveProperty(id),
    onSuccess: (_, propertyId) => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({ queryKey: ['units'] });
      const target = propertiesList.find((p) => p.id === propertyId);
      showNotification('success', `Property "${target?.name || 'Property'}" archived.`);
      setArchiveConflict(null);
    },
    onError: (err: unknown, propertyId) => {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
      if (axiosErr.response?.status === 409) {
        const target = propertiesList.find((p) => p.id === propertyId);
        const conflictMsg =
          axiosErr.response.data?.message ||
          `Cannot archive property "${target?.name || ''}". Reassign or deactivate active units first.`;

        setArchiveConflict({
          propertyId,
          propertyName: target?.name || `Property #${propertyId}`,
          message: conflictMsg,
        });
        showNotification('warning', conflictMsg);
      } else {
        const msg = axiosErr.response?.data?.message || 'Failed to archive property.';
        showNotification('error', msg);
      }
    },
  });

  const createUnitMutation = useMutation({
    mutationFn: (payload: StoreUnitRequest) => createUnit(payload as unknown as Parameters<typeof createUnit>[0]),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['units'] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      showNotification('success', `Unit "${res.data.name}" created.`);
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
      queryClient.invalidateQueries({ queryKey: ['units'] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      showNotification('success', `Unit "${res.data.name}" updated.`);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showNotification('error', msg || 'Failed to update unit.');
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
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showNotification('error', msg || 'Failed to archive unit.');
    },
  });

  const handleNavigateToUnitsForProperty = (propertyId: number) => {
    setUnitPropertyFilter(propertyId);
    setViewMode('units');
  };

  const activePropertiesCount = propertiesList.filter((p) => p.is_active).length;
  const activeUnitsCount = unitsList.filter((u) => u.is_active).length;
  const beds24LinkedCount = unitsList.filter((u) => u.is_active && u.beds24_room_id).length;
  const unlinkedUnitsCount = unitsList.filter((u) => u.is_active && !u.beds24_room_id).length;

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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          Unit & Property Management
        </h1>

        <div className="inline-flex p-1 bg-[var(--bg-subtle)] rounded-xl border border-[var(--border-subtle)] self-start sm:self-auto text-xs font-medium">
          <button
            type="button"
            onClick={() => setViewMode('units')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === 'units'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <House className="size-3.5" />
            <span>Units</span>
            <span className="text-[var(--text-secondary)] tabular-nums">{unitsList.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('properties')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === 'properties'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Building2 className="size-3.5" />
            <span>Properties</span>
            <span className="text-[var(--text-secondary)] tabular-nums">{propertiesList.length}</span>
          </button>
        </div>
      </div>

      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)]">
          <h2 className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
            Portfolio Statistics
          </h2>
        </div>

        <div
          className={`grid gap-px bg-[var(--border-subtle)] ${
            !isPartner ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'
          }`}
        >
          <div className="bg-[var(--bg-surface)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
            <TactilePropertyBuildingIcon className="size-10 shrink-0" />
            <div className="min-w-0">
              <span className="block font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums leading-none">
                {activePropertiesCount}
              </span>
              <span className="mt-1.5 block text-xs text-[var(--text-secondary)] truncate">
                Properties
              </span>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
            <TactileSofaUnitIcon className="size-10 shrink-0" />
            <div className="min-w-0">
              <span className="block font-serif text-2xl font-semibold text-[var(--text-primary)] tabular-nums leading-none">
                {activeUnitsCount}
              </span>
              <span className="mt-1.5 block text-xs text-[var(--text-secondary)] truncate">
                Active Units
              </span>
            </div>
          </div>

          {!isPartner && (
            <>
              <div className="bg-[var(--bg-surface)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
                <TactileChannelLinkIcon className="size-10 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-2xl font-semibold text-[var(--sage-text)] tabular-nums leading-none">
                      {beds24LinkedCount}
                    </span>
                    {activeUnitsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--sage-wash)] border border-[var(--sage-border)] text-[var(--sage-text)] tabular-nums leading-none">
                        {Math.round((beds24LinkedCount / activeUnitsCount) * 100)}%
                      </span>
                    )}
                  </div>
                  <span className="mt-1.5 block text-xs text-[var(--text-secondary)] truncate">
                    Beds24 Linked
                  </span>
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
                <TactileUnlinkedAlertIcon
                  className="size-10 shrink-0"
                  active={unlinkedUnitsCount > 0}
                />
                <div className="min-w-0">
                  <span
                    className={`block font-serif text-2xl font-semibold tabular-nums leading-none ${
                      unlinkedUnitsCount > 0 ? 'text-[var(--warn-text)]' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {unlinkedUnitsCount}
                  </span>
                  <span className="mt-1.5 block text-xs text-[var(--text-secondary)] truncate">
                    Unlinked Units
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {viewMode === 'units' ? (
        <UnitList
          units={unitsList}
          properties={propertiesList}
          isLoading={isUnitsLoading}
          isFetching={isUnitsFetching}
          onRefresh={refetchUnits}
          canManageUnits={canManageUnits}
          canManageUsers={canManageUsers}
          isPartner={isPartner}
          currentUserId={currentUser?.id}
          onCreateUnit={async (data) => {
            await createUnitMutation.mutateAsync(data);
          }}
          onUpdateUnit={async (id, data) => {
            await updateUnitMutation.mutateAsync({ id, payload: data });
          }}
          onArchiveUnit={async (id) => {
            await archiveUnitMutation.mutateAsync(id);
          }}
          initialPropertyFilter={unitPropertyFilter}
          onClearPropertyFilter={() => setUnitPropertyFilter(null)}
        />
      ) : (
        <PropertyList
          properties={propertiesList}
          isLoading={isPropertiesLoading}
          isFetching={isPropertiesFetching}
          onRefresh={refetchProperties}
          canManageProperty={canManageProperty}
          isPartner={isPartner}
          onCreateProperty={async (data) => {
            await createPropertyMutation.mutateAsync(data);
          }}
          onUpdateProperty={async (id, data) => {
            await updatePropertyMutation.mutateAsync({ id, payload: data });
          }}
          onArchiveProperty={async (id) => {
            await archivePropertyMutation.mutateAsync(id);
          }}
          onNavigateToUnitsForProperty={handleNavigateToUnitsForProperty}
          archiveConflict={archiveConflict}
          onClearArchiveConflict={() => setArchiveConflict(null)}
        />
      )}
    </div>
  );
}
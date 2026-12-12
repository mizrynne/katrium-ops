import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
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

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const viewMode: 'properties' | 'units' =
    searchParams.get('tab') === 'units' ? 'units' : 'properties';
  const [unitPropertyFilter, setUnitPropertyFilter] = useState<number | null>(null);

  // Raw search inputs (never strip dashes!) + debounced server queries
  const [propertySearch, setPropertySearch] = useState('');
  const [debouncedPropertySearch, setDebouncedPropertySearch] = useState('');
  const [unitSearch, setUnitSearch] = useState('');
  const [debouncedUnitSearch, setDebouncedUnitSearch] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedPropertySearch(propertySearch);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [propertySearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedUnitSearch(unitSearch);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [unitSearch]);

  const handleSwitchTab = (mode: 'properties' | 'units') => {
    if (mode === 'units') {
      setSearchParams({ tab: 'units' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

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
    }, 5500);
  };

  // Base unfiltered lists (used for selectors, parent pickers, and default directory)
  const {
    data: propertiesData,
    isLoading: isPropertiesLoading,
    isFetching: isPropertiesFetching,
    refetch: refetchProperties,
  } = useQuery({
    queryKey: ['properties'],
    queryFn: () => fetchProperties({ per_page: 100 }),
  });

  const {
    data: searchedPropertiesData,
    isFetching: isSearchedPropertiesFetching,
    refetch: refetchSearchedProperties,
  } = useQuery({
    queryKey: ['properties', 'search', debouncedPropertySearch],
    queryFn: () => fetchProperties({ per_page: 100, search: debouncedPropertySearch }),
    enabled: debouncedPropertySearch.length > 0,
    placeholderData: keepPreviousData,
  });

  const propertiesList: Property[] = propertiesData?.data ?? [];
  const displayedProperties: Property[] =
    debouncedPropertySearch.length > 0
      ? (searchedPropertiesData?.data ?? propertiesList)
      : propertiesList;

  const {
    data: unitsData,
    isLoading: isUnitsLoading,
    isFetching: isUnitsFetching,
    refetch: refetchUnits,
  } = useQuery({
    queryKey: ['units'],
    queryFn: () => listUnits({ per_page: 100 }),
  });

  const {
    data: searchedUnitsData,
    isFetching: isSearchedUnitsFetching,
    refetch: refetchSearchedUnits,
  } = useQuery({
    queryKey: ['units', 'search', debouncedUnitSearch],
    queryFn: () => listUnits({ per_page: 100, search: debouncedUnitSearch }),
    enabled: debouncedUnitSearch.length > 0,
    placeholderData: keepPreviousData,
  });

  const unitsList: Unit[] = (unitsData?.data ?? []) as unknown as Unit[];
  const displayedUnits: Unit[] =
    debouncedUnitSearch.length > 0
      ? ((searchedUnitsData?.data ?? unitsList) as unknown as Unit[])
      : unitsList;

  const createPropertyMutation = useMutation({
    mutationFn: (payload: StorePropertyRequest) => createProperty(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      const codeSuffix = res.data.code ? ` (Code: ${res.data.code})` : '';
      showNotification('success', `Property "${res.data.name}" registered${codeSuffix}.`);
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
      queryClient.setQueriesData<{ data?: Property[] }>({ queryKey: ['properties'] }, (old) => {
        if (!old?.data) return old;
        return {
          ...old,
          data: old.data.map((p) => (p.id === res.data.id ? res.data : p)),
        };
      });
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
          'Property still has active units. Deactivate or reassign them first.';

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
    mutationFn: (payload: StoreUnitRequest) =>
      createUnit(payload as unknown as Parameters<typeof createUnit>[0]),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['units'] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      const codeDetails =
        res.data.display_code && res.data.code
          ? ` (${res.data.display_code} · Code: ${res.data.code})`
          : res.data.display_code
          ? ` (${res.data.display_code})`
          : res.data.code
          ? ` (${res.data.code})`
          : '';
      showNotification('success', `Unit "${res.data.name}" created${codeDetails}.`);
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
          data: old.data.map((u) => (u.id === res.data.id ? (res.data as unknown as Unit) : u)),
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

  const handleNavigateToUnitsForProperty = (propertyId: number) => {
    navigate(`/units/properties/${propertyId}`);
  };

  return (
    <div className="flex flex-col min-h-[540px] h-[calc(100dvh-6.25rem)] md:h-[calc(100vh-3rem)] lg:h-[calc(100vh-3.5rem)] gap-5 overflow-hidden">
      {notification && (
        <div
          className={`shrink-0 p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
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

      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          {viewMode === 'properties' ? 'Property Management' : 'Unit Management'}
        </h1>

        <div
          role="tablist"
          aria-label="Property and Unit Views"
          className="inline-flex p-1 bg-[var(--bg-subtle)] rounded-xl border border-[var(--sage-border)] self-start sm:self-auto text-xs font-medium shadow-2xs"
        >
          <button
            type="button"
            role="tab"
            title="Property Management"
            aria-selected={viewMode === 'properties'}
            onClick={() => handleSwitchTab('properties')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              viewMode === 'properties'
                ? 'bg-[oklch(0.895_0.032_145)] dark:bg-[oklch(0.280_0.035_145)] border-[var(--sage-border)] text-[oklch(0.285_0.048_145)] dark:text-[oklch(0.870_0.045_145)] font-semibold shadow-2xs'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--sage-text)] hover:bg-[var(--sage-wash)]/55'
            }`}
          >
            <Building2 className="size-3.5 shrink-0" />
            <span>Properties</span>
          </button>

          <button
            type="button"
            role="tab"
            title="Unit Management"
            aria-selected={viewMode === 'units'}
            onClick={() => handleSwitchTab('units')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              viewMode === 'units'
                ? 'bg-[oklch(0.895_0.032_145)] dark:bg-[oklch(0.280_0.035_145)] border-[var(--sage-border)] text-[oklch(0.285_0.048_145)] dark:text-[oklch(0.870_0.045_145)] font-semibold shadow-2xs'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--sage-text)] hover:bg-[var(--sage-wash)]/55'
            }`}
          >
            <House className="size-3.5 shrink-0" />
            <span>Units</span>
          </button>
        </div>
      </div>

      {viewMode === 'units' ? (
        <UnitList
          units={displayedUnits}
          properties={propertiesList}
          allUnitsForParentPicker={unitsList}
          isLoading={isUnitsLoading}
          isFetching={isUnitsFetching || isSearchedUnitsFetching}
          onRefresh={() => {
            void refetchUnits();
            if (debouncedUnitSearch.length > 0) void refetchSearchedUnits();
          }}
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
          searchTerm={unitSearch}
          onSearchChange={setUnitSearch}
        />
      ) : (
        <PropertyList
          properties={displayedProperties}
          isLoading={isPropertiesLoading}
          isFetching={isPropertiesFetching || isSearchedPropertiesFetching}
          onRefresh={() => {
            void refetchProperties();
            if (debouncedPropertySearch.length > 0) void refetchSearchedProperties();
          }}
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
          searchTerm={propertySearch}
          onSearchChange={setPropertySearch}
        />
      )}
    </div>
  );
}
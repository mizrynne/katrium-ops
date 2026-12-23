import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/use-auth-store';
import {
  listGuests,
  createGuest,
  updateGuest,
  listGuestViolations,
  createGuestViolation,
  liftGuestBlacklist,
} from '@/features/guests/api';
import { listUnits } from '@/features/units/api';
import type {
  Guest,
  GuestTag,
  CreateGuestPayload,
  UpdateGuestPayload,
  CreateViolationPayload,
} from '@/features/guests/types';
import { GuestsSummaryCards } from '@/features/guests/components/guests-summary-cards';
import { GuestsFilterBar } from '@/features/guests/components/guests-filter-bar';
import { GuestsTable } from '@/features/guests/components/guests-table';
import { GuestDetailModal } from '@/features/guests/components/guest-detail-modal';
import { GuestFormModal } from '@/features/guests/components/guest-form-modal';
import { RecordViolationModal } from '@/features/guests/components/record-violation-modal';
import { LiftBlacklistModal } from '@/features/guests/components/lift-blacklist-modal';
import { CheckCircle2, AlertCircle, X, ShieldAlert } from 'lucide-react';

export default function GuestManagement() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const isSuperadmin = currentUser?.roles.includes('Superadmin') ?? false;
  const isManager = currentUser?.roles.includes('Manager') ?? false;
  const canManageGuests = isSuperadmin || (currentUser?.permissions.includes('manage:guests') ?? false);
  const isStaff = isSuperadmin || isManager || canManageGuests;

  const [searchTerm, setSearchTerm] = useState('');
  const [tagFilter, setTagFilter] = useState<GuestTag | 'ALL'>('ALL');
  const [returningFilter, setReturningFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  const [selectedGuestForDetail, setSelectedGuestForDetail] = useState<Guest | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [selectedGuestForEdit, setSelectedGuestForEdit] = useState<Guest | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);

  const [selectedGuestForViolation, setSelectedGuestForViolation] = useState<Guest | null>(null);
  const [isViolationModalOpen, setIsViolationModalOpen] = useState(false);

  const [selectedGuestForLiftBlacklist, setSelectedGuestForLiftBlacklist] = useState<Guest | null>(null);
  const [isLiftBlacklistModalOpen, setIsLiftBlacklistModalOpen] = useState(false);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const {
    data: guestsData,
    isLoading: isLoadingGuests,
    isFetching: isFetchingGuests,
    refetch: refetchGuests,
  } = useQuery({
    queryKey: [
      'guests',
      {
        page,
        perPage,
        search: searchTerm,
        tag: tagFilter !== 'ALL' ? tagFilter : undefined,
      },
    ],
    queryFn: () =>
      listGuests({
        page,
        per_page: perPage,
        search: searchTerm,
        tag: tagFilter !== 'ALL' ? tagFilter : undefined,
      }),
  });

  const hasFilters = Boolean(searchTerm.trim()) || tagFilter !== 'ALL';
  const { data: totalGuestsData } = useQuery({
    queryKey: ['guests', 'total-count'],
    queryFn: () => listGuests({ page: 1, per_page: 1 }),
    enabled: hasFilters,
  });

  const totalRegisteredGuests = hasFilters
    ? (totalGuestsData?.meta?.total ?? guestsData?.meta?.total)
    : guestsData?.meta?.total;

  const { data: unitsData } = useQuery({
    queryKey: ['units', { per_page: 100 }],
    queryFn: () => listUnits({ per_page: 100 }),
    enabled: canManageGuests,
  });

  const {
    data: violationsData,
    isLoading: isLoadingViolations,
  } = useQuery({
    queryKey: ['guest-violations', selectedGuestForDetail?.id],
    queryFn: () => listGuestViolations(selectedGuestForDetail!.id),
    enabled: !!selectedGuestForDetail && isDetailModalOpen && isStaff,
  });

  const allGuests = guestsData?.data ?? [];
  const displayGuests =
    isStaff && returningFilter
      ? allGuests.filter(
          (g) => g.is_returning_guest ?? (g.total_stays !== undefined && g.total_stays >= 1)
        )
      : allGuests;

  const createGuestMutation = useMutation({
    mutationFn: (payload: CreateGuestPayload) => createGuest(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['guests'] });
      setNotification({
        type: 'success',
        message: `Guest profile for "${res.data.full_name || res.data.first_name || 'New Guest'}" registered.`,
      });
    },
  });

  const updateGuestMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateGuestPayload }) =>
      updateGuest(id, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['guests'] });
      queryClient.invalidateQueries({ queryKey: ['guest', res.data.id] });
      if (selectedGuestForDetail?.id === res.data.id) {
        setSelectedGuestForDetail(res.data);
      }
      setNotification({
        type: 'success',
        message: `Profile for "${res.data.full_name || 'Guest'}" updated.`,
      });
    },
  });

  const recordViolationMutation = useMutation({
    mutationFn: ({ guestId, payload }: { guestId: number; payload: CreateViolationPayload }) =>
      createGuestViolation(guestId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['guests'] });
      queryClient.invalidateQueries({ queryKey: ['guest', variables.guestId] });
      queryClient.invalidateQueries({ queryKey: ['guest-violations', variables.guestId] });

      if (selectedGuestForDetail?.id === variables.guestId) {
        setSelectedGuestForDetail((prev) =>
          prev
            ? {
                ...prev,
                violations_count: (prev.violations_count || 0) + 1,
                tag: variables.payload.blacklist_guest ? 'blacklisted' : prev.tag,
              }
            : null
        );
      }

      setNotification({
        type: variables.payload.blacklist_guest ? 'warning' : 'success',
        message: variables.payload.blacklist_guest
          ? 'Violation recorded and guest profile blacklisted.'
          : 'Violation incident recorded.',
      });
    },
  });

  const liftBlacklistMutation = useMutation({
    mutationFn: (guestId: number) => liftGuestBlacklist(guestId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['guests'] });
      queryClient.invalidateQueries({ queryKey: ['guest', res.data.id] });
      if (selectedGuestForDetail?.id === res.data.id) {
        setSelectedGuestForDetail(res.data);
      }
      setNotification({
        type: 'success',
        message: `Blacklist restriction lifted for "${res.data.full_name || 'Guest'}".`,
      });
    },
  });

  const handleOpenCreate = () => {
    setSelectedGuestForEdit(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (guest: Guest) => {
    setSelectedGuestForEdit(guest);
    setIsFormModalOpen(true);
  };

  const handleViewGuest = (guest: Guest) => {
    setSelectedGuestForDetail(guest);
    setIsDetailModalOpen(true);
  };

  const handleOpenRecordViolation = (guest: Guest) => {
    setSelectedGuestForViolation(guest);
    setIsViolationModalOpen(true);
  };

  const handleOpenLiftBlacklist = (guest: Guest) => {
    setSelectedGuestForLiftBlacklist(guest);
    setIsLiftBlacklistModalOpen(true);
  };

  const handleFormSubmit = async (
    data: CreateGuestPayload | UpdateGuestPayload,
    guestId?: number
  ) => {
    if (guestId) {
      await updateGuestMutation.mutateAsync({ id: guestId, payload: data as UpdateGuestPayload });
    } else {
      await createGuestMutation.mutateAsync(data as CreateGuestPayload);
    }
  };

  const handleViolationSubmit = async (payload: CreateViolationPayload) => {
    if (!selectedGuestForViolation) return;
    await recordViolationMutation.mutateAsync({
      guestId: selectedGuestForViolation.id,
      payload,
    });
  };

  const handleLiftBlacklistConfirm = async (guestId: number) => {
    await liftBlacklistMutation.mutateAsync(guestId);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Toast Notification Banner */}
      {notification && (
        <div
          className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 animate-in slide-in-from-top-2 duration-200 ${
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

      {/* Heading */}
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          Guest Management
        </h1>
      </div>

      {/* Summary KPI Cards */}
      <GuestsSummaryCards
        guests={allGuests}
        totalCount={totalRegisteredGuests}
        isStaff={isStaff}
      />

      {/* Search, Tag Filtering, Repeat Guest Filter & Actions */}
      <GuestsFilterBar
        searchTerm={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setPage(1);
        }}
        tagFilter={tagFilter}
        onTagFilterChange={(tag) => {
          setTagFilter(tag);
          setPage(1);
        }}
        returningFilter={returningFilter}
        onReturningFilterChange={setReturningFilter}
        isStaff={isStaff}
        canManageGuests={canManageGuests}
        onOpenCreate={handleOpenCreate}
        onRefresh={() => refetchGuests()}
        isRefreshing={isFetchingGuests}
      />

      {/* Guests Data Table */}
      <GuestsTable
        guests={displayGuests}
        isLoading={isLoadingGuests}
        meta={guestsData?.meta}
        onPageChange={setPage}
        onPerPageChange={(newPerPage) => {
          setPerPage(newPerPage);
          setPage(1);
        }}
        isStaff={isStaff}
        canManageGuests={canManageGuests}
        onViewGuest={handleViewGuest}
        onEditGuest={handleOpenEdit}
      />

      {/* Detail Modal */}
      {selectedGuestForDetail && (
        <GuestDetailModal
          key={selectedGuestForDetail.id}
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedGuestForDetail(null);
          }}
          guest={selectedGuestForDetail}
          violations={violationsData?.data ?? []}
          isLoadingViolations={isLoadingViolations}
          isStaff={isStaff}
          canManageGuests={canManageGuests}
          onOpenRecordViolation={handleOpenRecordViolation}
          onOpenLiftBlacklist={handleOpenLiftBlacklist}
          onOpenEdit={handleOpenEdit}
        />
      )}

      {/* Form Modal (Create or Edit) */}
      <GuestFormModal
        key={selectedGuestForEdit ? `edit-${selectedGuestForEdit.id}` : 'create'}
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setSelectedGuestForEdit(null);
        }}
        onSubmit={handleFormSubmit}
        editingGuest={selectedGuestForEdit}
        isStaff={isStaff}
      />

      {/* Record Violation Modal */}
      {selectedGuestForViolation && (
        <RecordViolationModal
          key={`violation-${selectedGuestForViolation.id}`}
          isOpen={isViolationModalOpen}
          onClose={() => {
            setIsViolationModalOpen(false);
            setSelectedGuestForViolation(null);
          }}
          guest={selectedGuestForViolation}
          units={unitsData?.data ?? []}
          onSubmit={handleViolationSubmit}
        />
      )}

      {/* Lift Blacklist Modal */}
      {selectedGuestForLiftBlacklist && (
        <LiftBlacklistModal
          key={`lift-${selectedGuestForLiftBlacklist.id}`}
          isOpen={isLiftBlacklistModalOpen}
          onClose={() => {
            setIsLiftBlacklistModalOpen(false);
            setSelectedGuestForLiftBlacklist(null);
          }}
          guest={selectedGuestForLiftBlacklist}
          onConfirm={handleLiftBlacklistConfirm}
        />
      )}
    </div>
  );
}
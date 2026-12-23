import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/use-auth-store';
import { api } from '@/lib/axios';
import {
  fetchUsers,
  fetchAccessCatalog,
  createUser,
  updateUser,
  deactivateUser,
  reactivateUser,
  deleteUser,
  DEFAULT_CATALOG,
} from '@/features/users/api';
import type { 
  UserResource,
  RoleName,
  StoreUserRequest,
  UpdateUserRequest,
  AuthUser,
} from '@/features/users/types';
import { UsersSummaryCards } from '@/features/users/components/users-summary-cards';
import { UsersFilterBar } from '@/features/users/components/users-filter-bar';
import { UsersTable } from '@/features/users/components/users-table';
import { UserDetailModal } from '@/features/users/components/user-detail-modal';
import { UserFormModal } from '@/features/users/components/user-form-modal';
import { DeactivateUserModal } from '@/features/users/components/deactivate-user-modal';
import { ReactivateUserModal } from '@/features/users/components/reactivate-user-modal';
import { DeleteUserModal } from '@/features/users/components/delete-user-modal';
import { CheckCircle, AlertCircle } from 'lucide-react';

export default function UserManagement() {
  const queryClient = useQueryClient();
  const { user: currentUser, updateUser: updateAuthUser } = useAuthStore();

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleName | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'INVITED'>('ALL');

  const [viewingUser, setViewingUser] = useState<UserResource | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserResource | null>(null);
  const [deactivatingUser, setDeactivatingUser] = useState<UserResource | null>(null);
  const [reactivatingUser, setReactivatingUser] = useState<UserResource | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<UserResource | null>(null);

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  };

  const {
    data: usersResponse,
    isLoading: isUsersLoading,
    isFetching: isUsersFetching,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: ['users', page, perPage, searchTerm],
    queryFn: () => fetchUsers({ page, per_page: perPage, search: searchTerm }),
  });

  const { data: allUsersForCounts, isLoading: isCountsLoading } = useQuery({
    queryKey: ['users', 'status-counts'],
    queryFn: () => fetchUsers({ page: 1, per_page: 100 }),
  });

  const { data: catalog = DEFAULT_CATALOG } = useQuery({
    queryKey: ['access-catalog'],
    queryFn: fetchAccessCatalog,
    staleTime: 1000 * 60 * 30,
  });

  const usersList = usersResponse?.data ?? [];
  const kpiUsersList = allUsersForCounts?.data ?? usersList;
  let displayedUsers = usersList;
  if (roleFilter !== 'ALL') {
    displayedUsers = displayedUsers.filter((u) => u.roles.includes(roleFilter));
  }
  if (statusFilter === 'ACTIVE') {
    displayedUsers = displayedUsers.filter((u) => u.is_active);
  } else if (statusFilter === 'INACTIVE') {
    displayedUsers = displayedUsers.filter((u) => !u.is_active && u.has_signed_in);
  } else if (statusFilter === 'INVITED') {
    displayedUsers = displayedUsers.filter((u) => !u.is_active && !u.has_signed_in);
  }

  const createMutation = useMutation({
    mutationFn: (payload: StoreUserRequest) => createUser(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showNotification('success', data.message || 'User account created.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateUserRequest }) => updateUser(id, payload),
    onSuccess: async (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showNotification('success', data.message || 'User account updated.');

      if (currentUser && currentUser.id === variables.id) {
        if (variables.payload.name || variables.payload.email) {
          updateAuthUser({
            name: variables.payload.name ?? currentUser.name,
            email: variables.payload.email ?? currentUser.email,
          });
        }
        try {
          const meRes = await api.get<AuthUser>('/auth/me');
          if (meRes.data) {
            updateAuthUser(meRes.data);
          }
        } catch {
          // Silent fallback
        }
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteUser(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showNotification('success', data.message || 'User account deleted.');
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: number) => deactivateUser(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showNotification('success', data.message || 'User account deactivated.');
    },
  });
  
  const reactivateMutation = useMutation({
    mutationFn: (id: number) => reactivateUser(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showNotification('success', data.message || 'User account reactivated.');
    },
  });

  const handleOpenCreate = () => {
    setEditingUser(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (user: UserResource) => {
    setEditingUser(user);
    setIsFormModalOpen(true);
  };

  const handleOpenDeactivate = (user: UserResource) => {
    setDeactivatingUser(user);
  };
  
  const handleOpenReactivate = (user: UserResource) => {
    setReactivatingUser(user);
  };

  const handleOpenDelete = (user: UserResource) => {
    setDeletingUser(user);
    setIsDeleteModalOpen(true);
  };

  const handleFormSubmit = async (
    data: StoreUserRequest | UpdateUserRequest,
    userId?: number
  ) => {
    if (userId) {
      await updateMutation.mutateAsync({ id: userId, payload: data as UpdateUserRequest });
    } else {
      await createMutation.mutateAsync(data as StoreUserRequest);
    }
  };

  const handleDeactivateConfirm = async (userId: number) => {
    await deactivateMutation.mutateAsync(userId);
  };

  const handleReactivateConfirm = async (userId: number) => {
    await reactivateMutation.mutateAsync(userId);
  };

  const handleDeleteConfirm = async (userId: number) => {
    await deleteMutation.mutateAsync(userId);
  };

  return (
    <div className="flex flex-col min-h-[540px] h-[calc(100dvh-6.25rem)] md:h-[calc(100vh-3rem)] lg:h-[calc(100vh-3.5rem)] gap-5">
      {notification && (
        <div
          className={`shrink-0 p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
            notification.type === 'success'
              ? 'bg-[var(--sage-wash)] border-[var(--sage-border)] text-[var(--sage-text)]'
              : 'bg-[var(--danger-wash)] border-[var(--danger-border)] text-[var(--danger-text)]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? (
              <CheckCircle className="size-4 text-[var(--sage-text)] shrink-0" />
            ) : (
              <AlertCircle className="size-4 text-[var(--danger-text)] shrink-0" />
            )}
            <span className="font-medium">{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs px-2 py-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="shrink-0 flex items-center justify-between">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          User Management
        </h1>
      </div>

      <UsersSummaryCards
        users={kpiUsersList}
        isLoading={isCountsLoading && isUsersLoading}
        activeFilter={statusFilter}
        onSelectStatus={(status) =>
          setStatusFilter((curr) => (curr === status ? 'ALL' : status))
        }
      />

      <UsersFilterBar
        searchTerm={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setPage(1);
        }}
        roleFilter={roleFilter}
        onRoleFilterChange={(role) => setRoleFilter(role)}
        statusFilter={statusFilter}
        onStatusFilterChange={(status) => setStatusFilter(status)}
        onRefresh={() => refetchUsers()}
        isRefreshing={isUsersFetching}
        onOpenCreate={handleOpenCreate}
        totalUsers={usersResponse?.meta?.total ?? displayedUsers.length}
      />

      <UsersTable
        users={displayedUsers}
        isLoading={isUsersLoading}
        meta={usersResponse?.meta}
        onPageChange={(newPage) => setPage(newPage)}
        onPerPageChange={(newPerPage) => {
          setPerPage(newPerPage);
          setPage(1);
        }}
        onViewUser={(u) => setViewingUser(u)}
        onEditUser={handleOpenEdit}
        onDeactivateUser={handleOpenDeactivate}
        onReactivateUser={handleOpenReactivate}
        onDeleteUser={handleOpenDelete}
        currentUser={currentUser}
      />

      <UserDetailModal
        isOpen={!!viewingUser}
        onClose={() => setViewingUser(null)}
        user={viewingUser}
        currentUser={currentUser}
        onEdit={handleOpenEdit}
        onDeactivate={handleOpenDeactivate}
        onReactivate={handleOpenReactivate}
        onDelete={handleOpenDelete}
      />

      {isFormModalOpen && (
        <UserFormModal
          key={editingUser ? `edit-${editingUser.id}` : 'create'}
          isOpen={isFormModalOpen}
          onClose={() => setIsFormModalOpen(false)}
          onSubmit={handleFormSubmit}
          editingUser={editingUser}
          catalog={catalog}
          currentUser={currentUser}
        />
      )}

      <DeactivateUserModal
        isOpen={!!deactivatingUser}
        onClose={() => setDeactivatingUser(null)}
        onConfirm={handleDeactivateConfirm}
        user={deactivatingUser}
        currentUser={currentUser}
      />

      <ReactivateUserModal
        isOpen={!!reactivatingUser}
        onClose={() => setReactivatingUser(null)}
        onConfirm={handleReactivateConfirm}
        user={reactivatingUser}
        currentUser={currentUser}
      />

      <DeleteUserModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        user={deletingUser}
        currentUser={currentUser}
      />
    </div>
  );
}
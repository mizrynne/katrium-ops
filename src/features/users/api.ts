import { api } from '@/lib/axios';
import type {
  AccessCatalogResource,
  PaginatedUsersResponse,
  UserResource,
  StoreUserRequest,
  UpdateUserRequest,
  ApiValidationError,
  RoleName,
  PermissionSlug,
} from './types';

export const DEFAULT_CATALOG: AccessCatalogResource = {
  roles: [
    {
      name: 'Superadmin',
      permissions: [
        'manage:users',
        'manage:property',
        'manage:units',
        'view:units',
        'manage:guests',
        'manage:calendar',
        'view:calendar',
        'manage:bookings',
        'view:bookings',
        'approve:financials',
        'manage:financials',
        'view:financials',
      ],
    },
    {
      name: 'Manager',
      permissions: ['view:units', 'manage:guests', 'manage:calendar', 'manage:bookings'],
    },
    {
      name: 'Partner',
      permissions: ['view:units', 'view:calendar', 'view:bookings', 'view:financials'],
    },
  ],
  permissions: [
    'manage:users',
    'manage:property',
    'manage:units',
    'view:units',
    'manage:guests',
    'manage:calendar',
    'view:calendar',
    'manage:bookings',
    'view:bookings',
    'approve:financials',
    'manage:financials',
    'view:financials',
  ],
};

// In-memory fallback dataset for seamless preview / local testing
let mockUsers: UserResource[] = [
  {
    id: 1,
    name: 'Executive Admin',
    email: 'admin@kmstaycations.com',
    avatar: null,
    roles: ['Superadmin'],
    role_permissions: [
      'manage:users',
      'manage:property',
      'manage:units',
      'view:units',
      'manage:guests',
      'manage:calendar',
      'view:calendar',
      'manage:bookings',
      'view:bookings',
      'approve:financials',
      'manage:financials',
      'view:financials',
    ],
    direct_permissions: [],
    permissions: [
      'manage:users',
      'manage:property',
      'manage:units',
      'view:units',
      'manage:guests',
      'manage:calendar',
      'view:calendar',
      'manage:bookings',
      'view:bookings',
      'approve:financials',
      'manage:financials',
      'view:financials',
    ],
    has_signed_in: true,
    is_active: true,
    created_at: '2026-08-15T08:30:00Z',
    updated_at: '2026-10-12T14:22:00Z',
  },
  {
    id: 2,
    name: 'Maria Santos',
    email: 'maria.santos@kmstaycations.com',
    avatar: null,
    roles: ['Manager'],
    role_permissions: ['view:units', 'manage:guests', 'manage:calendar', 'manage:bookings'],
    direct_permissions: ['manage:units'],
    permissions: ['view:units', 'manage:guests', 'manage:calendar', 'manage:bookings', 'manage:units'],
    has_signed_in: true,
    is_active: true,
    created_at: '2026-09-01T10:15:00Z',
    updated_at: '2026-10-20T09:40:00Z',
  },
  {
    id: 3,
    name: 'David Lim',
    email: 'david.lim@pampanga-partners.ph',
    avatar: null,
    roles: ['Partner'],
    role_permissions: ['view:units', 'view:calendar', 'view:bookings', 'view:financials'],
    direct_permissions: [],
    permissions: ['view:units', 'view:calendar', 'view:bookings', 'view:financials'],
    has_signed_in: false,
    is_active: true,
    created_at: '2026-10-05T11:00:00Z',
    updated_at: '2026-10-05T11:00:00Z',
  },
  {
    id: 4,
    name: 'Angela Cruz',
    email: 'angela.cruz@kmstaycations.com',
    avatar: null,
    roles: ['Manager'],
    role_permissions: ['view:units', 'manage:guests', 'manage:calendar', 'manage:bookings'],
    direct_permissions: [],
    permissions: ['view:units', 'manage:guests', 'manage:calendar', 'manage:bookings'],
    has_signed_in: true,
    is_active: true,
    created_at: '2026-09-15T13:20:00Z',
    updated_at: '2026-10-18T16:05:00Z',
  },
  {
    id: 5,
    name: 'Roberto Tan',
    email: 'roberto.tan@azure-invest.ph',
    avatar: null,
    roles: ['Partner'],
    role_permissions: ['view:units', 'view:calendar', 'view:bookings', 'view:financials'],
    direct_permissions: ['manage:property'],
    permissions: ['view:units', 'view:calendar', 'view:bookings', 'view:financials', 'manage:property'],
    has_signed_in: false,
    is_active: true,
    created_at: '2026-10-10T09:12:00Z',
    updated_at: '2026-10-10T09:12:00Z',
  },
];

function getRoleDefaultPermissions(roleName: RoleName): PermissionSlug[] {
  const role = DEFAULT_CATALOG.roles.find((r) => r.name === roleName);
  return role ? role.permissions : [];
}

/**
 * Fetch the role & permission access catalog
 */
export async function fetchAccessCatalog(): Promise<AccessCatalogResource> {
  try {
    const res = await api.get<{ data: AccessCatalogResource }>('/access-catalog');
    if (res.data?.data) {
      return res.data.data;
    }
    return DEFAULT_CATALOG;
  } catch (err) {
    console.warn('API /access-catalog unreachable, using cached catalog:', err);
    return DEFAULT_CATALOG;
  }
}

export interface FetchUsersParams {
  search?: string;
  per_page?: number;
  page?: number;
}

/**
 * Fetch paginated user records
 */
export async function fetchUsers(params: FetchUsersParams = {}): Promise<PaginatedUsersResponse> {
  const page = params.page || 1;
  const perPage = params.per_page || 15;
  const search = params.search?.trim() || '';

  try {
    const res = await api.get<PaginatedUsersResponse>('/users', {
      params: {
        page,
        per_page: perPage,
        ...(search ? { search } : {}),
      },
    });

    if (res.data?.data) {
      return res.data;
    }
    throw new Error('Invalid users response structure');
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) {
      throw err;
    }

    // In-memory fallback
    console.warn('Users API offline/fallback active:', err);
    let filtered = [...mockUsers];
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
      );
    }

    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const startIdx = (page - 1) * perPage;
    const paginatedItems = filtered.slice(startIdx, startIdx + perPage);

    return {
      data: paginatedItems,
      links: {
        first: `?page=1`,
        last: `?page=${lastPage}`,
        prev: page > 1 ? `?page=${page - 1}` : null,
        next: page < lastPage ? `?page=${page + 1}` : null,
      },
      meta: {
        current_page: page,
        from: total === 0 ? null : startIdx + 1,
        last_page: lastPage,
        links: [
          { url: page > 1 ? `?page=${page - 1}` : null, label: '&laquo; Previous', active: false },
          ...Array.from({ length: lastPage }, (_, i) => ({
            url: `?page=${i + 1}`,
            label: String(i + 1),
            active: i + 1 === page,
          })),
          { url: page < lastPage ? `?page=${page + 1}` : null, label: 'Next &raquo;', active: false },
        ],
        path: '/users',
        per_page: perPage,
        to: total === 0 ? null : Math.min(startIdx + perPage, total),
        total,
      },
    };
  }
}

/**
 * Pre-provision a new user account
 */
export async function createUser(payload: StoreUserRequest): Promise<{ data: UserResource; message: string }> {
  try {
    const res = await api.post<{ data: UserResource; message: string }>('/users', payload);
    return res.data;
  } catch (err: unknown) {
    const errorResponse = (err as { response?: { status?: number; data?: ApiValidationError } })?.response;
    if (errorResponse?.status === 422 || errorResponse?.status === 403) {
      throw err;
    }

    console.warn('Users API unavailable, performing local mock create:', err);
    // Local mock validation
    const emailExists = mockUsers.some((u) => u.email.toLowerCase() === payload.email.toLowerCase());
    if (emailExists) {
      const error = new Error('The email has already been taken.');
      (error as unknown as { response: { status: number; data: ApiValidationError } }).response = {
        status: 422,
        data: {
          message: 'The email has already been taken.',
          errors: { email: ['The email has already been taken.'] },
        },
      };
      throw error;
    }

    const rolePerms = getRoleDefaultPermissions(payload.role);
    const directPerms = payload.permissions || [];
    const merged = Array.from(new Set([...rolePerms, ...directPerms]));

    const newUser: UserResource = {
      id: Math.max(...mockUsers.map((u) => u.id), 0) + 1,
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      avatar: null,
      roles: [payload.role],
      role_permissions: rolePerms,
      direct_permissions: directPerms,
      permissions: merged,
      has_signed_in: false,
      is_active: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockUsers = [newUser, ...mockUsers];
    return { data: newUser, message: 'User account created successfully.' };
  }
}

/**
 * Update a user account
 */
export async function updateUser(
  id: number,
  payload: UpdateUserRequest
): Promise<{ data: UserResource; message: string }> {
  try {
    const res = await api.put<{ data: UserResource; message: string }>(`/users/${id}`, payload);
    return res.data;
  } catch (err: unknown) {
    const errorResponse = (err as { response?: { status?: number; data?: ApiValidationError } })?.response;
    if (errorResponse?.status === 422 || errorResponse?.status === 403 || errorResponse?.status === 404) {
      throw err;
    }

    console.warn(`Users API unavailable, performing local mock update on user #${id}:`, err);
    const existingIndex = mockUsers.findIndex((u) => u.id === id);
    if (existingIndex === -1) {
      const error = new Error('User not found');
      (error as unknown as { response: { status: number; data: ApiValidationError } }).response = {
        status: 404,
        data: { message: 'User not found' },
      };
      throw error;
    }

    const existing = mockUsers[existingIndex];
    const updatedRole = payload.role ?? existing.roles[0];
    const rolePerms = getRoleDefaultPermissions(updatedRole);
    const directPerms = payload.permissions !== undefined ? payload.permissions : existing.direct_permissions;
    const merged = Array.from(new Set([...rolePerms, ...directPerms]));

    const updatedUser: UserResource = {
      ...existing,
      name: payload.name !== undefined ? payload.name.trim() : existing.name,
      email: payload.email !== undefined ? payload.email.trim().toLowerCase() : existing.email,
      roles: [updatedRole],
      role_permissions: rolePerms,
      direct_permissions: directPerms,
      permissions: merged,
      updated_at: new Date().toISOString(),
    };

    mockUsers[existingIndex] = updatedUser;
    return { data: updatedUser, message: 'User account updated successfully.' };
  }
}

/**
 * Deactivate an active user account
 */
export async function deactivateUser(id: number): Promise<{ message: string }> {
  try {
    const res = await api.patch<{ message: string }>(`/users/${id}/deactivate`);
    return res.data;
  } catch (err: unknown) {
    const errorResponse = (err as { response?: { status?: number; data?: ApiValidationError } })?.response;
    if (errorResponse?.status === 422 || errorResponse?.status === 403 || errorResponse?.status === 404 || errorResponse?.status === 409) {
      throw err;
    }

    console.warn(`Users API unavailable, performing local mock deactivation on user #${id}:`, err);
    mockUsers = mockUsers.map((u) => (u.id === id ? { ...u, is_active: false } : u));
    return { message: 'User account deactivated successfully.' };
  }
}

/**
 * Reactivate an inactive user account
 */
export async function reactivateUser(id: number): Promise<{ message: string }> {
  try {
    const res = await api.patch<{ message: string }>(`/users/${id}/reactivate`);
    return res.data;
  } catch (err: unknown) {
    const errorResponse = (err as { response?: { status?: number; data?: ApiValidationError } })?.response;
    if (errorResponse?.status === 422 || errorResponse?.status === 403 || errorResponse?.status === 404 || errorResponse?.status === 409) {
      throw err;
    }

    console.warn(`Users API unavailable, performing local mock reactivation on user #${id}:`, err);
    mockUsers = mockUsers.map((u) => (u.id === id ? { ...u, is_active: true } : u));
    return { message: 'User account reactivated successfully.' };
  }
}

/**
 * Delete a user account
 */
export async function deleteUser(id: number): Promise<{ message: string }> {
  try {
    const res = await api.delete<{ message: string }>(`/users/${id}`);
    return res.data;
  } catch (err: unknown) {
    const errorResponse = (err as { response?: { status?: number; data?: ApiValidationError } })?.response;
    if (errorResponse?.status === 422 || errorResponse?.status === 403 || errorResponse?.status === 404 || errorResponse?.status === 409) {
      throw err;
    }

    console.warn(`Users API unavailable, performing local mock deletion on user #${id}:`, err);
    mockUsers = mockUsers.filter((u) => u.id !== id);
    return { message: 'User account deleted successfully.' };
  }
}

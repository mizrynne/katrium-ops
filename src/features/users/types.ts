// KatriuM API contract: User Management + auth slice.
// Source of truth: user-management.openapi.json (generated from the Laravel API).
// Base URL: {origin}/api/v1 | Auth: Authorization: Bearer <token>

export type RoleName = 'Superadmin' | 'Manager' | 'Partner';

export type PermissionSlug =
  | 'manage:users'
  | 'manage:property'
  | 'manage:units'
  | 'view:units'
  | 'manage:guests'
  | 'manage:calendar'
  | 'view:calendar'
  | 'manage:bookings'
  | 'view:bookings'
  | 'approve:financials'
  | 'manage:financials'
  | 'view:financials';

export interface RoleInfo {
  name: RoleName;
  label: string;
  description: string;
  permissions: PermissionSlug[];
}

export const ROLE_DEFINITIONS: Record<RoleName, { label: string; description: string; badgeColor: string }> = {
  Superadmin: {
    label: 'Owner / Superadmin',
    description: 'Full system privileges. Bypasses all permission checks and can assign any permission.',
    badgeColor: 'bg-amber-500/10 text-amber-700 border-amber-300/40',
  },
  Manager: {
    label: 'Management',
    description: 'Front desk and operations leads. Can manage guests, calendar schedules, and reservations.',
    badgeColor: 'bg-emerald-500/10 text-emerald-700 border-emerald-300/40',
  },
  Partner: {
    label: 'Business Partner',
    description: 'Unit co-owners and external partners with read access to units, calendar, bookings, and financials.',
    badgeColor: 'bg-blue-500/10 text-blue-700 border-blue-300/40',
  },
};

export const PERMISSION_METADATA: Record<PermissionSlug, { label: string; category: string; description: string }> = {
  'manage:users': {
    label: 'Manage Users',
    category: 'System & Administration',
    description: 'Create, modify roles, set permission overrides, or remove user accounts.',
  },
  'manage:property': {
    label: 'Manage Properties',
    category: 'Properties & Units',
    description: 'Configure villa properties, amenities, and global property settings.',
  },
  'manage:units': {
    label: 'Manage Units',
    category: 'Properties & Units',
    description: 'Create, update details, pricing, and maintenance status of condo units and villas.',
  },
  'view:units': {
    label: 'View Units',
    category: 'Properties & Units',
    description: 'Browse condo unit specifications, photos, and current availability status.',
  },
  'manage:guests': {
    label: 'Manage Guests',
    category: 'Guests & Stays',
    description: 'Create and update guest profiles, stay histories, verification IDs, and notes.',
  },
  'manage:calendar': {
    label: 'Manage Calendar',
    category: 'Calendar & Schedules',
    description: 'Block dates, adjust check-in/out schedules, and assign unit availability slots.',
  },
  'view:calendar': {
    label: 'View Calendar',
    category: 'Calendar & Schedules',
    description: 'View the master booking and cleaning schedule across all villas.',
  },
  'manage:bookings': {
    label: 'Manage Bookings',
    category: 'Bookings & Reservations',
    description: 'Create, confirm, reschedule, or cancel guest stay reservations.',
  },
  'view:bookings': {
    label: 'View Bookings',
    category: 'Bookings & Reservations',
    description: 'View reservation details, guest assignments, and stay dates.',
  },
  'approve:financials': {
    label: 'Approve & Send Statements',
    category: 'Financials & Reports',
    description: 'Approve, batch-approve, reopen, and email partner financial statements.',
  },
  'manage:financials': {
    label: 'Manage Financials',
    category: 'Financials & Reports',
    description: 'Record payouts, unit expense disbursements, and reconcile booking collections.',
  },
  'view:financials': {
    label: 'View Financials',
    category: 'Financials & Reports',
    description: 'Access income reports, commission statements, and revenue summaries.',
  },
};

// ---- Auth -----------------------------------------------------------------

/** GET /auth/me (flat, no `data` wrapper) and `user` inside the Google callback response. */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  avatar: string | null;
  roles: RoleName[];
  /** Fully resolved: role permissions + direct overrides. Drive route guards and UI visibility from this. */
  permissions: PermissionSlug[];
}

/** GET /auth/google/redirect */
export interface GoogleRedirectResponse {
  url: string;
}

/** GET /auth/google/callback?code=... */
export interface GoogleCallbackResponse {
  token: string;
  user: AuthUser;
}

// ---- Users ----------------------------------------------------------------

/** UserResource. Item shape for every /users endpoint (wrapped in `data`). */
export interface UserResource {
  id: number;
  name: string;
  email: string;
  avatar: string | null;
  roles: RoleName[];
  role_permissions: PermissionSlug[];
  direct_permissions: PermissionSlug[];
  permissions: PermissionSlug[];
  has_signed_in: boolean;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

/** AccessCatalogResource from GET /access-catalog */
export interface AccessCatalogResource {
  roles: {
    name: RoleName;
    permissions: PermissionSlug[];
  }[];
  permissions: PermissionSlug[];
}

export interface PaginationLink {
  url: string | null;
  label: string;
  active: boolean;
}

export interface PaginatedMeta {
  current_page: number;
  from: number | null;
  last_page: number;
  links: PaginationLink[];
  path: string | null;
  per_page: number;
  to: number | null;
  total: number;
}

export interface PaginatedUsersResponse {
  data: UserResource[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: PaginatedMeta;
}

export interface StoreUserRequest {
  name: string;
  email: string;
  role: RoleName;
  permissions?: PermissionSlug[];
}

export interface UpdateUserRequest {
  name?: string;
  email?: string;
  role?: RoleName;
  permissions?: PermissionSlug[];
}

export interface Paginated<T> {
  data: T[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: PaginatedMeta;
}

export interface Item<T> {
  data: T;
}

export interface ApiError {
  message: string;
}

export interface ValidationError extends ApiError {
  errors: Record<string, string[]>;
}

export interface ApiValidationError {
  message: string;
  errors?: Record<string, string[]>;
}


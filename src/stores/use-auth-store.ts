import { create } from 'zustand';
import type { RoleName, PermissionSlug } from '@/features/users/types';

export interface User {
    id: number;
    name: string;
    email: string;
    avatar: string | null;
    roles: RoleName[];
    permissions: PermissionSlug[];
}

export type AuthUser = User;

export const DEMO_USER: User = {
    id: 1,
    name: 'Executive Admin',
    email: 'admin@kmstaycations.com',
    avatar: null,
    roles: ['Superadmin'],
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
        'view:financials'
    ]
};

interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    login: (user: User, token: string) => void;
    logout: () => void;
    setUser: (user: User) => void;
    updateUser: (patch: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    token: localStorage.getItem('katrium_token'),
    isAuthenticated: !!localStorage.getItem('katrium_token'),

    login: (user, token) => {
        localStorage.setItem('katrium_token', token);
        set({ user, token, isAuthenticated: true });
    },

    logout: () => {
        localStorage.removeItem('katrium_token');
        set({ user: null, token: null, isAuthenticated: false });
    },

    setUser: (user) => set({ user }),

    updateUser: (patch) =>
        set((state) => ({
            user: state.user ? { ...state.user, ...patch } : null,
        })),
}));
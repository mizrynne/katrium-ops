import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

function getInitialTheme(): ThemeMode {
    if (typeof window === 'undefined') return 'light';
    try {
        const stored = localStorage.getItem('katrium-theme');
        if (stored === 'dark' || stored === 'light') return stored;
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

function applyThemeToDom(theme: ThemeMode) {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
        localStorage.setItem('katrium-theme', theme);
    } catch {
        // Ignore storage restrictions
    }
}

interface RateLimitBanner {
    message: string;
    retryAfter?: number;
}

interface UiState {
    isSidebarOpen: boolean;
    theme: ThemeMode;
    serverUnreachable: boolean;
    rateLimitBanner: RateLimitBanner | null;
    permissionErrorBanner: string | null;
    toggleSidebar: () => void;
    setSidebarOpen: (isOpen: boolean) => void;
    toggleTheme: () => void;
    setTheme: (theme: ThemeMode) => void;
    setServerUnreachable: (unreachable: boolean) => void;
    setRateLimitBanner: (banner: RateLimitBanner | null) => void;
    setPermissionErrorBanner: (message: string | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
    isSidebarOpen: true,
    theme: getInitialTheme(),
    serverUnreachable: false,
    rateLimitBanner: null,
    permissionErrorBanner: null,
    toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
    setSidebarOpen: (isOpen) => set({ isSidebarOpen: isOpen }),
    toggleTheme: () =>
        set((state) => {
            const nextTheme: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
            applyThemeToDom(nextTheme);
            return { theme: nextTheme };
        }),
    setTheme: (theme) => {
        applyThemeToDom(theme);
        set({ theme });
    },
    setServerUnreachable: (serverUnreachable) => set({ serverUnreachable }),
    setRateLimitBanner: (rateLimitBanner) => set({ rateLimitBanner }),
    setPermissionErrorBanner: (permissionErrorBanner) => set({ permissionErrorBanner }),
}));
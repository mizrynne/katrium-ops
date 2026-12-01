import axios, { type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/use-auth-store';
import { useUiStore } from '@/stores/use-ui-store';

interface RetryableConfig extends InternalAxiosRequestConfig {
    _retried429?: boolean;
}

export class OfflineDemoError extends Error {
    readonly isOfflineDemo = true;
    readonly code = 'OFFLINE_DEMO';

    constructor(url?: string) {
        super(`Offline demo mode active (${url || 'api'})`);
        this.name = 'OfflineDemoError';
    }
}

export function isOfflineDemoMode(): boolean {
    const apiBase = import.meta.env.VITE_API_URL?.trim();
    if (!apiBase) return true;
    if (typeof window !== 'undefined') {
        return window.localStorage.getItem('katrium_token') === 'demo-token';
    }
    return false;
}

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    },
});

function isApiHostRequest(config?: InternalAxiosRequestConfig): boolean {
    if (!config) return false;
    const apiBase = import.meta.env.VITE_API_URL || '';
    const url = config.url || '';

    // Absolute URL targeting a different origin must never touch auth state
    if (url.startsWith('http://') || url.startsWith('https://')) {
        if (!apiBase) return false;
        try {
            return new URL(url).origin === new URL(apiBase).origin;
        } catch {
            return false;
        }
    }

    // Relative URLs on this axios instance target baseURL (the API host)
    return Boolean(apiBase) || config.baseURL === apiBase;
}

api.interceptors.request.use((config) => {
    if (isOfflineDemoMode()) {
        config.adapter = async () => Promise.reject(new OfflineDemoError(config.url));
        return config;
    }

    const token = typeof window !== 'undefined' ? window.localStorage.getItem('katrium_token') : null;
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => {
        if (isApiHostRequest(response.config)) {
            const ui = useUiStore.getState();
            if (ui.serverUnreachable) ui.setServerUnreachable(false);
            if (ui.rateLimitBanner) ui.setRateLimitBanner(null);
        }
        return response;
    },
    async (error) => {
        if ((error as { isOfflineDemo?: boolean })?.isOfflineDemo) {
            return Promise.reject(error);
        }

        const config = error.config as RetryableConfig | undefined;
        const status: number | undefined = error.response?.status;
        const fromApiHost = isApiHostRequest(config);

        if (import.meta.env.DEV && error.code !== 'ERR_CANCELED') {
            console.error('[API Error]', {
                url: config?.url,
                baseURL: config?.baseURL,
                status: status ?? 'NETWORK_ERROR',
                body: error.response?.data ?? error.message,
            });
        }

        if (!fromApiHost) {
            return Promise.reject(error);
        }

        const ui = useUiStore.getState();

        // Network or CORS failure: server unreachable, preserve session
        if (!error.response && error.code !== 'ERR_CANCELED') {
            if (import.meta.env.VITE_API_URL) {
                ui.setServerUnreachable(true);
            }
            return Promise.reject(error);
        }

        // Only a 401 from the API host ends the session
        if (status === 401) {
            useAuthStore.getState().logout();
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
            return Promise.reject(error);
        }

        // 403: insufficient permission — stay signed in and surface notice
        if (status === 403) {
            const msg = error.response?.data?.message || "You don't have permission for this action.";
            ui.setPermissionErrorBanner(msg);
            return Promise.reject(error);
        }

        // 429: too many requests — show "slow down" and retry after Retry-After header seconds
        if (status === 429 && config) {
            const retryHeader = error.response?.headers?.['retry-after'];
            const retrySeconds = Math.min(30, Math.max(1, Number.parseInt(String(retryHeader || '5'), 10) || 5));
            ui.setRateLimitBanner({
                message: `Too many requests — please slow down. Retrying in ${retrySeconds}s...`,
                retryAfter: retrySeconds,
            });

            if (!config._retried429) {
                config._retried429 = true;
                await new Promise((resolve) => setTimeout(resolve, retrySeconds * 1000));
                return api(config);
            }
        }

        return Promise.reject(error);
    }
);
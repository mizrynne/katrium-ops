import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, isOfflineDemoMode } from '@/lib/axios';
import { DEMO_USER, useAuthStore, type User } from '@/stores/use-auth-store';
import { KmSplashScreen } from './km-splash-screen';

export function AuthInitializer({ children }: { children: ReactNode }) {
    const { token, setUser, logout } = useAuthStore();
    const [isInitializing, setIsInitializing] = useState(true);
    const [showSplash, setShowSplash] = useState(true);

    const handleSplashComplete = useCallback(() => {
        setShowSplash(false);
    }, []);

    useEffect(() => {
        const restoreSession = async () => {
            if (!token) {
                setIsInitializing(false);
                return;
            }

            if (isOfflineDemoMode() || token === 'demo-token') {
                setUser(DEMO_USER);
                setIsInitializing(false);
                return;
            }

            try {
                const response = await api.get<User>('/auth/me');
                setUser(response.data);
            } catch {
                logout();
            } finally {
                setIsInitializing(false);
            }
        };

        restoreSession();
    }, [token, setUser, logout]);

    return (
        <>
            {!isInitializing && children}
            {showSplash && (
                <KmSplashScreen
                    isReady={!isInitializing}
                    onComplete={handleSplashComplete}
                />
            )}
        </>
    );
}
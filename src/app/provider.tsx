import { useEffect } from 'react';
import { RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { router } from './router';
import { queryClient } from '@/lib/query-client';
import { AuthInitializer } from '@/components/auth/auth-initializer';

const scrollTimers = new WeakMap<Element, number>();

export function AppProvider() {
    useEffect(() => {
        const handleScroll = (event: Event) => {
            const rawTarget = event.target;
            const target =
                rawTarget === document
                    ? document.documentElement
                    : rawTarget instanceof Element
                      ? rawTarget
                      : null;

            if (!target) return;

            target.classList.add('is-scrolling');
            const existing = scrollTimers.get(target);
            if (existing !== undefined) {
                window.clearTimeout(existing);
            }

            const timer = window.setTimeout(() => {
                target.classList.remove('is-scrolling');
                scrollTimers.delete(target);
            }, 900);

            scrollTimers.set(target, timer);
        };

        document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
        return () => {
            document.removeEventListener('scroll', handleScroll, { capture: true });
        };
    }, []);

    return (
        <QueryClientProvider client={queryClient}>
            <AuthInitializer>
                <RouterProvider router={router} />
            </AuthInitializer>
        </QueryClientProvider>
    );
}
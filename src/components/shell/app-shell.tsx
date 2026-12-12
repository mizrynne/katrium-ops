import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useMatches } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu } from 'lucide-react';
import { Sidebar } from '@/components/sidebar';
import { ShellBanners } from '@/components/shell/shell-banners';
import { ShellContentSkeleton } from '@/components/shell/shell-skeleton';
import { ShellErrorBoundary } from '@/components/shell/shell-error-boundary';

interface RouteHandle {
  title?: string;
}

export function AppShell() {
  const location = useLocation();
  const matches = useMatches();
  const mainScrollRef = useRef<HTMLDivElement>(null);
  const [mobileDrawerPath, setMobileDrawerPath] = useState<string | null>(null);
  const isMobileDrawerOpen = mobileDrawerPath === location.pathname;

  // Sync browser document title from active route handle
  useEffect(() => {
    const titledMatch = [...matches]
      .reverse()
      .find((m) => Boolean((m.handle as RouteHandle | undefined)?.title));
    const pageTitle = (titledMatch?.handle as RouteHandle | undefined)?.title;
    document.title = pageTitle ? `KtriuM · ${pageTitle}` : 'KtriuM';
  }, [matches]);

  // Reset main viewport scroll on route transitions
  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerPath(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileDrawerOpen]);

  return (
    <div className="flex h-screen bg-[var(--bg-canvas)] font-sans text-[var(--text-primary)] transition-colors overflow-hidden">
      {/* Persistent Desktop Navigation Rail */}
      <Sidebar variant="desktop" className="hidden md:flex" />

      {/* Mobile Navigation Drawer Overlay */}
      <AnimatePresence>
        {isMobileDrawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileDrawerPath(null)}
              className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 h-full"
            >
              <Sidebar
                variant="mobile"
                onNavigate={() => setMobileDrawerPath(null)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Primary Shell Content Region */}
      <main className="flex flex-1 flex-col relative min-w-0">
        {/* Compact Mobile Navigation Trigger Bar (desktop stays headerless) */}
        <div className="md:hidden flex items-center justify-between px-4 py-2.5 bg-[var(--bg-sidebar)] border-b border-[var(--border-subtle)] shrink-0">
          <button
            type="button"
            onClick={() => setMobileDrawerPath(location.pathname)}
            className="inline-flex items-center gap-2.5 text-[var(--text-primary)] cursor-pointer"
            aria-label="Open navigation menu"
            aria-expanded={isMobileDrawerOpen}
          >
            <Menu className="size-5 text-[var(--text-secondary)]" />
            <img
              src="/km-logo.png"
              alt="KM Staycations"
              className="size-7 rounded-md object-cover ring-1 ring-[var(--border-subtle)]"
            />
            <span className="font-serif text-[var(--brand)] font-semibold text-base tracking-tight">
              KM Staycations
            </span>
          </button>
        </div>

        {/* Global Connectivity & API Resilience Banners */}
        <ShellBanners />

        {/* Dynamic Route Viewport */}
        <div
          ref={mainScrollRef}
          className="flex-1 bg-[var(--bg-canvas)] p-6 lg:p-7 overflow-y-auto app-scroll-container"
        >
          <ShellErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<ShellContentSkeleton />}>
              <Outlet />
            </Suspense>
          </ShellErrorBoundary>
        </div>
      </main>
    </div>
  );
}

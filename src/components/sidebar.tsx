import { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { motion } from 'framer-motion';
import {
    LayoutDashboard,
    Calendar,
    PanelLeft,
    PanelLeftClose,
    PanelLeftOpen,
    User,
    LogOut,
    House,
    Users,
    Calculator,
    FileText,
    Sun,
    Moon,
    X,
} from 'lucide-react';
import { useUiStore } from '@/stores/use-ui-store';
import { useAuthStore } from '@/stores/use-auth-store';
import { api } from '@/lib/axios';
import { cn } from '@/lib/utils';
import { PwaInstallButton } from '@/components/shell/pwa-install-button';

interface SidebarProps {
    variant?: 'desktop' | 'mobile';
    onNavigate?: () => void;
    className?: string;
}

export function Sidebar({
    variant = 'desktop',
    onNavigate,
    className,
}: SidebarProps) {
    const { isSidebarOpen, toggleSidebar, theme, toggleTheme } = useUiStore();
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();
    const [isLogoHovered, setIsLogoHovered] = useState(false);
    const [isMenuHovered, setIsMenuHovered] = useState(false);

    const isOnFinancialLedger = location.pathname === '/financial-ledger';
    const isOnFinancialRules = location.pathname === '/financial-rules';
    const ledgerFromReports =
        isOnFinancialLedger &&
        (new URLSearchParams(location.search).get('from') === 'reports' ||
            (location.state as { from?: string } | null)?.from === 'reports');

    const isMobile = variant === 'mobile';
    const isExpanded = isMobile ? true : isSidebarOpen;

    const handleLogout = async () => {
        try {
            await api.post('/auth/logout');
        } catch (error) {
            console.warn('Server logout failed', error);
        } finally {
            logout();
            onNavigate?.();
            navigate('/login', { replace: true });
        }
    };

    const filteredNavItems = useMemo(() => {
        const allNavItems = [
            { name: 'Dashboard', path: '/', icon: LayoutDashboard },
            { name: 'Booking Calendar', path: '/calendar', icon: Calendar, permissions: ['view:calendar', 'manage:calendar'] },
            { name: 'Guest Management', path: '/guests', icon: User, permissions: ['manage:guests', 'view:bookings'] },
            { name: 'Property Management', path: '/units', icon: House, permissions: ['view:units', 'manage:units'] },
            { name: 'Financial Statement', path: '/ledger', icon: Calculator, permissions: ['view:financials', 'manage:financials'] },
            { name: 'Financial Reports', path: '/reports', icon: FileText, permissions: ['view:financials', 'manage:financials', 'approve:financials'] },
            { name: 'User Management', path: '/users', icon: Users, permissions: ['manage:users'] }
        ];

        if (!user) return [];

        const isSuperAdmin = user.roles.includes('Superadmin');

        return allNavItems.filter((item) => {
            if (isSuperAdmin) return true;
            if (!item.permissions || item.permissions.length === 0) return true;
            return item.permissions.some((permission) => (user.permissions as string[]).includes(permission));
        });
    }, [user]);

    return (
        <motion.aside
            initial={false}
            animate={isMobile ? { width: 260 } : { width: isSidebarOpen ? 240 : 72 }}
            className={cn(
                'flex flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] h-screen sticky top-0 select-none transition-colors shrink-0',
                className
            )}
        >
            <div className="flex pt-5 pb-1 pl-4 pr-3 items-center">
                <button
                    type="button"
                    onClick={isMobile ? undefined : toggleSidebar}
                    disabled={isExpanded}
                    onMouseEnter={() => setIsLogoHovered(true)}
                    onMouseLeave={() => setIsLogoHovered(false)}
                    className="cursor-pointer disabled:cursor-default"
                    aria-label={isExpanded ? 'KM Staycations' : 'Expand sidebar'}
                >
                    {isLogoHovered && !isExpanded ? (
                        <div className="flex items-center justify-center size-8 min-w-8 rounded-lg hover:bg-[var(--bg-hover)] ml-[2px]">
                            <PanelLeftOpen className="size-4.5 text-[var(--text-secondary)]" />
                        </div>
                    ) : (
                        <img
                            src="/km-logo.png"
                            className={cn(
                                'size-8 min-w-8 object-cover rounded-lg shrink-0 ',
                                isExpanded ? '' : 'ml-[2px]'
                            )}
                            alt="KM Staycations"
                        />
                    )}
                </button>

                {isExpanded && (
                    <>
                        <span className="font-serif text-[var(--brand)] font-semibold text-base tracking-tight ml-2.5 whitespace-nowrap truncate">
                            KM Staycations
                        </span>

                        {isMobile ? (
                            <button
                                type="button"
                                onClick={onNavigate}
                                className="ml-auto p-1.5 rounded-md shrink-0 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                                aria-label="Close navigation menu"
                            >
                                <X className="size-4 text-[var(--text-secondary)]" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={toggleSidebar}
                                onMouseEnter={() => setIsMenuHovered(true)}
                                onMouseLeave={() => setIsMenuHovered(false)}
                                className="ml-auto p-1.5 rounded-md shrink-0 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                                title="Collapse sidebar"
                                aria-label="Collapse sidebar"
                            >
                                {isMenuHovered ? (
                                    <PanelLeftClose className="size-4 text-[var(--text-secondary)]" />
                                ) : (
                                    <PanelLeft className="size-4 text-[var(--text-secondary)]" />
                                )}
                            </button>
                        )}
                    </>
                )}
            </div>

            <nav className="flex-1 mt-4 px-3 py-3 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
                {filteredNavItems.map((item) => {
                    const forcedActive =
                        (isOnFinancialRules && item.path === '/ledger') ||
                        (isOnFinancialLedger &&
                            ((ledgerFromReports && item.path === '/reports') ||
                                (!ledgerFromReports && item.path === '/ledger')));

                    return (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.path === '/'}
                            onClick={() => onNavigate?.()}
                            className={({ isActive }) =>
                                cn(
                                    'flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors font-medium overflow-hidden border',
                                    isActive || forcedActive
                                        ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] border-[var(--nav-active-border)] shadow-2xs'
                                        : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                                )
                            }
                        >
                            <item.icon className="size-4 shrink-0 opacity-90" />
                            {isExpanded && (
                                <span className="text-[13px] whitespace-nowrap truncate">{item.name}</span>
                            )}
                        </NavLink>
                    );
                })}
            </nav>

            {isExpanded ? (
                <div className="mx-3 my-4 pt-3 border-t border-[var(--border-subtle)] overflow-hidden space-y-1">
                    <div className="flex items-center gap-3 px-2.5 py-2 rounded-lg whitespace-nowrap">
                        {user?.avatar ? (
                            <img
                                src={user.avatar}
                                alt={user.name}
                                className="size-8 min-w-8 object-cover rounded-full shrink-0 border border-[var(--border-strong)]"
                            />
                        ) : (
                            <div className="size-8 min-w-8 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
                                <User className="size-3.5 shrink-0" />
                            </div>
                        )}
                        <div className="flex flex-col gap-0.5 overflow-hidden">
                            <span className="text-xs font-medium text-[var(--text-primary)] truncate">{user?.name}</span>
                            <span className="text-[var(--text-muted)] text-[10.5px] truncate">{user?.email}</span>
                        </div>
                    </div>

                    <PwaInstallButton />

                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg transition-colors font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                    >
                        {theme === 'dark' ? (
                            <Sun className="size-3.5 shrink-0" />
                        ) : (
                            <Moon className="size-3.5 shrink-0" />
                        )}
                        <span className="text-xs">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg transition-colors font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                    >
                        <LogOut className="size-3.5 shrink-0" />
                        <span className="text-xs">Sign Out</span>
                    </button>
                </div>
            ) : (
                <div className="flex flex-col items-center gap-2 pb-4 pt-3 mx-3 border-t border-[var(--border-subtle)]">
                    <PwaInstallButton compact />

                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="size-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                    >
                        {theme === 'dark' ? (
                            <Sun className="size-4 shrink-0" />
                        ) : (
                            <Moon className="size-4 shrink-0" />
                        )}
                    </button>

                    {user?.avatar ? (
                        <img
                            src={user.avatar}
                            alt={user.name}
                            className="size-8 min-w-8 object-cover rounded-full shrink-0 border border-[var(--border-strong)]"
                        />
                    ) : (
                        <div className="size-8 min-w-8 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
                            <User className="size-3.5 shrink-0" />
                        </div>
                    )}
                </div>
            )}
        </motion.aside>
    );
}
import { lazy } from 'react';

export const LoginPage = lazy(() => import('./routes/login'));
export const AuthCallbackPage = lazy(() => import('./routes/auth-callback'));
export const DashboardPage = lazy(() => import('./routes/dashboard'));
export const BookingCalendarPage = lazy(() => import('./routes/booking-calendar'));
export const UnitManagementPage = lazy(() => import('./routes/unit-management'));
export const GuestManagementPage = lazy(() => import('./routes/guest-management'));
export const FinancialStatementPage = lazy(() => import('./routes/financial-statement'));
export const FinancialLedgerPage = lazy(() => import('./routes/financial-ledger'));
export const FinancialReportsPage = lazy(() => import('./routes/financial-reports'));
export const FinancialRulesPage = lazy(() => import('./routes/financial-rules'));
export const UserManagementPage = lazy(() => import('./routes/user-management'));
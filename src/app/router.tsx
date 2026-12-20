import { createBrowserRouter } from 'react-router';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { AppLayout } from './layout';
import Login from './routes/login';
import AuthCallback from './routes/auth-callback';
import Dashboard from './routes/dashboard';
import BookingCalendar from './routes/booking-calendar';
import PropertyUnitLayout from './routes/property-unit-layout';
import GuestManagement from './routes/guest-management';
import BookingPortal from './routes/booking-portal';
import FinancialStatement from './routes/financial-statement';
import FinancialLedger from './routes/financial-ledger';
import FinancialReports from './routes/financial-reports';
import FinancialRules from './routes/financial-rules';
import UserManagement from './routes/user-management';
import { NotFound } from '@/components/feedback/not-found';
import { Unauthorized } from '@/components/feedback/unauthorized';

export const router = createBrowserRouter([
    { path: '/login', element: <Login /> },
    { path: '/auth/callback', element: <AuthCallback /> },
    { path: '/unauthorized', element: <Unauthorized /> },
    { path: '*', element: <NotFound /> },
    {   
        path: '/',
        element: <ProtectedRoute />, 
        children: [
            {
                element: <AppLayout />,
                children: [
                    {
                        index: true, 
                        element: <Dashboard />,
                        handle: { title: "Dashboard" }
                    },
                    { 
                        path: 'calendar', 
                        element: <ProtectedRoute requiredPermissions={['view:calendar', 'manage:calendar']} />,
                        handle: { title: "Centralized Calendar" },
                        children: [{ index: true, element: <BookingCalendar /> }]
                    },
                    { 
                        path: 'units', 
                        element: <ProtectedRoute requiredPermissions={['view:units', 'manage:units', 'manage:property']} />,
                        handle: { title: "Property Management" },
                        children: [
                            {
                                element: <PropertyUnitLayout />,
                                children: [
                                    { index: true, element: <div /> },
                                    {
                                        path: 'properties/:propertyId',
                                        element: <div />,
                                        handle: { title: "Property Details" },
                                    },
                                ],
                            },
                        ],
                    },
                    { 
                        path: 'guests', 
                        element: <ProtectedRoute requiredPermissions={['manage:guests']} />,
                        handle: { title: "Guest Management" },
                        children: [{ index: true, element: <GuestManagement /> }]
                    },
                    { 
                        path: 'booking', 
                        element: <ProtectedRoute requiredPermissions={['manage:bookings']} />,
                        handle: { title: "Booking Portal" },
                        children: [{ index: true, element: <BookingPortal /> }]
                    },
                    { 
                        path: 'ledger', 
                        element: <ProtectedRoute requiredPermissions={['view:financials', 'manage:financials']} />,
                        handle: { title: "Financial Statement" },
                        children: [{ index: true, element: <FinancialStatement /> }]
                    },
                    { 
                        path: 'financial-ledger', 
                        element: <ProtectedRoute requiredPermissions={['view:financials', 'manage:financials']} />,
                        handle: { title: "Financial Ledger" },
                        children: [{ index: true, element: <FinancialLedger /> }]
                    },
                    { 
                        path: 'reports', 
                        element: <ProtectedRoute requiredPermissions={['view:financials', 'manage:financials', 'approve:financials']} />,
                        handle: { title: "Financial Reports" },
                        children: [{ index: true, element: <FinancialReports /> }]
                    },
                    { 
                        path: 'financial-rules', 
                        element: <ProtectedRoute requiredPermissions={['manage:financials']} />,
                        handle: { title: "Financial Rules" },
                        children: [{ index: true, element: <FinancialRules /> }]
                    },
                    { 
                        path: 'users', 
                        element: <ProtectedRoute requiredPermissions={['manage:users']} />,
                        handle: { title: "User Management" },
                        children: [{ index: true, element: <UserManagement /> }]
                    },
                ]
            }
        ]
    }
]);
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';

// Context
import { ThemeProvider } from './context/ThemeContext';

// Auth
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const PasswordRecovery = lazy(() => import('./pages/auth/PasswordRecovery'));
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail'));
const HomePage = lazy(() => import('./pages/home/HomePage'));
const Contact = lazy(() => import('./pages/contact/Contact'));

// Layout
import DashboardLayout from './components/layout/DashboardLayout';
import AdminLayout from './components/layout/AdminLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';

// Shared
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'));

// Tenant Pages
const TenantDashboard = lazy(() => import('./pages/tenant/TenantDashboard'));
const BrowseListings = lazy(() => import('./pages/tenant/BrowseListings'));
const ListingDetails = lazy(() => import('./pages/tenant/ListingDetails'));
import PublicListingsLayout from './components/layout/PublicListingsLayout';
const SavedListings = lazy(() => import('./pages/tenant/SavedListings'));
const SavedSearches = lazy(() => import('./pages/tenant/SavedSearches'));
const SuperiorPage = lazy(() => import('./pages/tenant/SuperiorPage'));
const TenantRentalRequests = lazy(
  () => import('./pages/tenant/RentalRequests'),
);
const TenantBookings = lazy(() => import('./pages/tenant/Bookings'));
const AIDetector = lazy(() => import('./pages/tenant/AIDetector'));
const RentEstimator = lazy(() => import('./pages/tenant/RentEstimator'));
const Agreements = lazy(() => import('./pages/tenant/Agreements'));
const Payments = lazy(() => import('./pages/tenant/Payments'));
const Disputes = lazy(() => import('./pages/tenant/Disputes'));
const MaintenanceRequests = lazy(
  () => import('./pages/tenant/MaintenanceRequests'),
);
const Profile = lazy(() => import('./pages/tenant/Profile'));
const ReviewsAndRatings = lazy(
  () => import('./pages/tenant/ReviewsAndRatings'),
);
const PostProperty = lazy(() => import('./pages/tenant/PostProperty'));

// Landlord Pages
const LandlordProfile = lazy(() => import('./pages/landlord/Profile'));
const LandlordPostProperty = lazy(
  () => import('./pages/landlord/PostProperty'),
);
const MyProperties = lazy(() => import('./pages/landlord/MyProperties'));
const MyTenants = lazy(() => import('./pages/landlord/MyTenants'));
const PendingApplications = lazy(
  () => import('./pages/landlord/PendingApplications'),
);
const LandlordAgreements = lazy(() => import('./pages/landlord/Agreements'));
const PaymentsReceived = lazy(
  () => import('./pages/landlord/PaymentsReceived'),
);
const IncomeReport = lazy(() => import('./pages/landlord/IncomeReport'));
const LandlordMaintenanceRequests = lazy(
  () => import('./pages/landlord/MaintenanceRequests'),
);
const LandlordFakeDetector = lazy(
  () => import('./pages/landlord/FakeDetector'),
);
const LandlordDashboard = lazy(
  () => import('./pages/landlord/LandlordDashboard'),
);
const LandlordBookings = lazy(() => import('./pages/landlord/Bookings'));
const LandlordAvailability = lazy(
  () => import('./pages/landlord/Availability'),
);
const LandlordVerification = lazy(
  () => import('./pages/landlord/Verification'),
);
const RentraBoost = lazy(() => import('./pages/landlord/RentraBoost'));
const ChatPage = lazy(() => import('./pages/messages/ChatPage'));

// Admin Pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminProfile = lazy(() => import('./pages/admin/Profile'));
const AdminAllUsers = lazy(() => import('./pages/admin/AllUsers'));
const AdminUserDetails = lazy(() => import('./pages/admin/AdminUserDetails'));
const AdminAllDisputes = lazy(() => import('./pages/admin/AllDisputes'));
const AdminPlatformAnalytics = lazy(() => import('./pages/admin/Analytics'));
const AdminMessages = lazy(() => import('./pages/admin/Messages'));
const AdminResourcePage = lazy(() => import('./pages/admin/AdminResourcePage'));
const VerificationQueue = lazy(() => import('./pages/admin/VerificationQueue'));
const NotificationsPage = lazy(
  () => import('./pages/notifications/NotificationsPage'),
);
const SupportPage = lazy(() => import('./pages/support/SupportPage'));
const SupportTickets = lazy(() => import('./pages/admin/SupportTickets'));
const Viewings = lazy(() => import('./pages/dashboard/Viewings'));
const AreaInsights = lazy(() => import('./pages/dashboard/AreaInsights'));
const CompareListings = lazy(() => import('./pages/tenant/CompareListings'));
const RentraAI = lazy(() => import('./pages/dashboard/RentraAI'));
import { useAuthStore } from './store/authStore';

function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-5 text-center text-[var(--text)]">
      <div className="max-w-md">
        <p className="text-sm font-semibold uppercase tracking-widest text-[var(--green-soft)]">
          404 · Page not found
        </p>
        <h1 className="mt-3 text-3xl font-semibold">
          We couldn't find that page.
        </h1>
        <p className="mt-3 text-sm leading-6 text-text-muted">
          The link may be outdated, or the address may have been typed
          incorrectly.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
        >
          Go to Rentra home
        </Link>
      </div>
    </main>
  );
}

function HomeEntry() {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized)
    return (
      <div role="status" className="p-6 text-center">
        Restoring your session…
      </div>
    );
  const roles = user?.roles ?? (user?.role ? [user.role] : []);
  return roles.includes('ADMIN') ? (
    <Navigate to="/admin" replace />
  ) : (
    <HomePage />
  );
}

function LegacyWorkspaceRedirect({
  workspace,
}: {
  workspace: 'tenant' | 'landlord';
}) {
  const { pathname, search, hash } = useLocation();
  const subpath = pathname
    .replace(new RegExp(`^/${workspace}/?`), '')
    .replace(/\/$/, '');
  const mappings: Record<string, string> =
    workspace === 'tenant'
      ? {
          '': '',
          listings: 'listings',
          saved: 'saved',
          'saved-searches': 'saved-searches',
          post: 'enable-hosting',
          'rental-requests': 'my-requests',
          bookings: 'my-bookings',
          messages: 'messages',
          notifications: 'notifications',
          detector: 'fake-detector',
          estimator: 'rent-estimator',
          trust: 'trust-scores',
          agreement: 'my-agreements',
          payments: 'my-payments',
          disputes: 'disputes',
          maintenance: 'my-maintenance',
          profile: 'profile',
          reviews: 'my-reviews',
          settings: 'settings',
        }
      : {
          '': '',
          properties: 'properties',
          post: 'post-property',
          boost: 'boost',
          bookings: 'property-bookings',
          availability: 'availability',
          verification: 'host-verification',
          messages: 'messages',
          notifications: 'notifications',
          tenants: 'tenants',
          applications: 'received-requests',
          agreements: 'property-agreements',
          payments: 'received-payments',
          income: 'income',
          estimator: 'rent-estimator',
          detector: 'host-detector',
          trust: 'host-trust',
          maintenance: 'property-maintenance',
          profile: 'host-profile',
          reviews: 'host-reviews',
          settings: 'settings',
        };
  const listingDetails = subpath.match(/^listings\/([^/]+)$/);
  const destination = listingDetails
    ? `/dashboard/listings/${listingDetails[1]}`
    : workspace === 'landlord' && !subpath
      ? '/dashboard/landlord'
      : mappings[subpath] !== undefined
        ? `/dashboard${mappings[subpath] ? `/${mappings[subpath]}` : ''}`
        : '/dashboard';

  return <Navigate to={`${destination}${search}${hash}`} replace />;
}

function LandlordCapabilityRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={['LANDLORD']}>{children}</ProtectedRoute>
  );
}

function NonAdminLandlordRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const roles = user?.roles ?? (user?.role ? [user.role] : []);
  return roles.includes('ADMIN') ? (
    <Navigate to="/admin" replace />
  ) : (
    <>{children}</>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

function AppContent() {
  const initializeAuth = useAuthStore((state) => state.initialize);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--surface)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            fontSize: '13px',
          },
        }}
      />
      <Suspense
        fallback={
          <main
            role="status"
            className="flex min-h-[50vh] items-center justify-center bg-[var(--bg)] p-6 text-sm text-[var(--text-muted)]"
          >
            Loading Rentra…
          </main>
        }
      >
        <Routes>
          {/* Public */}
          <Route path="/" element={<HomeEntry />} />
          <Route element={<PublicListingsLayout />}>
            <Route path="/listings" element={<BrowseListings />} />
            <Route path="/listings/:id" element={<ListingDetails />} />
            <Route path="/compare" element={<CompareListings />} />
          </Route>
          <Route element={<PublicListingsLayout />}>
            <Route
              path="/favorites"
              element={
                <ProtectedRoute allowedRoles={['TENANT', 'LANDLORD']}>
                  <SavedListings />
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<PasswordRecovery />} />
          <Route path="/reset-password" element={<PasswordRecovery />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/help" element={<Contact />} />

          {/* Shared - Settings */}
          <Route
            path="/settings"
            element={
              <ProtectedRoute allowedRoles={['TENANT', 'LANDLORD']}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/settings"
            element={
              <ProtectedRoute allowedRoles={['TENANT', 'LANDLORD']}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Separate tenant and approved landlord workspaces */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['TENANT', 'LANDLORD']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<TenantDashboard />} />
            <Route
              path="landlord"
              element={
                <LandlordCapabilityRoute>
                  <LandlordDashboard />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="listings" element={<BrowseListings />} />
            <Route path="listings/:id" element={<ListingDetails />} />
            <Route path="viewings" element={<Viewings />} />
            <Route path="areas" element={<AreaInsights />} />
            <Route path="ai" element={<RentraAI />} />
            <Route path="saved" element={<SavedListings />} />
            <Route path="saved-searches" element={<SavedSearches />} />
            <Route
              path="superior"
              element={
                <ProtectedRoute allowedRoles={['TENANT']}>
                  <SuperiorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="enable-hosting"
              element={
                <NonAdminLandlordRoute>
                  <PostProperty />
                </NonAdminLandlordRoute>
              }
            />
            <Route
              path="post-property"
              element={
                <LandlordCapabilityRoute>
                  <LandlordPostProperty />
                </LandlordCapabilityRoute>
              }
            />
            <Route
              path="properties"
              element={
                <LandlordCapabilityRoute>
                  <MyProperties />
                </LandlordCapabilityRoute>
              }
            />
            <Route
              path="received-requests"
              element={
                <LandlordCapabilityRoute>
                  <PendingApplications />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="my-requests" element={<TenantRentalRequests />} />
            <Route path="my-bookings" element={<TenantBookings />} />
            <Route
              path="property-bookings"
              element={
                <LandlordCapabilityRoute>
                  <LandlordBookings />
                </LandlordCapabilityRoute>
              }
            />
            <Route
              path="availability"
              element={
                <LandlordCapabilityRoute>
                  <LandlordAvailability />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="my-agreements" element={<Agreements />} />
            <Route path="rental-history" element={<Agreements />} />
            <Route
              path="property-agreements"
              element={
                <LandlordCapabilityRoute>
                  <LandlordAgreements />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="my-payments" element={<Payments />} />
            <Route
              path="received-payments"
              element={
                <LandlordCapabilityRoute>
                  <PaymentsReceived />
                </LandlordCapabilityRoute>
              }
            />
            <Route
              path="income"
              element={
                <LandlordCapabilityRoute>
                  <IncomeReport />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="messages" element={<ChatPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="support" element={<SupportPage />} />
            <Route path="disputes" element={<Disputes />} />
            <Route path="my-maintenance" element={<MaintenanceRequests />} />
            <Route
              path="property-maintenance"
              element={
                <LandlordCapabilityRoute>
                  <LandlordMaintenanceRequests />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="fake-detector" element={<AIDetector />} />
            <Route
              path="host-detector"
              element={
                <LandlordCapabilityRoute>
                  <LandlordFakeDetector />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="rent-estimator" element={<RentEstimator />} />
            <Route path="reviews-trust" element={<ReviewsAndRatings />} />
            <Route path="trust-scores" element={<ReviewsAndRatings />} />
            <Route
              path="host-trust"
              element={
                <LandlordCapabilityRoute>
                  <ReviewsAndRatings />
                </LandlordCapabilityRoute>
              }
            />
            <Route
              path="host-verification"
              element={
                <ProtectedRoute allowedRoles={['TENANT', 'LANDLORD']}>
                  <LandlordVerification />
                </ProtectedRoute>
              }
            />
            <Route
              path="tenants"
              element={
                <LandlordCapabilityRoute>
                  <MyTenants />
                </LandlordCapabilityRoute>
              }
            />
            <Route
              path="boost"
              element={
                <LandlordCapabilityRoute>
                  <RentraBoost />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="profile" element={<Profile />} />
            <Route
              path="host-profile"
              element={
                <LandlordCapabilityRoute>
                  <LandlordProfile />
                </LandlordCapabilityRoute>
              }
            />
            <Route path="my-reviews" element={<ReviewsAndRatings />} />
            <Route
              path="host-reviews"
              element={
                <LandlordCapabilityRoute>
                  <ReviewsAndRatings />
                </LandlordCapabilityRoute>
              }
            />
          </Route>

          {/* Keep old bookmarks working, but send them into the one dashboard. */}
          <Route
            path="/tenant/*"
            element={<LegacyWorkspaceRedirect workspace="tenant" />}
          />
          <Route
            path="/landlord/*"
            element={<LegacyWorkspaceRedirect workspace="landlord" />}
          />

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="listings" element={<AdminResourcePage />} />
            <Route path="listings/:id" element={<ListingDetails />} />
            <Route
              path="approvals"
              element={<VerificationQueue kind="ALL" />}
            />
            <Route
              path="user-verification"
              element={<VerificationQueue kind="USER" />}
            />
            <Route
              path="property-verification"
              element={<VerificationQueue kind="PROPERTY" />}
            />
            <Route path="reported" element={<AdminResourcePage />} />
            <Route path="users" element={<AdminAllUsers key="users" />} />
            <Route path="users/:id" element={<AdminUserDetails />} />
            <Route
              path="users/tenants"
              element={<AdminAllUsers key="tenants" />}
            />
            <Route
              path="users/landlords"
              element={<AdminAllUsers key="landlords" />}
            />
            <Route
              path="users/verified"
              element={<AdminAllUsers key="verified" />}
            />
            <Route
              path="users/banned"
              element={<AdminAllUsers key="banned" />}
            />
            <Route path="messages" element={<AdminMessages />} />
            <Route path="support" element={<SupportTickets />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="reviews" element={<AdminResourcePage />} />
            <Route path="properties" element={<AdminResourcePage />} />
            <Route path="apartments" element={<AdminResourcePage />} />
            <Route path="flats" element={<AdminResourcePage />} />
            <Route path="houses" element={<AdminResourcePage />} />
            <Route path="portions" element={<AdminResourcePage />} />
            <Route path="rooms" element={<AdminResourcePage />} />
            <Route path="studios" element={<AdminResourcePage />} />
            <Route path="farmhouses" element={<AdminResourcePage />} />
            <Route path="pg" element={<AdminResourcePage />} />
            <Route path="shared-rooms" element={<AdminResourcePage />} />
            <Route path="other-properties" element={<AdminResourcePage />} />
            <Route path="guest-houses" element={<AdminResourcePage />} />
            <Route path="hosts" element={<AdminResourcePage />} />
            <Route path="hotels" element={<AdminResourcePage />} />
            <Route path="hostels" element={<AdminResourcePage />} />
            <Route path="bookings" element={<AdminResourcePage />} />
            <Route path="rental-requests" element={<AdminResourcePage />} />
            <Route path="agreements" element={<AdminResourcePage />} />
            <Route path="payments" element={<AdminResourcePage />} />
            <Route path="reports" element={<AdminResourcePage />} />
            <Route
              path="verification"
              element={<VerificationQueue kind="ALL" />}
            />
            <Route path="audit" element={<AdminResourcePage />} />
            <Route path="disputes" element={<AdminAllDisputes />} />
            <Route path="disputes/open" element={<AdminAllDisputes />} />
            <Route path="disputes/resolved" element={<AdminAllDisputes />} />
            <Route path="analytics" element={<AdminPlatformAnalytics />} />
            <Route path="ai" element={<RentraAI admin />} />
            <Route path="profile" element={<AdminProfile />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

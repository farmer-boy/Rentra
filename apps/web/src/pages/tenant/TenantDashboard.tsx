import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useNavigate } from 'react-router-dom';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Pill from '../../components/ui/Pill';
import {
  ShieldAlert,
  Lightbulb,
  Star,
  FileText,
  CreditCard,
  Home,
  Sparkles,
  Heart,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { usersAPI } from '../../api/users';
import { agreementsAPI } from '../../api/agreements';
import { disputesAPI } from '../../api/disputes';
import { reportsAPI } from '../../api/reports';
import {
  recommendationsAPI,
  type RecommendationResponse,
} from '../../api/recommendations';
import { favoritesAPI } from '../../api/favorites';
import { useTimeGreeting } from '../../utils/useTimeGreeting';

interface Profile {
  trustScore: number | null;
}

interface DashboardAgreement {
  id: string;
  tenantId: string;
  listingId: string;
  status: string;
  monthlyRent: number;
  startDate: string;
  endDate: string | null;
  listing?: { title?: string; address?: string } | null;
  property?: { title?: string; city?: string; area?: string } | null;
}

export default function TenantDashboard() {
  const { user } = useAuthStore();
  const greeting = useTimeGreeting();
  const navigate = useNavigate();
  const [tenantAgreements, setTenantAgreements] = useState<
    DashboardAgreement[]
  >([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [signedAgreementCount, setSignedAgreementCount] = useState<
    number | null
  >(null);
  const [agreementsLoading, setAgreementsLoading] = useState(true);
  const [agreementsError, setAgreementsError] = useState(false);
  const [resolvedDisputeCount, setResolvedDisputeCount] = useState<
    number | null
  >(null);
  const [disputesLoading, setDisputesLoading] = useState(true);
  const [disputesError, setDisputesError] = useState(false);
  const [fakeReportCount, setFakeReportCount] = useState<number | null>(null);
  const [fakeReportsLoading, setFakeReportsLoading] = useState(true);
  const [fakeReportsError, setFakeReportsError] = useState(false);
  const [recommendations, setRecommendations] =
    useState<RecommendationResponse | null>(null);
  const [recommendationsError, setRecommendationsError] = useState(false);
  const [recommendationAction, setRecommendationAction] = useState<
    string | null
  >(null);
  const [recommendationActionError, setRecommendationActionError] =
    useState(false);

  const updateRecommendation = async (
    listingId: string,
    type: 'FAVORITED' | 'INTERESTED' | 'NOT_INTERESTED',
    currentlyFavorited = false,
    currentFeedback: 'INTERESTED' | 'NOT_INTERESTED' | null = null,
  ) => {
    setRecommendationAction(listingId);
    setRecommendationActionError(false);
    try {
      if (type === 'FAVORITED' && currentlyFavorited) {
        await favoritesAPI.remove(listingId);
      } else if (type !== 'FAVORITED' && currentFeedback === type) {
        await recommendationsAPI.clearFeedback(listingId);
      } else {
        await recommendationsAPI.recordInteraction(listingId, type);
      }
      const refreshed = await recommendationsAPI.list({ page: 1, limit: 3 });
      setRecommendations(refreshed);
    } catch {
      setRecommendationActionError(true);
    } finally {
      setRecommendationAction(null);
    }
  };

  useEffect(() => {
    let active = true;
    const refreshProfile = () =>
      usersAPI
        .getMe()
        .then((data) => {
          if (active) setProfile(data);
        })
        .catch(() => {
          if (active) setProfileError(true);
        })
        .finally(() => {
          if (active) setProfileLoading(false);
        });
    void refreshProfile();
    const profileTimer = window.setInterval(
      () => void refreshProfile(),
      15_000,
    );
    if (user?.id) {
      recommendationsAPI
        .list({ page: 1, limit: 3 })
        .then((response) => {
          if (active) setRecommendations(response);
        })
        .catch(() => {
          if (active) setRecommendationsError(true);
        });

      agreementsAPI
        .mine<DashboardAgreement>()
        .then((records) => {
          if (!active) return;
          const signedStatuses = new Set([
            'ACTIVE',
            'ENDED',
            'EXPIRED',
            'TERMINATED',
          ]);
          const mine = records.filter(
            (agreement) => agreement.tenantId === user.id,
          );
          setTenantAgreements(mine);
          setSignedAgreementCount(
            mine.filter((agreement) => signedStatuses.has(agreement.status))
              .length,
          );
        })
        .catch(() => {
          if (active) setAgreementsError(true);
        })
        .finally(() => {
          if (active) setAgreementsLoading(false);
        });

      disputesAPI
        .mine({ status: 'RESOLVED', page: 1, limit: 100 })
        .then((response) => {
          if (active) setResolvedDisputeCount(response.totalCount);
        })
        .catch(() => {
          if (active) setDisputesError(true);
        })
        .finally(() => {
          if (active) setDisputesLoading(false);
        });

      reportsAPI
        .confirmedFakeListingReports()
        .then((reports) => {
          if (active) setFakeReportCount(reports.length);
        })
        .catch(() => {
          if (active) setFakeReportsError(true);
        })
        .finally(() => {
          if (active) setFakeReportsLoading(false);
        });
    }
    return () => {
      active = false;
      window.clearInterval(profileTimer);
    };
  }, [user?.id]);

  const rentalHistory = tenantAgreements.filter((agreement) =>
    ['ACTIVE', 'ENDED', 'EXPIRED', 'TERMINATED'].includes(agreement.status),
  );
  const rentedPropertyCount = new Set(
    tenantAgreements
      .filter((agreement) => agreement.status === 'ACTIVE')
      .map((agreement) => agreement.listingId)
      .filter(Boolean),
  ).size;

  const quickActions = [
    {
      icon: <Home size={16} />,
      label: 'Browse Listings',
      path: '/tenant/listings',
      color: 'bg-blue-500/20 text-blue-600',
    },
    {
      icon: <ShieldAlert size={16} />,
      label: 'Fake Detector',
      path: '/tenant/detector',
      color: 'bg-orange-500/15 text-orange-700',
    },
    {
      icon: <Lightbulb size={16} />,
      label: 'Rent Estimator',
      path: '/tenant/estimator',
      color: 'bg-amber-500/20 text-amber-600',
    },
    {
      icon: <Star size={16} />,
      label: 'Trust Scores',
      path: '/tenant/trust',
      color: 'bg-green-500/20 text-green-600',
    },
    {
      icon: <FileText size={16} />,
      label: 'Agreements',
      path: '/tenant/agreement',
      color: 'bg-purple-500/20 text-purple-600',
    },
    {
      icon: <CreditCard size={16} />,
      label: 'Payments',
      path: '/tenant/payments',
      color: 'bg-teal-500/20 text-teal-600',
    },
  ];
  return (
    <div>
      <div className="mb-3">
        <h1 className={`text-lg font-bold tracking-tight text-text`}>
          {greeting}
          {user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''} 👋
        </h1>
        <p className={`text-xs text-text-muted mt-0.5`}>
          Pakistan's rental platform
        </p>
      </div>

      <div className="mb-4">
        <div
          className={`text-xs font-bold mb-2 text-text-muted uppercase tracking-widest`}
        >
          Quick Access
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-1.5 md:gap-2">
          {quickActions.map((action) => (
            <button
              key={action.label}
              onClick={() => navigate(action.path)}
              className={`${action.color} p-2 rounded-lg hover:opacity-90 transition-all text-center flex flex-col items-center gap-1 hover:bg-opacity-25`}
            >
              {action.icon}
              <span className="text-[10px] font-semibold">{action.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 md:gap-3 mb-4">
        {[
          {
            label: 'MY ACTIVE RENTALS',
            value: agreementsLoading
              ? '…'
              : agreementsError
                ? 'Unavailable'
                : rentedPropertyCount,
            change: undefined,
            color: undefined,
            path: '/tenant/agreement?status=ACTIVE',
          },
          {
            label: 'FAKE REPORTS CONFIRMED',
            value: fakeReportsLoading
              ? '…'
              : fakeReportsError
                ? 'Unavailable'
                : (fakeReportCount ?? '—'),
            change: undefined,
            color: 'text-red-600',
            path: '/tenant/detector',
          },
          {
            label: 'SIGNED AGREEMENTS (HISTORY)',
            value: agreementsLoading
              ? '…'
              : agreementsError
                ? 'Unavailable'
                : (signedAgreementCount ?? '—'),
            change: undefined,
            color: 'text-green-600',
            path: '/tenant/agreement?status=SIGNED',
          },
          {
            label: 'DISPUTES RESOLVED',
            value: disputesLoading
              ? '…'
              : disputesError
                ? 'Unavailable'
                : (resolvedDisputeCount ?? '—'),
            change: undefined,
            color: 'text-yellow-600',
            path: '/tenant/disputes?status=RESOLVED',
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => navigate(item.path)}
            className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <StatCard
              label={item.label}
              value={item.value}
              change={item.change}
              color={item.color}
            />
          </button>
        ))}
      </div>

      <Card className="mb-3">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-text">
              <Sparkles size={16} className="text-primary" />
              Recommended for you
            </div>
            <p className="mt-1 text-xs text-text-muted">
              {recommendations?.personalized
                ? 'Ranked from your recent property searches and activity.'
                : 'Available listings to help you get started.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/listings')}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Browse all →
          </button>
        </div>
        {recommendationsError ? (
          <p role="alert" className="py-3 text-xs text-red-500">
            Recommendations are unavailable right now.
          </p>
        ) : !recommendations ? (
          <p className="py-3 text-xs text-text-muted">
            Finding properties that fit your preferences…
          </p>
        ) : recommendations.items.length === 0 ? (
          <p className="py-3 text-xs text-text-muted">
            No available listings match your recent preferences yet. Try
            adjusting your search filters.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {recommendations.items.map(
                ({ property, score, reasons, userInteraction }) => (
                  <article
                    key={property.id}
                    className="rounded-xl border border-border p-3 transition-colors hover:bg-surface-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        void recommendationsAPI
                          .recordInteraction(property.id, 'VIEWED')
                          .catch(() => undefined);
                        navigate(`/dashboard/listings/${property.id}`);
                      }}
                      className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="line-clamp-1 text-xs font-bold text-text">
                          {property.title}
                        </span>
                        <span className="shrink-0 text-xs font-bold text-primary">
                          {score === null ? 'Suggested' : `${score}% match`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-text-muted">
                        {[property.area, property.city]
                          .filter(Boolean)
                          .join(', ') || 'Location not specified'}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-text">
                        Rs {Number(property.price).toLocaleString()} / month
                      </p>
                      <p className="mt-2 line-clamp-2 text-[11px] text-text-muted">
                        {reasons.join(' · ')}
                      </p>
                    </button>
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-2">
                      <button
                        type="button"
                        disabled={recommendationAction === property.id}
                        aria-pressed={Boolean(userInteraction?.favorited)}
                        onClick={() =>
                          void updateRecommendation(
                            property.id,
                            'FAVORITED',
                            Boolean(userInteraction?.favorited),
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-text hover:bg-surface-2 disabled:opacity-50"
                      >
                        <Heart
                          size={13}
                          fill={
                            userInteraction?.favorited ? 'currentColor' : 'none'
                          }
                        />{' '}
                        {userInteraction?.favorited ? 'Saved' : 'Save'}
                      </button>
                      <button
                        type="button"
                        disabled={recommendationAction === property.id}
                        aria-pressed={
                          userInteraction?.feedback === 'INTERESTED'
                        }
                        onClick={() =>
                          void updateRecommendation(
                            property.id,
                            'INTERESTED',
                            false,
                            userInteraction?.feedback ?? null,
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] disabled:opacity-50 ${userInteraction?.feedback === 'INTERESTED' ? 'border-primary bg-primary text-primary-contrast' : 'border-border text-text hover:bg-surface-2'}`}
                      >
                        <ThumbsUp
                          size={13}
                          fill={
                            userInteraction?.feedback === 'INTERESTED'
                              ? 'currentColor'
                              : 'none'
                          }
                        />{' '}
                        Interested
                      </button>
                      <button
                        type="button"
                        disabled={recommendationAction === property.id}
                        aria-pressed={
                          userInteraction?.feedback === 'NOT_INTERESTED'
                        }
                        onClick={() =>
                          void updateRecommendation(
                            property.id,
                            'NOT_INTERESTED',
                            false,
                            userInteraction?.feedback ?? null,
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] disabled:opacity-50 ${userInteraction?.feedback === 'NOT_INTERESTED' ? 'border-primary bg-primary text-primary-contrast' : 'border-border text-text hover:bg-surface-2'}`}
                      >
                        <ThumbsDown
                          size={13}
                          fill={
                            userInteraction?.feedback === 'NOT_INTERESTED'
                              ? 'currentColor'
                              : 'none'
                          }
                        />{' '}
                        Not interested
                      </button>
                    </div>
                  </article>
                ),
              )}
            </div>
            {recommendationActionError && (
              <p role="alert" className="mt-2 text-xs text-red-500">
                Your recommendation feedback could not be saved. Please try
                again.
              </p>
            )}
          </>
        )}
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
        <Card>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xs font-bold text-text`}>
              My Rental History
            </span>
            <button
              onClick={() => navigate('/tenant/agreement?status=SIGNED')}
              className={`text-xs font-mono text-text-muted hover:text-primary-hover`}
            >
              View All →
            </button>
          </div>
          {agreementsLoading ? (
            <p className="py-4 text-xs text-gray-500">
              Loading your rental history…
            </p>
          ) : agreementsError ? (
            <p role="alert" className="py-4 text-xs text-red-500">
              Unable to load your rental history right now.
            </p>
          ) : rentalHistory.length === 0 ? (
            <p className="py-4 text-xs text-gray-500">
              No signed rental history yet. Properties you rent through Rentra
              will appear here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max">
                <thead>
                  <tr className="text-left">
                    {['Property', 'Area', 'Rent', 'Tenancy', 'Status'].map(
                      (h) => (
                        <th
                          key={h}
                          className={`text-xs font-mono text-text-muted border-border tracking-widest pb-2 border-b`}
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rentalHistory.map((agreement) => (
                    <tr
                      key={agreement.id}
                      className="transition-colors hover:bg-surface-2"
                    >
                      <td className="py-2 text-xs text-text-muted">
                        {agreement.listing?.title ??
                          agreement.property?.title ??
                          `Property ${agreement.listingId.slice(0, 8)}`}
                      </td>
                      <td className="py-2 text-xs text-text-muted">
                        {[agreement.property?.area, agreement.property?.city]
                          .filter(Boolean)
                          .join(', ') ||
                          agreement.listing?.address ||
                          '—'}
                      </td>
                      <td className="py-2 text-xs text-green-600">
                        Rs {Number(agreement.monthlyRent).toLocaleString()}
                      </td>
                      <td className="py-2 text-xs text-text-muted">
                        {new Date(agreement.startDate).toLocaleDateString()} –{' '}
                        {agreement.endDate
                          ? new Date(agreement.endDate).toLocaleDateString()
                          : 'Ongoing'}
                      </td>
                      <td className="py-2">
                        <Pill
                          variant={
                            agreement.status === 'ACTIVE'
                              ? 'green'
                              : agreement.status === 'ENDED' ||
                                  agreement.status === 'EXPIRED'
                                ? 'yellow'
                                : 'red'
                          }
                        >
                          {agreement.status}
                        </Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <div className="text-xs font-bold mb-3">My Trust Score</div>
          {profileLoading ? (
            <p className="py-4 text-xs text-gray-500">Loading profile…</p>
          ) : profileError ? (
            <p role="alert" className="py-4 text-xs text-red-500">
              Unable to load your trust score right now.
            </p>
          ) : profile?.trustScore == null ? (
            <p className="py-4 text-xs text-gray-500">
              No trust score is available for your account.
            </p>
          ) : (
            <div className="flex items-center gap-3 py-3">
              <div className="w-16 h-16 rounded-full bg-green-100 border-2 border-green-300 flex flex-col items-center justify-center flex-shrink-0">
                <span className="text-xl font-extrabold text-green-700">
                  {profile.trustScore}
                </span>
                <span className="text-xs text-green-600">/100</span>
              </div>
              <div className="text-xs text-gray-500">
                Overall score reported by your account profile.
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card>
        <div className="text-xs font-bold mb-2">Recent Activity</div>
        <p className="py-3 text-xs text-gray-500">
          Live activity data is not available from the backend.
        </p>
      </Card>
    </div>
  );
}

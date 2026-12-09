import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { aiAPI } from '../../api/ai';
import { ApiError } from '../../api/api-error';
import { adminAPI } from '../../api/admin';
import { listingsAPI } from '../../api/listings';
import { messagesAPI, type ConversationRecord } from '../../api/messages';
import { agreementsAPI } from '../../api/agreements';
import type { Agreement } from '../../api/types';
import { getSavedWorkspace } from '../../components/layout/workspace';

type ListingOption = {
  id: string;
  title: string;
  city?: string;
  type?: string;
  status?: string;
  publicationStatus?: string;
};
type SearchPreviewListing = {
  id: string;
  title: string;
  type?: string;
  city?: string;
  area?: string;
  rent?: number;
  price?: number;
  bedrooms?: number;
  bathrooms?: number;
  images?: Array<{ url: string } | string>;
};

type ToolKey =
  | 'search'
  | 'recommendations'
  | 'copy'
  | 'scan'
  | 'rent'
  | 'agreement'
  | 'chat'
  | 'maintenance'
  | 'reviews'
  | 'risk';
const cards: { key: ToolKey; title: string; description: string }[] = [
  {
    key: 'search',
    title: 'Search helper',
    description: 'Turn a plain-language request into browse filters.',
  },
  {
    key: 'recommendations',
    title: 'Explain recommendations',
    description: 'Show why current rule-based matches fit your preferences.',
  },
  {
    key: 'copy',
    title: 'Listing description draft',
    description:
      'Draft factual copy from details you provide; review before saving.',
  },
  {
    key: 'scan',
    title: 'Listing completeness check',
    description:
      'Check listing fields and repeated image URLs. Photo contents are not analyzed.',
  },
  {
    key: 'rent',
    title: 'Rent guidance',
    description:
      'Compare a rent against Rentra listings where enough comparable data exists.',
  },
  {
    key: 'agreement',
    title: 'Agreement explainer',
    description: 'Summarize key agreement fields in plain language.',
  },
  {
    key: 'chat',
    title: 'Reply draft',
    description:
      'Create a reply suggestion. It will never be sent automatically.',
  },
  {
    key: 'maintenance',
    title: 'Maintenance triage',
    description: 'Suggest a category, urgency, and practical next steps.',
  },
  {
    key: 'reviews',
    title: 'Review overview',
    description:
      'Summarize ratings and optional quick tags; review comments are excluded.',
  },
  {
    key: 'risk',
    title: 'Admin listing checklist',
    description: 'Surface metadata checks for a human moderator.',
  },
];
const roleTools: Record<'tenant' | 'landlord' | 'admin', ToolKey[]> = {
  tenant: [
    'search',
    'recommendations',
    'scan',
    'rent',
    'agreement',
    'chat',
    'maintenance',
    'reviews',
  ],
  landlord: ['copy', 'scan', 'rent', 'agreement', 'chat', 'reviews'],
  admin: [
    'search',
    'recommendations',
    'copy',
    'scan',
    'rent',
    'maintenance',
    'reviews',
    'risk',
  ],
};

function pretty(value: unknown) {
  return JSON.stringify(value, null, 2);
}

export default function RentraAI({ admin = false }: { admin?: boolean }) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [selected, setSelected] = useState<ToolKey>('search');
  const [query, setQuery] = useState('');
  const [listingId, setListingId] = useState('');
  const [agreementId, setAgreementId] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [intent, setIntent] = useState('');
  const [title, setTitle] = useState('');
  const [propertyType, setPropertyType] = useState('APARTMENT');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('Lahore');
  const [rent, setRent] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [consented, setConsented] = useState(false);
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [listingOptions, setListingOptions] = useState<ListingOption[]>([]);
  const [listingTypeFilter, setListingTypeFilter] = useState('ALL');
  const [listingOptionsLoading, setListingOptionsLoading] = useState(false);
  const [listingOptionsError, setListingOptionsError] = useState('');
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [conversationsError, setConversationsError] = useState('');
  const [agreementOptions, setAgreementOptions] = useState<Agreement[]>([]);
  const [agreementOptionsLoading, setAgreementOptionsLoading] = useState(false);
  const [agreementOptionsError, setAgreementOptionsError] = useState('');

  const roles = user?.roles ?? (user?.role ? [user.role] : []);
  const hasAdminRole = roles.includes('ADMIN');
  const hasLandlordRole = roles.includes('LANDLORD');
  const isAdminTools = admin || hasAdminRole;
  const activeToolRole = isAdminTools
    ? 'admin'
    : hasLandlordRole &&
        (!roles.includes('TENANT') ||
          getSavedWorkspace(user?.id) === 'landlord')
      ? 'landlord'
      : 'tenant';
  const available = cards.filter((item) =>
    roleTools[activeToolRole].includes(item.key),
  );

  useEffect(() => {
    if (!roleTools[activeToolRole].includes(selected)) {
      setSelected(roleTools[activeToolRole][0] ?? 'search');
      setResult(null);
      setError('');
    }
  }, [activeToolRole, selected]);

  useEffect(() => {
    if (!['scan', 'risk'].includes(selected)) return;
    let cancelled = false;
    const loadListings = async () => {
      setListingOptionsLoading(true);
      setListingOptionsError('');
      try {
        let options: ListingOption[];
        if (admin || hasAdminRole) {
          const page = await adminAPI.getAllListings({ page: 1, limit: 100 });
          options = page.items.map((item) => ({
            id: item.id,
            title: item.title,
            city: item.city,
            type: item.type,
            status: item.publicationStatus,
          }));
        } else {
          // Load public inventory for tenant-facing checks, including accounts
          // that also carry the landlord role.
          const publicPage = await listingsAPI.getAll<ListingOption>({
            page: 1,
            limit: 100,
          });
          options = publicPage.data.map((listing) => ({
            ...listing,
            status: listing.publicationStatus ?? listing.status ?? 'PUBLISHED',
          }));

          // Landlords can also inspect their own drafts and unpublished listings.
          if (hasLandlordRole) {
            const ownPage = await listingsAPI.getMyListingsPage<ListingOption>({
              page: 1,
              limit: 100,
            });
            const byId = new Map(
              options.map((listing) => [listing.id, listing]),
            );
            ownPage.data.forEach((listing) => byId.set(listing.id, listing));
            options = [...byId.values()];
          }
        }
        if (!cancelled) setListingOptions(options);
      } catch {
        if (!cancelled) {
          setListingOptions([]);
          setListingOptionsError(
            'Could not load listing IDs. You can still paste an ID manually.',
          );
        }
      } finally {
        if (!cancelled) setListingOptionsLoading(false);
      }
    };
    void loadListings();
    return () => {
      cancelled = true;
    };
  }, [admin, hasAdminRole, hasLandlordRole, selected, user?.id]);

  useEffect(() => {
    if (selected !== 'chat') return;
    let cancelled = false;
    setConversationsLoading(true);
    setConversationsError('');
    messagesAPI
      .conversations()
      .then((data) => {
        if (!cancelled)
          setConversations(
            Array.isArray(data) ? (data as ConversationRecord[]) : [],
          );
      })
      .catch(() => {
        if (!cancelled) {
          setConversations([]);
          setConversationsError(
            'Could not load your conversations. Open Messages and try again.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setConversationsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected, user?.id]);

  useEffect(() => {
    if (selected !== 'agreement' || !user?.id || hasAdminRole) return;
    let cancelled = false;
    setAgreementOptionsLoading(true);
    setAgreementOptionsError('');
    agreementsAPI
      .mine<Agreement>()
      .then((data) => {
        if (!cancelled)
          setAgreementOptions(
            data.filter(
              (agreement) =>
                agreement.tenantId === user.id ||
                agreement.landlordId === user.id,
            ),
          );
      })
      .catch(() => {
        if (!cancelled) {
          setAgreementOptions([]);
          setAgreementOptionsError(
            'Could not load your agreements. Open Agreements and try again.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAgreementOptionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected, user?.id, hasAdminRole]);
  const listingTypes = [
    ...new Set(
      listingOptions
        .map((listing) => listing.type)
        .filter((type): type is string => Boolean(type)),
    ),
  ].sort();
  const visibleListingOptions =
    listingTypeFilter === 'ALL'
      ? listingOptions
      : listingOptions.filter((listing) => listing.type === listingTypeFilter);
  const run = async () => {
    if (!consented) {
      setError('Tick the local processing consent box first.');
      return;
    }
    if (selected === 'chat' && !conversationId) {
      setError('Select a conversation from the list first.');
      return;
    }
    if (selected === 'agreement' && !agreementId) {
      setError('Select an agreement from the list first.');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    try {
      let data: unknown;
      switch (selected) {
        case 'search': {
          const parsed = (await aiAPI.parseSearch(query)) as Record<
            string,
            unknown
          >;
          const filters =
            parsed.filters && typeof parsed.filters === 'object'
              ? (parsed.filters as Record<string, unknown>)
              : {};
          const params = Object.fromEntries(
            Object.entries(filters).filter(
              ([, value]) =>
                value !== null &&
                value !== undefined &&
                value !== '' &&
                !(Array.isArray(value) && value.length === 0),
            ),
          );
          const budgetWasSpecified =
            filters.minRent != null || filters.maxRent != null;
          try {
            const page = await listingsAPI.getAll<SearchPreviewListing>({
              ...params,
              availability: 'AVAILABLE',
              ...(!budgetWasSpecified
                ? { sortBy: 'rent', sortOrder: 'asc' }
                : {}),
              page: 1,
              limit: 20,
            });
            const pagination =
              page.pagination && typeof page.pagination === 'object'
                ? (page.pagination as { total?: number })
                : undefined;
            const cheapest = page.data[0];
            data = {
              ...parsed,
              searchResults: page.data,
              searchTotal: pagination?.total ?? page.data.length,
              searchCheapestRent: cheapest
                ? (cheapest.rent ?? cheapest.price ?? null)
                : null,
            };
          } catch (listingError) {
            data = {
              ...parsed,
              searchResults: [],
              searchResultsError:
                listingError instanceof Error
                  ? listingError.message
                  : 'Matching listings could not be loaded. Please try again.',
            };
          }
          break;
        }
        case 'recommendations':
          data = await aiAPI.recommendations();
          break;
        case 'copy':
          data = await aiAPI.listingCopy({
            title,
            type: propertyType,
            city,
            ...(area ? { area } : {}),
          });
          break;
        case 'scan':
          data = admin
            ? await aiAPI.adminRisk(listingId)
            : await aiAPI.scanListing(listingId);
          break;
        case 'rent':
          data = await aiAPI.rentGuidance({
            city,
            propertyType,
            ...(area ? { area } : {}),
            ...(rent ? { rent: Number(rent) } : {}),
            ...(bedrooms ? { bedrooms: Number(bedrooms) } : {}),
          });
          break;
        case 'agreement':
          data = await aiAPI.explainAgreement(agreementId);
          break;
        case 'chat':
          data = await aiAPI.draftReply(conversationId, intent);
          break;
        case 'maintenance':
          data = await aiAPI.triageMaintenance(subject, description);
          break;
        case 'reviews':
          data = await aiAPI.reviewSummary();
          break;
        case 'risk':
          data = await aiAPI.adminRisk(listingId);
          break;
      }
      setResult(data);
    } catch (e) {
      const message =
        e instanceof Error
          ? e.message
          : 'This local assistant could not complete the request.';
      setError(
        e instanceof ApiError && e.status === 404 && message.includes('/ai/')
          ? 'This backend deployment does not include the current AI routes yet. Deploy the latest backend commit, then retry.'
          : message,
      );
    } finally {
      setBusy(false);
    }
  };

  const field = (
    label: string,
    value: string,
    set: (value: string) => void,
    placeholder: string,
    multiline = false,
  ) => (
    <label className="block text-sm text-[var(--text)]">
      {label}
      {multiline ? (
        <textarea
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
          rows={4}
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder={placeholder}
        />
      ) : (
        <input
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder={placeholder}
        />
      )}
    </label>
  );
  const resultRecord =
    result && typeof result === 'object'
      ? (result as Record<string, unknown>)
      : null;
  const parsedFilters =
    resultRecord?.filters && typeof resultRecord.filters === 'object'
      ? (resultRecord.filters as Record<string, unknown>)
      : null;
  const searchBudgetWasSpecified =
    parsedFilters?.minRent != null || parsedFilters?.maxRent != null;
  const recommendationItems = Array.isArray(resultRecord?.items)
    ? (resultRecord.items as Array<Record<string, unknown>>)
    : [];
  const rentRange =
    resultRecord?.rentRange && typeof resultRecord.rentRange === 'object'
      ? (resultRecord.rentRange as Record<string, unknown>)
      : null;

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-5 text-[var(--text)]">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
          Rentra assistant
        </p>
        <h1 className="mt-1 text-3xl font-bold">Local AI tools</h1>
        <p className="mt-2 text-sm text-text-muted">
          These assistants run in Rentra’s backend with local rules. No external
          AI provider or separate AI service is needed.
        </p>
      </header>
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
        Privacy: the selected information is processed by Rentra’s backend only
        for this request; no external AI provider receives it. These are
        explainable local rules, templates, and Rentra-data comparisons—not a
        generative language model. Photo pixels are not analyzed. Check
        suggestions before acting.
      </div>
      {activeToolRole === 'admin' && (
        <p className="text-xs text-text-muted">
          Agreement explanations and reply drafts are limited to the tenant or
          landlord who participates in that agreement or conversation.
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <nav
          aria-label={`${activeToolRole} AI tools`}
          className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"
        >
          <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wide text-text-muted">
            {activeToolRole === 'admin'
              ? 'Admin tools'
              : activeToolRole === 'landlord'
                ? 'Landlord tools'
                : 'Tenant tools'}
          </p>
          {available.map((card) => (
            <button
              key={card.key}
              onClick={() => {
                setSelected(card.key);
                setResult(null);
                setError('');
              }}
              className={`w-full rounded-xl px-3 py-3 text-left ${selected === card.key ? 'bg-primary text-primary-contrast' : 'hover:bg-[var(--surface-muted)]'}`}
            >
              <span className="block font-semibold">{card.title}</span>
              <span className="mt-1 block text-xs opacity-80">
                {card.description}
              </span>
            </button>
          ))}
        </nav>
        <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="text-xl font-semibold">
            {cards.find((c) => c.key === selected)?.title}
          </h2>
          {selected === 'search' &&
            field(
              'What are you looking for?',
              query,
              setQuery,
              '2 bedroom furnished flat in Lahore under Rs. 60,000',
            )}
          {selected === 'copy' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {field(
                'Listing title',
                title,
                setTitle,
                'Bright apartment near ...',
              )}
              {field('City', city, setCity, 'Lahore')}
              {field('Area', area, setArea, 'Gulberg')}
              <label className="block text-sm">
                Property type
                <select
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                  value={propertyType}
                  onChange={(event) => setPropertyType(event.target.value)}
                >
                  {[
                    'APARTMENT',
                    'FLAT',
                    'HOUSE',
                    'PORTION',
                    'ROOM',
                    'HOSTEL',
                    'HOTEL',
                    'PG',
                    'SHARED_ROOM',
                    'STUDIO',
                    'FARMHOUSE',
                    'GUEST_HOUSE',
                    'OTHER',
                  ].map((type) => (
                    <option key={type} value={type}>
                      {type.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {['scan', 'risk'].includes(selected) && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  Property type
                  <select
                    aria-label="Filter listings by property type"
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                    value={listingTypeFilter}
                    onChange={(event) => {
                      setListingTypeFilter(event.target.value);
                      setListingId('');
                    }}
                  >
                    <option value="ALL">All property types</option>
                    {listingTypes.map((type) => (
                      <option key={type} value={type}>
                        {type.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Choose a listing
                  <select
                    aria-label="Choose a listing to scan"
                    className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                    value={listingId}
                    onChange={(event) => setListingId(event.target.value)}
                  >
                    <option value="">
                      {listingOptionsLoading
                        ? 'Loading listings…'
                        : 'Select a listing'}
                    </option>
                    {visibleListingOptions.map((listing) => (
                      <option key={listing.id} value={listing.id}>
                        {listing.title}
                        {listing.city ? ` · ${listing.city}` : ''}
                        {listing.status ? ` · ${listing.status}` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {listingId && (
                <p className="break-all text-xs text-text-muted">
                  Listing ID: <code>{listingId}</code>
                </p>
              )}
              {listingOptionsError && (
                <p role="status" className="text-xs text-amber-700">
                  {listingOptionsError}
                </p>
              )}
              {field(
                'Or paste a listing ID',
                listingId,
                setListingId,
                'Listing ID',
              )}
              {!listingOptionsLoading &&
                !listingOptionsError &&
                visibleListingOptions.length === 0 && (
                  <p className="text-xs text-text-muted">
                    No listings match this property type.
                  </p>
                )}
            </div>
          )}
          {selected === 'rent' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {field('City', city, setCity, 'Lahore')}
              {field('Area (optional)', area, setArea, 'Gulberg')}
              {field('Asking rent (optional)', rent, setRent, '60000')}
              <label className="block text-sm">
                Bedrooms (optional)
                <input
                  type="number"
                  min="0"
                  max="30"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                  value={bedrooms}
                  onChange={(event) => setBedrooms(event.target.value)}
                  placeholder="e.g. 3"
                />
              </label>
              <label className="block text-sm">
                Property type
                <select
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                  value={propertyType}
                  onChange={(event) => setPropertyType(event.target.value)}
                >
                  {[
                    'APARTMENT',
                    'FLAT',
                    'HOUSE',
                    'PORTION',
                    'ROOM',
                    'HOSTEL',
                    'HOTEL',
                    'PG',
                    'SHARED_ROOM',
                    'STUDIO',
                    'FARMHOUSE',
                    'GUEST_HOUSE',
                  ].map((type) => (
                    <option key={type} value={type}>
                      {type.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {selected === 'agreement' && (
            <div className="space-y-2">
              <label className="block text-sm">
                Choose an agreement
                <select
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                  value={agreementId}
                  onChange={(event) => setAgreementId(event.target.value)}
                >
                  <option value="">
                    {agreementOptionsLoading
                      ? 'Loading agreements…'
                      : 'Select an agreement'}
                  </option>
                  {agreementOptions.map((agreement) => {
                    const title =
                      agreement.property?.title ??
                      agreement.listing?.title ??
                      'Rental agreement';
                    const otherParty =
                      agreement.tenantId === user?.id
                        ? agreement.landlord?.fullName
                        : agreement.tenant?.fullName;
                    return (
                      <option key={agreement.id} value={agreement.id}>
                        {title}
                        {otherParty ? ` · ${otherParty}` : ''} ·{' '}
                        {agreement.status} · PKR $
                        {Number(agreement.monthlyRent).toLocaleString()}
                      </option>
                    );
                  })}
                </select>
              </label>
              {agreementOptionsError && (
                <p role="status" className="text-xs text-amber-700">
                  {agreementOptionsError}{' '}
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        hasLandlordRole
                          ? '/landlord/agreements'
                          : '/dashboard/my-agreements',
                      )
                    }
                    className="underline"
                  >
                    Open Agreements
                  </button>
                </p>
              )}
              {!agreementOptionsLoading &&
                !agreementOptionsError &&
                agreementOptions.length === 0 && (
                  <p className="text-xs text-text-muted">
                    No agreements found for this account.
                  </p>
                )}
            </div>
          )}
          {selected === 'chat' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                Choose a conversation
                <select
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                  value={conversationId}
                  onChange={(event) => setConversationId(event.target.value)}
                >
                  <option value="">
                    {conversationsLoading
                      ? 'Loading conversations…'
                      : 'Select a conversation'}
                  </option>
                  {conversations.map((conversation) => {
                    const other =
                      conversation.participant1Id === user?.id
                        ? conversation.participant2
                        : conversation.participant1;
                    const context =
                      conversation.listing?.title ??
                      conversation.property?.title;
                    return (
                      <option key={conversation.id} value={conversation.id}>
                        {other.fullName}
                        {context ? ` · ${context}` : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
              {field(
                'What should the reply address?',
                intent,
                setIntent,
                'Arrange a property viewing',
              )}
              {conversationsError && (
                <p
                  role="status"
                  className="text-xs text-amber-700 sm:col-span-2"
                >
                  {conversationsError}{' '}
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        admin ? '/admin/messages' : '/dashboard/messages',
                      )
                    }
                    className="underline"
                  >
                    Open Messages
                  </button>
                </p>
              )}
              {conversationId && (
                <p className="break-all text-xs text-text-muted sm:col-span-2">
                  Conversation selected. Rentra will use its latest message to
                  prepare the draft.
                </p>
              )}
              {!conversationsLoading &&
                !conversationsError &&
                conversations.length === 0 && (
                  <p className="text-xs text-text-muted sm:col-span-2">
                    No conversations yet. Start or open a chat from Messages
                    first.
                  </p>
                )}
            </div>
          )}
          {selected === 'maintenance' && (
            <div className="space-y-3">
              {field(
                'Issue title',
                subject,
                setSubject,
                'Water leak in bathroom',
              )}
              {field(
                'Describe the problem',
                description,
                setDescription,
                'When it started and what is affected',
                true,
              )}
            </div>
          )}
          {selected === 'recommendations' && (
            <p className="text-sm text-text-muted">
              Uses your Rentra preferences and available published listings.
            </p>
          )}
          {selected === 'reviews' && (
            <p className="text-sm text-text-muted">
              Only visible verified review ratings and quick tags are
              summarized.
            </p>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={consented}
              onChange={(e) => setConsented(e.target.checked)}
              className="mt-1"
            />
            <span>
              I agree to process the fields shown above with Rentra’s local
              assistant for this request.
            </span>
          </label>
          <button
            disabled={
              busy ||
              (selected === 'chat' &&
                (!conversationId || conversationsLoading)) ||
              (selected === 'agreement' &&
                (!agreementId || agreementOptionsLoading))
            }
            onClick={() => void run()}
            className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-contrast disabled:opacity-60"
          >
            {busy ? 'Working…' : 'Get suggestion'}
          </button>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          {result !== null && (
            <>
              {selected === 'search' && (
                <button
                  type="button"
                  onClick={() => {
                    const filters =
                      (result as { filters?: Record<string, unknown> })
                        .filters ?? {};
                    const params = new URLSearchParams();
                    for (const [key, value] of Object.entries(filters))
                      if (
                        value !== null &&
                        value !== undefined &&
                        value !== '' &&
                        !(Array.isArray(value) && value.length === 0)
                      )
                        params.set(
                          key,
                          Array.isArray(value)
                            ? value.join(',')
                            : String(value),
                        );
                    params.set('availability', 'AVAILABLE');
                    if (filters.minRent == null && filters.maxRent == null) {
                      params.set('sortBy', 'rent');
                      params.set('sortOrder', 'asc');
                    }
                    navigate(`/dashboard/listings?${params.toString()}`);
                  }}
                  className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold"
                >
                  Open browse with these filters
                </button>
              )}
              {selected === 'search' && parsedFilters && (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <h3 className="font-semibold">Filters found</h3>
                  <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                    {Object.entries(parsedFilters).map(([key, value]) => {
                      const missingLabels: Record<string, string> = {
                        city: 'Any city',
                        area: 'Any area',
                        minRent: 'No minimum',
                        maxRent: 'No maximum',
                        bedrooms: 'Any bedrooms',
                        furnishedStatus: 'Any',
                        rentalDuration: 'Any',
                      };
                      const isMissing =
                        value === null ||
                        value === '' ||
                        (Array.isArray(value) && value.length === 0);
                      const displayValue = isMissing
                        ? key === 'minRent' &&
                          resultRecord?.searchCheapestRent != null
                          ? `PKR ${Number(resultRecord.searchCheapestRent).toLocaleString()} (lowest listing; informational)`
                          : key === 'amenities'
                            ? 'No amenity filter'
                            : (missingLabels[key] ?? 'Any')
                        : Array.isArray(value)
                          ? value.join(', ')
                          : String(value);
                      return (
                        <div
                          key={key}
                          className="flex justify-between gap-3 border-b border-[var(--border)] py-1"
                        >
                          <dt className="text-text-muted">
                            {key.replace(
                              /[A-Z]/g,
                              (letter) => ` ${letter.toLowerCase()}`,
                            )}
                          </dt>
                          <dd className="text-right font-medium">
                            {displayValue}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                  <p className="mt-3 text-xs text-text-muted">
                    {String(resultRecord?.notice ?? '')}
                  </p>
                  {!searchBudgetWasSpecified && (
                    <p className="mt-2 text-xs font-medium">
                      You did not specify a budget, so available matches are
                      ordered from the lowest rent. The suggested amount comes
                      from actual listings; it is not treated as your personal
                      budget.
                    </p>
                  )}
                </div>
              )}
              {selected === 'search' && (
                <section
                  aria-live="polite"
                  className="space-y-3 rounded-xl border border-[var(--border)] p-4"
                >
                  <h3 className="font-semibold">
                    {!searchBudgetWasSpecified
                      ? 'Lowest-rent matches'
                      : 'Matching listings'}{' '}
                    ({Number(resultRecord?.searchTotal ?? 0)})
                  </h3>
                  {resultRecord?.searchResultsError ? (
                    <div
                      role="alert"
                      className="space-y-2 text-sm text-red-600"
                    >
                      <p>
                        Filters were understood, but listings could not be
                        loaded: {String(resultRecord.searchResultsError)}
                      </p>
                      <button
                        type="button"
                        onClick={() => void run()}
                        className="rounded-lg border border-[var(--border)] px-3 py-2 font-semibold text-[var(--text)]"
                      >
                        Retry search
                      </button>
                    </div>
                  ) : Array.isArray(resultRecord?.searchResults) &&
                    resultRecord.searchResults.length > 0 ? (
                    <>
                      {!searchBudgetWasSpecified &&
                        (() => {
                          const cheapest = (
                            resultRecord.searchResults as SearchPreviewListing[]
                          )[0];
                          return (
                            <p className="rounded-lg bg-[var(--surface-muted)] p-3 text-sm">
                              Cheapest available match:{' '}
                              <strong>
                                {[cheapest.area, cheapest.city]
                                  .filter(Boolean)
                                  .join(', ') || 'location not provided'}
                              </strong>{' '}
                              at{' '}
                              <strong>
                                PKR{' '}
                                {Number(
                                  cheapest.rent ?? cheapest.price ?? 0,
                                ).toLocaleString()}{' '}
                                / month
                              </strong>
                              . This is the lowest actual listing matching your
                              filters; it is not an assumed budget or location
                              preference.
                            </p>
                          );
                        })()}
                      <div className="grid gap-3 sm:grid-cols-2">
                        {(
                          resultRecord.searchResults as SearchPreviewListing[]
                        ).map((listing) => (
                          <article
                            key={listing.id}
                            className="overflow-hidden rounded-xl border border-[var(--border)]"
                          >
                            {Array.isArray(listing.images) &&
                              listing.images[0] && (
                                <img
                                  src={
                                    typeof listing.images[0] === 'string'
                                      ? listing.images[0]
                                      : listing.images[0].url
                                  }
                                  alt={listing.title}
                                  loading="lazy"
                                  className="h-40 w-full object-cover"
                                />
                              )}
                            <div className="p-4">
                              <h4 className="font-semibold">{listing.title}</h4>
                              <p className="mt-1 text-sm text-text-muted">
                                {[listing.area, listing.city]
                                  .filter(Boolean)
                                  .join(', ') || 'Location not provided'}
                                {listing.type
                                  ? ` · ${listing.type.replaceAll('_', ' ')}`
                                  : ''}
                              </p>
                              <p className="mt-2 text-sm font-semibold">
                                PKR{' '}
                                {Number(
                                  listing.rent ?? listing.price ?? 0,
                                ).toLocaleString()}{' '}
                                / month
                              </p>
                              {listing.type === 'HOSTEL' ? (
                                <p className="mt-1 text-xs text-text-muted">
                                  Hostel accommodation · check available rooms
                                  and beds
                                </p>
                              ) : (
                                (listing.bedrooms != null ||
                                  listing.bathrooms != null) && (
                                  <p className="mt-1 text-xs text-text-muted">
                                    {listing.bedrooms ?? '—'} bedrooms ·{' '}
                                    {listing.bathrooms ?? '—'} bathrooms
                                  </p>
                                )
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    `/dashboard/listings/${encodeURIComponent(listing.id)}`,
                                  )
                                }
                                className="mt-3 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-contrast"
                              >
                                View property
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-text-muted">
                      No published, available listings match these filters right
                      now. Try removing a filter or broaden your search.
                    </p>
                  )}
                </section>
              )}
              {selected === 'rent' && (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <p className="text-sm">
                    {String(resultRecord?.summary ?? '')}
                  </p>
                  {rentRange && (
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                      {[
                        ['Low', rentRange.min],
                        ['Median', rentRange.median],
                        ['High', rentRange.max],
                      ].map(([label, value]) => (
                        <div
                          key={String(label)}
                          className="rounded-lg bg-[var(--surface-muted)] p-3"
                        >
                          <p className="text-xs text-text-muted">
                            {String(label)}
                          </p>
                          <p className="mt-1 font-bold">
                            PKR {Number(value).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="mt-3 text-xs text-text-muted">
                    Sample size: {String(resultRecord?.sampleSize ?? 0)} ·{' '}
                    {String(resultRecord?.method ?? '')}
                  </p>
                </div>
              )}
              {selected === 'copy' && resultRecord?.description && (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <h3 className="font-semibold">Draft description</h3>
                  <p className="mt-2 whitespace-pre-line text-sm">
                    {String(resultRecord.description)}
                  </p>
                  {Array.isArray(resultRecord.missingDetails) &&
                    resultRecord.missingDetails.length > 0 && (
                      <p className="mt-3 text-xs text-amber-700">
                        Still confirm: {resultRecord.missingDetails.join(', ')}
                      </p>
                    )}
                </div>
              )}
              {selected === 'scan' || selected === 'risk' ? (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <h3 className="font-semibold">
                    {String(resultRecord?.riskLevel ?? 'Listing check')}
                  </h3>
                  <p className="mt-1 text-xs text-text-muted">
                    {String(resultRecord?.method ?? resultRecord?.notice ?? '')}
                  </p>
                  {Array.isArray(resultRecord?.flags) &&
                  resultRecord.flags.length > 0 ? (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                      {resultRecord.flags.map((flag, index) => (
                        <li key={index}>
                          {typeof flag === 'object' && flag && 'message' in flag
                            ? String(flag.message)
                            : String(flag)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm">
                      No metadata flags were found.
                    </p>
                  )}
                </div>
              ) : null}
              {selected === 'agreement' && resultRecord?.explanation && (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <h3 className="font-semibold">Agreement summary</h3>
                  <p className="mt-2 whitespace-pre-line text-sm">
                    {String(resultRecord.explanation)}
                  </p>
                  <p className="mt-3 text-xs text-text-muted">
                    {String(resultRecord.notice ?? '')}
                  </p>
                </div>
              )}
              {selected === 'chat' && resultRecord?.draft && (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <h3 className="font-semibold">Reply draft</h3>
                  <p className="mt-2 text-sm">{String(resultRecord.draft)}</p>
                  <p className="mt-3 text-xs text-text-muted">
                    {String(resultRecord.notice ?? '')}
                  </p>
                </div>
              )}
              {selected === 'maintenance' && resultRecord?.category && (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-[var(--surface-muted)] px-3 py-1 text-sm font-semibold">
                      {String(resultRecord.category)}
                    </span>
                    <span className="rounded-full bg-[var(--surface-muted)] px-3 py-1 text-sm font-semibold">
                      {String(resultRecord.priority)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm">
                    {String(resultRecord.rationale ?? '')}
                  </p>
                  {Array.isArray(resultRecord.safeNextSteps) && (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                      {resultRecord.safeNextSteps.map((step, index) => (
                        <li key={index}>{String(step)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {selected === 'reviews' && resultRecord && (
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <h3 className="font-semibold">Review summary</h3>
                  <p className="mt-2 text-sm">
                    {String(
                      resultRecord.summary ??
                        'No published reviews are available to summarize.',
                    )}
                  </p>
                  <p className="mt-1 text-xs text-text-muted">
                    {String(resultRecord.count ?? 0)} visible review(s)
                    {resultRecord.averageRating != null
                      ? ` · average ${String(resultRecord.averageRating)}/5`
                      : ''}
                  </p>
                  {Array.isArray(resultRecord.positiveThemes) &&
                    resultRecord.positiveThemes.length > 0 && (
                      <p className="mt-3 text-sm">
                        Common tags: {resultRecord.positiveThemes.join(', ')}
                      </p>
                    )}
                  <p className="mt-3 text-xs text-text-muted">
                    {String(resultRecord.notice ?? '')}
                  </p>
                </div>
              )}
              {selected === 'recommendations' && (
                <div className="space-y-2">
                  {recommendationItems.length ? (
                    recommendationItems.map((item) => (
                      <article
                        key={String(item.id)}
                        className="rounded-xl border border-[var(--border)] p-4"
                      >
                        <div className="flex justify-between gap-3">
                          <h3 className="font-semibold">
                            {String(item.title)}
                          </h3>
                          <span className="text-sm font-bold">
                            {item.score == null
                              ? 'Suggested'
                              : `${String(item.score)} / 100`}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-text-muted">
                          {[item.area, item.city].filter(Boolean).join(', ')} ·
                          PKR {Number(item.rent ?? 0).toLocaleString()}
                        </p>
                        <p className="mt-2 text-xs">
                          {String(item.reason ?? '')}
                        </p>
                      </article>
                    ))
                  ) : (
                    <p className="text-sm text-text-muted">
                      {String(
                        resultRecord?.notice ??
                          'No matching recommendations are available.',
                      )}
                    </p>
                  )}
                </div>
              )}
              <details className="rounded-xl bg-[var(--surface-muted)] p-3">
                <summary className="cursor-pointer text-xs font-semibold">
                  Technical response
                </summary>
                <pre className="mt-3 max-h-[24rem] overflow-auto whitespace-pre-wrap text-xs">
                  {pretty(result)}
                </pre>
              </details>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { verificationAPI } from '../../api/verification';
import { toApiError } from '../../api/api-error';
import Card from '../../components/ui/Card';
import toast from 'react-hot-toast';

interface VerificationItem {
  id: string;
  kind: string;
  status: string;
  submittedAt: string;
  user?: { id: string; fullName: string; email?: string };
  property?: AdminPropertyPreview;
}

interface AdminPropertyPreview {
  id: string;
  title: string;
  description?: string | null;
  propertyType?: string;
  rentalMode?: string;
  price?: number;
  securityDeposit?: number | null;
  bedrooms?: number;
  bathrooms?: number;
  areaSizeSqft?: number | null;
  furnishedStatus?: string;
  city?: string | null;
  area?: string | null;
  address?: string;
  images?: Array<{ url: string; altText?: string | null; sortOrder?: number }>;
  amenities?: Array<{ amenity?: { name: string } }>;
  owner?: { fullName: string; isVerified?: boolean; trustScore?: number };
  listings?: Array<{
    id: string;
    title: string;
    description: string;
    area?: string;
    city?: string;
    rent: number;
    deposit?: number | null;
    rentalDuration: string;
    type: string;
    bedrooms: number;
    bathrooms: number;
    sqft: number;
    furnishedStatus: string;
    photos?: string[];
    images?: Array<{ url: string; altText?: string | null }>;
    amenities?: Array<{ amenity?: { name: string } }>;
    hostelDetails?: { bedCapacity: number; availableBeds: number } | null;
    hostelRooms?: Array<{
      id: string;
      roomNumber: string;
      capacity: number;
      availableBeds: number;
    }>;
  }>;
}

interface VerificationDetail extends VerificationItem {
  details?: unknown;
  evidenceStatus?: string | null;
  evidenceSource?: 'PROPERTY' | 'LANDLORD' | null;
  evidenceAddress?: string | null;
  evidenceAddressMatches?: boolean | null;
  evidenceUrls?: string[];
  documents?: Array<{
    documentType: string;
    mimeType: string;
    url: string;
    expiresAt: string;
  }>;
  duplicatePropertyAddressAccounts?: Array<{ fullName: string; email: string }>;
  reviewNotes?: string | null;
  user?: VerificationItem['user'] & {
    email?: string;
    phone?: string;
    emailVerifiedAt?: string | null;
    phoneVerifiedAt?: string | null;
  };
}

type VerificationQueueKind = 'ALL' | 'USER' | 'PROPERTY';

const isHostNonOwnerSubmission = (details: unknown) =>
  typeof details === 'object' &&
  details !== null &&
  'isOwner' in details &&
  details.isOwner === false;

const requiresDocumentChecklist = (submission: VerificationDetail | null) =>
  Boolean(submission);

function AdminPdfPreview({
  submissionId,
  index,
  title,
}: {
  submissionId: string;
  index: number;
  title: string;
}) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setPreviewUrl('');
    setFailed(false);
    void verificationAPI
      .adminDocument(submissionId, index)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(
          new Blob([blob], { type: 'application/pdf' }),
        );
        setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [submissionId, index]);

  if (!previewUrl) {
    return (
      <div
        className="grid h-72 place-items-center bg-gray-100 p-4 text-center text-sm text-gray-600"
        role="status"
      >
        {failed
          ? 'The PDF could not be loaded. Reopen the submission and try again.'
          : 'Loading secure PDF preview…'}
      </div>
    );
  }

  return (
    <>
      <iframe
        title={`${title} PDF preview`}
        src={previewUrl}
        className="h-72 w-full bg-gray-100"
      />
      <a
        href={previewUrl}
        target="_blank"
        rel="noreferrer"
        className="block p-3 text-xs font-semibold text-blue-700 underline"
      >
        Open PDF in a new tab
      </a>
    </>
  );
}

export default function VerificationQueue({
  kind,
}: {
  kind: VerificationQueueKind;
}) {
  const [searchParams] = useSearchParams();
  const requestedPropertyId = searchParams.get('propertyId');
  const [items, setItems] = useState<VerificationItem[]>([]);
  const [selected, setSelected] = useState<VerificationDetail | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [reviewChecks, setReviewChecks] = useState<Record<string, boolean>>({});
  const [reviewing, setReviewing] = useState(false);
  const queueItems = items.filter(
    (item) =>
      kind === 'ALL' ||
      (kind === 'PROPERTY'
        ? item.kind === 'PROPERTY'
        : item.kind === 'IDENTITY' || item.kind === 'HOST'),
  );

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await verificationAPI.pending<VerificationItem>());
    } catch {
      setError('Verification submissions could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);
  useEffect(() => {
    setSelectedImage(0);
    setRejectReason('');
    setReviewChecks({});
  }, [selected?.id]);

  useEffect(() => {
    if (!requestedPropertyId || selected) return;
    const item = items.find(
      (candidate) =>
        candidate.kind === 'PROPERTY' &&
        candidate.property?.id === requestedPropertyId,
    );
    if (!item) return;
    let active = true;
    void verificationAPI
      .adminDetail<VerificationDetail>(item.id)
      .then((detail) => {
        if (active) setSelected(detail);
      })
      .catch(() => {
        if (active) setError('Submission details could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [items, requestedPropertyId, selected]);

  const selectSubmission = async (id: string) => {
    setError('');
    try {
      setSelected(await verificationAPI.adminDetail<VerificationDetail>(id));
    } catch {
      setError('Submission details could not be loaded.');
    }
  };

  const reviewSubmission = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!selected) return;
    if (decision === 'REJECTED' && !rejectReason.trim()) {
      setError('Enter a reason before rejecting this submission.');
      return;
    }
    if (
      decision === 'APPROVED' &&
      requiresDocumentChecklist(selected) &&
      !checklist.every((item) => reviewChecks[item.id])
    ) {
      setError('Complete the verification checklist before approving.');
      return;
    }
    if (
      decision === 'APPROVED' &&
      requiresDocumentChecklist(selected) &&
      !selected.documents?.length
    ) {
      setError(
        'Required private documents are missing. Reject the submission with a reason so the applicant can resubmit.',
      );
      return;
    }
    setReviewing(true);
    try {
      await verificationAPI.review(selected.id, {
        decision,
        ...(decision === 'REJECTED'
          ? { reviewNotes: rejectReason.trim() }
          : {}),
      });
      toast.success(`Verification ${decision.toLowerCase()}.`);
      setSelected(null);
      await loadQueue();
    } catch (cause) {
      setError(
        toApiError(cause).message ||
          'The verification decision could not be saved. The submission may already have been reviewed.',
      );
      toast.error(
        toApiError(cause).message ||
          'The verification decision could not be saved.',
      );
    } finally {
      setReviewing(false);
    }
  };

  const checklist =
    selected?.kind === 'IDENTITY'
      ? [
          { id: 'name', label: 'Account name matches the name on the CNIC' },
          {
            id: 'selfie',
            label: 'Selfie appears to show the applicant holding the CNIC',
          },
          {
            id: 'validity',
            label: 'CNIC appears valid, unexpired, and unaltered',
          },
          {
            id: 'duplicate-cnic',
            label: 'CNIC checked manually for duplicate accounts',
          },
        ]
      : selected?.kind === 'HOST'
        ? [
            {
              id: 'ownership',
              label:
                'Ownership document matches the submitted property address',
            },
            {
              id: 'bill',
              label: 'Utility bill shows the submitted property address',
            },
            ...(isHostNonOwnerSubmission(selected?.details)
              ? [
                  {
                    id: 'authorization',
                    label: 'Authorization letter / power of attorney is valid',
                  },
                  {
                    id: 'owner-cnic',
                    label:
                      "Property owner's CNIC copy is legible and matches the authorization",
                  },
                ]
              : []),
            {
              id: 'duplicate-address',
              label: 'Property address checked for duplicate accounts',
            },
          ]
        : selected?.kind === 'PROPERTY' && !selected.id.startsWith('property:')
          ? [
              {
                id: 'ownership',
                label: 'Ownership document matches the property address',
              },
              { id: 'bill', label: 'Utility bill shows the property address' },
              ...(isHostNonOwnerSubmission(selected.details)
                ? [
                    {
                      id: 'authorization',
                      label:
                        'Authorization letter / power of attorney is valid',
                    },
                    {
                      id: 'owner-cnic',
                      label:
                        "Property owner's CNIC copy matches the authorization",
                    },
                  ]
                : []),
            ]
          : [];

  const property = selected?.property;
  const listing = property?.listings?.[0];
  const gallery = [
    ...new Set(
      [
        ...(listing?.images ?? []).map((image) => image.url),
        ...(property?.images ?? []).map((image) => image.url),
        ...(listing?.photos ?? []),
      ].filter(Boolean),
    ),
  ];
  const amenities = (
    listing?.amenities?.length ? listing.amenities : (property?.amenities ?? [])
  )
    .map((item) => item.amenity?.name)
    .filter((name): name is string => Boolean(name));
  const price = listing?.rent ?? property?.price;
  const deposit = listing?.deposit ?? property?.securityDeposit;
  const type = listing?.type ?? property?.propertyType;
  const description = listing?.description ?? property?.description;
  const area = listing?.area ?? property?.area;
  const city = listing?.city ?? property?.city;
  const bedrooms = listing?.bedrooms ?? property?.bedrooms;
  const bathrooms = listing?.bathrooms ?? property?.bathrooms;
  const sqft = listing?.sqft ?? property?.areaSizeSqft;
  const furnished = listing?.furnishedStatus ?? property?.furnishedStatus;
  const rentPeriod = listing?.rentalDuration ?? property?.rentalMode;

  return (
    <section className="min-w-0 space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-gray-900 ">
          {kind === 'ALL'
            ? 'Verification Queue'
            : kind === 'PROPERTY'
              ? 'Property Verification'
              : 'User Verification'}
        </h1>
        <p className="mt-1 text-sm text-gray-600 ">
          {kind === 'ALL'
            ? 'Review identity, host, and property submissions.'
            : kind === 'PROPERTY'
              ? 'Review posted properties separately from landlord identity and host checks.'
              : 'Review identity and landlord host verification separately from property posts.'}
        </p>
      </header>
      {error && (
        <p role="alert" className="text-sm text-red-600 ">
          {error}
        </p>
      )}
      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="p-0">
          {loading ? (
            <p className="p-5 text-sm text-gray-500">Loading submissions...</p>
          ) : queueItems.length === 0 ? (
            <p className="p-5 text-sm text-gray-500">
              {kind === 'ALL'
                ? 'No pending verification submissions.'
                : kind === 'PROPERTY'
                  ? 'No pending property reviews.'
                  : 'No pending user verification submissions.'}
            </p>
          ) : (
            <ul className="divide-y divide-gray-100 ">
              {queueItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void selectSubmission(item.id)}
                    aria-pressed={selected?.id === item.id}
                    className={`w-full p-4 text-left hover:bg-gray-50 ${selected?.id === item.id ? 'bg-emerald-50 ring-1 ring-inset ring-emerald-200' : ''}`}
                  >
                    <span className="block text-xs font-bold uppercase tracking-wide text-emerald-800">
                      {item.kind === 'HOST'
                        ? 'Landlord verification'
                        : item.kind === 'IDENTITY'
                          ? 'Identity verification'
                          : 'Property review'}
                    </span>
                    <span className="mt-1 block font-semibold text-gray-900 ">
                      {item.property?.title ?? item.user?.fullName ?? item.id}
                    </span>
                    <span className="mt-1 block text-xs text-gray-500">
                      {item.status} ·{' '}
                      {new Date(item.submittedAt).toLocaleString()} · Click to
                      review
                    </span>
                    {item.user?.email && (
                      <span className="mt-1 block text-xs text-gray-500">
                        {item.user.email}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="min-w-0 p-5">
          {!selected ? (
            <p className="text-sm text-gray-500">
              Select a submission to inspect its information and evidence.
            </p>
          ) : (
            <div className="min-w-0 space-y-4">
              <div>
                <h2 className="font-bold text-gray-900 ">
                  {selected.kind} verification
                </h2>
                <p className="break-all text-xs text-gray-500">{selected.id}</p>
              </div>
              {selected.user && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-gray-500">Name</dt>
                    <dd>{selected.user.fullName}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Email</dt>
                    <dd>{selected.user.email ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Phone</dt>
                    <dd>{selected.user.phone ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Contact verified</dt>
                    <dd>
                      Email {selected.user.emailVerifiedAt ? 'Yes' : 'No'} ·
                      Phone {selected.user.phoneVerifiedAt ? 'Yes' : 'No'}
                    </dd>
                  </div>
                </dl>
              )}
              {property && (
                <section className="min-w-0 w-full max-w-full space-y-4 overflow-hidden rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-5">
                  <h3 className="text-lg font-bold">
                    Property preview{' '}
                    <span className="text-sm font-normal text-text-muted">
                      (tenant view)
                    </span>
                  </h3>
                  <div className="grid min-w-0 max-w-full gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                    <div className="min-w-0 space-y-2">
                      <div className="h-56 overflow-hidden rounded-lg bg-surface2 sm:h-72">
                        {gallery[selectedImage] ? (
                          <img
                            src={gallery[selectedImage]}
                            alt={property.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-sm text-text-muted">
                            No property photos
                          </div>
                        )}
                      </div>
                      {gallery.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto">
                          {gallery.map((url, index) => (
                            <button
                              key={`${url}-${index}`}
                              type="button"
                              aria-label={`Show property photo ${index + 1}`}
                              onClick={() => setSelectedImage(index)}
                              className={`h-14 w-16 shrink-0 overflow-hidden rounded border-2 ${selectedImage === index ? 'border-primary' : 'border-transparent'}`}
                            >
                              <img
                                src={url}
                                alt={`${property.title} ${index + 1}`}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 space-y-3 break-words [overflow-wrap:anywhere]">
                      <p className="text-xs font-bold uppercase tracking-widest text-primary">
                        {type?.replaceAll('_', ' ') ?? 'Property'}
                      </p>
                      <h4 className="text-2xl font-extrabold">
                        {listing?.title ?? property.title}
                      </h4>
                      <p className="text-sm text-text-muted">
                        {[area, city].filter(Boolean).join(', ') ||
                          'Location unavailable'}
                      </p>
                      {price != null && (
                        <p className="text-2xl font-extrabold text-primary">
                          Rs. {Number(price).toLocaleString()}{' '}
                          <span className="text-sm font-medium text-text-muted">
                            / {rentPeriod?.toLowerCase().replaceAll('_', ' ')}
                          </span>
                        </p>
                      )}
                      {type === 'HOSTEL' ? (
                        <div className="grid grid-cols-3 gap-2 text-center text-sm">
                          <div className="rounded-lg border border-border bg-surface2 p-2">
                            <strong>{listing?.hostelRooms?.length ?? 0}</strong>
                            <p className="text-xs text-text-muted">Rooms</p>
                          </div>
                          <div className="rounded-lg border border-border bg-surface2 p-2">
                            <strong>
                              {listing?.hostelDetails?.availableBeds ?? 0}
                            </strong>
                            <p className="text-xs text-text-muted">
                              Beds available
                            </p>
                          </div>
                          <div className="rounded-lg border border-border bg-surface2 p-2">
                            <strong>
                              {listing?.hostelDetails?.bedCapacity ?? 0}
                            </strong>
                            <p className="text-xs text-text-muted">
                              Total beds
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 text-center text-sm">
                          <div className="rounded-lg border border-border bg-surface2 p-2">
                            <strong>{bedrooms ?? '—'}</strong>
                            <p className="text-xs text-text-muted">Bedrooms</p>
                          </div>
                          <div className="rounded-lg border border-border bg-surface2 p-2">
                            <strong>{bathrooms ?? '—'}</strong>
                            <p className="text-xs text-text-muted">Bathrooms</p>
                          </div>
                          <div className="rounded-lg border border-border bg-surface2 p-2">
                            <strong>{sqft ?? '—'}</strong>
                            <p className="text-xs text-text-muted">sqft</p>
                          </div>
                        </div>
                      )}
                      {type === 'HOSTEL' && !!listing?.hostelRooms?.length && (
                        <div className="space-y-1 rounded-lg border border-border p-3 text-xs">
                          <p className="font-semibold">Room inventory</p>
                          {listing.hostelRooms.map((room) => (
                            <p key={room.id}>
                              {room.roomNumber}: {room.availableBeds}/
                              {room.capacity} beds available
                            </p>
                          ))}
                        </div>
                      )}
                      {furnished && (
                        <span className="inline-block rounded-full border border-border bg-surface2 px-3 py-1 text-xs font-semibold">
                          {furnished.replaceAll('_', ' ')}
                        </span>
                      )}
                      {!!amenities.length && (
                        <div className="flex flex-wrap gap-1.5">
                          {amenities.map((amenity) => (
                            <span
                              key={amenity}
                              className="rounded-full border border-border px-2.5 py-1 text-xs text-text-muted"
                            >
                              {amenity}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
                        <div>
                          <p className="text-xs text-text-muted">
                            Security deposit
                          </p>
                          <p className="font-semibold">
                            {deposit
                              ? `Rs. ${Number(deposit).toLocaleString()}`
                              : 'Not specified'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-text-muted">Landlord</p>
                          <p className="font-semibold">
                            {property.owner?.fullName ??
                              selected.user?.fullName ??
                              '—'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-border p-3">
                      <h4 className="mb-2 font-semibold">
                        About this property
                      </h4>
                      <p className="whitespace-pre-line text-sm leading-6 text-text-muted">
                        {description || 'No description provided.'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <h4 className="mb-2 font-semibold">Location</h4>
                      <p className="text-sm">
                        {[area, city].filter(Boolean).join(', ') ||
                          'Location unavailable'}
                      </p>
                      <p className="mt-1 text-xs text-text-muted">
                        {property.address ?? 'Address not provided'}
                      </p>
                    </div>
                  </div>
                </section>
              )}
              {selected.details !== undefined && (
                <div>
                  <h3 className="mb-1 text-sm font-semibold">
                    Submitted details
                  </h3>
                  <pre className="max-h-64 overflow-auto rounded-lg bg-gray-100  p-3 text-xs whitespace-pre-wrap">
                    {JSON.stringify(selected.details, null, 2)}
                  </pre>
                </div>
              )}
              {!!selected.evidenceUrls?.length && (
                <div>
                  <h3 className="mb-1 text-sm font-semibold">
                    Verification evidence ({selected.evidenceUrls.length})
                  </h3>
                  <ul className="space-y-1">
                    {selected.evidenceUrls.map((url) => (
                      <li key={url}>
                        <a
                          className="break-all text-sm text-blue-600 underline"
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!!selected.documents?.length && (
                <section className="space-y-3 rounded-xl border border-border p-4">
                  <div>
                    <h3 className="font-semibold">
                      Private verification documents
                    </h3>
                    <p className="text-xs text-gray-500">
                      Admin-only signed links expire in 5 minutes. Reopen this
                      submission to refresh them.
                    </p>
                    {selected.evidenceSource === 'LANDLORD' &&
                      selected.evidenceAddressMatches === true && (
                        <p className="text-xs text-blue-700">
                          These documents came from the landlord’s verification
                          submission and matched this property’s address.
                        </p>
                      )}
                    {selected.evidenceSource === 'LANDLORD' &&
                      selected.evidenceAddressMatches === false && (
                        <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                          These are the landlord’s latest verification
                          documents, submitted for “
                          {selected.evidenceAddress || 'an unspecified address'}
                          ”. The address did not match exactly; compare the
                          documents with this property manually before approval.
                        </p>
                      )}
                    {selected.evidenceStatus &&
                      selected.evidenceStatus !== 'PENDING' && (
                        <p className="text-xs text-amber-700">
                          These are from the latest{' '}
                          {selected.evidenceStatus.toLowerCase()} submission.
                        </p>
                      )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {selected.documents.map((document, index) => (
                      <article
                        key={document.documentType}
                        className="overflow-hidden rounded-lg border"
                      >
                        <div className="border-b bg-gray-50 px-3 py-2 text-sm font-semibold">
                          {document.documentType
                            .replaceAll('_', ' ')
                            .toLowerCase()}
                        </div>
                        {document.mimeType.startsWith('image/') ? (
                          <a
                            href={document.url}
                            target="_blank"
                            rel="noreferrer"
                            className="block bg-gray-100"
                          >
                            <img
                              src={document.url}
                              alt={document.documentType
                                .replaceAll('_', ' ')
                                .toLowerCase()}
                              className="h-56 w-full object-contain"
                            />
                          </a>
                        ) : document.mimeType.toLowerCase() === 'video/mp4' ? (
                          <video
                            src={document.url}
                            controls
                            preload="metadata"
                            className="h-56 w-full bg-black object-contain"
                          />
                        ) : document.mimeType.toLowerCase() ===
                          'application/pdf' ? (
                          <AdminPdfPreview
                            submissionId={selected.id}
                            index={index}
                            title={document.documentType
                              .replaceAll('_', ' ')
                              .toLowerCase()}
                          />
                        ) : (
                          <iframe
                            title={document.documentType
                              .replaceAll('_', ' ')
                              .toLowerCase()}
                            src={document.url}
                            className="h-56 w-full"
                          />
                        )}
                        {document.mimeType.toLowerCase() !==
                          'application/pdf' && (
                          <a
                            href={document.url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${document.documentType.replaceAll('_', ' ').toLowerCase()} in a new tab`}
                            className="block p-3 text-xs font-semibold text-blue-700 underline"
                          >
                            Open document
                          </a>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {selected.kind === 'HOST' &&
                !!selected.duplicatePropertyAddressAccounts?.length && (
                  <div
                    role="alert"
                    className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
                  >
                    This property address appears in another verification
                    submission:{' '}
                    {selected.duplicatePropertyAddressAccounts
                      .map(
                        (account) => `${account.fullName} (${account.email})`,
                      )
                      .join(', ')}
                    . Review manually before deciding.
                  </div>
                )}
              {selected.kind === 'PROPERTY' &&
                !selected.evidenceUrls?.length &&
                !selected.documents?.length && (
                  <p className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                    No verification files are attached to this property
                    submission. The upload may have timed out before the
                    evidence was saved. Keep approval disabled and ask the
                    landlord to resubmit the ownership proof and utility bill
                    from Dashboard → Verification (or edit and resubmit this
                    property).
                  </p>
                )}
              {selected.kind !== 'PROPERTY' &&
                !selected.evidenceUrls?.length &&
                !selected.documents?.length && (
                  <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    This submission has no verification documents. Ask the
                    applicant to resubmit before approving.
                  </p>
                )}
              {requiresDocumentChecklist(selected) &&
                selected.status === 'PENDING' && (
                  <section className="space-y-2 rounded-xl border border-border p-4">
                    <h3 className="font-semibold">
                      Administrator review checklist
                    </h3>
                    {checklist.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-start gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(reviewChecks[item.id])}
                          onChange={(event) =>
                            setReviewChecks((current) => ({
                              ...current,
                              [item.id]: event.target.checked,
                            }))
                          }
                          className="mt-0.5"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                    {selected.kind === 'IDENTITY' && (
                      <p className="text-xs text-gray-500">
                        The CNIC number is not extracted or stored by Rentra;
                        check duplicates visually using your approved admin
                        process.
                      </p>
                    )}
                  </section>
                )}
              {selected.status === 'PENDING' && (
                <div className="space-y-3 border-t border-gray-200 pt-4">
                  <label className="block text-sm font-semibold">
                    Rejection reason{' '}
                    <span className="font-normal text-gray-500">
                      (required only to reject)
                    </span>
                    <textarea
                      value={rejectReason}
                      onChange={(event) => setRejectReason(event.target.value)}
                      maxLength={1000}
                      rows={3}
                      className="mt-1 w-full rounded-lg border bg-surface px-3 py-2 text-sm"
                      placeholder="Explain what needs to be corrected"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        reviewing ||
                        (requiresDocumentChecklist(selected) &&
                          (!selected.documents?.length ||
                            !checklist.every((item) => reviewChecks[item.id])))
                      }
                      onClick={() => void reviewSubmission('APPROVED')}
                      className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-50"
                    >
                      {reviewing ? 'Saving…' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      disabled={reviewing || !rejectReason.trim()}
                      onClick={() => void reviewSubmission('REJECTED')}
                      className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}

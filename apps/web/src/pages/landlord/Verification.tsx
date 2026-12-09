import { useEffect, useState } from 'react';
import Card from '../../components/ui/Card';
import { usersAPI } from '../../api/users';
import { verificationAPI } from '../../api/verification';
import { toApiError } from '../../api/api-error';
import type { CurrentUserProfile } from '../../api/users';
import { useAuthStore } from '../../store/authStore';
import { useNavigate } from 'react-router-dom';

interface VerificationSubmission {
  id: string;
  kind: string;
  status: string;
  propertyId?: string | null;
  evidenceCount?: number;
  reviewNotes?: string | null;
  submittedAt: string;
  reviewedAt?: string | null;
}

interface PropertyVerification {
  id: string;
  title: string;
  verificationStatus: string;
}

interface VerificationOverview {
  submissions: VerificationSubmission[];
  properties: PropertyVerification[];
}

const statusClass = (status: string) =>
  status === 'APPROVED'
    ? 'verification-approved-badge'
    : status === 'PENDING'
      ? 'bg-amber-100 text-amber-800'
      : status === 'REJECTED'
        ? 'bg-red-100 text-red-800'
        : 'bg-gray-100 text-gray-700';
const reviewTextClass = (status: string) =>
  status === 'APPROVED'
    ? 'verification-approved-text'
    : status === 'REJECTED'
      ? 'text-red-700'
      : 'text-gray-700';
const reviewLabel = (status: string) =>
  status === 'APPROVED'
    ? 'Admin approved'
    : status === 'REJECTED'
      ? 'Admin rejected'
      : 'Admin note';

export default function LandlordVerification() {
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const navigate = useNavigate();
  const [profile, setProfile] = useState<CurrentUserProfile | null>(null);
  const [overview, setOverview] = useState<VerificationOverview | null>(null);
  const [selectedKinds, setSelectedKinds] = useState<
    Array<'HOST' | 'IDENTITY'>
  >([]);
  const [accountFiles, setAccountFiles] = useState<Record<string, File>>({});
  const [propertyFiles, setPropertyFiles] = useState<
    Record<string, Record<string, File>>
  >({});
  const [propertyOwnerStatus, setPropertyOwnerStatus] = useState<
    Record<string, boolean>
  >({});
  const [propertyAddress, setPropertyAddress] = useState('');
  const [isOwner, setIsOwner] = useState(true);
  const [phoneCode, setPhoneCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setError('Sign in again to view verification status.');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    setError('');
    Promise.all([usersAPI.getMe(), verificationAPI.mine()])
      .then(([currentProfile, status]) => {
        if (!active) return;
        setProfile(currentProfile);
        setOverview(status as VerificationOverview);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            toApiError(cause).message ||
              'Verification status could not be loaded.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload, user?.id]);

  useEffect(() => {
    const roles = user?.roles ?? (user?.role ? [user.role] : []);
    if (!user?.id || roles.includes('LANDLORD')) return;

    let active = true;
    const refreshApproval = async () => {
      try {
        const latest = await usersAPI.getMe();
        const latestRoles = latest.roles ?? [];
        if (!active || !latestRoles.includes('LANDLORD')) return;
        updateUser({ roles: latestRoles, role: latestRoles[0] });
        navigate('/dashboard/landlord', { replace: true });
      } catch {
        // Keep the verification page usable if a background status check fails.
      }
    };

    const timer = window.setInterval(() => void refreshApproval(), 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [navigate, updateUser, user?.id, user?.role, user?.roles]);

  const submitUserVerification = async () => {
    if (!selectedKinds.length) {
      setError('Select at least one verification type.');
      return;
    }
    const identityFields = ['CNIC_FRONT', 'CNIC_BACK', 'CNIC_SELFIE'];
    const hostFields = [
      'OWNERSHIP_PROOF',
      'UTILITY_BILL',
      ...(isOwner ? [] : ['AUTHORIZATION_LETTER', 'OWNER_CNIC']),
    ];
    const requiredFields = [
      ...(selectedKinds.includes('IDENTITY') ? identityFields : []),
      ...(selectedKinds.includes('HOST') ? hostFields : []),
    ];
    const missing = requiredFields.filter((field) => !accountFiles[field]);
    if (missing.length) {
      setError(
        `Please upload: ${missing.map((field) => field.replaceAll('_', ' ').toLowerCase()).join(', ')}.`,
      );
      return;
    }
    if (selectedKinds.includes('HOST') && !propertyAddress.trim()) {
      setError('Enter the property address shown on your utility bill.');
      return;
    }
    const unavailableKinds = selectedKinds.filter((submissionKind) => {
      const submission = latestSubmission(submissionKind);
      return (
        submission?.status === 'PENDING' || submission?.status === 'APPROVED'
      );
    });
    if (unavailableKinds.length) {
      setError(
        `${unavailableKinds.join(' and ')} verification is already pending or approved.`,
      );
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    const submittedKinds: string[] = [];
    const submittedFields: string[] = [];
    try {
      for (const submissionKind of selectedKinds) {
        const fields =
          submissionKind === 'IDENTITY' ? identityFields : hostFields;
        const body = new FormData();
        body.set('kind', submissionKind);
        if (submissionKind === 'HOST') {
          body.set('propertyAddress', propertyAddress.trim());
          body.set('isOwner', String(isOwner));
        }
        fields.forEach((field) => {
          const file = accountFiles[field];
          if (file) body.append(field, file);
        });
        if (submissionKind === 'IDENTITY' && accountFiles.IDENTITY_VIDEO) {
          body.append('IDENTITY_VIDEO', accountFiles.IDENTITY_VIDEO);
        }
        await verificationAPI.submitUser(body);
        submittedKinds.push(submissionKind === 'HOST' ? 'Host' : 'Identity');
        submittedFields.push(
          ...fields,
          ...(submissionKind === 'IDENTITY' ? ['IDENTITY_VIDEO'] : []),
        );
      }
      setNotice(
        `${submittedKinds.join(' and ')} verification ${submittedKinds.length === 1 ? 'was' : 'were'} submitted for review.`,
      );
      setAccountFiles((current) =>
        Object.fromEntries(
          Object.entries(current).filter(
            ([field]) => !submittedFields.includes(field),
          ),
        ),
      );
      setReload((value) => value + 1);
    } catch (cause) {
      if (submittedKinds.length) {
        setNotice(
          `${submittedKinds.join(' and ')} verification ${submittedKinds.length === 1 ? 'was' : 'were'} submitted. Another selected submission did not finish.`,
        );
        setAccountFiles((current) =>
          Object.fromEntries(
            Object.entries(current).filter(
              ([field]) => !submittedFields.includes(field),
            ),
          ),
        );
        setReload((value) => value + 1);
      }
      setError(
        toApiError(cause).message || 'Verification could not be submitted.',
      );
    } finally {
      setSaving(false);
    }
  };

  const submitProperty = async (propertyId: string) => {
    const isOwner = propertyOwnerStatus[propertyId] ?? true;
    const files = propertyFiles[propertyId] ?? {};
    const fields = [
      'OWNERSHIP_PROOF',
      'UTILITY_BILL',
      ...(isOwner ? [] : ['AUTHORIZATION_LETTER', 'OWNER_CNIC']),
    ];
    const missing = fields.filter((field) => !files[field]);
    if (missing.length) {
      setError(
        `Please upload: ${missing.map((field) => field.replaceAll('_', ' ').toLowerCase()).join(', ')}.`,
      );
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const body = new FormData();
      body.set('isOwner', String(isOwner));
      fields.forEach((field) => body.append(field, files[field]));
      await verificationAPI.submitProperty(propertyId, body);
      setNotice('Property verification was submitted for review.');
      setPropertyFiles((current) => ({ ...current, [propertyId]: {} }));
      setReload((value) => value + 1);
    } catch (cause) {
      setError(
        toApiError(cause).message ||
          'Property verification could not be submitted.',
      );
    } finally {
      setSaving(false);
    }
  };

  const sendPhoneCode = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await verificationAPI.sendPhoneCode();
      setNotice(
        (result as { message?: string }).message ??
          'If delivery is enabled, a verification code was sent.',
      );
    } catch (cause) {
      setError(
        toApiError(cause).message ||
          'A phone verification code could not be sent.',
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmPhoneCode = async () => {
    if (!/^\d{6}$/.test(phoneCode)) {
      setError('Enter the 6-digit code.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await verificationAPI.confirmPhone(phoneCode);
      setNotice(
        (result as { message?: string }).message ??
          'Phone verification completed.',
      );
      setPhoneCode('');
      setReload((value) => value + 1);
    } catch (cause) {
      setError(toApiError(cause).message || 'Phone verification failed.');
    } finally {
      setSaving(false);
    }
  };

  const latestSubmission = (submissionKind: string) =>
    overview?.submissions.find(
      (submission) => submission.kind === submissionKind,
    );

  const accountFields: Array<[string, string]> = [];
  if (selectedKinds.includes('IDENTITY')) {
    accountFields.push(
      ['CNIC_FRONT', 'CNIC front'],
      ['CNIC_BACK', 'CNIC back'],
      ['CNIC_SELFIE', 'Selfie holding your CNIC'],
      ['IDENTITY_VIDEO', 'Optional identity video (MP4, 20–90 seconds)'],
    );
  }
  if (selectedKinds.includes('HOST')) {
    accountFields.push(
      [
        'OWNERSHIP_PROOF',
        'Ownership proof (registry, fard, or allotment letter)',
      ],
      ['UTILITY_BILL', 'Utility bill showing the property address'],
    );
    if (!isOwner) {
      accountFields.push(
        ['AUTHORIZATION_LETTER', 'Authorization letter / power of attorney'],
        ['OWNER_CNIC', "Property owner's CNIC copy"],
      );
    }
  }
  const canSubmitSelectedKinds =
    selectedKinds.length > 0 &&
    selectedKinds.every((submissionKind) => {
      const status = latestSubmission(submissionKind)?.status;
      return status !== 'PENDING' && status !== 'APPROVED';
    });

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold">Landlord verification</h1>
        <p className="mt-1 text-sm text-gray-500">
          Submit both identity and host verification. Your landlord workspace
          unlocks after both are approved.
        </p>
      </header>
      {error && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setReload((value) => value + 1)}
            className="text-sm font-semibold text-emerald-700"
          >
            Try again
          </button>
        </Card>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg bg-green-50 p-3 text-sm text-green-800  "
        >
          {notice}
        </p>
      )}
      {loading ? (
        <Card className="p-5 text-sm text-gray-500">
          Loading verification status…
        </Card>
      ) : (
        profile &&
        overview && (
          <>
            <Card className="space-y-3 p-5">
              <h2 className="font-bold">Contact verification requirements</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <p className="rounded-lg border p-3 text-sm">
                  Email:{' '}
                  <strong>
                    {profile.emailVerified ? 'Verified' : 'Not verified'}
                  </strong>
                </p>
                <p className="rounded-lg border p-3 text-sm">
                  Phone:{' '}
                  <strong>
                    {profile.phoneVerified ? 'Verified' : 'Not verified'}
                  </strong>
                </p>
              </div>
              {!profile.phoneVerified && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void sendPhoneCode()}
                    className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    {saving ? 'Please wait…' : 'Send phone code'}
                  </button>
                  <label className="sr-only" htmlFor="phone-code">
                    6-digit phone verification code
                  </label>
                  <input
                    id="phone-code"
                    inputMode="numeric"
                    maxLength={6}
                    value={phoneCode}
                    onChange={(event) =>
                      setPhoneCode(event.target.value.replace(/\D/g, ''))
                    }
                    placeholder="6-digit code"
                    className="rounded-lg border px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void confirmPhoneCode()}
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-50"
                  >
                    Confirm phone
                  </button>
                </div>
              )}
              {!profile.emailVerified && (
                <p className="text-sm text-amber-700">
                  Verify your email before submitting evidence. Email
                  verification is handled through the existing account flow.
                </p>
              )}
              <p className="text-xs text-gray-500">
                A verified email is required to submit evidence. Phone
                verification is optional. Verification is not granted by the
                browser.
              </p>
            </Card>

            <Card className="space-y-4 p-5">
              <h2 className="font-bold">Account submissions</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {(['HOST', 'IDENTITY'] as const).map((submissionKind) => {
                  const submission = latestSubmission(submissionKind);
                  const currentStatus =
                    submission?.status ??
                    (submissionKind === 'HOST'
                      ? profile.verificationStatus
                      : profile.identityVerificationStatus);
                  return (
                    <div key={submissionKind} className="rounded-lg border p-4">
                      <div className="flex items-center justify-between gap-2">
                        <strong>
                          {submissionKind === 'HOST'
                            ? 'Host verification'
                            : 'Identity verification'}
                        </strong>
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-bold ${statusClass(currentStatus)}`}
                        >
                          {currentStatus.replaceAll('_', ' ')}
                        </span>
                      </div>
                      {submission?.reviewNotes && (
                        <p className="mt-3 text-sm">
                          <strong>{reviewLabel(submission.status)}:</strong>{' '}
                          <span className={reviewTextClass(submission.status)}>
                            {submission.reviewNotes}
                          </span>
                        </p>
                      )}
                      {submission?.submittedAt && (
                        <p className="mt-2 text-xs text-gray-500">
                          Submitted{' '}
                          {new Date(submission.submittedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-4">
                {(['HOST', 'IDENTITY'] as const).map((submissionKind) => {
                  const status = latestSubmission(submissionKind)?.status;
                  const unavailable =
                    status === 'PENDING' || status === 'APPROVED';
                  return (
                    <label
                      key={submissionKind}
                      className="flex items-center gap-2 text-sm font-semibold"
                    >
                      <input
                        type="checkbox"
                        checked={selectedKinds.includes(submissionKind)}
                        disabled={unavailable || saving}
                        onChange={(event) =>
                          setSelectedKinds((current) =>
                            event.target.checked
                              ? [...current, submissionKind]
                              : current.filter(
                                  (item) => item !== submissionKind,
                                ),
                          )
                        }
                      />
                      {submissionKind === 'HOST'
                        ? 'Host verification'
                        : 'Identity verification'}
                      {unavailable && (
                        <span className="text-xs font-normal text-gray-500">
                          ({status?.toLowerCase()})
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
              {selectedKinds.includes('HOST') && (
                <div className="space-y-3 rounded-lg border p-4">
                  <label className="block text-sm font-semibold">
                    Property address
                    <input
                      value={propertyAddress}
                      onChange={(event) =>
                        setPropertyAddress(event.target.value)
                      }
                      maxLength={500}
                      className="mt-1 w-full rounded-lg border bg-surface px-3 py-2 text-sm"
                      placeholder="Address shown on the utility bill"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={isOwner}
                      onChange={(event) => setIsOwner(event.target.checked)}
                    />
                    I am the property owner
                  </label>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {accountFields.map(([field, label]) => (
                  <div key={field} className="rounded-lg border p-3">
                    <label
                      className="block text-sm font-semibold"
                      htmlFor={`verification-${field}`}
                    >
                      {label}{' '}
                      {field !== 'IDENTITY_VIDEO' && (
                        <span className="text-red-600">*</span>
                      )}
                    </label>
                    <input
                      id={`verification-${field}`}
                      type="file"
                      accept={
                        field === 'IDENTITY_VIDEO'
                          ? 'video/mp4,.mp4'
                          : 'image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf'
                      }
                      disabled={saving}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        const isVideo = field === 'IDENTITY_VIDEO';
                        if (file.size > (isVideo ? 100 : 5) * 1024 * 1024) {
                          setError(
                            `${label} must be ${isVideo ? '100' : '5'} MB or smaller.`,
                          );
                          event.target.value = '';
                          return;
                        }
                        if (
                          isVideo
                            ? file.type !== 'video/mp4'
                            : ![
                                'image/jpeg',
                                'image/png',
                                'image/webp',
                                'application/pdf',
                              ].includes(file.type)
                        ) {
                          setError(
                            `${label} must be a JPG, PNG, WebP, or PDF.`,
                          );
                          event.target.value = '';
                          return;
                        }
                        setError('');
                        setAccountFiles((current) => ({
                          ...current,
                          [field]: file,
                        }));
                      }}
                      className="mt-2 block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-surface2 file:px-3 file:py-2 file:font-semibold"
                    />
                    {accountFiles[field] && (
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                        <span
                          className="truncate"
                          title={accountFiles[field].name}
                        >
                          {accountFiles[field].name}
                        </span>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            setAccountFiles((current) => {
                              const next = { ...current };
                              delete next[field];
                              return next;
                            })
                          }
                          className="shrink-0 font-semibold text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500">
                Select one or both verification types. Each is submitted
                separately and can be reviewed independently. Documents are
                limited to 5 MB each; the optional MP4 identity video can be up
                to 100 MB. Original files are stored privately and are only
                viewable by Rentra administrators. We do not extract or store
                your CNIC number.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={
                    saving || !profile.emailVerified || !canSubmitSelectedKinds
                  }
                  onClick={() => void submitUserVerification()}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-50"
                >
                  {saving
                    ? 'Uploading and submitting…'
                    : `Submit ${selectedKinds.length ? selectedKinds.map((item) => item.toLowerCase()).join(' + ') : 'verification'}`}
                </button>
                {!profile.emailVerified && (
                  <span className="text-xs text-amber-700">
                    Verify your email before submitting.
                  </span>
                )}
                {selectedKinds.some(
                  (submissionKind) =>
                    latestSubmission(submissionKind)?.status === 'REJECTED',
                ) && (
                  <span className="text-xs font-semibold text-red-700">
                    Update the rejected documents above, then resubmit.
                  </span>
                )}
              </div>
            </Card>

            <Card className="space-y-3 p-5">
              <h2 className="font-bold">Property verification</h2>
              <p className="text-sm text-gray-500">
                Property review is separate from host verification. The backend
                requires host and identity approvals before it can approve a
                property.
              </p>
              {overview.properties.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No properties are associated with this account yet.
                </p>
              ) : (
                overview.properties.map((property) => {
                  const submission = overview.submissions.find(
                    (item) => item.propertyId === property.id,
                  );
                  const pendingSubmission = overview.submissions.find(
                    (item) =>
                      item.propertyId === property.id &&
                      item.kind === 'PROPERTY' &&
                      item.status === 'PENDING',
                  );
                  const hasPendingSubmission = Boolean(
                    pendingSubmission &&
                    (pendingSubmission.evidenceCount ?? 0) > 0,
                  );
                  const isOwner = propertyOwnerStatus[property.id] ?? true;
                  const documents = propertyFiles[property.id] ?? {};
                  const fields = [
                    [
                      'OWNERSHIP_PROOF',
                      'Ownership document (registry, fard, or allotment letter)',
                    ],
                    ['UTILITY_BILL', 'Utility bill'],
                    ...(!isOwner
                      ? [
                          [
                            'AUTHORIZATION_LETTER',
                            'Authorization letter / power of attorney',
                          ],
                          ['OWNER_CNIC', "Property owner's CNIC copy"],
                        ]
                      : []),
                  ];
                  return (
                    <div
                      key={property.id}
                      className="space-y-3 rounded-lg border p-4"
                    >
                      <div>
                        <p className="font-semibold">{property.title}</p>
                        <p className="text-xs text-gray-500">
                          Verification:{' '}
                          {property.verificationStatus.replaceAll('_', ' ')}
                        </p>
                        {submission?.reviewNotes && (
                          <p className="mt-2 text-xs">
                            <strong>{reviewLabel(submission.status)}:</strong>{' '}
                            <span
                              className={reviewTextClass(submission.status)}
                            >
                              {submission.reviewNotes}
                            </span>
                          </p>
                        )}
                      </div>
                      {hasPendingSubmission && (
                        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                          Your property documents were submitted and are waiting
                          for admin review.
                        </p>
                      )}
                      {pendingSubmission && !hasPendingSubmission && (
                        <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
                          The property review is pending, but no readable
                          evidence was saved. Upload the documents again to
                          complete this existing submission.
                        </p>
                      )}
                      {property.verificationStatus !== 'APPROVED' &&
                        !hasPendingSubmission && (
                          <>
                            <label className="flex items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={isOwner}
                                onChange={(event) =>
                                  setPropertyOwnerStatus((current) => ({
                                    ...current,
                                    [property.id]: event.target.checked,
                                  }))
                                }
                              />
                              I am the owner of this property
                            </label>
                            <div className="grid gap-3 sm:grid-cols-2">
                              {fields.map(([field, label]) => (
                                <div
                                  key={field}
                                  className="rounded-lg border p-3"
                                >
                                  <label
                                    htmlFor={`verification-${property.id}-${field}`}
                                    className="block text-sm font-semibold"
                                  >
                                    {label}
                                  </label>
                                  <input
                                    id={`verification-${property.id}-${field}`}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                                    disabled={saving}
                                    onChange={(event) => {
                                      const file = event.target.files?.[0];
                                      if (!file) return;
                                      if (
                                        file.size > 5 * 1024 * 1024 ||
                                        ![
                                          'image/jpeg',
                                          'image/png',
                                          'image/webp',
                                          'application/pdf',
                                        ].includes(file.type)
                                      ) {
                                        setError(
                                          `${label} must be a JPG, PNG, WebP, or PDF up to 5 MB.`,
                                        );
                                        event.target.value = '';
                                        return;
                                      }
                                      setError('');
                                      setPropertyFiles((current) => ({
                                        ...current,
                                        [property.id]: {
                                          ...current[property.id],
                                          [field]: file,
                                        },
                                      }));
                                    }}
                                    className="mt-2 block w-full text-xs"
                                  />
                                  {documents[field] && (
                                    <p
                                      className="mt-2 truncate text-xs"
                                      title={documents[field].name}
                                    >
                                      {documents[field].name}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                            <button
                              type="button"
                              disabled={saving || !profile.emailVerified}
                              onClick={() => void submitProperty(property.id)}
                              className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50"
                            >
                              Submit private property documents
                            </button>
                          </>
                        )}
                    </div>
                  );
                })
              )}
            </Card>
            <p className="text-xs text-gray-500">
              Property ownership documents are kept for admin verification and
              are never displayed on public listings.
            </p>
          </>
        )
      )}
    </div>
  );
}

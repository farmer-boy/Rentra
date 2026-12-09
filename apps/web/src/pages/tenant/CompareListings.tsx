import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listingsAPI } from '../../api/listings';

type Listing = {
  id: string;
  title: string;
  rent: number;
  rentalDuration: string;
  deposit: number;
  estimatedUtilities?: number | null;
  utilitiesIncluded?: boolean | null;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  type: string;
  area: string;
  city: string;
  hostelDetails?: { bedCapacity: number; availableBeds: number } | null;
  hostelRooms?: Array<{
    id: string;
    roomNumber: string;
    capacity: number;
    availableBeds: number;
  }>;
  isRentraVerified?: boolean;
  lastVerifiedAt?: string | null;
  landlord?: { fullName: string; trustScore?: number };
  amenities?: Array<{ amenity: { name: string } }>;
};
export default function CompareListings() {
  const [rows, setRows] = useState<Listing[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const ids = () =>
    JSON.parse(
      localStorage.getItem('rentra:compare-listings') || '[]',
    ) as string[];
  const load = useCallback(async () => {
    setBusy(true);
    try {
      const selectedIds = JSON.parse(
        localStorage.getItem('rentra:compare-listings') || '[]',
      ) as string[];
      const found = await Promise.all(
        selectedIds.slice(0, 3).map((id) => listingsAPI.getOne<Listing>(id)),
      );
      setRows(found);
    } catch {
      setError('One or more selected listings are no longer available.');
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const remove = (id: string) => {
    localStorage.setItem(
      'rentra:compare-listings',
      JSON.stringify(ids().filter((x) => x !== id)),
    );
    void load();
  };
  return (
    <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-bold">Compare properties</h1>
        <p className="text-sm text-text-muted">
          Compare cost, size, verification, and amenities side by side. Select
          up to three listings.
        </p>
      </header>
      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}
      {busy ? (
        <p>Loading comparison…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-8 text-center">
          No properties selected. Browse listings and choose Compare on a
          property.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => (
            <article
              key={row.id}
              className="rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex justify-between gap-2">
                <div>
                  <p className="text-xs uppercase text-primary">
                    {row.type.replaceAll('_', ' ')}
                  </p>
                  <h2 className="text-lg font-bold">{row.title}</h2>
                  <p className="text-sm text-text-muted">
                    {row.area}, {row.city}
                  </p>
                </div>
                <button
                  onClick={() => remove(row.id)}
                  className="h-fit rounded border px-2 py-1 text-xs"
                >
                  Remove
                </button>
              </div>
              <dl className="mt-4 space-y-2 text-sm">
                {[
                  [
                    'Rent',
                    `PKR ${row.rent.toLocaleString()} / ${row.rentalDuration.toLowerCase().replaceAll('_', ' ')}`,
                  ],
                  [
                    ['MONTHLY', 'LONG_TERM'].includes(row.rentalDuration)
                      ? 'Est. monthly total'
                      : 'Rent + estimated monthly utilities',
                    `PKR ${(row.rent + (row.utilitiesIncluded ? 0 : (row.estimatedUtilities ?? 0))).toLocaleString()}`,
                  ],
                  [
                    'Deposit',
                    row.deposit
                      ? `PKR ${row.deposit.toLocaleString()}`
                      : 'Not specified',
                  ],
                  [
                    'Utilities',
                    row.utilitiesIncluded
                      ? 'Included'
                      : row.estimatedUtilities != null
                        ? `Est. PKR ${row.estimatedUtilities.toLocaleString()}/month`
                        : 'Not estimated',
                  ],
                  [
                    row.type === 'HOSTEL'
                      ? 'Rooms / beds available'
                      : 'Bedrooms / bathrooms',
                    row.type === 'HOSTEL'
                      ? `${row.hostelRooms?.length ?? 0} rooms / ${row.hostelDetails?.availableBeds ?? 0} beds`
                      : `${row.bedrooms} / ${row.bathrooms}`,
                  ],
                  ['Area', `${row.sqft.toLocaleString()} sq ft`],
                  [
                    'Rentra verification',
                    row.isRentraVerified
                      ? `Verified${row.lastVerifiedAt ? ` · ${new Date(row.lastVerifiedAt).toLocaleDateString()}` : ''}`
                      : 'Not verified',
                  ],
                  ['Landlord', row.landlord?.fullName ?? '—'],
                  [
                    'Trust score',
                    row.landlord?.trustScore != null
                      ? `${row.landlord.trustScore}/100`
                      : 'New',
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-3 border-b border-border pb-2"
                  >
                    <dt className="text-text-muted">{label}</dt>
                    <dd className="text-right font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
              {row.type === 'HOSTEL' && !!row.hostelRooms?.length && (
                <p className="mt-2 text-xs text-text-muted">
                  {row.hostelRooms
                    .map(
                      (room) =>
                        `${room.roomNumber}: ${room.availableBeds}/${room.capacity} free`,
                    )
                    .join(' · ')}
                </p>
              )}
              <p className="mt-3 text-sm">
                <strong>Amenities:</strong>{' '}
                {row.amenities?.map((x) => x.amenity.name).join(', ') ||
                  'None listed'}
              </p>
              <Link
                className="mt-4 inline-block text-sm font-semibold text-primary"
                to={`/listings/${row.id}`}
              >
                View listing →
              </Link>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

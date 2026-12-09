import { useState } from 'react';
import { Search } from 'lucide-react';
import { areaInsightsAPI, type AreaInsights } from '../../api/rentalExtras';
import { toApiError } from '../../api/api-error';

export default function AreaInsights() {
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [data, setData] = useState<AreaInsights | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setData(await areaInsightsAPI.get(city, area));
    } catch (e) {
      setError(toApiError(e).message || 'Area insights could not be loaded.');
    } finally {
      setBusy(false);
    }
  };
  const money = (value: number | null) =>
    value == null ? 'Not enough listings' : `PKR ${value.toLocaleString()}`;
  return (
    <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-bold">Area insights</h1>
        <p className="text-sm text-text-muted">
          Compare rent ranges and amenities using currently published Rentra
          listings.
        </p>
      </header>
      <form
        onSubmit={search}
        className="flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-4"
      >
        <input
          className="min-w-40 flex-1 rounded-lg border border-border bg-surface px-3 py-2"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City, e.g. Lahore"
          required
        />
        <input
          className="min-w-40 flex-1 rounded-lg border border-border bg-surface px-3 py-2"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="Area (optional)"
        />
        <button
          disabled={busy}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-contrast"
        >
          <Search size={16} />
          {busy ? 'Searching…' : 'Search'}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}
      {data && (
        <>
          <p className="text-sm text-text-muted">
            {data.source} · {data.listingCount} listings
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric
              label="Median rent"
              value={money(data.overall.rentMedian)}
            />
            <Metric
              label="Rent range"
              value={
                data.overall.rentMin == null
                  ? 'Not enough listings'
                  : `${money(data.overall.rentMin)} – ${money(data.overall.rentMax)}`
              }
            />
            <Metric
              label="Median utility estimate"
              value={money(data.overall.utilitiesMedian)}
            />
          </div>
          <section className="grid gap-3 md:grid-cols-2">
            {data.areas.map((a) => (
              <article
                key={a.name}
                className="rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex justify-between">
                  <h2 className="font-bold">{a.name}</h2>
                  <span className="text-sm text-text-muted">
                    {a.listingCount} listings
                  </span>
                </div>
                <p className="mt-2 text-lg font-semibold">
                  Median {money(a.rentMedian)}
                </p>
                <p className="text-sm text-text-muted">
                  Range {money(a.rentMin)} – {money(a.rentMax)} · utilities{' '}
                  {money(a.utilitiesMedian)}
                </p>
                <p className="mt-3 text-sm">
                  Popular amenities:{' '}
                  {a.commonAmenities.map((x) => x.name).join(', ') ||
                    'No amenity data yet'}
                </p>
              </article>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-sm text-text-muted">{label}</p>
      <p className="mt-2 font-bold">{value}</p>
    </article>
  );
}

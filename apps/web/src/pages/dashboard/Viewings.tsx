import { useEffect, useState } from 'react';
import { CalendarClock, Check, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { viewingAPI } from '../../api/rentalExtras';
import { toApiError } from '../../api/api-error';
import { useAuthStore } from '../../store/authStore';

type Viewing = {
  id: string;
  scheduledAt: string;
  status: string;
  tenantId: string;
  landlordId: string;
  tenantNote?: string;
  landlordNote?: string;
  listing: { id: string; title: string; area: string; city: string };
  tenant: { fullName: string };
  landlord: { fullName: string };
};
export default function Viewings() {
  const user = useAuthStore((state) => state.user);
  const [rows, setRows] = useState<Viewing[]>([]);
  const [loading, setLoading] = useState(true);
  const refresh = () =>
    viewingAPI
      .list<Viewing[]>()
      .then(setRows)
      .catch((e) =>
        toast.error(toApiError(e).message || 'Viewings could not be loaded.'),
      )
      .finally(() => setLoading(false));
  useEffect(() => {
    void refresh();
  }, []);
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await refresh();
    } catch (e) {
      toast.error(toApiError(e).message || 'Could not update viewing.');
    }
  };
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-bold">Viewing appointments</h1>
        <p className="text-sm text-text-muted">
          Request a visit, then coordinate the confirmed time here.
        </p>
      </header>
      {loading ? (
        <p>Loading appointments…</p>
      ) : rows.length ? (
        <div className="grid gap-3">
          {rows.map((row) => {
            const landlord = row.landlordId === user?.id;
            return (
              <article
                key={row.id}
                className="rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="font-bold">{row.listing.title}</h2>
                    <p className="text-sm text-text-muted">
                      {row.listing.area}, {row.listing.city} ·{' '}
                      {landlord
                        ? `Tenant: ${row.tenant.fullName}`
                        : `Landlord: ${row.landlord.fullName}`}
                    </p>
                    <p className="mt-2 flex items-center gap-2">
                      <CalendarClock size={16} />
                      {new Date(row.scheduledAt).toLocaleString()}
                    </p>
                    <p className="mt-1 text-sm">
                      Status: <strong>{row.status.replaceAll('_', ' ')}</strong>
                    </p>
                    {(row.tenantNote || row.landlordNote) && (
                      <p className="mt-2 text-sm text-text-muted">
                        {row.landlordNote || row.tenantNote}
                      </p>
                    )}
                  </div>
                  <div className="flex items-start gap-2">
                    {landlord && row.status === 'REQUESTED' && (
                      <>
                        <button
                          onClick={() =>
                            void act(() =>
                              viewingAPI.respond(row.id, 'CONFIRMED'),
                            )
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white"
                        >
                          <Check size={15} /> Confirm
                        </button>
                        <button
                          onClick={() =>
                            void act(() =>
                              viewingAPI.respond(row.id, 'DECLINED'),
                            )
                          }
                          className="rounded-lg border px-3 py-2 text-sm"
                        >
                          <X size={15} /> Decline
                        </button>
                      </>
                    )}
                    {!['CANCELLED', 'COMPLETED', 'DECLINED'].includes(
                      row.status,
                    ) && (
                      <button
                        onClick={() =>
                          void act(() => viewingAPI.cancel(row.id))
                        }
                        className="rounded-lg border px-3 py-2 text-sm"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-surface p-8 text-center text-text-muted">
          No viewing appointments yet.
        </p>
      )}
    </main>
  );
}

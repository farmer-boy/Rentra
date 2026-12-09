import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { depositLedgerAPI, type DepositEntry } from '../../api/rentalExtras';
import { toApiError } from '../../api/api-error';
import { useAuthStore } from '../../store/authStore';

export default function DepositLedgerPanel({
  agreementId,
}: {
  agreementId: string;
}) {
  const user = useAuthStore((s) => s.user);
  const [rows, setRows] = useState<DepositEntry[]>([]);
  const [type, setType] = useState<DepositEntry['type']>('DEPOSIT_RECEIVED');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(
    () =>
      depositLedgerAPI
        .list(agreementId)
        .then(setRows)
        .catch((e) =>
          toast.error(toApiError(e).message || 'Deposit records unavailable.'),
        ),
    [agreementId],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
    } catch (e) {
      toast.error(toApiError(e).message || 'Could not update deposit record.');
    } finally {
      setBusy(false);
    }
  };
  const add = () => {
    const value = Number(amount);
    if (!Number.isSafeInteger(value) || value <= 0) {
      toast.error('Enter a positive whole PKR amount.');
      return;
    }
    void run(async () => {
      await depositLedgerAPI.add(agreementId, {
        type,
        amount: value,
        note: note.trim() || undefined,
      });
      setAmount('');
      setNote('');
    });
  };
  const labels = {
    DEPOSIT_RECEIVED: 'Deposit recorded as received',
    DEPOSIT_RETURNED: 'Deposit return recorded',
    DEDUCTION: 'Deposit deduction recorded',
  };
  return (
    <section className="mt-4 rounded-xl border border-border bg-surface2/40 p-4">
      <h3 className="font-semibold">Deposit record</h3>
      <p className="mt-1 text-xs text-text-muted">
        Entries become confirmed only when the other agreement party
        acknowledges them. This ledger is a record; it does not transfer money.
      </p>
      <div className="mt-3 space-y-2">
        {rows.length === 0 ? (
          <p className="text-sm text-text-muted">No deposit entries yet.</p>
        ) : (
          rows.map((row) => (
            <article
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3 text-sm"
            >
              <div>
                <strong>
                  {labels[row.type]} · PKR {row.amount.toLocaleString()}
                </strong>
                <p className="text-xs text-text-muted">
                  {row.actor.fullName} ·{' '}
                  {new Date(row.createdAt).toLocaleString()}
                  {row.note ? ` · ${row.note}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs">
                  {row.status.replaceAll('_', ' ')}
                  {row.confirmedBy ? ` by ${row.confirmedBy.fullName}` : ''}
                </span>
                {row.status === 'PENDING_CONFIRMATION' &&
                  row.actorId !== user?.id && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() =>
                          void run(() => depositLedgerAPI.confirm(row.id))
                        }
                        className="rounded bg-emerald-600 px-2 py-1 text-xs text-white"
                      >
                        Confirm
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          void run(() => depositLedgerAPI.dispute(row.id))
                        }
                        className="rounded border px-2 py-1 text-xs"
                      >
                        Dispute
                      </button>
                    </>
                  )}
              </div>
            </article>
          ))
        )}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_2fr_auto]">
        <select
          value={type}
          onChange={(e) => setType(e.target.value as DepositEntry['type'])}
          className="rounded-lg border border-border bg-surface px-2 py-2 text-sm"
        >
          <option value="DEPOSIT_RECEIVED">Deposit received</option>
          <option value="DEPOSIT_RETURNED">Deposit returned</option>
          <option value="DEDUCTION">Deduction</option>
        </select>
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          type="number"
          min="1"
          step="1"
          placeholder="Amount PKR"
          className="rounded-lg border border-border bg-surface px-2 py-2 text-sm"
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          placeholder="Optional note"
          className="rounded-lg border border-border bg-surface px-2 py-2 text-sm"
        />
        <button
          disabled={busy}
          onClick={add}
          className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-contrast"
        >
          Add record
        </button>
      </div>
    </section>
  );
}

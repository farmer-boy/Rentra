import { useEffect, useState } from 'react';
import { paymentsAPI } from '../../api/payments';
import type { Payment } from '../../api/types';

interface RentPaymentPanelProps {
  agreementId: string;
  isTenant: boolean;
  active: boolean;
  paymentDueDay: number;
}

const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function RentPaymentPanel({
  agreementId,
  isTenant,
  active,
  paymentDueDay,
}: RentPaymentPanelProps) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [billingMonth, setBillingMonth] = useState(thisMonth);
  const [method, setMethod] = useState<
    'BANK_TRANSFER' | 'JAZZCASH' | 'EASYPAISA'
  >('BANK_TRANSFER');
  const [transactionId, setTransactionId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const refresh = async () =>
    setPayments(await paymentsAPI.getHistory(agreementId));
  useEffect(() => {
    void refresh().catch(() =>
      setError('Rent payment records could not be loaded.'),
    );
  }, [agreementId]);

  const reportPayment = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await paymentsAPI.reportManualRent(agreementId, {
        billingMonth,
        method,
        transactionId: transactionId.trim() || undefined,
      });
      setMessage(
        'Payment report sent. It will show as paid after the landlord confirms receipt.',
      );
      setTransactionId('');
      await refresh();
    } catch (cause) {
      setError(
        (cause as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || 'Payment report could not be saved.',
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmReceived = async (paymentId: string) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await paymentsAPI.confirmReceived(paymentId);
      setMessage('Receipt confirmed. The tenant has been notified.');
      await refresh();
    } catch (cause) {
      setError(
        (cause as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || 'Receipt could not be confirmed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const current = payments.find(
    (payment) =>
      payment.billingMonth?.slice(0, 7) === billingMonth &&
      ['PENDING', 'PROCESSING', 'SUCCESS', 'PAID'].includes(payment.status),
  );

  return (
    <section
      className="mt-4 rounded-xl border border-border p-4"
      aria-label="Rent payments"
    >
      <h3 className="font-semibold text-text">Monthly rent payments</h3>
      <p className="mt-1 text-xs text-text-muted">
        Rent is due on day {paymentDueDay} each month. A Rentra reminder appears
        on the due date if no payment is confirmed.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-2 text-sm text-green-700">
          {message}
        </p>
      )}
      <div className="mt-3 space-y-2">
        {payments.map((payment) => (
          <div
            key={payment.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 p-3 text-sm"
          >
            <div>
              <p className="font-medium text-text">
                {payment.billingMonth?.slice(0, 7) || 'Rent'} · PKR{' '}
                {payment.amount.toLocaleString()}
              </p>
              <p className="text-xs text-text-muted">
                {payment.provider === 'LEGACY'
                  ? payment.status === 'PAID'
                    ? 'Confirmed by landlord'
                    : 'Tenant reported; awaiting landlord confirmation'
                  : `${payment.provider} · ${payment.status}`}
                {payment.transactionId
                  ? ` · Ref: ${payment.transactionId}`
                  : ''}
              </p>
            </div>
            {!isTenant &&
              payment.provider === 'LEGACY' &&
              payment.status === 'PENDING' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void confirmReceived(payment.id)}
                  className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-contrast disabled:opacity-50"
                >
                  Confirm received
                </button>
              )}
          </div>
        ))}
        {isTenant && active && (
          <div className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-text">
              Rent month
              <input
                type="month"
                value={billingMonth}
                onChange={(event) => setBillingMonth(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-text">
              Paid using
              <select
                value={method}
                onChange={(event) =>
                  setMethod(event.target.value as typeof method)
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              >
                <option value="BANK_TRANSFER">Bank transfer / cash</option>
                <option value="JAZZCASH">JazzCash</option>
                <option value="EASYPAISA">Easypaisa</option>
              </select>
            </label>
            <label className="text-xs font-medium text-text sm:col-span-2">
              Transaction reference (optional)
              <input
                value={transactionId}
                maxLength={120}
                onChange={(event) => setTransactionId(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                placeholder="Enter the transfer receipt/reference only"
              />
            </label>
            <p className="text-xs text-text-muted sm:col-span-2">
              Rentra records your report; your landlord must confirm they
              received the money. This does not transfer money through Rentra.
            </p>
            <button
              type="button"
              disabled={busy || !billingMonth || !!current}
              onClick={() => void reportPayment()}
              className="justify-self-start rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-contrast disabled:opacity-50"
            >
              {current
                ? 'Payment already recorded for this month'
                : busy
                  ? 'Saving…'
                  : 'I paid this month’s rent'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

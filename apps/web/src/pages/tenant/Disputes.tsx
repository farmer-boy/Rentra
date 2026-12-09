import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Pill from '../../components/ui/Pill';
import { disputesAPI, type DisputeRecord } from '../../api/disputes';
import { useSearchParams } from 'react-router-dom';

export default function Disputes() {
  const { user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const statusFilter = searchParams.get('status') ?? '';
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      return () => {
        active = false;
      };
    }
    disputesAPI
      .mine({ ...(statusFilter && { status: statusFilter }) })
      .then((response) => {
        if (active) {
          setDisputes(response.data);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, statusFilter]);

  const statusVariant = (status: string): 'green' | 'yellow' | 'red' => {
    if (status === 'RESOLVED' || status === 'CLOSED') return 'green';
    if (status === 'OPEN') return 'red';
    return 'yellow';
  };

  return (
    <div>
      <div className="mb-6">
        <h2 className={`text-xl font-extrabold tracking-tight mb-1 text-text`}>
          Disputes ⚠️
        </h2>
        <p className={`text-[13px] text-text-muted`}>
          Disputes associated with your tenant account
        </p>
      </div>

      <Card>
        <div className={`text-[13px] font-bold mb-4 text-text`}>
          My Disputes
        </div>
        {loading ? (
          <p className="py-6 text-center text-[12px] text-gray-500">
            Loading disputes…
          </p>
        ) : error || !user?.id ? (
          <p role="alert" className="py-6 text-center text-[12px] text-red-500">
            Unable to load your disputes right now.
          </p>
        ) : disputes.length === 0 ? (
          <p className="py-6 text-center text-[12px] text-gray-500">
            No disputes are available for your account.
          </p>
        ) : (
          <div className="space-y-3">
            {disputes.map((dispute) => (
              <div
                key={dispute.id}
                className={`p-4 border-l-4 rounded-lg ${statusVariant(dispute.status) === 'red' ? 'border-red-500' : statusVariant(dispute.status) === 'green' ? 'border-green-500' : 'border-yellow-500'} bg-surface-2`}
              >
                <div className="flex flex-wrap justify-between items-start gap-2 mb-2">
                  <span className={`text-[12px] font-bold text-text`}>
                    {dispute.reason || dispute.type.replaceAll('_', ' ')}
                  </span>
                  <Pill variant={statusVariant(dispute.status)}>
                    {dispute.status}
                  </Pill>
                </div>
                <p className={`text-[11px] mb-2 text-text-muted`}>
                  {dispute.description}
                </p>
                <div className={`text-[11px] text-text-muted`}>
                  {dispute.agreementId
                    ? `Agreement ${dispute.agreementId} · `
                    : ''}
                  Filed {new Date(dispute.createdAt).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        )}
        <p className={`text-[11px] text-center mt-4 text-text-muted`}>
          Dispute messages and evidence management are not provided by the
          available backend API.
        </p>
      </Card>
    </div>
  );
}

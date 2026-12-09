import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { messagesAPI } from '../../api/messages';

export default function AgreementChatButton({
  tenantId,
  landlordId,
  listingId,
  currentUserId,
}: {
  tenantId: string;
  landlordId: string;
  listingId: string;
  currentUserId?: string;
}) {
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);

  const openChat = async () => {
    if (
      !currentUserId ||
      (currentUserId !== tenantId && currentUserId !== landlordId)
    )
      return;
    const otherUserId = currentUserId === tenantId ? landlordId : tenantId;
    setOpening(true);
    try {
      const conversation = await messagesAPI.getOrCreateConversation(
        otherUserId,
        listingId,
      );
      navigate(
        `/dashboard/messages?conversationId=${encodeURIComponent(conversation.id)}`,
      );
    } catch {
      toast.error('Could not open this agreement chat. Please try again.');
    } finally {
      setOpening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void openChat()}
      disabled={
        opening ||
        !currentUserId ||
        (currentUserId !== tenantId && currentUserId !== landlordId)
      }
      className="mt-3 inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text hover:bg-surface-muted disabled:opacity-60"
    >
      <MessageCircle size={16} />
      {opening ? 'Opening chat…' : 'Chat with rental party'}
    </button>
  );
}

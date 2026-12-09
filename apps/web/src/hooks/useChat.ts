import { useCallback, useRef, useState } from 'react';
import { messagesAPI } from '../api/messages';

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  attachmentUrl?: string;
  isDelivered: boolean;
  isRead: boolean;
  isStarred?: boolean;
  createdAt: string;
  sender: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface Conversation {
  id: string;
  participant1Id: string;
  participant2Id: string;
  lastMessageAt: string;
  createdAt: string;
  participant1: { id: string; fullName: string; email?: string };
  participant2: { id: string; fullName: string; email?: string };
  otherParticipant: {
    id: string;
    fullName: string;
    email?: string;
    roles?: string[];
  };
  lastMessage?: Message;
  unreadCount?: number;
  isArchived?: boolean;
  isFavorite?: boolean;
  isPinned?: boolean;
  isBlocked?: boolean;
  mutedUntil?: string | null;
  isMuted?: boolean;
  listing?: { id: string; title: string; city: string; area: string } | null;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  data?: { conversationId?: string; listingId?: string };
}

export const useChat = (initialConversation?: Conversation) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] =
    useState<Conversation | null>(initialConversation ?? null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(
    Boolean(initialConversation),
  );
  const [messagesError, setMessagesError] = useState('');
  const messagesRequestId = useRef(0);
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const fetchConversations = useCallback(async () => {
    try {
      setLoading(true);
      const result = (await messagesAPI.conversations()) as Conversation[];
      setConversations(result);
      return result;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMessages = useCallback(
    async (conversationId: string, limit = 50, offset = 0) => {
      const requestId = ++messagesRequestId.current;
      setMessagesLoading(true);
      setMessagesError('');
      try {
        const result = (await messagesAPI.messages(
          conversationId,
          limit,
          offset,
        )) as Message[];
        if (requestId === messagesRequestId.current) setMessages(result);
        return result;
      } catch (error) {
        console.error('Failed to fetch messages:', error);
        if (requestId === messagesRequestId.current) {
          setMessagesError('Messages could not be loaded. Please retry.');
        }
        return [];
      } finally {
        if (requestId === messagesRequestId.current) setMessagesLoading(false);
      }
    },
    [],
  );

  const selectConversation = useCallback(
    (conversation: Conversation | null) => {
      messagesRequestId.current += 1;
      setCurrentConversation(conversation);
      setMessages([]);
      setMessagesError('');
      setMessagesLoading(Boolean(conversation));
    },
    [],
  );

  const startConversation = useCallback(
    async (otherUserId: string, listingId?: string) => {
      try {
        setLoading(true);
        const conversationRecord = await messagesAPI.getOrCreateConversation(
          otherUserId,
          listingId,
        );
        const conversation: Conversation = {
          ...conversationRecord,
          otherParticipant:
            conversationRecord.participant1Id === otherUserId
              ? conversationRecord.participant1
              : conversationRecord.participant2,
        };
        selectConversation(conversation);
        await fetchMessages(conversation.id);
        return conversation;
      } catch (error) {
        console.error('Failed to start conversation:', error);
      } finally {
        setLoading(false);
      }
    },
    [fetchMessages, selectConversation],
  );

  const sendMessage = useCallback(
    async (conversationId: string, content: string, attachmentUrl?: string) => {
      const message = await messagesAPI.send(conversationId, {
        content,
        attachmentUrl,
      });
      setMessages((previous) => [...previous, message]);
      return message;
    },
    [],
  );

  const updateMessage = useCallback(
    async (conversationId: string, messageId: string, content: string) => {
      const updated = await messagesAPI.update(
        conversationId,
        messageId,
        content,
      );
      setMessages((previous) =>
        previous.map((message) =>
          message.id === messageId ? updated : message,
        ),
      );
      return updated;
    },
    [],
  );

  const deleteMessage = useCallback(
    async (conversationId: string, messageId: string) => {
      await messagesAPI.delete(conversationId, messageId);
      setMessages((previous) =>
        previous.filter((message) => message.id !== messageId),
      );
    },
    [],
  );

  const fetchUnreadCount = useCallback(async () => {
    try {
      const response = await messagesAPI.unreadCount();
      setUnreadCount(response.unreadCount);
    } catch (error) {
      console.error('Failed to fetch unread count:', error);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      setNotifications(await messagesAPI.legacyNotifications());
    } catch (error) {
      console.error('Failed to fetch message notifications:', error);
    }
  }, []);

  const markAsRead = useCallback(
    async (conversationId: string) => {
      try {
        await messagesAPI.markRead(conversationId);
        await fetchUnreadCount();
      } catch (error) {
        console.error('Failed to mark conversation as read:', error);
      }
    },
    [fetchUnreadCount],
  );

  return {
    conversations,
    currentConversation,
    messages,
    messagesLoading,
    messagesError,
    loading,
    unreadCount,
    fetchConversations,
    startConversation,
    fetchMessages,
    sendMessage,
    updateMessage,
    deleteMessage,
    fetchUnreadCount,
    notifications,
    fetchNotifications,
    markAsRead,
    setCurrentConversation: selectConversation,
  };
};

import React from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Notice, ScreenHeading } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { useAuthStore } from '../store/authStore';
import { rentraTheme as theme } from '../theme';

type Conversation = { id: string; otherParticipant?: { id: string; fullName: string }; participant1?: { id: string; fullName: string }; participant2?: { id: string; fullName: string }; listing?: { title: string; city?: string; area?: string }; property?: { title: string; city?: string; area?: string }; lastMessage?: { content?: string; createdAt?: string } | null; unreadCount?: number };
type Message = { id: string; senderId: string; sender?: { fullName: string }; content?: string | null; attachmentUrl?: string | null; createdAt: string; isDelivered?: boolean; isRead?: boolean };
const array = <T,>(data: any): T[] => Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];

export function MessagesScreen({ navigation, route }: any) {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const [selected, setSelected] = React.useState<Conversation | null>(null);
  const [text, setText] = React.useState('');
  const conversations = useQuery({ queryKey: ['mobile-conversations'], queryFn: async () => array<Conversation>((await api.get('/conversations')).data) });
  React.useEffect(() => {
    const requestedId = route.params?.conversationId;
    const match = requestedId ? conversations.data?.find((conversation) => conversation.id === requestedId) : undefined;
    if (match) setSelected(match);
  }, [route.params?.conversationId, conversations.data]);
  const messages = useQuery({ queryKey: ['mobile-messages', selected?.id], enabled: Boolean(selected?.id), refetchInterval: selected?.id ? 7000 : false, queryFn: async () => array<Message>((await api.get(`/conversations/${encodeURIComponent(selected!.id)}/messages`, { params: { limit: 100 } })).data) });
  const send = useMutation({ mutationFn: async () => (await api.post(`/conversations/${encodeURIComponent(selected!.id)}/messages`, { content: text.trim() })).data, onSuccess: async () => { setText(''); await Promise.all([queryClient.invalidateQueries({ queryKey: ['mobile-messages', selected?.id] }), queryClient.invalidateQueries({ queryKey: ['mobile-conversations'] })]); } });
  const role = user?.roles?.includes('ADMIN') || user?.role === 'ADMIN' ? 'ADMIN' : user?.role === 'LANDLORD' ? 'LANDLORD' : 'TENANT';

  return <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {!selected ? <>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={conversations.isRefetching} onRefresh={() => void conversations.refetch()} tintColor={theme.colors.primary} />}>
        <ScreenHeading eyebrow="YOUR INBOX" title="Messages" subtitle="Conversations stay linked to their Rentra listing or rental activity." />
        {conversations.isLoading ? <View style={styles.state}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading conversations…</Text></View> : null}
        {conversations.isError ? <Notice title="Messages could not be loaded" message="Check your account session and retry." tone="error" action={{ title: 'Retry', onPress: () => void conversations.refetch() }} /> : null}
        {!conversations.isLoading && !conversations.isError && !conversations.data?.length ? <Notice title="No conversations yet" message="Start a conversation from a property listing or rental request." /> : null}
        {conversations.data?.map((conversation) => {
          const other = conversation.otherParticipant ?? (conversation.participant1?.id === user?.id ? conversation.participant2 : conversation.participant1);
          const context = conversation.listing ?? conversation.property;
          return <Pressable key={conversation.id} accessibilityRole="button" onPress={() => setSelected(conversation)} style={({ pressed }) => [styles.conversation, pressed && styles.pressed]}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{other?.fullName?.slice(0, 1)?.toUpperCase() ?? 'R'}</Text></View>
            <View style={styles.conversationBody}><View style={styles.line}><Text numberOfLines={1} style={styles.person}>{other?.fullName ?? 'Rentra user'}</Text>{conversation.unreadCount ? <Text style={styles.unread}>{conversation.unreadCount}</Text> : null}</View><Text numberOfLines={1} style={styles.context}>{context?.title ?? 'Rentra conversation'}{context?.city ? ` · ${context.city}` : ''}</Text><Text numberOfLines={1} style={styles.preview}>{conversation.lastMessage?.content ?? 'No messages yet'}</Text></View>
          </Pressable>;
        })}
      </ScrollView>
      <WorkspaceTabBar role={role} active="account" navigation={navigation} />
    </> : <>
      <View style={styles.chatHeader}><Pressable accessibilityRole="button" onPress={() => setSelected(null)} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable><View style={{ flex: 1 }}><Text style={styles.person}>{(selected.otherParticipant ?? selected.participant1)?.fullName ?? (selected.participant2?.id === user?.id ? selected.participant1?.fullName : selected.participant2?.fullName) ?? 'Conversation'}</Text><Text numberOfLines={1} style={styles.context}>{(selected.listing ?? selected.property)?.title ?? 'Rentra'}</Text></View></View>
      <ScrollView style={styles.chat} contentContainerStyle={styles.chatContent} refreshControl={<RefreshControl refreshing={messages.isRefetching} onRefresh={() => void messages.refetch()} tintColor={theme.colors.primary} />}>
        {messages.isLoading ? <View style={styles.state}><ActivityIndicator color={theme.colors.primary} /></View> : null}
        {messages.isError ? <Notice title="Conversation could not be loaded" message="Retry to sync this thread from Rentra." tone="error" action={{ title: 'Retry', onPress: () => void messages.refetch() }} /> : null}
        {!messages.isLoading && !messages.isError && !messages.data?.length ? <Text style={styles.empty}>No messages yet. Start the conversation.</Text> : null}
        {messages.data?.map((message) => {
          const mine = message.senderId === user?.id;
          return <View key={message.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
            {message.content ? <Text style={[styles.bubbleText, mine && styles.mineText]}>{message.content}</Text> : null}
            {message.attachmentUrl ? <Image source={{ uri: message.attachmentUrl }} style={styles.attachment} resizeMode="cover" /> : null}
            <Text style={[styles.time, mine && styles.mineTime]}>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{mine ? (message.isRead ? '  ✓✓' : message.isDelivered ? '  ✓✓' : '  ✓') : ''}</Text>
          </View>;
        })}
      </ScrollView>
      <View style={styles.composer}><TextInput accessibilityLabel="Write message" value={text} onChangeText={setText} onSubmitEditing={() => text.trim() && send.mutate()} placeholder="Type a message…" placeholderTextColor={theme.colors.textSubtle} style={styles.input} multiline maxLength={5000} /><Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={!text.trim() || send.isPending} onPress={() => send.mutate()} style={[styles.send, (!text.trim() || send.isPending) && styles.disabled]}><Text style={styles.sendText}>{send.isPending ? '…' : '➤'}</Text></Pressable></View>
      {send.isError ? <Text style={styles.error}>{(send.error as any)?.response?.data?.message ?? 'Message could not be sent. Try again.'}</Text> : null}
    </>}
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 16, paddingBottom: 24 }, state: { alignItems: 'center', padding: 24 }, muted: { color: theme.colors.textMuted, fontSize: 13, marginTop: 8 }, conversation: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 13, padding: 12, marginBottom: 8, gap: 11 }, pressed: { opacity: 0.8 }, avatar: { width: 43, height: 43, borderRadius: 22, backgroundColor: theme.colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }, avatarText: { color: theme.colors.primary, fontSize: 16, fontWeight: '800' }, conversationBody: { flex: 1 }, line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, person: { color: theme.colors.text, fontSize: 15, fontWeight: '800' }, context: { color: theme.colors.green, fontSize: 11, marginTop: 3 }, preview: { color: theme.colors.textMuted, fontSize: 12, marginTop: 4 }, unread: { backgroundColor: theme.colors.green, color: 'white', overflow: 'hidden', borderRadius: 10, paddingHorizontal: 6, fontSize: 10, fontWeight: '800' }, chatHeader: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border }, back: { width: 38, height: 40, justifyContent: 'center' }, backText: { color: theme.colors.primary, fontSize: 31 }, chat: { flex: 1 }, chatContent: { padding: 13, gap: 8, flexGrow: 1, justifyContent: 'flex-end' }, empty: { color: theme.colors.textMuted, textAlign: 'center', marginVertical: 70, fontSize: 14 }, bubble: { maxWidth: '82%', padding: 10, borderRadius: 13, marginVertical: 3 }, mine: { alignSelf: 'flex-end', backgroundColor: theme.colors.primary, borderBottomRightRadius: 4 }, theirs: { alignSelf: 'flex-start', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderBottomLeftRadius: 4 }, bubbleText: { color: theme.colors.text, fontSize: 14, lineHeight: 20 }, mineText: { color: theme.colors.white }, time: { color: theme.colors.textSubtle, alignSelf: 'flex-end', fontSize: 9, marginTop: 4 }, mineTime: { color: '#D7C4B5' }, attachment: { width: 220, height: 150, borderRadius: 8 }, composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, backgroundColor: theme.colors.surface, borderTopWidth: 1, borderTopColor: theme.colors.border }, input: { flex: 1, maxHeight: 120, minHeight: 44, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 12, borderColor: theme.colors.border, borderWidth: 1, color: theme.colors.text, backgroundColor: theme.colors.background, fontSize: 14 }, send: { height: 44, width: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary }, sendText: { color: theme.colors.white, fontSize: 19, fontWeight: '800' }, disabled: { opacity: 0.45 }, error: { color: theme.colors.danger, paddingHorizontal: 14, paddingBottom: 8, fontSize: 12 } });

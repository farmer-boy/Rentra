import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActionButton, Notice, ScreenHeading } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { useAuthStore } from '../store/authStore';
import { rentraTheme as theme } from '../theme';
import type { Role } from '../types';

type Ticket = { id: string; subject: string; category: string; status: string; createdAt: string; messages?: Array<{ body: string; sender?: { fullName: string }; createdAt: string }> };
const rows = (value: any): Ticket[] => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];
const categories = ['ACCOUNT', 'VERIFICATION', 'LISTING', 'PAYMENT', 'SAFETY', 'OTHER'];

export function SupportScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const activeWorkspace = useAuthStore((state) => state.activeWorkspace);
  const role = (activeWorkspace ?? user?.role ?? 'TENANT') as Role;
  const client = useQueryClient();
  const [selected, setSelected] = React.useState<string | null>(null);
  const [category, setCategory] = React.useState('OTHER');
  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('');
  const [reply, setReply] = React.useState('');
  const tickets = useQuery({ queryKey: ['mobile-support-tickets'], queryFn: async () => rows((await api.get('/support/tickets')).data) });
  const detail = useQuery({ queryKey: ['mobile-support-ticket', selected], enabled: Boolean(selected), queryFn: async () => (await api.get<Ticket>(`/support/tickets/${encodeURIComponent(selected!)}`)).data });
  const create = useMutation({ mutationFn: () => api.post('/support/tickets', { category, subject: subject.trim(), message: body.trim() }), onSuccess: async () => { setSubject(''); setBody(''); await client.invalidateQueries({ queryKey: ['mobile-support-tickets'] }); } });
  const sendReply = useMutation({ mutationFn: () => api.post(`/support/tickets/${encodeURIComponent(selected!)}/replies`, { body: reply.trim() }), onSuccess: async () => { setReply(''); await Promise.all([client.invalidateQueries({ queryKey: ['mobile-support-ticket', selected] }), client.invalidateQueries({ queryKey: ['mobile-support-tickets'] })]); } });

  return <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <ScreenHeading eyebrow="RENTRA HELP" title="Support" subtitle="Send a question to Rentra and follow replies here." />
      <View style={styles.card}><Text style={styles.title}>New support ticket</Text><Text style={styles.label}>Category</Text><View style={styles.categories}>{categories.map((value) => <Pressable key={value} onPress={() => setCategory(value)} style={[styles.category, value === category && styles.categorySelected]}><Text style={[styles.categoryText, value === category && styles.categoryTextSelected]}>{value.toLowerCase()}</Text></Pressable>)}</View><Text style={styles.label}>Subject</Text><TextInput value={subject} onChangeText={setSubject} maxLength={120} placeholder="What do you need help with?" placeholderTextColor={theme.colors.textSubtle} style={styles.input} /><Text style={styles.label}>Message</Text><TextInput value={body} onChangeText={setBody} maxLength={5000} multiline placeholder="Include the details needed to help you" placeholderTextColor={theme.colors.textSubtle} style={[styles.input, styles.multiline]} />{create.isError ? <Notice title="Ticket could not be created" message={(create.error as any)?.response?.data?.message ?? 'Check the required details and retry.'} tone="error" /> : null}<ActionButton title="Send to Rentra support" loading={create.isPending} disabled={subject.trim().length < 4 || body.trim().length < 10} onPress={() => create.mutate()} /></View>
      <Text style={styles.section}>Your tickets</Text>
      {tickets.isLoading ? <ActivityIndicator color={theme.colors.primary} style={{ margin: 16 }} /> : null}
      {tickets.isError ? <Notice title="Support tickets could not be loaded" message="Check your connection and retry." tone="error" action={{ title: 'Retry', onPress: () => void tickets.refetch() }} /> : null}
      {!tickets.isLoading && !tickets.isError && !tickets.data?.length ? <Notice title="No support tickets yet" message="Your requests will be listed here." /> : null}
      {tickets.data?.map((ticket) => <Pressable key={ticket.id} onPress={() => setSelected(ticket.id)} style={[styles.ticket, selected === ticket.id && styles.ticketSelected]}><View style={styles.line}><Text style={styles.title}>{ticket.subject}</Text><Text style={styles.status}>{ticket.status}</Text></View><Text style={styles.meta}>{ticket.category} · {new Date(ticket.createdAt).toLocaleDateString()}</Text></Pressable>)}
      {selected ? <View style={styles.card}><Text style={styles.title}>Ticket conversation</Text>{detail.isLoading ? <ActivityIndicator color={theme.colors.primary} /> : null}{detail.isError ? <Notice title="Ticket details could not be loaded" message="Retry to open the ticket." tone="error" action={{ title: 'Retry', onPress: () => void detail.refetch() }} /> : null}{detail.data?.messages?.map((message, index) => <View key={`${message.createdAt}-${index}`} style={styles.reply}><Text style={styles.replyBy}>{message.sender?.fullName ?? 'Rentra'} · {new Date(message.createdAt).toLocaleString()}</Text><Text style={styles.replyText}>{message.body}</Text></View>)}{detail.data && detail.data.status !== 'RESOLVED' ? <><TextInput accessibilityLabel="Reply to support" value={reply} onChangeText={setReply} maxLength={5000} multiline placeholder="Write a reply" placeholderTextColor={theme.colors.textSubtle} style={[styles.input, styles.multiline]} /><ActionButton title="Send reply" loading={sendReply.isPending} disabled={!reply.trim()} onPress={() => sendReply.mutate()} /></> : null}{sendReply.isError ? <Notice title="Reply could not be sent" message="Retry after checking your connection." tone="error" /> : null}</View> : null}
    </ScrollView>
    <WorkspaceTabBar role={role} active="account" navigation={navigation} />
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, scroll: { flex: 1 }, content: { padding: 16, paddingBottom: 24 }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, padding: 14, marginBottom: 12 }, title: { color: theme.colors.text, fontSize: 14, fontWeight: '800' }, label: { color: theme.colors.text, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 5 }, categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, category: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 18, backgroundColor: theme.colors.surfaceMuted }, categorySelected: { backgroundColor: theme.colors.primary }, categoryText: { color: theme.colors.textMuted, fontSize: 10, textTransform: 'capitalize' }, categoryTextSelected: { color: theme.colors.white }, input: { borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 8, backgroundColor: theme.colors.surface, color: theme.colors.text, minHeight: 42, paddingHorizontal: 10, fontSize: 13 }, multiline: { minHeight: 80, textAlignVertical: 'top', paddingTop: 10, marginVertical: 7 }, section: { color: theme.colors.text, fontSize: 17, fontWeight: '800', marginVertical: 8 }, ticket: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 11, padding: 12, marginBottom: 7 }, ticketSelected: { borderColor: theme.colors.green, borderWidth: 2 }, line: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, status: { color: theme.colors.blue, fontWeight: '800', fontSize: 9 }, meta: { color: theme.colors.textMuted, fontSize: 11, marginTop: 5 }, reply: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingVertical: 9 }, replyBy: { color: theme.colors.textSubtle, fontSize: 10 }, replyText: { color: theme.colors.text, fontSize: 13, lineHeight: 19, marginTop: 3 } });

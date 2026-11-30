import React from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActionButton, Notice, ScreenHeading } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { useAuthStore } from '../store/authStore';
import { rentraTheme as theme } from '../theme';
import type { Role } from '../types';

type Agreement = { id: string; status: string; property?: { title?: string }; listing?: { title?: string } };
type Request = { id: string; status: string; subject: string; description: string; category: string; priority: string; createdAt: string; agreement?: Agreement };
const rows = <T,>(value: any): T[] => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];
const categories = ['PLUMBING', 'ELECTRICAL', 'APPLIANCE', 'STRUCTURAL', 'CLEANING', 'OTHER'];

export function MaintenanceScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const activeWorkspace = useAuthStore((state) => state.activeWorkspace);
  const landlord = activeWorkspace === 'LANDLORD' || (!activeWorkspace && user?.role === 'LANDLORD');
  const role = (activeWorkspace ?? user?.role ?? 'TENANT') as Role;
  const client = useQueryClient();
  const [agreementId, setAgreementId] = React.useState('');
  const [category, setCategory] = React.useState('PLUMBING');
  const [subject, setSubject] = React.useState('');
  const [description, setDescription] = React.useState('');
  const requests = useQuery({ queryKey: ['mobile-maintenance', landlord], queryFn: async () => rows<Request>((await api.get(landlord ? '/maintenance/received' : '/maintenance/my')).data) });
  const agreements = useQuery({ queryKey: ['mobile-agreements'], enabled: !landlord, queryFn: async () => rows<Agreement>((await api.get('/agreements/my')).data) });
  const create = useMutation({ mutationFn: () => api.post('/maintenance', { agreementId, category, subject: subject.trim(), description: description.trim() }), onSuccess: async () => { setSubject(''); setDescription(''); await client.invalidateQueries({ queryKey: ['mobile-maintenance'] }); } });
  const update = useMutation({ mutationFn: ({ id, status }: { id: string; status: 'IN_PROGRESS' | 'RESOLVED' }) => api.patch(`/maintenance/${encodeURIComponent(id)}/status`, { status }), onSuccess: () => client.invalidateQueries({ queryKey: ['mobile-maintenance'] }) });
  const agreementsForTenant = agreements.data ?? [];

  return <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <ScreenHeading eyebrow={landlord ? 'LANDLORD WORKSPACE' : 'TENANT WORKSPACE'} title="Maintenance" subtitle={landlord ? 'Review requests from current tenants and track repair progress.' : 'Create a repair request linked to one of your rental agreements.'} />
      {!landlord ? <View style={styles.card}>
        <Text style={styles.heading}>New maintenance request</Text>
        <Text style={styles.label}>Rental agreement</Text>
        {agreementsForTenant.map((agreement) => <Pressable key={agreement.id} onPress={() => setAgreementId(agreement.id)} style={[styles.choice, agreementId === agreement.id && styles.selected]}><Text style={styles.choiceTitle}>{agreement.property?.title ?? agreement.listing?.title ?? 'Rental agreement'}</Text><Text style={styles.muted}>{agreement.status}</Text></Pressable>)}
        {!agreements.isLoading && !agreements.isError && !agreementsForTenant.length ? <Text style={styles.muted}>No agreements are available for a maintenance request.</Text> : null}
        <Text style={styles.label}>Category</Text><View style={styles.categories}>{categories.map((item) => <Pressable key={item} onPress={() => setCategory(item)} style={[styles.category, category === item && styles.categoryActive]}><Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>{item.toLowerCase()}</Text></Pressable>)}</View>
        <Text style={styles.label}>Issue</Text><TextInput value={subject} onChangeText={setSubject} maxLength={120} placeholder="e.g. Kitchen tap leak" placeholderTextColor={theme.colors.textSubtle} style={styles.input} />
        <Text style={styles.label}>Details</Text><TextInput value={description} onChangeText={setDescription} maxLength={2000} multiline placeholder="Describe what needs repair" placeholderTextColor={theme.colors.textSubtle} style={[styles.input, styles.multiline]} />
        {create.isError ? <Notice title="Request was not created" message={(create.error as any)?.response?.data?.message ?? 'Check the agreement and required details.'} tone="error" /> : null}
        <ActionButton title="Send maintenance request" loading={create.isPending} disabled={!agreementId || subject.trim().length < 4 || description.trim().length < 10} onPress={() => create.mutate()} />
      </View> : null}
      {requests.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading maintenance records…</Text></View> : null}
      {requests.isError ? <Notice title="Maintenance requests could not be loaded" message="Retry after checking your connection." tone="error" action={{ title: 'Retry', onPress: () => void requests.refetch() }} /> : null}
      {!requests.isLoading && !requests.isError && !requests.data?.length ? <Notice title="No maintenance requests" message="Requests and progress updates will appear here." /> : null}
      {requests.data?.map((item) => <View key={item.id} style={styles.card}><View style={styles.headerLine}><Text style={styles.title}>{item.subject}</Text><Text style={[styles.status, item.status === 'RESOLVED' ? styles.resolved : styles.open]}>{item.status.replaceAll('_', ' ')}</Text></View><Text style={styles.muted}>{item.category} · {item.priority} · {new Date(item.createdAt).toLocaleDateString()}</Text><Text style={styles.body}>{item.description}</Text>{landlord && item.status === 'OPEN' ? <ActionButton title="Mark in progress" variant="secondary" loading={update.isPending && update.variables?.id === item.id} disabled={update.isPending} onPress={() => update.mutate({ id: item.id, status: 'IN_PROGRESS' })} style={styles.action} /> : null}{landlord && item.status === 'IN_PROGRESS' ? <ActionButton title="Mark resolved" loading={update.isPending && update.variables?.id === item.id} disabled={update.isPending} onPress={() => Alert.alert('Mark as resolved?', 'The tenant can see that the request has been resolved.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Resolve', onPress: () => update.mutate({ id: item.id, status: 'RESOLVED' }) }])} style={styles.action} /> : null}</View>)}
      {update.isError ? <Notice title="Status could not be updated" message="Refresh the maintenance list and retry." tone="error" /> : null}
    </ScrollView>
    <WorkspaceTabBar role={role} active="account" navigation={navigation} />
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, scroll: { flex: 1 }, content: { padding: 16, paddingBottom: 24 }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, padding: 14, marginBottom: 11 }, heading: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10 }, label: { color: theme.colors.text, fontSize: 12, fontWeight: '700', marginTop: 9, marginBottom: 5 }, choice: { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 8, padding: 9, marginBottom: 5 }, selected: { borderColor: theme.colors.green, borderWidth: 2 }, choiceTitle: { color: theme.colors.text, fontSize: 12, fontWeight: '700' }, categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, category: { backgroundColor: theme.colors.surfaceMuted, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 20 }, categoryActive: { backgroundColor: theme.colors.primary }, categoryText: { color: theme.colors.textMuted, fontSize: 10, textTransform: 'capitalize' }, categoryTextActive: { color: theme.colors.white }, input: { minHeight: 43, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 8, backgroundColor: theme.colors.surface, paddingHorizontal: 10, color: theme.colors.text, fontSize: 13 }, multiline: { minHeight: 76, textAlignVertical: 'top', paddingTop: 10 }, loading: { alignItems: 'center', padding: 20, gap: 8 }, muted: { color: theme.colors.textMuted, fontSize: 11, marginTop: 4 }, headerLine: { flexDirection: 'row', alignItems: 'center', gap: 8 }, title: { flex: 1, color: theme.colors.text, fontSize: 14, fontWeight: '800' }, status: { fontSize: 9, fontWeight: '900' }, resolved: { color: theme.colors.green }, open: { color: theme.colors.blue }, body: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 8 }, action: { marginTop: 10 } });

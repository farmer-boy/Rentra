import React from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActionButton, Notice, ScreenHeading } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { rentraTheme as theme } from '../theme';
import { useAuthStore } from '../store/authStore';

const types = ['RENTAL_ISSUE', 'AGREEMENT', 'AGREEMENT_TERMINATION', 'BOOKING', 'PAYMENT'] as const;

export function DisputesScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const role = user?.roles?.includes('LANDLORD') && user?.role === 'LANDLORD' ? 'LANDLORD' : 'TENANT';
  const client = useQueryClient();
  const [type, setType] = React.useState<(typeof types)[number]>('RENTAL_ISSUE');
  const [reason, setReason] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [agreementId, setAgreementId] = React.useState('');
  const query = useQuery({ queryKey: ['mobile-disputes'], queryFn: async () => {
    const response = await api.get('/disputes/my', { params: { page: 1, limit: 50 } });
    const body = response.data;
    return Array.isArray(body) ? body : body?.data ?? body?.items ?? [];
  } });
  const create = useMutation({
    mutationFn: async () => (await api.post('/disputes', { type, reason: reason.trim(), description: description.trim(), ...(agreementId.trim() ? { agreementId: agreementId.trim() } : {}) })).data,
    onSuccess: async () => { setReason(''); setDescription(''); setAgreementId(''); await client.invalidateQueries({ queryKey: ['mobile-disputes'] }); },
  });
  return <View style={styles.frame}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />}>
      <ScreenHeading eyebrow="RENTRA SAFETY" title="Rental disputes" subtitle="Open a case tied to an agreement, booking, or payment. Rentra keeps the case record for follow-up." />
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Start a dispute</Text>
        <Text style={styles.label}>What is it about?</Text>
        <View style={styles.chips}>{types.map((item) => <Pressable accessibilityRole="button" key={item} onPress={() => setType(item)} style={[styles.chip, type === item && styles.chipSelected]}><Text style={[styles.chipText, type === item && styles.chipTextSelected]}>{item.replaceAll('_', ' ').toLowerCase()}</Text></Pressable>)}</View>
        <Text style={styles.label}>Agreement ID (required for agreement cases)</Text>
        <TextInput accessibilityLabel="Agreement reference" placeholder="Paste agreement reference" placeholderTextColor={theme.colors.textSubtle} value={agreementId} onChangeText={setAgreementId} style={styles.input} />
        <Text style={styles.label}>Short reason</Text>
        <TextInput accessibilityLabel="Dispute reason" placeholder="What happened?" placeholderTextColor={theme.colors.textSubtle} value={reason} onChangeText={setReason} maxLength={200} style={styles.input} />
        <Text style={styles.label}>Details</Text>
        <TextInput accessibilityLabel="Dispute details" placeholder="Add dates and clear details that can help Rentra review this case." placeholderTextColor={theme.colors.textSubtle} value={description} onChangeText={setDescription} maxLength={4000} multiline style={[styles.input, styles.multiline]} />
        {create.isError ? <Text style={styles.error}>{(create.error as any)?.response?.data?.message ?? 'Dispute could not be submitted.'}</Text> : null}
        {create.isSuccess ? <Text style={styles.success}>Dispute submitted. The case will appear below.</Text> : null}
        <ActionButton title="Submit dispute" loading={create.isPending} disabled={!reason.trim() || !description.trim() || (type.startsWith('AGREEMENT') && !agreementId.trim())} onPress={() => create.mutate()} style={styles.submit} />
      </View>
      <Text style={styles.sectionTitle}>Your cases</Text>
      {query.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading disputes…</Text></View> : null}
      {query.isError ? <Notice title="Disputes could not be loaded" message="Check your connection and retry." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      {!query.isLoading && !query.isError && !query.data?.length ? <Notice title="No disputes yet" message="Cases you submit will appear here." /> : null}
      {query.data?.map((item: any, index: number) => <View key={String(item.id ?? index)} style={styles.caseCard}><Text style={styles.caseTitle}>{item.reason ?? item.type?.replaceAll('_', ' ') ?? `Dispute ${index + 1}`}</Text><Text style={styles.muted}>{item.type?.replaceAll('_', ' ')} · {item.status ?? 'OPEN'}</Text>{item.description ? <Text style={styles.caseDescription}>{item.description}</Text> : null}<Text style={styles.caseMeta}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}</Text></View>)}
    </ScrollView>
    <WorkspaceTabBar role={role} active="account" navigation={navigation} />
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 16, paddingBottom: 24 }, card: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, marginBottom: 18 }, sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 12 }, label: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, chip: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 7 }, chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }, chipText: { color: theme.colors.textMuted, fontSize: 11, fontWeight: '700' }, chipTextSelected: { color: theme.colors.white }, input: { minHeight: 44, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 9, backgroundColor: theme.colors.surface, paddingHorizontal: 11, color: theme.colors.text }, multiline: { minHeight: 100, textAlignVertical: 'top', paddingTop: 10 }, submit: { marginTop: 14, backgroundColor: theme.colors.green }, error: { color: theme.colors.danger, fontSize: 12, marginTop: 8 }, success: { color: theme.colors.green, fontSize: 12, marginTop: 8 }, loading: { alignItems: 'center', gap: 8, padding: 20 }, muted: { color: theme.colors.textMuted, fontSize: 12 }, caseCard: { padding: 14, borderRadius: 13, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, marginBottom: 9 }, caseTitle: { color: theme.colors.text, fontWeight: '800', fontSize: 14 }, caseDescription: { color: theme.colors.textMuted, fontSize: 12, marginTop: 8, lineHeight: 18 }, caseMeta: { color: theme.colors.textSubtle, fontSize: 10, marginTop: 8 } });

import React from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { ActionButton, Notice, ScreenHeading, SurfaceCard } from '../../components/MobileKit';
import { rentraTheme as theme } from '../../theme';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';

interface QueueItem { id: string; kind: string; status: string; submittedAt: string; user?: { fullName: string }; property?: { id: string; title: string } }
interface SubmissionDetail extends QueueItem {
  user?: { fullName: string; email: string; phone: string; emailVerifiedAt?: string | null; phoneVerifiedAt?: string | null };
  property?: { id: string; title: string; city?: string; area?: string; address?: string; price?: number; images?: Array<{ url: string; altText?: string | null }>; listings?: Array<{ images?: Array<{ url: string }> }> };
  details?: Record<string, unknown>;
  evidenceUrls?: string[];
}

export function AdminVerificationScreen({ navigation }: any) {
  const client = useQueryClient();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState('');
  const queue = useQuery({ queryKey: ['admin-verification-queue'], queryFn: async () => (await api.get<QueueItem[]>('/verification/admin/submissions')).data });
  const detail = useQuery({ queryKey: ['admin-verification-submission', selectedId], enabled: Boolean(selectedId), queryFn: async () => (await api.get<SubmissionDetail>(`/verification/admin/submissions/${encodeURIComponent(selectedId!)}`)).data });
  const review = useMutation({
    mutationFn: (decision: 'APPROVED' | 'REJECTED') => api.patch(`/verification/admin/submissions/${encodeURIComponent(selectedId!)}`, { decision, reviewNotes: notes.trim() }),
    onSuccess: async () => {
      setSelectedId(null);
      setNotes('');
      await Promise.all([client.invalidateQueries({ queryKey: ['admin-verification-queue'] }), client.invalidateQueries({ queryKey: ['admin-dashboard-stats'] })]);
    },
  });
  const evidence = detail.data?.evidenceUrls ?? [];
  const propertyImages = detail.data?.property?.images ?? detail.data?.property?.listings?.[0]?.images ?? [];

  return (
    <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <ScreenHeading eyebrow="ADMIN REVIEW" title="Verification queue" subtitle="Inspect the submitted details and evidence before recording a decision." />
      {queue.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading submissions…</Text></View> : null}
      {queue.isError ? <Notice title="Verification queue could not be loaded" message="Check your admin session and retry." tone="error" action={{ title: 'Retry', onPress: () => void queue.refetch() }} /> : null}
      {!queue.isLoading && !queue.isError && !queue.data?.length ? <Notice title="Queue is clear" message="There are no pending verification submissions." /> : null}
      {queue.data?.map((item) => <Pressable key={item.id} onPress={() => { setSelectedId(item.id); setNotes(''); }} style={[styles.queueCard, selectedId === item.id && styles.selected]}>
        <Text style={styles.kind}>{item.kind.replaceAll('_', ' ')} REVIEW</Text>
        <Text style={styles.queueTitle}>{item.property?.title ?? item.user?.fullName ?? 'Verification submission'}</Text>
        <Text style={styles.muted}>Pending · {new Date(item.submittedAt).toLocaleDateString()}</Text>
      </Pressable>)}
      {selectedId && detail.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading submitted evidence…</Text></View> : null}
      {selectedId && detail.isError ? <Notice title="Submission details could not be loaded" message="Select the item again to retry." tone="error" action={{ title: 'Retry', onPress: () => void detail.refetch() }} /> : null}
      {detail.data ? <>
        <SurfaceCard>
          <Text style={styles.panelTitle}>{detail.data.property?.title ?? detail.data.kind.replaceAll('_', ' ')} verification</Text>
          <Text style={styles.muted}>{detail.data.user?.fullName ?? 'Account'} · {detail.data.user?.email ?? ''}</Text>
          {detail.data.user?.phone ? <Text style={styles.muted}>{detail.data.user.phone}</Text> : null}
          {detail.data.property ? <>
            <View style={styles.divider} />
            <Text style={styles.field}>{[detail.data.property.area, detail.data.property.city].filter(Boolean).join(', ')}</Text>
            {detail.data.property.address ? <Text style={styles.muted}>{detail.data.property.address}</Text> : null}
            {detail.data.property.price ? <Text style={styles.field}>Rs. {Number(detail.data.property.price).toLocaleString()}</Text> : null}
          </> : null}
          {detail.data.details ? <Text selectable style={styles.json}>{Object.entries(detail.data.details).map(([key, value]) => `${key}: ${String(value)}`).join('\n')}</Text> : null}
          {propertyImages.map((image, index) => <Image key={`${image.url}-${index}`} source={{ uri: image.url }} style={styles.photo} resizeMode="cover" />)}
          <Text style={styles.field}>Evidence files</Text>
          {evidence.length ? evidence.map((url, index) => <Pressable key={`${url}-${index}`} onPress={() => void Linking.openURL(url).catch(() => Alert.alert('Could not open link', 'Check the URL and try again.'))} style={styles.evidence}><Text numberOfLines={2} style={styles.evidenceText}>Open submitted evidence {index + 1}</Text></Pressable>) : <Text style={styles.muted}>No separate evidence links were attached to this submission.</Text>}
        </SurfaceCard>
        <TextInput accessibilityLabel="Review notes" value={notes} onChangeText={setNotes} placeholder="Review notes (required)" placeholderTextColor={theme.colors.textSubtle} maxLength={1000} multiline style={styles.notes} />
        <View style={styles.actions}>
          <ActionButton title="Reject" variant="secondary" disabled={review.isPending || !notes.trim()} onPress={() => decide('REJECTED')} style={styles.action} />
          <ActionButton title="Approve" disabled={review.isPending || !notes.trim()} loading={review.isPending} onPress={() => decide('APPROVED')} style={[styles.action, styles.approve]} />
        </View>
        {review.isError ? <Notice title="Decision was not saved" message={(review.error as any)?.response?.data?.message ?? 'Check your notes and try again.'} tone="error" /> : null}
      </> : null}
    </ScrollView>
    <WorkspaceTabBar role="ADMIN" active="verify" navigation={navigation} />
    </View>
  );

  function decide(decision: 'APPROVED' | 'REJECTED') {
    Alert.alert(`${decision === 'APPROVED' ? 'Approve' : 'Reject'} submission?`, 'This records an audited verification decision and may publish or remove the related listing.', [
      { text: 'Cancel', style: 'cancel' },
      { text: decision === 'APPROVED' ? 'Approve' : 'Reject', style: decision === 'REJECTED' ? 'destructive' : 'default', onPress: () => review.mutate(decision) },
    ]);
  }
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flex: 1 },
  content: { padding: theme.spacing.lg, paddingBottom: 38 },
  loading: { alignItems: 'center', gap: 10, padding: 20 },
  muted: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  queueCard: { backgroundColor: theme.colors.surface, padding: 15, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, marginBottom: 9 },
  selected: { borderColor: theme.colors.primary, borderWidth: 2 },
  kind: { color: theme.colors.green, fontSize: 10, letterSpacing: 1, fontWeight: '800' },
  queueTitle: { color: theme.colors.text, fontSize: 15, fontWeight: '700', marginVertical: 5 },
  panelTitle: { color: theme.colors.text, fontSize: 17, fontWeight: '800', textTransform: 'capitalize' },
  divider: { height: 1, backgroundColor: theme.colors.border, marginVertical: 12 },
  field: { color: theme.colors.text, fontSize: 13, fontWeight: '700', marginTop: 8 },
  json: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginVertical: 10 },
  photo: { width: '100%', height: 170, borderRadius: 10, marginTop: 10, backgroundColor: theme.colors.surfaceMuted },
  evidence: { paddingVertical: 12, borderBottomColor: theme.colors.border, borderBottomWidth: 1 },
  evidenceText: { color: theme.colors.blue, fontSize: 13, fontWeight: '600' },
  notes: { minHeight: 90, textAlignVertical: 'top', padding: 13, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10, backgroundColor: theme.colors.surface, color: theme.colors.text, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  action: { flex: 1 },
  approve: { backgroundColor: theme.colors.green },
});

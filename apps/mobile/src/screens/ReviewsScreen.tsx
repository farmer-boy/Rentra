import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActionButton, Notice, ScreenHeading, SurfaceCard } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { useAuthStore } from '../store/authStore';
import { rentraTheme as theme } from '../theme';
import type { Role } from '../types';

type Agreement = { id: string; status: string; endDate?: string | null; property?: { title?: string }; listing?: { title?: string }; tenant?: { id?: string; fullName?: string }; landlord?: { id?: string; fullName?: string } };
type Review = { id: string; rating: number; comment?: string | null; reviewType: string; createdAt: string; reviewer?: { fullName?: string }; reviewee?: { fullName?: string } };
type Eligibility = { eligible: boolean; alreadyReviewed: boolean; reviewType: 'LANDLORD' | 'TENANT'; target?: { fullName: string }; reason?: string | null };
const list = <T,>(value: any): T[] => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];
const categoryMap = {
  LANDLORD: [
    ['behaviour', 'Behaviour'], ['responsiveness', 'Responsiveness'], ['maintenance', 'Maintenance'], ['propertyAccuracy', 'Property accuracy'], ['agreementFairness', 'Agreement fairness'], ['privacy', 'Privacy'],
  ],
  TENANT: [
    ['behaviour', 'Behaviour'], ['rentPayment', 'Rent payment'], ['propertyCare', 'Property care'], ['communication', 'Communication'], ['ruleFollowing', 'Rule following'], ['moveOut', 'Move-out'],
  ],
} as const;

export function ReviewsScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const activeWorkspace = useAuthStore((state) => state.activeWorkspace);
  const client = useQueryClient();
  const role = (activeWorkspace ?? user?.role ?? 'TENANT') as Role;
  const [agreementId, setAgreementId] = React.useState<string | null>(null);
  const [scores, setScores] = React.useState<Record<string, number>>({});
  const [comment, setComment] = React.useState('');
  const [tags, setTags] = React.useState('');
  const [recommend, setRecommend] = React.useState<boolean | null>(null);
  const agreements = useQuery({ queryKey: ['mobile-agreements'], queryFn: async () => list<Agreement>((await api.get('/agreements/my')).data) });
  const received = useQuery({ queryKey: ['mobile-received-reviews'], queryFn: async () => list<Review>((await api.get('/reviews/my')).data) });
  const submitted = useQuery({ queryKey: ['mobile-submitted-reviews'], queryFn: async () => list<Review>((await api.get('/reviews/my-submitted')).data) });
  const eligible = useQuery({ queryKey: ['mobile-review-eligibility', agreementId], enabled: Boolean(agreementId), queryFn: async () => (await api.get<Eligibility>(`/reviews/eligibility/${encodeURIComponent(agreementId!)}`)).data });
  const submit = useMutation({
    mutationFn: async () => (await api.post('/reviews', {
      reviewType: eligible.data!.reviewType,
      agreementId,
      ...scores,
      ...(comment.trim() ? { comment: comment.trim() } : {}),
      ...(tags.trim() ? { quickTags: tags.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 5) } : {}),
      ...(recommend !== null ? { wouldRecommend: recommend } : {}),
    })).data,
    onSuccess: async () => {
      setAgreementId(null); setScores({}); setComment(''); setTags(''); setRecommend(null);
      await Promise.all([client.invalidateQueries({ queryKey: ['mobile-agreements'] }), client.invalidateQueries({ queryKey: ['mobile-received-reviews'] }), client.invalidateQueries({ queryKey: ['mobile-submitted-reviews'] }), client.invalidateQueries({ queryKey: ['current-account'] })]);
    },
  });
  const scoreFields = eligible.data ? categoryMap[eligible.data.reviewType] : [];
  const canSubmit = Boolean(eligible.data?.eligible && scoreFields.every(([key]) => scores[key] >= 1) && comment.length <= 500);

  return <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <ScreenHeading eyebrow="VERIFIED RENTAL FEEDBACK" title="Reviews and trust" subtitle="Reviews are linked to completed agreements. Rentra releases double-blind reviews based on the agreement review rules." />
      {received.isError || submitted.isError ? <Notice title="Some reviews could not be loaded" message="Retry each section after checking your connection." tone="error" action={{ title: 'Retry', onPress: () => { void received.refetch(); void submitted.refetch(); } }} /> : null}
      <SurfaceCard><Text style={styles.sectionTitle}>Review a completed agreement</Text><Text style={styles.muted}>One verified review per side. Your overall rating is calculated from the category scores.</Text>
        {agreements.isLoading ? <ActivityIndicator color={theme.colors.primary} style={{ margin: 16 }} /> : null}
        {agreements.isError ? <Notice title="Agreements could not be loaded" message="Retry to check review eligibility." tone="error" action={{ title: 'Retry', onPress: () => void agreements.refetch() }} /> : null}
        {agreements.data?.map((agreement) => <Pressable key={agreement.id} onPress={() => { setAgreementId(agreement.id); setScores({}); submit.reset(); }} style={[styles.agreement, agreementId === agreement.id && styles.selected]}><Text style={styles.agreementTitle}>{agreement.property?.title ?? agreement.listing?.title ?? 'Rental agreement'}</Text><Text style={styles.muted}>{agreement.status.replaceAll('_', ' ')}{agreement.endDate ? ` · ended ${new Date(agreement.endDate).toLocaleDateString()}` : ''}</Text></Pressable>)}
        {!agreements.isLoading && !agreements.isError && !agreements.data?.length ? <Text style={styles.empty}>No rental agreements were found on this account.</Text> : null}
        {eligible.isLoading ? <ActivityIndicator color={theme.colors.primary} style={{ margin: 12 }} /> : null}
        {eligible.isError ? <Notice title="Eligibility could not be checked" message="Select the agreement again to retry." tone="error" action={{ title: 'Retry', onPress: () => void eligible.refetch() }} /> : null}
        {eligible.data && !eligible.data.eligible ? <Notice title={eligible.data.alreadyReviewed ? 'Review already submitted' : 'Not eligible yet'} message={eligible.data.reason ?? 'Reviews open after the agreement ends.'} /> : null}
        {eligible.data?.eligible ? <View style={styles.form}>
          <Text style={styles.target}>Reviewing {eligible.data.target?.fullName ?? (eligible.data.reviewType === 'LANDLORD' ? 'the landlord' : 'the tenant')}</Text>
          {scoreFields.map(([key, label]) => <View key={key} style={styles.scoreRow}><Text style={styles.scoreLabel}>{label}</Text><View style={styles.stars}>{[1, 2, 3, 4, 5].map((value) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${label} ${value} stars`} onPress={() => setScores((current) => ({ ...current, [key]: value }))}><Text style={[styles.star, (scores[key] ?? 0) >= value && styles.starActive]}>★</Text></Pressable>)}</View></View>)}
          <Text style={styles.label}>Optional comment (max 500 characters)</Text><TextInput accessibilityLabel="Review comment" value={comment} onChangeText={setComment} maxLength={500} multiline placeholder="Share helpful details about your rental experience" placeholderTextColor={theme.colors.textSubtle} style={styles.comment} />
          <Text style={styles.label}>Quick tags (optional, comma separated)</Text><TextInput accessibilityLabel="Review tags" value={tags} onChangeText={setTags} placeholder="Helpful, clean, responsive" placeholderTextColor={theme.colors.textSubtle} style={styles.input} />
          <Text style={styles.label}>Would you rent with them again?</Text><View style={styles.recommend}>{([true, false] as const).map((value) => <Pressable key={String(value)} onPress={() => setRecommend(value)} style={[styles.recommendChoice, recommend === value && styles.recommendSelected]}><Text style={styles.recommendText}>{value ? 'Yes' : 'No'}</Text></Pressable>)}</View>
          {submit.isError ? <Notice title="Review could not be submitted" message={(submit.error as any)?.response?.data?.message ?? 'Try again after checking the agreement and scores.'} tone="error" /> : null}
          <ActionButton title="Submit verified review" loading={submit.isPending} disabled={!canSubmit} onPress={() => submit.mutate()} />
          <Text style={styles.muted}>Submitted reviews cannot be edited. Report a review if it breaks Rentra’s review rules.</Text>
        </View> : null}
      </SurfaceCard>
      <ReviewList title={`Reviews you have given (${submitted.data?.length ?? 0})`} loading={submitted.isLoading} items={submitted.data ?? []} />
      <ReviewList title="Reviews you have received" loading={received.isLoading} items={received.data ?? []} />
    </ScrollView>
    {role !== 'ADMIN' ? <WorkspaceTabBar role={role} active="account" navigation={navigation} /> : null}
  </View>;
}

function ReviewList({ title, loading, items }: { title: string; loading: boolean; items: Review[] }) {
  return <SurfaceCard><Text style={styles.sectionTitle}>{title}</Text>{loading ? <ActivityIndicator color={theme.colors.primary} /> : items.length ? items.map((review) => <View key={review.id} style={styles.review}><Text style={styles.reviewTitle}>{review.reviewType} · {review.rating.toFixed(1)}/5</Text><Text style={styles.muted}>{review.comment || 'No comment'} · {new Date(review.createdAt).toLocaleDateString()}</Text></View>) : <Text style={styles.empty}>No reviews to show yet.</Text>}</SurfaceCard>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, scroll: { flex: 1 }, content: { padding: 16, paddingBottom: 26 }, sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800' }, muted: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 5 }, agreement: { padding: 11, marginTop: 8, backgroundColor: theme.colors.surfaceMuted, borderRadius: 9, borderWidth: 1, borderColor: theme.colors.border }, selected: { borderColor: theme.colors.green, borderWidth: 2 }, agreementTitle: { color: theme.colors.text, fontSize: 13, fontWeight: '700' }, empty: { color: theme.colors.textSubtle, fontSize: 12, textAlign: 'center', padding: 14 }, form: { borderTopWidth: 1, borderTopColor: theme.colors.border, marginTop: 14, paddingTop: 12 }, target: { color: theme.colors.text, fontWeight: '800', fontSize: 14, marginBottom: 9 }, scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.border }, scoreLabel: { color: theme.colors.textMuted, fontSize: 12, flex: 1 }, stars: { flexDirection: 'row' }, star: { fontSize: 24, color: theme.colors.borderStrong, paddingHorizontal: 2 }, starActive: { color: '#E9A622' }, label: { color: theme.colors.text, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 }, comment: { minHeight: 80, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface, borderRadius: 9, padding: 10, color: theme.colors.text, textAlignVertical: 'top' }, input: { minHeight: 42, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface, borderRadius: 9, paddingHorizontal: 10, color: theme.colors.text }, recommend: { flexDirection: 'row', gap: 8, marginBottom: 12 }, recommendChoice: { flex: 1, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceMuted, borderRadius: 8, padding: 10, alignItems: 'center' }, recommendSelected: { borderColor: theme.colors.green }, recommendText: { color: theme.colors.text, fontWeight: '700' }, review: { paddingTop: 10, marginTop: 10, borderTopWidth: 1, borderTopColor: theme.colors.border }, reviewTitle: { color: theme.colors.text, fontSize: 13, fontWeight: '700' } });

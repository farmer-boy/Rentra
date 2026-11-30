import React from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActionButton, Notice, ScreenHeading } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { useAuthStore } from '../store/authStore';
import { rentraTheme as theme } from '../theme';
import type { Role } from '../types';

type Appointment = { id: string; status: string; scheduledAt: string; tenantNote?: string | null; landlordNote?: string | null; listing?: { title: string; city?: string; area?: string }; tenant?: { id: string; fullName: string }; landlord?: { id: string; fullName: string } };
const array = (value: any): Appointment[] => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];

export function ViewingsScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const client = useQueryClient();
  const roles = user?.roles ?? [user?.role ?? 'TENANT'];
  const activeWorkspace = useAuthStore((state) => state.activeWorkspace);
  const landlord = activeWorkspace === 'LANDLORD' || (!activeWorkspace && user?.role === 'LANDLORD');
  const role = (roles.includes('ADMIN') ? 'ADMIN' : landlord ? 'LANDLORD' : 'TENANT') as Role;
  const query = useQuery({ queryKey: ['mobile-viewings'], queryFn: async () => array((await api.get('/viewings/my')).data) });
  const decision = useMutation({ mutationFn: ({ id, status }: { id: string; status: 'CONFIRMED' | 'DECLINED' }) => api.patch(`/viewings/${encodeURIComponent(id)}/respond`, { status }), onSuccess: () => client.invalidateQueries({ queryKey: ['mobile-viewings'] }) });
  const cancel = useMutation({ mutationFn: (id: string) => api.patch(`/viewings/${encodeURIComponent(id)}/cancel`, {}), onSuccess: () => client.invalidateQueries({ queryKey: ['mobile-viewings'] }) });
  const decide = (id: string, status: 'CONFIRMED' | 'DECLINED') => Alert.alert(`${status === 'CONFIRMED' ? 'Confirm' : 'Decline'} this viewing?`, status === 'CONFIRMED' ? 'The tenant will be notified of the appointment.' : 'The tenant will see that this time was declined.', [{ text: 'Cancel', style: 'cancel' }, { text: status === 'CONFIRMED' ? 'Confirm' : 'Decline', style: status === 'DECLINED' ? 'destructive' : 'default', onPress: () => decision.mutate({ id, status }) }]);

  return <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />}>
      <ScreenHeading eyebrow="RENTAL APPOINTMENTS" title="Viewings" subtitle={landlord ? 'Review tenant appointment requests and confirm a suitable time.' : 'Track your property visit requests and confirmed appointments.'} />
      {query.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading appointments…</Text></View> : null}
      {query.isError ? <Notice title="Viewings could not be loaded" message="Check your connection and retry." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      {!query.isLoading && !query.isError && !query.data?.length ? <Notice title="No viewing appointments" message="Request a viewing from a listing and the appointment will appear here." action={{ title: 'Browse homes', onPress: () => navigation.navigate('BrowseListings') }} /> : null}
      {query.data?.map((item) => <View key={item.id} style={styles.card}>
        <View style={styles.top}><Text style={styles.title}>{item.listing?.title ?? 'Property viewing'}</Text><Text style={[styles.status, item.status === 'CONFIRMED' ? styles.confirmed : item.status === 'DECLINED' || item.status === 'CANCELLED' ? styles.declined : styles.requested]}>{item.status.replaceAll('_', ' ')}</Text></View>
        <Text style={styles.location}>{[item.listing?.area, item.listing?.city].filter(Boolean).join(', ')}</Text>
        <Text style={styles.time}>{new Date(item.scheduledAt).toLocaleString()}</Text>
        <Text style={styles.meta}>{landlord ? `Tenant: ${item.tenant?.fullName ?? 'Rentra user'}` : `Landlord: ${item.landlord?.fullName ?? 'Rentra host'}`}</Text>
        {item.tenantNote ? <Text style={styles.note}>Tenant note: {item.tenantNote}</Text> : null}
        {item.landlordNote ? <Text style={styles.note}>Landlord note: {item.landlordNote}</Text> : null}
        {landlord && item.status === 'REQUESTED' ? <View style={styles.actions}><ActionButton title="Decline" variant="secondary" disabled={decision.isPending} onPress={() => decide(item.id, 'DECLINED')} style={styles.action} /><ActionButton title="Confirm time" disabled={decision.isPending} loading={decision.isPending && decision.variables?.id === item.id} onPress={() => Alert.alert('Confirm this viewing?', 'The tenant will be notified of the appointment.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Confirm', onPress: () => decision.mutate({ id: item.id, status: 'CONFIRMED' }) }])} style={styles.action} /></View> : null}
        {(item.status === 'REQUESTED' || item.status === 'CONFIRMED') && !landlord ? <ActionButton title="Cancel appointment" variant="quiet" disabled={cancel.isPending} onPress={() => Alert.alert('Cancel viewing?', 'The landlord will see the updated status.', [{ text: 'Keep', style: 'cancel' }, { text: 'Cancel viewing', style: 'destructive', onPress: () => cancel.mutate(item.id) }])} style={styles.cancel} /> : null}
      </View>)}
      {decision.isError || cancel.isError ? <Notice title="Appointment change was not saved" message="Refresh the list and check the latest status." tone="error" /> : null}
    </ScrollView>
    {role !== 'ADMIN' ? <WorkspaceTabBar role={role} active="account" navigation={navigation} /> : null}
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, scroll: { flex: 1 }, content: { padding: 16, paddingBottom: 26 }, loading: { alignItems: 'center', gap: 8, padding: 22 }, muted: { color: theme.colors.textMuted, fontSize: 12, marginTop: 4 }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, padding: 14, marginBottom: 10 }, top: { flexDirection: 'row', alignItems: 'center', gap: 8 }, title: { flex: 1, color: theme.colors.text, fontSize: 15, fontWeight: '800' }, status: { fontSize: 9, fontWeight: '900' }, confirmed: { color: theme.colors.green }, declined: { color: theme.colors.danger }, requested: { color: theme.colors.blue }, location: { color: theme.colors.textMuted, fontSize: 12, marginTop: 5 }, time: { color: theme.colors.text, fontWeight: '700', fontSize: 13, marginTop: 10 }, meta: { color: theme.colors.textSubtle, fontSize: 11, marginTop: 6 }, note: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 8 }, actions: { flexDirection: 'row', gap: 8, marginTop: 12 }, action: { flex: 1 }, cancel: { marginTop: 8 } });

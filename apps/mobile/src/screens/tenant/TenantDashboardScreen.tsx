import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { ActionButton, Notice, ScreenFrame, ScreenHeading, SurfaceCard } from '../../components/MobileKit';
import { useAuthStore } from '../../store/authStore';
import { rentraTheme as theme } from '../../theme';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';

const asArray = (value: unknown): unknown[] => Array.isArray(value) ? value : [];

export function TenantDashboardScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const requests = useQuery({ queryKey: ['tenant-rental-requests'], queryFn: async () => asArray((await api.get('/rental-requests/my')).data) });
  const bookings = useQuery({ queryKey: ['tenant-bookings'], queryFn: async () => asArray((await api.get('/bookings/my')).data) });
  const agreements = useQuery({ queryKey: ['tenant-agreements'], queryFn: async () => asArray((await api.get('/agreements/my')).data) });
  const actions = [
    { title: 'Browse homes', subtitle: 'Search available rental listings', onPress: () => navigation.navigate('BrowseListings') },
    { title: 'Rental requests', subtitle: 'Review landlord responses', onPress: () => navigation.navigate('TenantRequests') },
  ];

  return (
    <ScreenFrame footer={<WorkspaceTabBar role="TENANT" active="home" navigation={navigation} />}>
      <ScreenHeading eyebrow="TENANT WORKSPACE" title={`Welcome, ${user?.fullName?.split(' ')[0] ?? 'back'}`} subtitle="Your Rentra rental activity at a glance." />
      <View style={styles.stats}>
        <SurfaceCard style={styles.stat}><Text style={styles.statValue}>{requests.data?.length ?? (requests.isLoading ? '—' : '0')}</Text><Text style={styles.statLabel}>Requests</Text></SurfaceCard>
        <SurfaceCard style={styles.stat}><Text style={styles.statValue}>{bookings.data?.length ?? (bookings.isLoading ? '—' : '0')}</Text><Text style={styles.statLabel}>Bookings</Text></SurfaceCard>
        <SurfaceCard style={styles.stat}><Text style={styles.statValue}>{agreements.data?.length ?? (agreements.isLoading ? '—' : '0')}</Text><Text style={styles.statLabel}>Agreements</Text></SurfaceCard>
      </View>
      <SurfaceCard>
        <Text style={styles.cardTitle}>Your trust profile</Text>
        <Text style={styles.score}>{user?.trustScore ?? 0}<Text style={styles.outOf}> / 100</Text></Text>
        <Text style={styles.muted}>{user?.isVerified ? 'Your account is verified.' : 'Complete account verification to build trust with landlords.'}</Text>
      </SurfaceCard>
      {requests.isError || bookings.isError || agreements.isError ? <Notice title="Some dashboard information is unavailable" message="Pull to refresh the relevant section or open it to retry." tone="error" /> : null}
      <Text style={styles.sectionTitle}>Quick actions</Text>
      {actions.map((action) => <ActionButton key={action.title} title={`${action.title}  ›`} variant="secondary" onPress={action.onPress} style={styles.action} />)}
      <ActionButton title="Sign out" variant="quiet" onPress={() => Alert.alert('Sign out?', 'You can sign in again at any time.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void logout() }])} style={styles.logout} />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  stat: { flex: 1, paddingHorizontal: 10, paddingVertical: 14, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '800', color: theme.colors.text },
  statLabel: { fontSize: 11, color: theme.colors.textMuted, marginTop: 4 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: theme.colors.text, marginBottom: 8 },
  score: { fontSize: 27, fontWeight: '800', color: theme.colors.green },
  outOf: { fontSize: 14, fontWeight: '600', color: theme.colors.textMuted },
  muted: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  sectionTitle: { color: theme.colors.text, fontSize: 17, fontWeight: '700', marginTop: 8, marginBottom: 10 },
  action: { marginBottom: 10, alignItems: 'flex-start' },
  logout: { marginTop: 12 },
});

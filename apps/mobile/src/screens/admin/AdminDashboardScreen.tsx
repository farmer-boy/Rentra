import React from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { ActionButton, Notice, ScreenFrame, ScreenHeading, SurfaceCard } from '../../components/MobileKit';
import { useAuthStore } from '../../store/authStore';
import { rentraTheme as theme } from '../../theme';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';

interface AdminStats {
  users?: { total: number; active: number; suspended: number };
  listings?: { total: number; published: number; pendingReview: number; unverified: number };
  bookings?: { total: number; completed: number };
  verifications?: { pending: number };
  disputes?: { open: number };
}

export function AdminDashboardScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const query = useQuery({ queryKey: ['admin-dashboard-stats'], queryFn: async () => (await api.get<AdminStats>('/admin/dashboard/stats')).data });
  const stats = query.data;

  return (
    <ScreenFrame footer={<WorkspaceTabBar role="ADMIN" active="home" navigation={navigation} />}>
      <ScreenHeading eyebrow="PLATFORM OVERVIEW" title={`Good day, ${user?.fullName?.split(' ')[0] ?? 'Admin'}`} subtitle="Rentra platform activity and review workload." />
      {query.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading platform data…</Text></View> : null}
      {query.isError ? <Notice title="Admin overview could not be loaded" message="The admin statistics endpoint could not be reached." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      <View style={styles.grid}>
        <SurfaceCard style={styles.tile}><Text style={styles.value}>{stats?.users?.total ?? '—'}</Text><Text style={styles.label}>Total users</Text></SurfaceCard>
        <SurfaceCard style={styles.tile}><Text style={styles.value}>{stats?.listings?.total ?? '—'}</Text><Text style={styles.label}>Properties</Text></SurfaceCard>
        <SurfaceCard style={styles.tile}><Text style={styles.value}>{stats?.bookings?.total ?? '—'}</Text><Text style={styles.label}>Bookings</Text></SurfaceCard>
        <SurfaceCard style={styles.tile}><Text style={[styles.value, styles.pending]}>{stats?.verifications?.pending ?? '—'}</Text><Text style={styles.label}>Pending verifications</Text></SurfaceCard>
      </View>
      <SurfaceCard>
        <Text style={styles.cardTitle}>Needs attention</Text>
        <View style={styles.line}><Text style={styles.muted}>Unverified listings</Text><Text style={styles.metric}>{stats?.listings?.unverified ?? '—'}</Text></View>
        <View style={styles.line}><Text style={styles.muted}>Pending listing review</Text><Text style={styles.metric}>{stats?.listings?.pendingReview ?? '—'}</Text></View>
        <View style={styles.line}><Text style={styles.muted}>Open disputes</Text><Text style={styles.metric}>{stats?.disputes?.open ?? '—'}</Text></View>
      </SurfaceCard>
      <ActionButton title="Open verification queue  ›" onPress={() => navigation.navigate('AdminVerification')} style={styles.action} />
      <ActionButton title="Sign out" variant="quiet" onPress={() => Alert.alert('Sign out?', 'You can sign in again at any time.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void logout() }])} />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: 10, padding: 12 },
  muted: { color: theme.colors.textMuted, fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48%', flexGrow: 1, padding: 14 },
  value: { color: theme.colors.text, fontSize: 24, fontWeight: '800' },
  pending: { color: '#B66A09' },
  label: { color: theme.colors.textMuted, fontSize: 11, marginTop: 5 },
  cardTitle: { color: theme.colors.text, fontSize: 15, fontWeight: '700', marginBottom: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomColor: theme.colors.border, borderBottomWidth: 1 },
  metric: { color: theme.colors.text, fontSize: 14, fontWeight: '700' },
  action: { marginTop: 6 },
});

import React from 'react';
import { Alert, ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { listingsAPI } from '../../api/listings';
import { rentalRequestsAPI } from '../../api/rentalRequests';
import { ActionButton, Notice, ScreenFrame, ScreenHeading, SurfaceCard } from '../../components/MobileKit';
import { useAuthStore } from '../../store/authStore';
import { rentraTheme as theme } from '../../theme';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';

export function LandlordDashboardScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const listings = useQuery({ queryKey: ['landlord-listings'], queryFn: listingsAPI.mine });
  const requests = useQuery({ queryKey: ['landlord-rental-requests'], queryFn: rentalRequestsAPI.received });
  const analytics = useQuery({ queryKey: ['landlord-analytics'], queryFn: listingsAPI.landlordAnalytics });
  const pending = requests.data?.filter((item) => item.status === 'PENDING').length;
  const published = listings.data?.data.filter((item: any) => item.publicationStatus === 'PUBLISHED').length;

  return (
    <ScreenFrame footer={<WorkspaceTabBar role="LANDLORD" active="home" navigation={navigation} />}>
      <ScreenHeading eyebrow="LANDLORD WORKSPACE" title={`Good day, ${user?.fullName?.split(' ')[0] ?? 'host'}`} subtitle="A clear view of your properties and tenant activity." />
      {(listings.isLoading || requests.isLoading || analytics.isLoading) ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading your overview…</Text></View> : null}
      {(listings.isError || requests.isError || analytics.isError) ? <Notice title="Some dashboard data could not be loaded" message="Your property and request pages can be retried separately." tone="error" action={{ title: 'Retry overview', onPress: () => { void listings.refetch(); void requests.refetch(); void analytics.refetch(); } }} /> : null}
      <View style={styles.stats}>
        <SurfaceCard style={styles.stat}><Text style={styles.statValue}>{published ?? '—'}</Text><Text style={styles.statLabel}>Published homes</Text></SurfaceCard>
        <SurfaceCard style={styles.stat}><Text style={styles.statValue}>{pending ?? '—'}</Text><Text style={styles.statLabel}>New requests</Text></SurfaceCard>
      </View>
      <SurfaceCard>
        <Text style={styles.cardTitle}>Listing activity</Text>
        <View style={styles.activityRow}><Text style={styles.muted}>Views this month</Text><Text style={styles.activityValue}>{analytics.data?.viewsThisMonth ?? '—'}</Text></View>
        <View style={styles.activityRow}><Text style={styles.muted}>Saves</Text><Text style={styles.activityValue}>{analytics.data?.favorites ?? '—'}</Text></View>
        <Text style={styles.disclaimer}>Performance counts come from Rentra activity; they are not rental or income guarantees.</Text>
      </SurfaceCard>
      <Text style={styles.sectionTitle}>Manage your workspace</Text>
      <ActionButton title="Review rental requests  ›" variant="secondary" onPress={() => navigation.navigate('LandlordRequests')} style={styles.action} />
      <ActionButton title="Browse available homes  ›" variant="secondary" onPress={() => navigation.navigate('BrowseListings')} style={styles.action} />
      <ActionButton title="Sign out" variant="quiet" onPress={() => Alert.alert('Sign out?', 'You can sign in again at any time.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void logout() }])} />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: 10, padding: 12 },
  stats: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 15 },
  statValue: { color: theme.colors.text, fontSize: 23, fontWeight: '800' },
  statLabel: { color: theme.colors.textMuted, fontSize: 11, marginTop: 4, textAlign: 'center' },
  cardTitle: { color: theme.colors.text, fontSize: 15, fontWeight: '700', marginBottom: 10 },
  activityRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  activityValue: { color: theme.colors.text, fontSize: 14, fontWeight: '700' },
  muted: { color: theme.colors.textMuted, fontSize: 13 },
  disclaimer: { color: theme.colors.textSubtle, fontSize: 11, lineHeight: 16, marginTop: 10 },
  sectionTitle: { color: theme.colors.text, fontSize: 17, fontWeight: '700', marginTop: 8, marginBottom: 10 },
  action: { marginBottom: 10, alignItems: 'flex-start' },
});

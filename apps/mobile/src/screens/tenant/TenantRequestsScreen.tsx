import React from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { rentalRequestsAPI } from '../../api/rentalRequests';
import { Notice, ScreenHeading } from '../../components/MobileKit';
import { rentraTheme as theme } from '../../theme';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';

const statusColor = (status: string) => status === 'ACCEPTED' ? theme.colors.green : status === 'REJECTED' || status === 'CANCELLED' ? theme.colors.danger : theme.colors.blue;

export function TenantRequestsScreen({ navigation }: any) {
  const query = useQuery({ queryKey: ['tenant-rental-requests'], queryFn: rentalRequestsAPI.mine });
  return (
    <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />}>
      <ScreenHeading eyebrow="YOUR RENTALS" title="Rental requests" subtitle="Track responses from the landlords you contacted." />
      {query.isLoading ? <View style={styles.state}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading requests…</Text></View> : null}
      {query.isError ? <Notice title="Requests could not be loaded" message="Check your connection and try again." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      {!query.isLoading && !query.isError && !query.data?.length ? <Notice title="No rental requests yet" message="Open a listing and send a request when you are ready to rent." /> : null}
      {query.data?.map((request) => {
        const property = request.listing ?? request.property;
        return (
          <View key={request.id} style={styles.card}>
            <View style={styles.cardTop}>
              <Text numberOfLines={1} style={styles.title}>{property?.title ?? 'Rental request'}</Text>
              <Text style={[styles.status, { color: statusColor(request.status) }]}>{request.status.replaceAll('_', ' ')}</Text>
            </View>
            <Text style={styles.muted}>{[property?.area, property?.city].filter(Boolean).join(', ') || 'Location not specified'}</Text>
            {property?.rent !== undefined ? <Text style={styles.rent}>Rs. {Number(property.rent).toLocaleString()} / month</Text> : null}
            <Text style={styles.detail}>Sent {new Date(request.createdAt).toLocaleDateString()}</Text>
            {request.moveInDate ? <Text style={styles.detail}>Move-in: {new Date(request.moveInDate).toLocaleDateString()}</Text> : null}
            {request.message ? <Text style={styles.message} numberOfLines={3}>{request.message}</Text> : null}
          </View>
        );
      })}
    </ScrollView>
    <WorkspaceTabBar role="TENANT" active="requests" navigation={navigation} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flex: 1 },
  content: { padding: theme.spacing.lg, paddingBottom: 36 },
  state: { padding: 32, alignItems: 'center', gap: 10 },
  muted: { color: theme.colors.textMuted, fontSize: 13 },
  card: { padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.medium, marginBottom: theme.spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  title: { flex: 1, fontSize: 16, color: theme.colors.text, fontWeight: '700' },
  status: { fontSize: 11, fontWeight: '800' },
  rent: { color: theme.colors.text, fontSize: 14, fontWeight: '700', marginTop: 12 },
  detail: { color: theme.colors.textSubtle, fontSize: 12, marginTop: 6 },
  message: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: 12 },
});

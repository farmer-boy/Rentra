import React from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rentalRequestsAPI } from '../../api/rentalRequests';
import { ActionButton, Notice, ScreenHeading } from '../../components/MobileKit';
import { rentraTheme as theme } from '../../theme';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';

export function LandlordRequestsScreen({ navigation }: any) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['landlord-rental-requests'], queryFn: rentalRequestsAPI.received });
  const action = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => accept ? rentalRequestsAPI.accept(id) : rentalRequestsAPI.reject(id),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['landlord-rental-requests'] }),
        client.invalidateQueries({ queryKey: ['landlord-listings'] }),
      ]);
    },
  });

  const decide = (id: string, accept: boolean, title: string) => {
    Alert.alert(accept ? 'Accept rental request?' : 'Reject rental request?', accept ? 'Accepting may create an agreement. Check the proposed terms before continuing.' : `Reject the request for ${title}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: accept ? 'Accept' : 'Reject', style: accept ? 'default' : 'destructive', onPress: () => action.mutate({ id, accept }) },
    ]);
  };

  return (
    <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />}>
      <ScreenHeading eyebrow="LANDLORD WORKSPACE" title="Requests received" subtitle="Review each tenant request and decide from the verified account details." />
      {query.isLoading ? <View style={styles.state}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading requests…</Text></View> : null}
      {query.isError ? <Notice title="Requests could not be loaded" message="Check your connection and retry." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      {!query.isLoading && !query.isError && !query.data?.length ? <Notice title="No new requests" message="New tenant rental requests will appear here." /> : null}
      {query.data?.map((request) => {
        const property = request.listing ?? request.property;
        const pending = request.status === 'PENDING' || request.status === 'INFORMATION_REQUESTED';
        return (
          <View key={request.id} style={styles.card}>
            <View style={styles.topLine}><Text numberOfLines={1} style={styles.property}>{property?.title ?? 'Rental request'}</Text><Text style={[styles.status, request.status === 'PENDING' ? styles.pending : styles.otherStatus]}>{request.status.replaceAll('_', ' ')}</Text></View>
            <Text style={styles.location}>{[property?.area, property?.city].filter(Boolean).join(', ') || 'Location not specified'}</Text>
            {property?.rent !== undefined ? <Text style={styles.rent}>Rs. {Number(property.rent).toLocaleString()} / month</Text> : null}
            <View style={styles.tenantBox}>
              <Text style={styles.label}>Tenant</Text>
              <Text style={styles.tenant}>{request.tenant?.fullName ?? 'Tenant details'}</Text>
              {request.tenant?.trustScore !== undefined ? <Text style={styles.location}>Trust score {request.tenant.trustScore}/100</Text> : null}
            </View>
            {request.moveInDate ? <Text style={styles.meta}>Move-in: {new Date(request.moveInDate).toLocaleDateString()}</Text> : null}
            {request.duration ? <Text style={styles.meta}>Duration: {request.duration} months · {request.occupants ?? 1} occupant(s)</Text> : null}
            {request.message ? <Text style={styles.message}>{request.message}</Text> : null}
            {pending ? <View style={styles.actions}>
              <ActionButton title="Reject" variant="secondary" disabled={action.isPending} onPress={() => decide(request.id, false, property?.title ?? 'this property')} style={styles.action} />
              <ActionButton title="Accept request" disabled={action.isPending} loading={action.isPending && action.variables?.id === request.id} onPress={() => decide(request.id, true, property?.title ?? 'this property')} style={styles.action} />
            </View> : null}
          </View>
        );
      })}
      {action.isError ? <Notice title="Decision could not be saved" message={(action.error as any)?.response?.data?.message ?? 'Refresh the request and try again.'} tone="error" /> : null}
    </ScrollView>
    <WorkspaceTabBar role="LANDLORD" active="requests" navigation={navigation} />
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
  topLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  property: { flex: 1, color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  status: { fontSize: 10, fontWeight: '800' },
  pending: { color: theme.colors.blue },
  otherStatus: { color: theme.colors.textMuted },
  location: { color: theme.colors.textMuted, fontSize: 13, marginTop: 5 },
  rent: { color: theme.colors.text, fontSize: 15, fontWeight: '700', marginTop: 10 },
  tenantBox: { marginTop: 14, padding: 12, borderRadius: 10, backgroundColor: theme.colors.surfaceMuted },
  label: { color: theme.colors.textSubtle, fontSize: 11, fontWeight: '700' },
  tenant: { color: theme.colors.text, fontSize: 14, fontWeight: '700', marginTop: 3 },
  meta: { color: theme.colors.textMuted, fontSize: 12, marginTop: 9 },
  message: { color: theme.colors.text, fontSize: 13, lineHeight: 19, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  action: { flex: 1 },
});

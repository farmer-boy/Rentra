import React from 'react';
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { listingsAPI, type MobileListing } from '../../api/listings';
import { ActionButton, Notice, ScreenHeading } from '../../components/MobileKit';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';
import { rentraTheme as theme } from '../../theme';

type Listing = MobileListing & { publicationStatus?: string; status?: string; property?: { id: string; verificationStatus?: string } | null };

export function LandlordPropertiesScreen({ navigation }: any) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['landlord-listings'], queryFn: listingsAPI.mine });
  const action = useMutation({
    mutationFn: async ({ id, operation }: { id: string; operation: 'publish' | 'unpublish' | 'repost' }) => operation === 'repost'
      ? api.post(`/properties/${encodeURIComponent(id)}/repost`)
      : api.patch(`/listings/${encodeURIComponent(id)}/${operation}`),
    onSuccess: async () => Promise.all([client.invalidateQueries({ queryKey: ['landlord-listings'] }), client.invalidateQueries({ queryKey: ['landlord-analytics'] })]),
  });
  const listings = (query.data?.data ?? []) as Listing[];
  return <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />}>
      <ScreenHeading eyebrow="LANDLORD WORKSPACE" title="My properties" subtitle="Check publication and verification status, and manage active listings." />
      <ActionButton title="+ Add a property" onPress={() => navigation.navigate('PropertyEditor')} style={{ marginBottom: 12 }} />
      {query.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading your properties…</Text></View> : null}
      {query.isError ? <Notice title="Your properties could not be loaded" message="Check your landlord access and retry." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      {!query.isLoading && !query.isError && !listings.length ? <Notice title="No property listings yet" message="Your properties will appear here after you submit them for verification." /> : null}
      {listings.map((listing) => {
        const image = listing.images?.[0]?.url ?? listing.photos?.[0];
        const published = listing.publicationStatus === 'PUBLISHED';
        const verified = listing.property?.verificationStatus === 'APPROVED' || listing.isRentraVerified;
        return <View key={listing.id} style={styles.card}>
          {image ? <Image source={{ uri: image }} style={styles.image} resizeMode="cover" /> : <View style={[styles.image, styles.emptyImage]}><Text style={styles.muted}>No property photos</Text></View>}
          <Text style={styles.title}>{listing.title}</Text><Text style={styles.location}>{[listing.area, listing.city].filter(Boolean).join(', ')}</Text>
          <Text style={styles.rent}>Rs. {Number(listing.rent).toLocaleString()} / {listing.rentalDuration?.toLowerCase() ?? 'monthly'}</Text>
          <View style={styles.chips}><Text style={[styles.chip, verified ? styles.approved : styles.pending]}>{verified ? 'VERIFIED' : 'UNVERIFIED'}</Text><Text style={[styles.chip, published ? styles.approved : styles.pending]}>{listing.publicationStatus ?? listing.status ?? 'UNPUBLISHED'}</Text></View>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ListingDetails', { id: listing.id })} style={styles.detailLink}><Text style={styles.detailText}>View property details</Text></Pressable>
          {listing.property?.id ? <ActionButton title="Edit property" variant="secondary" onPress={() => navigation.navigate('PropertyEditor', { propertyId: listing.property!.id })} style={styles.action} /> : null}
          {!verified ? <Text style={styles.hint}>Complete property verification before publishing. Evidence and photo upload are managed by the verification workflow.</Text> : null}
          {verified && !published ? <ActionButton title="Publish listing" disabled={action.isPending} loading={action.isPending && action.variables?.id === listing.id} onPress={() => action.mutate({ id: listing.id, operation: 'publish' })} style={styles.action} /> : null}
          {published ? <ActionButton title="Pause listing" variant="secondary" disabled={action.isPending} loading={action.isPending && action.variables?.id === listing.id} onPress={() => Alert.alert('Pause this listing?', 'Tenants will no longer see it in public browsing.', [{ text: 'Keep active', style: 'cancel' }, { text: 'Pause listing', onPress: () => action.mutate({ id: listing.id, operation: 'unpublish' }) }])} style={styles.action} /> : null}
          {listing.property?.id && verified && listing.status === 'RENTED' ? <ActionButton title="Repost property" variant="quiet" disabled={action.isPending} onPress={() => Alert.alert('Create a fresh listing?', 'Rentra checks that the prior agreement has ended before reposting.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Repost', onPress: () => action.mutate({ id: listing.property!.id, operation: 'repost' }) }])} /> : null}
        </View>;
      })}
      {action.isError ? <Notice title="Listing change was not saved" message={(action.error as any)?.response?.data?.message ?? 'Refresh your properties and check the verification status.'} tone="error" /> : null}
    </ScrollView>
    <WorkspaceTabBar role="LANDLORD" active="account" navigation={navigation} />
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, scroll: { flex: 1 }, content: { padding: 16, paddingBottom: 24 }, loading: { alignItems: 'center', gap: 8, padding: 20 }, muted: { color: theme.colors.textMuted, fontSize: 12 }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, padding: 12, marginBottom: 10 }, image: { width: '100%', height: 150, borderRadius: 9, backgroundColor: theme.colors.surfaceMuted, marginBottom: 11 }, emptyImage: { justifyContent: 'center', alignItems: 'center' }, title: { color: theme.colors.text, fontSize: 16, fontWeight: '800' }, location: { color: theme.colors.textMuted, fontSize: 12, marginTop: 4 }, rent: { color: theme.colors.text, fontSize: 14, fontWeight: '800', marginTop: 8 }, chips: { flexDirection: 'row', gap: 7, marginTop: 10 }, chip: { borderRadius: 15, paddingHorizontal: 9, paddingVertical: 5, fontSize: 9, fontWeight: '900', overflow: 'hidden' }, approved: { color: theme.colors.green, backgroundColor: theme.colors.greenSoft }, pending: { color: '#9B5E05', backgroundColor: '#FFF0D7' }, detailLink: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' }, detailText: { color: theme.colors.blue, fontSize: 12, fontWeight: '700' }, hint: { color: theme.colors.textSubtle, fontSize: 11, lineHeight: 16, marginBottom: 8 }, action: { marginTop: 5 } });

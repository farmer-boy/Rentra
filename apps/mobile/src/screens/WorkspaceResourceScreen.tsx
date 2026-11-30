import React from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { Notice, ScreenHeading } from '../components/MobileKit';
import { rentraTheme as theme } from '../theme';
import { useAuthStore } from '../store/authStore';

export type ResourceKey = 'favorites' | 'savedSearches' | 'bookings' | 'viewings' | 'agreements' | 'payments' | 'maintenance' | 'notifications' | 'messages' | 'reviews' | 'trust' | 'disputes' | 'support' | 'properties' | 'verification' | 'income' | 'tenants' | 'reports' | 'audit' | 'adminListings' | 'adminProperties' | 'adminBookings' | 'adminRequests' | 'adminAgreements' | 'adminPayments' | 'adminReviews' | 'adminDisputes' | 'adminReports' | 'adminSupport' | 'adminAudit' | 'adminNotifications' | 'boostCatalog';

type Config = { title: string; subtitle: string; path: string; dataKey?: string; description: string; fields: string[] };
export const RESOURCE_CONFIG: Record<ResourceKey, Config> = {
  favorites: { title: 'Saved homes', subtitle: 'Listings you have saved for later.', path: '/favorites', description: 'Saved listing', fields: ['title', 'city', 'area', 'price', 'status'] },
  savedSearches: { title: 'Saved searches', subtitle: 'Your saved listing filters.', path: '/saved-searches', description: 'Search alert', fields: ['name', 'city', 'area', 'propertyType', 'createdAt'] },
  bookings: { title: 'Bookings', subtitle: 'Your property booking activity.', path: '/bookings/my', description: 'Booking', fields: ['property.title', 'property.name', 'status', 'checkIn', 'checkOut', 'startDate', 'endDate', 'createdAt'] },
  viewings: { title: 'Viewings', subtitle: 'Manage property viewing appointments.', path: '/viewings/my', description: 'Viewing', fields: ['listing.title', 'property.title', 'status', 'scheduledAt', 'requestedAt'] },
  agreements: { title: 'Agreements', subtitle: 'Rental agreements and their current status.', path: '/agreements/my', description: 'Agreement', fields: ['property.title', 'property.name', 'status', 'startDate', 'endDate', 'monthlyRent'] },
  payments: { title: 'Payments', subtitle: 'Payment history and verified receipts from Rentra.', path: '/payments/my', description: 'Payment', fields: ['purpose', 'status', 'amount', 'currency', 'createdAt'] },
  maintenance: { title: 'Maintenance', subtitle: 'Track repair and maintenance requests.', path: '/maintenance/my', description: 'Maintenance request', fields: ['title', 'description', 'status', 'priority', 'createdAt'] },
  notifications: { title: 'Notifications', subtitle: 'Updates about your Rentra activity.', path: '/notifications', description: 'Notification', fields: ['title', 'message', 'body', 'createdAt', 'readAt'] },
  messages: { title: 'Messages', subtitle: 'Conversations with tenants, landlords, and Rentra support.', path: '/messages/conversations', description: 'Conversation', fields: ['otherUser.fullName', 'participant.fullName', 'listing.title', 'lastMessage.content', 'lastMessageAt'] },
  reviews: { title: 'Reviews and trust', subtitle: 'Verified rental reviews and your current trust profile.', path: '/reviews/my', description: 'Review', fields: ['reviewer.fullName', 'reviewee.fullName', 'rating', 'comment', 'createdAt'] },
  trust: { title: 'Trust score', subtitle: 'See the current account trust profile.', path: '/users/$userId/trust-score', description: 'Trust profile', fields: ['score', 'trustScore', 'averageRating', 'totalReviews', 'updatedAt'] },
  disputes: { title: 'Disputes', subtitle: 'Follow up on rental disputes.', path: '/disputes/my', description: 'Dispute', fields: ['subject', 'title', 'status', 'createdAt'] },
  support: { title: 'Support tickets', subtitle: 'Contact Rentra and check your support requests.', path: '/support/tickets', description: 'Support ticket', fields: ['subject', 'category', 'status', 'createdAt'] },
  properties: { title: 'My properties', subtitle: 'Manage your submitted property listings.', path: '/listings/landlord/my-listings', description: 'Property', fields: ['title', 'name', 'city', 'address', 'status', 'verificationStatus'] },
  verification: { title: 'Verification', subtitle: 'Your identity and property verification submissions.', path: '/verification/me', description: 'Verification submission', fields: ['type', 'status', 'createdAt', 'reviewedAt'] },
  income: { title: 'Income report', subtitle: 'Payment records associated with your properties.', path: '/payments', description: 'Payment', fields: ['purpose', 'status', 'amount', 'createdAt'] },
  tenants: { title: 'My tenants', subtitle: 'Tenant activity from your rental agreements.', path: '/agreements/my', description: 'Tenant agreement', fields: ['tenant.fullName', 'tenant.email', 'property.title', 'status', 'startDate', 'endDate'] },
  reports: { title: 'Reports', subtitle: 'Reports submitted to Rentra moderation.', path: '/reports/my', description: 'Report', fields: ['reason', 'description', 'status', 'createdAt'] },
  audit: { title: 'Audit log', subtitle: 'Recent administrative actions.', path: '/admin/audit-events', description: 'Audit event', fields: ['action', 'actor.fullName', 'targetType', 'createdAt'] },
  adminListings: { title: 'Listings', subtitle: 'Listing publication and moderation state.', path: '/admin/listings', description: 'Listing', fields: ['title', 'host.fullName', 'city', 'status', 'publicationStatus'] },
  adminProperties: { title: 'Properties', subtitle: 'Property verification and ownership status.', path: '/admin/properties', description: 'Property', fields: ['title', 'owner.fullName', 'city', 'status', 'verificationStatus'] },
  adminBookings: { title: 'Bookings', subtitle: 'Platform booking records.', path: '/admin/bookings', description: 'Booking', fields: ['property.title', 'tenant.fullName', 'status', 'createdAt'] },
  adminRequests: { title: 'Rental requests', subtitle: 'Tenant applications across Rentra.', path: '/admin/rental-requests', description: 'Rental request', fields: ['property.title', 'tenant.fullName', 'status', 'createdAt'] },
  adminAgreements: { title: 'Agreements', subtitle: 'Platform rental agreement records.', path: '/admin/agreements', description: 'Agreement', fields: ['property.title', 'tenant.fullName', 'status', 'startDate', 'endDate'] },
  adminPayments: { title: 'Payments', subtitle: 'Platform payment records.', path: '/admin/payments', description: 'Payment', fields: ['purpose', 'status', 'amount', 'createdAt'] },
  adminReviews: { title: 'Reviews', subtitle: 'Moderation view of Rentra reviews.', path: '/admin/reviews', description: 'Review', fields: ['reviewer.fullName', 'reviewee.fullName', 'rating', 'status', 'createdAt'] },
  adminDisputes: { title: 'Disputes', subtitle: 'Review and resolve reported disputes.', path: '/admin/disputes', description: 'Dispute', fields: ['subject', 'status', 'priority', 'createdAt'] },
  adminReports: { title: 'Reports', subtitle: 'User and listing reports submitted to Rentra.', path: '/reports', description: 'Report', fields: ['reason', 'description', 'status', 'createdAt'] },
  adminSupport: { title: 'Support queue', subtitle: 'Review user support tickets.', path: '/support/admin/tickets', description: 'Support ticket', fields: ['subject', 'user.fullName', 'status', 'createdAt'] },
  adminAudit: { title: 'Audit log', subtitle: 'Audited administrative activity.', path: '/admin/audit-events', description: 'Audit event', fields: ['action', 'actor.fullName', 'targetType', 'createdAt'] },
  adminNotifications: { title: 'Platform notifications', subtitle: 'Recent platform notifications.', path: '/admin/notifications', description: 'Notification', fields: ['title', 'message', 'createdAt'] },
  boostCatalog: { title: 'Rentra Boost', subtitle: 'Available listing promotion options.', path: '/boost/catalog', description: 'Boost option', fields: ['name', 'title', 'description', 'price', 'durationDays'] },
};

function getPath(value: any, path: string): unknown {
  return path.split('.').reduce((current, part) => current == null ? undefined : current[part], value);
}
function format(value: unknown) {
  if (value == null || value === '') return undefined;
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d/.test(value)) return new Date(value).toLocaleDateString();
  return String(value);
}
function normalize(response: any): any[] {
  const body = response?.data;
  if (Array.isArray(body)) return body;
  for (const key of ['data', 'items', 'results', 'listings', 'properties', 'requests', 'agreements', 'notifications', 'reviews', 'tickets', 'payments', 'bookings']) if (Array.isArray(body?.[key])) return body[key];
  return body && typeof body === 'object' ? [body] : [];
}

export function WorkspaceResourceScreen({ route, navigation }: any) {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const key = route.params?.resource as ResourceKey;
  const config = RESOURCE_CONFIG[key];
  const path = config?.path.replace('$userId', encodeURIComponent(userId ?? ''));
  const query = useQuery({ queryKey: ['mobile-resource', key, userId], enabled: Boolean(config && (key !== 'trust' || userId)), queryFn: async () => normalize((await api.get(path!)).data) });
  const remove = useMutation({
    mutationFn: (item: any) => key === 'favorites' ? api.delete(`/favorites/${encodeURIComponent(item.id)}`) : api.delete(`/saved-searches/${encodeURIComponent(item.id)}`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['mobile-resource', key, userId] }),
  });
  const cancelBooking = useMutation({
    mutationFn: (bookingId: string) => api.patch(`/bookings/${encodeURIComponent(bookingId)}/cancel`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['mobile-resource', 'bookings', userId] }),
  });
  const getReceipt = useMutation({
    mutationFn: async (paymentId: string) => (await api.get(`/payments/${encodeURIComponent(paymentId)}/receipt`)).data,
    onSuccess: (response: any) => {
      const receipt = response?.data ?? response;
      Alert.alert('Verified payment receipt', [
        `Receipt: ${receipt.receiptNumber ?? '—'}`,
        `Amount: ${receipt.currency ?? 'PKR'} ${Number(receipt.amount ?? 0).toLocaleString()}`,
        `Provider: ${String(receipt.provider ?? '—').replaceAll('_', ' ')}`,
        `Paid: ${receipt.paidAt ? new Date(receipt.paidAt).toLocaleString() : '—'}`,
        `Status: ${receipt.status ?? '—'}`,
      ].join('\n'));
    },
  });
  if (!config) return <View style={styles.frame}><Notice title="This page is not available" message="Go back and choose another section." tone="error" /></View>;
  return <View style={styles.frame}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />}>
      <ScreenHeading eyebrow="RENTRA WORKSPACE" title={config.title} subtitle={config.subtitle} />
      {query.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading from Rentra…</Text></View> : null}
      {query.isError ? <Notice title={`${config.title} could not be loaded`} message="Check your connection and access, then retry." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      {!query.isLoading && !query.isError && !query.data?.length ? <Notice title={`No ${config.title.toLowerCase()} yet`} message="New activity will appear here when it is available." /> : null}
      {query.data?.map((item, index) => {
        const title = config.fields.map((field) => format(getPath(item, field))).find(Boolean) ?? `${config.description} ${index + 1}`;
        const image = item?.images?.[0]?.url ?? item?.images?.[0]?.imageUrl ?? item?.coverImage;
        return <View key={String(item?.id ?? item?.listingId ?? index)} style={styles.card}>
          {image ? <Image source={{ uri: image }} style={styles.image} resizeMode="cover" /> : null}
          <Text style={styles.cardTitle}>{title}</Text>
          {config.fields.map((field) => {
            const value = format(getPath(item, field));
            if (!value || field === 'title' || field === 'name') return null;
            return <View key={field} style={styles.row}><Text style={styles.label}>{field.split('.').at(-1)?.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`).replace(/^./, (letter) => letter.toUpperCase())}</Text><Text numberOfLines={3} style={styles.value}>{value}</Text></View>;
          })}
          {Array.isArray(item?.evidenceUrls) ? item.evidenceUrls.map((url: string, i: number) => <Text key={`${url}-${i}`} onPress={() => /^https?:\/\//i.test(url) ? void Linking.openURL(url) : undefined} style={styles.link}>Open submitted evidence</Text>) : null}
          {key === 'favorites' ? <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ListingDetails', { id: item.id })} style={styles.action}><Text style={styles.actionText}>View listing</Text></Pressable> : null}
          {key === 'savedSearches' ? <Pressable accessibilityRole="button" onPress={() => navigation.navigate('BrowseListings', { savedFilters: item.filters })} style={styles.action}><Text style={styles.actionText}>Search with these filters</Text></Pressable> : null}
          {key === 'bookings' && ['PENDING', 'CONFIRMED'].includes(String(item?.status ?? '').toUpperCase()) ? <Pressable accessibilityRole="button" disabled={cancelBooking.isPending} onPress={() => Alert.alert('Cancel this booking?', 'Rentra will apply the booking cancellation rules for this stay.', [{ text: 'Keep booking', style: 'cancel' }, { text: 'Cancel booking', style: 'destructive', onPress: () => cancelBooking.mutate(String(item.id)) }])} style={styles.removeAction}><Text style={styles.removeText}>{cancelBooking.isPending && cancelBooking.variables === String(item.id) ? 'Cancelling…' : 'Cancel booking'}</Text></Pressable> : null}
          {key === 'payments' && ['SUCCESS', 'PAID'].includes(String(item?.status ?? '').toUpperCase()) ? <Pressable accessibilityRole="button" disabled={getReceipt.isPending} onPress={() => getReceipt.mutate(String(item.id))} style={styles.action}><Text style={styles.actionText}>{getReceipt.isPending && getReceipt.variables === String(item.id) ? 'Loading receipt…' : 'View verified receipt'}</Text></Pressable> : null}
          {key === 'favorites' || key === 'savedSearches' ? <Pressable accessibilityRole="button" disabled={remove.isPending} onPress={() => remove.mutate(item)} style={styles.removeAction}><Text style={styles.removeText}>{remove.isPending ? 'Removing…' : key === 'favorites' ? 'Remove saved home' : 'Delete saved search'}</Text></Pressable> : null}
          {remove.isError ? <Text style={styles.error}>{(remove.error as any)?.response?.data?.message ?? 'This change could not be saved.'}</Text> : null}
          {cancelBooking.isError ? <Text style={styles.error}>{(cancelBooking.error as any)?.response?.data?.message ?? 'Booking cancellation failed.'}</Text> : null}
          {getReceipt.isError ? <Text style={styles.error}>{(getReceipt.error as any)?.response?.data?.message ?? 'Verified receipt could not be loaded.'}</Text> : null}
          <Text style={styles.meta}>{item?.id ? `Reference · ${item.id}` : ''}</Text>
        </View>;
      })}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 16, paddingBottom: 28 }, loading: { alignItems: 'center', gap: 8, padding: 24 }, muted: { color: theme.colors.textMuted, fontSize: 13 }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 14, padding: 15, marginBottom: 10 }, image: { width: '100%', height: 170, borderRadius: 10, marginBottom: 10 }, cardTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 6 }, row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingVertical: 8 }, label: { color: theme.colors.textMuted, fontSize: 12, flex: 1 }, value: { color: theme.colors.text, fontSize: 12, fontWeight: '600', flex: 1, textAlign: 'right' }, meta: { color: theme.colors.textSubtle, fontSize: 10, marginTop: 8 }, link: { color: theme.colors.blue, paddingTop: 8, textDecorationLine: 'underline' }, action: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' }, actionText: { color: theme.colors.blue, fontWeight: '800', fontSize: 12 }, removeAction: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' }, removeText: { color: theme.colors.danger, fontWeight: '700', fontSize: 12 }, error: { color: theme.colors.danger, fontSize: 12 } });

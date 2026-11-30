import React from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { listingsAPI, type MobileListing } from '../../api/listings';
import { ActionButton, Notice, ScreenHeading } from '../../components/MobileKit';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';
import { rentraTheme as theme } from '../../theme';

type ManagedListing = MobileListing & { propertyId?: string | null; publicationStatus?: string; property?: { id: string; status?: string } | null };
type AvailabilityDay = { date: string; status: string; blockedReason?: string | null };
type AvailabilityData = { propertyId: string; rentalMode: string; granularity: string; startDate: string; endDate: string; dates: AvailabilityDay[] };
const dateOnly = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
const addDays = (value: string, count: number) => { const date = new Date(`${value}T00:00:00.000Z`); date.setUTCDate(date.getUTCDate() + count); return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`; };
const shortDate = (value: string) => { const [year, month, day] = value.slice(0, 10).split('-').map(Number); return new Date(year, month - 1, day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); };
const unwrap = <T,>(response: any): T => (response?.data?.data ?? response?.data ?? response) as T;

export function AvailabilityScreen({ navigation }: any) {
  const today = React.useMemo(() => dateOnly(new Date()), []);
  const client = useQueryClient();
  const [propertyId, setPropertyId] = React.useState('');
  const [startDate, setStartDate] = React.useState(today);
  const [endDate, setEndDate] = React.useState(() => addDays(today, 30));
  const [blockStatus, setBlockStatus] = React.useState<'BLOCKED' | 'MAINTENANCE'>('BLOCKED');
  const [reason, setReason] = React.useState('');
  const propertyQuery = useQuery({ queryKey: ['availability-properties'], queryFn: listingsAPI.mine });
  const properties = (propertyQuery.data?.data ?? []) as ManagedListing[];
  const manageable = properties.filter((item) => Boolean(item.property?.id ?? item.propertyId) && item.publicationStatus === 'PUBLISHED' && (item.property?.status == null || item.property.status === 'ACTIVE'));
  React.useEffect(() => {
    if (!propertyId && manageable.length) setPropertyId(String(manageable[0].property?.id ?? manageable[0].propertyId));
  }, [manageable, propertyId]);
  const rangeDays = React.useMemo(() => {
    const parse = (value: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null; const date = new Date(`${value}T00:00:00.000Z`); return date.toISOString().slice(0, 10) === value ? date : null; };
    const start = parse(startDate); const end = parse(endDate);
    if (!start || !end) return NaN;
    return (end.getTime() - start.getTime()) / 86_400_000;
  }, [startDate, endDate]);
  const rangeError = !Number.isFinite(rangeDays) ? 'Enter dates in YYYY-MM-DD format.' : rangeDays <= 0 ? 'End date must be after start date.' : rangeDays > 366 ? 'A date range can contain at most 366 days.' : '';
  const datesQuery = useQuery({
    queryKey: ['property-availability', propertyId, startDate, endDate],
    enabled: Boolean(propertyId && !rangeError),
    queryFn: async () => unwrap<AvailabilityData>((await api.get(`/properties/${encodeURIComponent(propertyId)}/availability`, { params: { startDate, endDate } })).data),
  });
  const invalidate = async () => {
    await client.invalidateQueries({ queryKey: ['property-availability', propertyId] });
    await client.invalidateQueries({ queryKey: ['mobile-listings'] });
  };
  const changeRange = useMutation({
    mutationFn: async () => api.post(`/properties/${encodeURIComponent(propertyId)}/availability/block`, { startDate, endDate, status: blockStatus, reason: reason.trim() || undefined }),
    onSuccess: async () => { setReason(''); await invalidate(); Alert.alert('Dates updated', blockStatus === 'BLOCKED' ? 'The selected dates are blocked.' : 'The selected dates are marked for maintenance.'); },
  });
  const removeBlock = useMutation({
    mutationFn: async ({ from, until }: { from: string; until: string }) => api.delete(`/properties/${encodeURIComponent(propertyId)}/availability/block`, { data: { startDate: from, endDate: until } }),
    onSuccess: invalidate,
  });
  const refresh = () => { void propertyQuery.refetch(); if (propertyId && !rangeError) void datesQuery.refetch(); };
  return <View style={styles.frame}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={propertyQuery.isRefetching || datesQuery.isRefetching} onRefresh={refresh} tintColor={theme.colors.primary} />} keyboardShouldPersistTaps="handled">
      <ScreenHeading eyebrow="LANDLORD WORKSPACE" title="Availability" subtitle="Review reserved dates and block time for personal use or maintenance." />
      {propertyQuery.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading your properties…</Text></View> : null}
      {propertyQuery.isError ? <Notice title="Properties could not be loaded" message="Check your landlord access and retry." tone="error" action={{ title: 'Retry', onPress: () => void propertyQuery.refetch() }} /> : null}
      {!propertyQuery.isLoading && !propertyQuery.isError && !manageable.length ? <Notice title="No manageable properties" message="Availability is available for published properties linked to an active property record." /> : null}
      {manageable.length ? <>
        <Text style={styles.label}>Choose a property</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.propertyRow}>{manageable.map((item) => { const id = String(item.property?.id ?? item.propertyId); return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: propertyId === id }} onPress={() => setPropertyId(id)} style={[styles.propertyChip, propertyId === id && styles.propertyChipSelected]}><Text style={[styles.propertyName, propertyId === id && styles.propertyNameSelected]}>{item.title}</Text></Pressable>; })}</ScrollView>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Select date range</Text>
          <Text style={styles.label}>Start date</Text><TextInput accessibilityLabel="Start date, YYYY-MM-DD" value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" placeholderTextColor={theme.colors.textSubtle} autoCapitalize="none" style={styles.input} />
          <Text style={styles.label}>End date (exclusive)</Text><TextInput accessibilityLabel="End date, YYYY-MM-DD, exclusive" value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" placeholderTextColor={theme.colors.textSubtle} autoCapitalize="none" style={styles.input} />
          {rangeError ? <Text accessibilityRole="alert" style={styles.error}>{rangeError}</Text> : null}
          <Text style={styles.label}>Mark selected dates</Text>
          <View style={styles.segmentRow}>{(['BLOCKED', 'MAINTENANCE'] as const).map((value) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: blockStatus === value }} onPress={() => setBlockStatus(value)} style={[styles.segment, blockStatus === value && styles.segmentSelected]}><Text style={[styles.segmentText, blockStatus === value && styles.segmentTextSelected]}>{value === 'BLOCKED' ? 'Blocked' : 'Maintenance'}</Text></Pressable>)}</View>
          <Text style={styles.label}>Reason (optional)</Text><TextInput accessibilityLabel="Reason for blocking dates" value={reason} onChangeText={setReason} maxLength={500} placeholder="e.g. Repairs or personal use" placeholderTextColor={theme.colors.textSubtle} style={styles.input} />
          <Text style={styles.muted}>End date is exclusive. Confirmed bookings cannot be blocked. Range limit: 366 days.</Text>
          {changeRange.isError ? <Text accessibilityRole="alert" style={styles.error}>{(changeRange.error as any)?.response?.data?.message ?? 'Dates could not be updated.'}</Text> : null}
          <ActionButton title="Save date block" loading={changeRange.isPending} disabled={!propertyId || Boolean(rangeError)} onPress={() => Alert.alert('Update these dates?', blockStatus === 'BLOCKED' ? 'Tenants will see these dates as unavailable.' : 'These dates will be marked for maintenance.', [{ text: 'Go back', style: 'cancel' }, { text: 'Confirm', onPress: () => changeRange.mutate() }])} style={styles.saveButton} />
        </View>
        <View style={styles.card}>
          <View style={styles.calendarHeader}><Text style={styles.cardTitle}>Daily availability</Text><Text style={styles.meta}>{datesQuery.data?.rentalMode?.replaceAll('_', ' ') ?? ''}</Text></View>
          {datesQuery.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading availability…</Text></View> : null}
          {datesQuery.isError ? <Notice title="Availability could not be loaded" message={(datesQuery.error as any)?.response?.data?.message ?? 'Check the selected dates and retry.'} tone="error" action={{ title: 'Retry', onPress: () => void datesQuery.refetch() }} /> : null}
          {datesQuery.data?.dates?.length === 0 ? <Text style={styles.muted}>No daily availability rows were returned for this range.</Text> : null}
          {datesQuery.data?.dates?.map((day) => { const canUnblock = ['BLOCKED', 'MAINTENANCE'].includes(day.status); return <View key={day.date} style={styles.dayRow}><View style={styles.dayInfo}><Text style={styles.dayDate}>{shortDate(day.date)}</Text>{day.blockedReason ? <Text style={styles.muted}>{day.blockedReason}</Text> : null}</View><View style={[styles.statusPill, day.status === 'AVAILABLE' ? styles.available : day.status === 'BOOKED' ? styles.booked : styles.unavailable]}><Text style={styles.statusText}>{day.status.replaceAll('_', ' ')}</Text></View>{canUnblock ? <Pressable accessibilityRole="button" disabled={removeBlock.isPending} onPress={() => Alert.alert('Remove this date block?', `${shortDate(day.date)} will become available, unless another booking or block applies.`, [{ text: 'Keep blocked', style: 'cancel' }, { text: 'Remove block', onPress: () => removeBlock.mutate({ from: day.date.slice(0, 10), until: addDays(day.date.slice(0, 10), 1) }) }])} style={styles.unblock}><Text style={styles.unblockText}>Remove</Text></Pressable> : null}</View>; })}
          {removeBlock.isError ? <Text accessibilityRole="alert" style={styles.error}>{(removeBlock.error as any)?.response?.data?.message ?? 'Date block could not be removed.'}</Text> : null}
        </View>
      </> : null}
    </ScrollView>
    <WorkspaceTabBar role="LANDLORD" active="account" navigation={navigation} />
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 16, paddingBottom: 24 }, loading: { alignItems: 'center', justifyContent: 'center', padding: 20, gap: 8 }, card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 12 }, cardTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800', marginBottom: 12 }, label: { color: theme.colors.text, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 }, input: { minHeight: 44, paddingHorizontal: 11, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 9, backgroundColor: theme.colors.background, color: theme.colors.text }, muted: { color: theme.colors.textMuted, fontSize: 11, lineHeight: 16 }, error: { color: theme.colors.danger, fontSize: 12, marginTop: 7 }, propertyRow: { gap: 8, paddingBottom: 12 }, propertyChip: { maxWidth: 240, borderRadius: 18, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface, paddingHorizontal: 12, paddingVertical: 9 }, propertyChipSelected: { borderColor: theme.colors.green, backgroundColor: theme.colors.greenSoft }, propertyName: { color: theme.colors.textMuted, fontSize: 11, fontWeight: '700' }, propertyNameSelected: { color: theme.colors.green }, segmentRow: { flexDirection: 'row', gap: 8 }, segment: { minHeight: 40, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.background }, segmentSelected: { borderColor: theme.colors.green, backgroundColor: theme.colors.greenSoft }, segmentText: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '700' }, segmentTextSelected: { color: theme.colors.green }, saveButton: { marginTop: 12 }, calendarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, meta: { color: theme.colors.textSubtle, fontSize: 10 }, dayRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingVertical: 8 }, dayInfo: { flex: 1 }, dayDate: { color: theme.colors.text, fontSize: 12, fontWeight: '700' }, statusPill: { borderRadius: 14, paddingHorizontal: 8, paddingVertical: 5 }, available: { backgroundColor: theme.colors.greenSoft }, booked: { backgroundColor: '#E3EDFF' }, unavailable: { backgroundColor: '#FFF0D7' }, statusText: { color: theme.colors.text, fontSize: 9, fontWeight: '800' }, unblock: { padding: 8 }, unblockText: { color: theme.colors.primary, fontSize: 10, fontWeight: '800' } });

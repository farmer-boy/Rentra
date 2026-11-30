import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { listingsAPI, type MobileListing } from '../api/listings';
import { ActionButton, Notice, ScreenFrame, ScreenHeading, SurfaceCard } from '../components/MobileKit';
import { useAuthStore } from '../store/authStore';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { rentraTheme as theme } from '../theme';
import type { Role } from '../types';

type Tool = 'compare' | 'rent' | 'area';
const titles: Record<Tool, string> = { compare: 'Compare homes', rent: 'Rent estimator', area: 'Area insights' };

export function DiscoveryToolsScreen({ navigation, route }: any) {
  const user = useAuthStore((state) => state.user);
  const role = (route.params?.role ?? (user?.role ?? 'TENANT')) as Role;
  const [tool, setTool] = React.useState<Tool>(route.params?.tool ?? 'compare');
  const [city, setCity] = React.useState('');
  const [area, setArea] = React.useState('');
  const [bedrooms, setBedrooms] = React.useState('2');
  const [sqft, setSqft] = React.useState('1000');
  const [selected, setSelected] = React.useState<string[]>([]);
  const search = useQuery({ queryKey: ['compare-candidates', city], enabled: tool === 'compare' && city.trim().length >= 2, queryFn: async () => listingsAPI.search({ page: 1, limit: 30, city: city.trim() }) });
  const comparison = useQuery({ queryKey: ['compare-listings', selected], enabled: tool === 'compare' && selected.length >= 2, queryFn: async () => Promise.all(selected.map((id) => listingsAPI.getById(id))) });
  const estimate = useMutation({ mutationFn: async () => (await api.get('/listings/rent-estimate', { params: { city: city.trim(), area: area.trim() || undefined, bedrooms: Number(bedrooms), sqft: Number(sqft) } })).data });
  const insights = useMutation({ mutationFn: async () => (await api.get('/listings/area-insights', { params: { city: city.trim(), area: area.trim() || undefined } })).data });
  const validForm = city.trim().length >= 2 && (tool !== 'rent' || (Number.isInteger(Number(bedrooms)) && Number(bedrooms) >= 0 && Number(sqft) >= 50));
  const toggle = (id: string) => setSelected((items) => items.includes(id) ? items.filter((item) => item !== id) : items.length < 3 ? [...items, id] : items);

  return <ScreenFrame footer={user ? <WorkspaceTabBar role={role} active="browse" navigation={navigation} /> : undefined}>
    <ScreenHeading eyebrow="RENTra DISCOVERY" title="Make a better choice" subtitle="Compare published listings, check local rent ranges, or explore area insights." />
    <View style={styles.tabs}>{(Object.keys(titles) as Tool[]).map((key) => <Pressable key={key} onPress={() => { setTool(key); estimate.reset(); insights.reset(); }} accessibilityRole="tab" accessibilityState={{ selected: tool === key }} style={[styles.tab, tool === key && styles.activeTab]}><Text style={[styles.tabText, tool === key && styles.activeText]}>{titles[key]}</Text></Pressable>)}</View>
    <SurfaceCard>
      <Text style={styles.title}>{titles[tool]}</Text>
      <Field label="City" value={city} onChangeText={setCity} placeholder="Lahore" />
      {tool !== 'compare' ? <Field label="Area (optional)" value={area} onChangeText={setArea} placeholder="Gulberg, DHA…" /> : null}
      {tool === 'rent' ? <View style={styles.row}><Field label="Bedrooms" value={bedrooms} onChangeText={setBedrooms} keyboardType="number-pad" /><Field label="Area (sq ft)" value={sqft} onChangeText={setSqft} keyboardType="number-pad" /></View> : null}
      {tool === 'area' ? <ActionButton title="Show area insights" disabled={!validForm} loading={insights.isPending} onPress={() => insights.mutate()} /> : null}
      {tool === 'rent' ? <ActionButton title="Estimate rent" disabled={!validForm} loading={estimate.isPending} onPress={() => estimate.mutate()} /> : null}
      {tool === 'compare' ? <Text style={styles.hint}>Choose up to 3 homes in this city to compare side by side.</Text> : null}
    </SurfaceCard>
    {tool === 'compare' ? <>
      {search.isError ? <Notice title="Homes could not be loaded" message="Check your connection and retry." tone="error" action={{ title: 'Retry', onPress: () => void search.refetch() }} /> : null}
      {search.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.hint}>Searching listings…</Text></View> : null}
      {search.data?.data.map((listing) => <ListingChoice key={listing.id} listing={listing} selected={selected.includes(listing.id)} onPress={() => toggle(listing.id)} />)}
      {selected.length > 0 && selected.length < 2 ? <Notice title="Select one more home" message="Comparison needs at least two published listings." /> : null}
      {comparison.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.hint}>Loading comparison…</Text></View> : null}
      {comparison.isError ? <Notice title="Comparison could not be loaded" message="Try again after the listings finish loading." tone="error" action={{ title: 'Retry', onPress: () => void comparison.refetch() }} /> : null}
      {comparison.data?.length ? <SurfaceCard><Text style={styles.title}>Side-by-side</Text>{comparison.data.map((listing) => <View key={listing.id} style={styles.compareCard}><Text style={styles.compareTitle}>{listing.title}</Text><Text style={styles.compareValue}>Rs. {Number(listing.rent).toLocaleString()} / {listing.rentalDuration?.toLowerCase() ?? 'month'}</Text><Text style={styles.compareMeta}>{[listing.area, listing.city].filter(Boolean).join(', ')}</Text><Text style={styles.compareMeta}>{listing.bedrooms ?? '—'} bedrooms · {listing.bathrooms ?? '—'} bathrooms · {listing.sqft ?? '—'} sqft</Text><Text style={styles.compareMeta}>{(listing.amenities ?? []).map((item) => item.amenity?.name ?? item.name).filter(Boolean).join(' · ') || 'Amenities not listed'}</Text><ActionButton title="View property" variant="quiet" onPress={() => navigation.navigate('ListingDetails', { id: listing.id })} /></View>)}</SurfaceCard> : null}
    </> : null}
    {estimate.isError ? <Notice title="Rent estimate unavailable" message={(estimate.error as any)?.response?.data?.message ?? 'Check the city, bedroom count and floor area.'} tone="error" action={{ title: 'Retry', onPress: () => estimate.mutate() }} /> : null}
    {estimate.data !== undefined ? <SurfaceCard><Text style={styles.title}>Estimated rent</Text><Text selectable style={styles.result}>{JSON.stringify(estimate.data, null, 2)}</Text><Text style={styles.hint}>This is based on published Rentra listings, not an appraisal or guaranteed market value.</Text></SurfaceCard> : null}
    {insights.isError ? <Notice title="Area insights unavailable" message={(insights.error as any)?.response?.data?.message ?? 'Try another city or area.'} tone="error" action={{ title: 'Retry', onPress: () => insights.mutate() }} /> : null}
    {insights.data !== undefined ? <SurfaceCard><Text style={styles.title}>Local Rentra listings</Text><Text selectable style={styles.result}>{JSON.stringify(insights.data, null, 2)}</Text></SurfaceCard> : null}
  </ScreenFrame>;
}

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput {...props} placeholderTextColor={theme.colors.textSubtle} style={styles.input} /></View>; }
function ListingChoice({ listing, selected, onPress }: { listing: MobileListing; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.choice, selected && styles.choiceSelected]}><View style={styles.choiceBox}>{selected ? <Text style={styles.check}>✓</Text> : null}</View><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.choiceTitle}>{listing.title}</Text><Text style={styles.compareMeta}>{listing.area}, {listing.city} · Rs. {Number(listing.rent).toLocaleString()}</Text></View></Pressable>; }

const styles = StyleSheet.create({ tabs: { flexDirection: 'row', gap: 6, marginBottom: 12 }, tab: { flex: 1, minHeight: 42, justifyContent: 'center', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, padding: 5 }, activeTab: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }, tabText: { color: theme.colors.textMuted, fontSize: 10, fontWeight: '700', textAlign: 'center' }, activeText: { color: theme.colors.white }, title: { color: theme.colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }, field: { flex: 1, marginBottom: 10 }, label: { color: theme.colors.text, fontSize: 12, fontWeight: '700', marginBottom: 5 }, input: { minHeight: 43, borderRadius: 9, borderWidth: 1, borderColor: theme.colors.borderStrong, color: theme.colors.text, paddingHorizontal: 10, backgroundColor: theme.colors.surface, fontSize: 13 }, row: { flexDirection: 'row', gap: 10 }, hint: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 8 }, loading: { alignItems: 'center', padding: 18, gap: 7 }, choice: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 11, padding: 12, marginBottom: 8 }, choiceSelected: { borderColor: theme.colors.green, borderWidth: 2 }, choiceBox: { width: 22, height: 22, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 5, alignItems: 'center', justifyContent: 'center' }, check: { color: theme.colors.green, fontWeight: '800' }, choiceTitle: { color: theme.colors.text, fontSize: 13, fontWeight: '700' }, compareCard: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border }, compareTitle: { color: theme.colors.text, fontSize: 15, fontWeight: '800' }, compareValue: { color: theme.colors.green, fontSize: 14, fontWeight: '800', marginTop: 5 }, compareMeta: { color: theme.colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 4 }, result: { color: theme.colors.text, fontSize: 12, lineHeight: 18 } });

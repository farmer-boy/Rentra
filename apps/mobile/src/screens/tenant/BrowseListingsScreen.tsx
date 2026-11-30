import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, Alert } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { listingsAPI } from '../../api/listings';
import { PropertyCard } from '../../components/PropertyCard';
import { Notice, ScreenFrame, ScreenHeading } from '../../components/MobileKit';
import { rentraTheme as theme } from '../../theme';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';
import { useAuthStore } from '../../store/authStore';
import MapView, { Marker } from 'react-native-maps';

type Props = { navigation: { navigate: (screen: string, params?: Record<string, unknown>) => void } };

export function BrowseListingsScreen({ navigation, route }: Props & { route?: any }) {
  const user = useAuthStore((state) => state.user);
  const client = useQueryClient();
  const tabRole = user?.roles?.includes('ADMIN') || user?.role === 'ADMIN' ? 'ADMIN' : user?.role === 'LANDLORD' ? 'LANDLORD' : 'TENANT';
  const [cityInput, setCityInput] = React.useState('');
  const [city, setCity] = React.useState('');
  const [areaInput, setAreaInput] = React.useState('');
  const [area, setArea] = React.useState('');
  const [maxRentInput, setMaxRentInput] = React.useState('');
  const [maxRent, setMaxRent] = React.useState('');
  const [type, setType] = React.useState('');
  const [showFilters, setShowFilters] = React.useState(false);
  const [searchName, setSearchName] = React.useState('');
  const [showMap, setShowMap] = React.useState(false);
  const [mapListingId, setMapListingId] = React.useState('');
  const mapRef = React.useRef<MapView>(null);
  React.useEffect(() => {
    const filters = route?.params?.savedFilters;
    if (!filters) return;
    const nextCity = String(filters.city ?? '');
    const nextArea = String(filters.area ?? filters.subArea ?? '');
    const nextRent = filters.maxPrice == null ? '' : String(filters.maxPrice);
    const nextType = String(filters.type ?? '');
    setCity(nextCity); setCityInput(nextCity); setArea(nextArea); setAreaInput(nextArea); setMaxRent(nextRent); setMaxRentInput(nextRent); setType(nextType);
  }, [route?.params?.savedFilters]);
  const results = useQuery({
    queryKey: ['mobile-listings', city, area, maxRent, type],
    queryFn: () => listingsAPI.search({ page: 1, limit: 20, availability: 'AVAILABLE', city: city || undefined, area: area || undefined, maxRent: maxRent || undefined, propertyType: type || undefined }),
  });
  const saveSearch = useMutation({
    mutationFn: () => api.post('/saved-searches', { name: searchName.trim(), filters: { city: city || undefined, area: area || undefined, type: type || undefined, maxPrice: maxRent ? Number(maxRent) : undefined, availability: 'AVAILABLE' } }),
    onSuccess: async () => { setSearchName(''); await client.invalidateQueries({ queryKey: ['mobile-resource', 'savedSearches'] }); Alert.alert('Search saved', 'You can reopen it from All services → Saved searches.'); },
  });
  const mappedListings = (results.data?.data ?? []).filter((listing) => Number.isFinite(listing.latitude) && Number.isFinite(listing.longitude));
  React.useEffect(() => {
    const first = mappedListings[0];
    if (showMap && first?.latitude != null && first.longitude != null) mapRef.current?.animateToRegion({ latitude: first.latitude, longitude: first.longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 }, 350);
    if (!mappedListings.some((listing) => listing.id === mapListingId)) setMapListingId('');
  }, [showMap, results.data, mapListingId]);
  const mapSelection = mappedListings.find((listing) => listing.id === mapListingId);

  return (
    <ScreenFrame footer={user ? <WorkspaceTabBar role={tabRole} active="browse" navigation={navigation} /> : undefined}>
      <ScreenHeading eyebrow="RENTra homes" title="Find your place" subtitle="Browse verified rental listings around Pakistan." />
      <View style={styles.searchBox}>
        <TextInput
          accessibilityLabel="Search city or area"
          placeholder="City or area, e.g. Lahore"
          placeholderTextColor={theme.colors.textSubtle}
          value={cityInput}
          onChangeText={setCityInput}
          onSubmitEditing={() => setCity(cityInput.trim())}
          returnKeyType="search"
          style={styles.searchInput}
        />
        <Pressable accessibilityRole="button" onPress={() => setCity(cityInput.trim())} style={styles.searchButton}>
          <Text style={styles.searchButtonText}>Search</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={() => setShowFilters((shown) => !shown)} style={styles.filterToggle}><Text style={styles.filterLabel}>{showFilters ? 'Hide filters  −' : 'Filters and saved search  +'}{area || maxRent || type ? ' · Active' : ''}</Text></Pressable>
      {showFilters ? <View style={styles.filters}>
        <TextInput accessibilityLabel="Search area" placeholder="Area or neighborhood" placeholderTextColor={theme.colors.textSubtle} value={areaInput} onChangeText={setAreaInput} style={styles.filterInput} />
        <TextInput accessibilityLabel="Maximum rent" placeholder="Maximum monthly rent (PKR)" placeholderTextColor={theme.colors.textSubtle} value={maxRentInput} onChangeText={setMaxRentInput} keyboardType="number-pad" style={styles.filterInput} />
        <View style={styles.typeRow}>{['', 'APARTMENT', 'HOUSE', 'HOSTEL', 'ROOM', 'STUDIO'].map((choice) => <Pressable key={choice || 'any'} accessibilityRole="button" onPress={() => setType(choice)} style={[styles.typeChip, type === choice && styles.typeChipSelected]}><Text style={[styles.typeText, type === choice && styles.typeTextSelected]}>{choice || 'Any type'}</Text></Pressable>)}</View>
        <View style={styles.filterActions}><Pressable accessibilityRole="button" onPress={() => { setArea(areaInput.trim()); setMaxRent(/^\d+$/.test(maxRentInput.trim()) ? maxRentInput.trim() : ''); }} style={styles.applyButton}><Text style={styles.applyText}>Apply filters</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { setCity(''); setCityInput(''); setArea(''); setAreaInput(''); setMaxRent(''); setMaxRentInput(''); setType(''); }} style={styles.clearButton}><Text style={styles.clearText}>Clear</Text></Pressable></View>
        {user ? <View style={styles.saveRow}><TextInput accessibilityLabel="Saved search name" placeholder="Name this search" placeholderTextColor={theme.colors.textSubtle} value={searchName} onChangeText={setSearchName} style={[styles.filterInput, styles.nameInput]} /><Pressable accessibilityRole="button" disabled={!searchName.trim() || saveSearch.isPending} onPress={() => saveSearch.mutate()} style={[styles.saveButton, (!searchName.trim() || saveSearch.isPending) && styles.disabled]}><Text style={styles.saveText}>{saveSearch.isPending ? 'Saving…' : 'Save'}</Text></Pressable></View> : null}
        {saveSearch.isError ? <Text style={styles.errorText}>{(saveSearch.error as any)?.response?.data?.message ?? 'This search could not be saved.'}</Text> : null}
      </View> : null}
      <View style={styles.sectionLine}>
        <Text style={styles.sectionTitle}>{city ? `Homes in ${city}` : 'Available homes'}</Text>
        <View style={styles.sectionActions}><Text style={styles.count}>{results.data?.pagination.total ?? ''}</Text><Pressable accessibilityRole="button" accessibilityState={{ selected: showMap }} onPress={() => setShowMap((value) => !value)} style={styles.mapToggle}><Text style={styles.mapToggleText}>{showMap ? 'List' : 'Map'}</Text></Pressable></View>
      </View>
      {showMap ? <View style={styles.mapCard}>
        {mappedListings.length ? <MapView ref={mapRef} style={styles.map} initialRegion={{ latitude: mappedListings[0].latitude!, longitude: mappedListings[0].longitude!, latitudeDelta: 0.08, longitudeDelta: 0.08 }}>
          {mappedListings.map((listing) => <Marker key={listing.id} coordinate={{ latitude: listing.latitude!, longitude: listing.longitude! }} title={listing.title} description={`Rs. ${Number(listing.rent).toLocaleString()} · ${[listing.area, listing.city].filter(Boolean).join(', ')}`} onPress={() => setMapListingId(listing.id)} />)}
        </MapView> : <Notice title="No map pins in these results" message="Try another listing search. Map markers appear when the landlord has selected an exact property location." />}
        {mapSelection ? <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ListingDetails', { id: mapSelection.id })} style={styles.mapSelection}><Text style={styles.mapSelectionTitle}>{mapSelection.title}</Text><Text style={styles.mapSelectionText}>Rs. {Number(mapSelection.rent).toLocaleString()} / {mapSelection.rentalDuration?.toLowerCase() ?? 'monthly'} · {[mapSelection.area, mapSelection.city].filter(Boolean).join(', ')}</Text><Text style={styles.mapSelectionLink}>Open property details ›</Text></Pressable> : null}
      </View> : null}
      {results.isLoading ? (
        <View style={styles.state}><ActivityIndicator size="large" color={theme.colors.primary} /><Text style={styles.stateText}>Loading listings…</Text></View>
      ) : results.isError ? (
        <Notice title="Listings could not be loaded" message="Check your connection and try again." tone="error" action={{ title: 'Retry', onPress: () => void results.refetch() }} />
      ) : !showMap && results.data?.data.length ? (
        results.data.data.map((listing) => <PropertyCard key={listing.id} listing={listing} onPress={() => navigation.navigate('ListingDetails', { id: listing.id })} />)
      ) : !showMap ? (
        <Notice title="No listings found" message={city || area ? `No available homes matched ${[area, city].filter(Boolean).join(', ')}. Try changing your filters.` : 'New homes will appear here when they are published.'} />
      ) : null}
      {!showMap && results.data?.pagination.totalPages && results.data.pagination.totalPages > 1 ? (
        <Text style={styles.pageNote}>Showing the first 20 results. More filter and paging controls are in the next discovery phase.</Text>
      ) : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  searchBox: { flexDirection: 'row', alignItems: 'center', borderColor: theme.colors.borderStrong, borderWidth: 1, borderRadius: theme.radius.small, backgroundColor: theme.colors.surface, padding: 5, marginBottom: 22 },
  searchInput: { flex: 1, color: theme.colors.text, minHeight: 44, paddingHorizontal: 12, fontSize: 14 },
  searchButton: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8, backgroundColor: theme.colors.primary },
  searchButtonText: { color: theme.colors.white, fontSize: 14, fontWeight: '700' },
  filterToggle: { alignSelf: 'flex-start', minHeight: 42, justifyContent: 'center', marginTop: -12, marginBottom: 12 },
  filterLabel: { color: theme.colors.blue, fontWeight: '800', fontSize: 13 },
  filters: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, padding: 12, marginBottom: 18, gap: 9 },
  filterInput: { minHeight: 44, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 9, paddingHorizontal: 11, color: theme.colors.text, backgroundColor: theme.colors.surface },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  typeChip: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 7 },
  typeChipSelected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primary },
  typeText: { color: theme.colors.textMuted, fontSize: 11, fontWeight: '700' },
  typeTextSelected: { color: theme.colors.white },
  filterActions: { flexDirection: 'row', gap: 8 },
  applyButton: { flex: 1, minHeight: 42, justifyContent: 'center', alignItems: 'center', borderRadius: 8, backgroundColor: theme.colors.primary },
  applyText: { color: theme.colors.white, fontWeight: '800' },
  clearButton: { minHeight: 42, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  clearText: { color: theme.colors.textMuted, fontWeight: '700' },
  saveRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  nameInput: { flex: 1 },
  saveButton: { minHeight: 44, paddingHorizontal: 15, borderRadius: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.green },
  saveText: { color: theme.colors.white, fontWeight: '800' },
  disabled: { opacity: 0.5 },
  errorText: { color: theme.colors.danger, fontSize: 12 },
  sectionLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mapToggle: { minHeight: 34, minWidth: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: theme.colors.greenSoft, paddingHorizontal: 12 },
  mapToggleText: { color: theme.colors.green, fontSize: 12, fontWeight: '800' },
  mapCard: { overflow: 'hidden', borderRadius: 13, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, padding: 8, marginBottom: 12 },
  map: { width: '100%', height: 280, borderRadius: 9 },
  mapSelection: { padding: 11, marginTop: 7, backgroundColor: theme.colors.surfaceMuted, borderRadius: 9 },
  mapSelectionTitle: { color: theme.colors.text, fontSize: 13, fontWeight: '800' },
  mapSelectionText: { color: theme.colors.textMuted, fontSize: 11, marginTop: 4 },
  mapSelectionLink: { color: theme.colors.green, fontSize: 11, fontWeight: '800', marginTop: 6 },
  sectionTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  count: { color: theme.colors.textMuted, fontSize: 13 },
  state: { padding: 36, alignItems: 'center', gap: 12 },
  stateText: { color: theme.colors.textMuted, fontSize: 14 },
  pageNote: { textAlign: 'center', color: theme.colors.textSubtle, fontSize: 12, padding: 12 },
});

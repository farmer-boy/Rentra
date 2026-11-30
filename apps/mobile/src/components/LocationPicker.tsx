import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import MapView, { Marker, type MapPressEvent, type Region } from 'react-native-maps';
import { rentraTheme as theme } from '../theme';

type PhotonPlace = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string; housenumber?: string; street?: string; district?: string;
    locality?: string; city?: string; county?: string; state?: string; country?: string;
  };
};
export type SelectedLocation = { latitude: number; longitude: number; country: string; province: string; city: string; area: string; address: string };

const DEFAULT_REGION: Region = { latitude: 31.5204, longitude: 74.3587, latitudeDelta: 0.18, longitudeDelta: 0.18 };

function labelFor(place: PhotonPlace) {
  const p = place.properties ?? {};
  return [p.name, p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street, p.district, p.city, p.county, p.state, p.country]
    .filter((value, index, items): value is string => Boolean(value) && items.indexOf(value) === index).join(', ');
}

export function LocationPicker({ latitude, longitude, onSelect }: { latitude?: number; longitude?: number; onSelect: (location: SelectedLocation) => void }) {
  const map = React.useRef<MapView>(null);
  const [query, setQuery] = React.useState('');
  const [results, setResults] = React.useState<PhotonPlace[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [error, setError] = React.useState('');
  const selected = latitude != null && longitude != null && Number.isFinite(latitude) && Number.isFinite(longitude);
  const region = selected ? { latitude: latitude!, longitude: longitude!, latitudeDelta: 0.012, longitudeDelta: 0.012 } : DEFAULT_REGION;

  React.useEffect(() => {
    const term = query.trim();
    if (term.length < 3) { setResults([]); return; }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true); setError('');
      try {
        const url = `https://photon.komoot.io/api/?${new URLSearchParams({ q: term, limit: '6', lang: 'en', countrycode: 'PK' })}`;
        const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error('Location search is unavailable. You can still tap the map to place the pin.');
        const body = await response.json() as { features?: PhotonPlace[] };
        setResults(body.features ?? []);
        if (!body.features?.length) setError('No matching locations found. Try including the area and city.');
      } catch (cause) {
        if (!controller.signal.aborted) { setResults([]); setError(cause instanceof Error ? cause.message : 'Could not search this location.'); }
      } finally { if (!controller.signal.aborted) setSearching(false); }
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  const setPoint = (lat: number, lng: number) => {
    onSelect({ latitude: lat, longitude: lng, country: 'Pakistan', province: '', city: '', area: '', address: '' });
    map.current?.animateToRegion({ latitude: lat, longitude: lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 350);
    setError('');
  };
  const pickResult = (place: PhotonPlace) => {
    const coordinates = place.geometry?.coordinates;
    if (!coordinates || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) return;
    const p = place.properties ?? {};
    const text = labelFor(place);
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const lat = coordinates[1]; const lng = coordinates[0];
    onSelect({ latitude: lat, longitude: lng, country: p.country || 'Pakistan', province: p.state || '', city: p.city || p.county || '', area: p.district || p.locality || '', address: street || text });
    map.current?.animateToRegion({ latitude: lat, longitude: lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 350);
    setQuery(text); setResults([]); setError('');
  };
  const pin = (event: MapPressEvent) => setPoint(event.nativeEvent.coordinate.latitude, event.nativeEvent.coordinate.longitude);

  return <View style={styles.wrap}>
    <Text style={styles.heading}>Exact map location</Text>
    <Text style={styles.hint}>Search an address or area, choose a result, then adjust the pin on the map.</Text>
    <View style={styles.searchRow}>
      <TextInput accessibilityLabel="Search property location" placeholder="Address, area, or city" placeholderTextColor={theme.colors.textSubtle} value={query} onChangeText={setQuery} style={styles.search} returnKeyType="search" />
      {searching ? <ActivityIndicator color={theme.colors.primary} /> : null}
    </View>
    {results.map((item, index) => <Pressable key={`${item.geometry?.coordinates?.join(',') ?? 'place'}-${index}`} onPress={() => pickResult(item)} style={styles.result}><Text style={styles.resultText}>{labelFor(item) || 'Unnamed location'}</Text></Pressable>)}
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <MapView ref={map} initialRegion={region} onPress={pin} style={styles.map} accessibilityLabel="Tap the map to place the property pin">
      {selected ? <Marker coordinate={{ latitude: latitude!, longitude: longitude! }} title="Property location" description="Tap elsewhere to move this pin." /> : null}
    </MapView>
    <Text style={styles.coords}>{selected ? `Pin selected · ${latitude!.toFixed(6)}, ${longitude!.toFixed(6)}` : 'Tap the map to select the exact pin.'}</Text>
  </View>;
}

const styles = StyleSheet.create({ wrap: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, backgroundColor: theme.colors.surface, padding: 12, marginBottom: 10 }, heading: { color: theme.colors.text, fontSize: 14, fontWeight: '800' }, hint: { color: theme.colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 4, marginBottom: 10 }, searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, search: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 9, paddingHorizontal: 11, color: theme.colors.text, backgroundColor: theme.colors.surface }, result: { padding: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border }, resultText: { color: theme.colors.text, fontSize: 12 }, error: { color: theme.colors.danger, fontSize: 11, marginTop: 8 }, map: { width: '100%', height: 255, marginTop: 11, borderRadius: 10, overflow: 'hidden' }, coords: { color: theme.colors.textMuted, fontSize: 10, marginTop: 8 } });

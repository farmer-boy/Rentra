import React from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listingsAPI } from '../../api/listings';
import { rentalRequestsAPI } from '../../api/rentalRequests';
import { useAuthStore } from '../../store/authStore';
import { ActionButton, Notice, ScreenFrame, ScreenHeading, SurfaceCard } from '../../components/MobileKit';
import { rentraTheme as theme } from '../../theme';
import { api } from '../../api/client';

export function ListingDetailsScreen({ route, navigation }: any) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [moveInDate, setMoveInDate] = React.useState('');
  const [duration, setDuration] = React.useState('12');
  const [occupants, setOccupants] = React.useState('1');
  const [message, setMessage] = React.useState('');
  const [viewingDate, setViewingDate] = React.useState('');
  const [viewingNote, setViewingNote] = React.useState('');
  const [checkIn, setCheckIn] = React.useState('');
  const [checkOut, setCheckOut] = React.useState('');
  const [guests, setGuests] = React.useState('1');
  const query = useQuery({ queryKey: ['mobile-listing', route.params.id], queryFn: () => listingsAPI.getById(route.params.id) });
  const favorite = useQuery({ queryKey: ['mobile-favorite', route.params.id], enabled: Boolean(user), queryFn: async () => (await import('../../api/client')).api.get(`/favorites/${encodeURIComponent(route.params.id)}`).then((response) => Boolean(response.data?.saved)) });
  const toggleFavorite = useMutation({
    mutationFn: async () => {
      const { api } = await import('../../api/client');
      return favorite.data ? api.delete(`/favorites/${encodeURIComponent(route.params.id)}`) : api.post(`/favorites/${encodeURIComponent(route.params.id)}`);
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['mobile-favorite', route.params.id] }), queryClient.invalidateQueries({ queryKey: ['mobile-resource', 'favorites'] })]); },
  });
  const messageLandlord = useMutation({
    mutationFn: async () => (await api.post('/conversations', { otherUserId: listing!.landlord!.id, listingId: listing!.id, propertyId: listing!.property?.id ?? undefined })).data,
    onSuccess: async (conversation: any) => {
      await queryClient.invalidateQueries({ queryKey: ['mobile-conversations'] });
      navigation.navigate('Messages', { conversationId: conversation.id });
    },
  });
  const viewing = useMutation({
    mutationFn: async (scheduledAt: string) => (await api.post('/viewings', { listingId: listing!.id, scheduledAt, note: viewingNote.trim() || undefined })).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mobile-viewings'] });
      Alert.alert('Viewing requested', 'The landlord will confirm or decline your requested time.');
      setViewingDate('');
      setViewingNote('');
    },
  });
  const booking = useMutation({
    mutationFn: async () => (await api.post('/bookings', { propertyId: listing!.property!.id, checkIn: checkIn.trim(), checkOut: checkOut.trim(), guests: Number(guests) })).data,
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['mobile-resource', 'bookings'] }); Alert.alert('Booking requested', 'Your short-stay booking request was sent.'); setCheckIn(''); setCheckOut(''); },
  });
  const request = useMutation({
    mutationFn: () => rentalRequestsAPI.create(listing?.property?.id ?? route.params.id, {
      ...(moveInDate.trim() ? { moveInDate: moveInDate.trim() } : {}),
      ...(duration ? { duration: Number(duration) } : {}),
      occupants: Number(occupants || 1),
      ...(message.trim() ? { message: message.trim() } : {}),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tenant-rental-requests'] });
      Alert.alert('Request sent', 'Your rental request was sent to the landlord.');
    },
  });
  const listing = query.data;
  const photo = listing?.images?.[0]?.url ?? listing?.photos?.[0];
  const photos: string[] = [...(listing?.images ?? []).map((image) => image.url), ...(listing?.photos ?? [])].filter((value, index, all) => Boolean(value) && all.indexOf(value) === index);

  if (query.isLoading) return <View style={styles.state}><ActivityIndicator size="large" color={theme.colors.primary} /><Text style={styles.muted}>Loading property…</Text></View>;
  if (query.isError || !listing) return <ScreenFrame><Notice title="Property details could not be loaded" message="The listing may have changed or your connection may be unavailable." tone="error" action={{ title: 'Go back', onPress: navigation.goBack }} /></ScreenFrame>;

  const amenities = (listing.amenities ?? []).map((item) => item.amenity?.name ?? item.name).filter((name): name is string => Boolean(name));
  return (
    <ScreenFrame>
      <ActionButton title="‹  Back to listings" variant="quiet" onPress={navigation.goBack} style={styles.back} />
      {photo ? <Image source={{ uri: photo }} style={styles.hero} resizeMode="cover" /> : <View style={[styles.hero, styles.heroEmpty]}><Text style={styles.muted}>No property photos</Text></View>}
      {photos.length > 1 ? <View style={styles.gallery}>{photos.slice(0, 12).map((url, index) => <Image key={`${url}-${index}`} source={{ uri: url }} style={styles.thumbnail} resizeMode="cover" />)}</View> : null}
      <ScreenHeading eyebrow={listing.type.replaceAll('_', ' ')} title={listing.title} subtitle={[listing.area, listing.city].filter(Boolean).join(', ')} />
      {user ? <ActionButton title={favorite.data ? '♥  Remove from saved homes' : '♡  Save this home'} variant="secondary" loading={toggleFavorite.isPending || favorite.isLoading} onPress={() => toggleFavorite.mutate()} style={styles.favorite} /> : null}
      {toggleFavorite.isError ? <Notice title="Could not update saved homes" message="Please retry after checking your connection." tone="error" action={{ title: 'Retry', onPress: () => toggleFavorite.mutate() }} /> : null}
      <SurfaceCard>
        <Text style={styles.price}>Rs. {Number(listing.rent).toLocaleString()} <Text style={styles.period}>/ {listing.rentalDuration?.toLowerCase() ?? 'monthly'}</Text></Text>
        <View style={styles.facts}>
          {listing.bedrooms !== undefined ? <Text style={styles.fact}>{listing.bedrooms} bedrooms</Text> : null}
          {listing.bathrooms !== undefined ? <Text style={styles.fact}>{listing.bathrooms} bathrooms</Text> : null}
          {listing.sqft ? <Text style={styles.fact}>{Number(listing.sqft).toLocaleString()} sqft</Text> : null}
        </View>
      </SurfaceCard>
      {listing.description ? <SurfaceCard><Text style={styles.label}>About this property</Text><Text style={styles.body}>{listing.description}</Text></SurfaceCard> : null}
      {amenities.length ? <SurfaceCard><Text style={styles.label}>Amenities</Text><Text style={styles.body}>{amenities.join('  ·  ')}</Text></SurfaceCard> : null}
      {listing.landlord ? <SurfaceCard><Text style={styles.label}>Landlord</Text><Text style={styles.body}>{listing.landlord.fullName}</Text>{listing.landlord.trustScore !== undefined ? <Text style={styles.muted}>Trust score {listing.landlord.trustScore}/100</Text> : null}{user && user.id !== listing.landlord.id ? <ActionButton title="Message landlord" variant="secondary" loading={messageLandlord.isPending} onPress={() => messageLandlord.mutate()} style={styles.messageLandlord} /> : null}{messageLandlord.isError ? <Text style={styles.error}>{(messageLandlord.error as any)?.response?.data?.message ?? 'Could not start a conversation.'}</Text> : null}</SurfaceCard> : null}
      {user?.role === 'TENANT' || user?.roles?.includes('TENANT') ? (
        <>
        {listing.property?.id && ['DAILY', 'NIGHTLY', 'WEEKLY'].includes(String(listing.rentalDuration).toUpperCase()) ? <SurfaceCard>
          <Text style={styles.label}>Book a short stay</Text>
          <Text style={styles.muted}>The server checks availability and final pricing before saving your request.</Text>
          <Text style={styles.inputLabel}>Check-in (YYYY-MM-DD)</Text><TextInput accessibilityLabel="Booking check-in date" placeholder="2026-12-01" placeholderTextColor={theme.colors.textSubtle} value={checkIn} onChangeText={setCheckIn} style={styles.input} />
          <Text style={styles.inputLabel}>Check-out (YYYY-MM-DD)</Text><TextInput accessibilityLabel="Booking check-out date" placeholder="2026-12-05" placeholderTextColor={theme.colors.textSubtle} value={checkOut} onChangeText={setCheckOut} style={styles.input} />
          <Text style={styles.inputLabel}>Guests</Text><TextInput accessibilityLabel="Number of booking guests" keyboardType="number-pad" value={guests} onChangeText={setGuests} style={styles.input} />
          {booking.isError ? <Text style={styles.error}>{(booking.error as any)?.response?.data?.message ?? 'Booking could not be requested.'}</Text> : null}
          <ActionButton title="Request booking" loading={booking.isPending} disabled={!checkIn.trim() || !checkOut.trim() || booking.isSuccess} onPress={() => {
            const start = Date.parse(checkIn); const end = Date.parse(checkOut);
            const dateShape = /^\d{4}-\d{2}-\d{2}$/;
            if (!dateShape.test(checkIn.trim()) || !dateShape.test(checkOut.trim()) || Number.isNaN(start) || Number.isNaN(end) || end <= start || !Number.isInteger(Number(guests)) || Number(guests) < 1) { Alert.alert('Check your booking dates', 'Use valid YYYY-MM-DD dates, choose a checkout after check-in, and enter at least one guest.'); return; }
            booking.mutate();
          }} style={styles.viewingButton} />
        </SurfaceCard> : null}
        <SurfaceCard>
          <Text style={styles.label}>Request a viewing</Text>
          <Text style={styles.muted}>Choose a future date and time. The landlord will confirm it in Rentra.</Text>
          <Text style={styles.inputLabel}>Date and time (YYYY-MM-DD HH:MM)</Text>
          <TextInput accessibilityLabel="Viewing date and time" placeholder="2026-12-01 15:30" placeholderTextColor={theme.colors.textSubtle} value={viewingDate} onChangeText={setViewingDate} style={styles.input} />
          <TextInput accessibilityLabel="Viewing note" placeholder="Optional note" placeholderTextColor={theme.colors.textSubtle} value={viewingNote} onChangeText={setViewingNote} maxLength={500} style={[styles.input, styles.messageInput]} />
          {viewing.isError ? <Text style={styles.error}>{(viewing.error as any)?.response?.data?.message ?? 'Viewing request could not be sent.'}</Text> : null}
          <ActionButton title="Request viewing" loading={viewing.isPending} disabled={!viewingDate.trim()} onPress={() => {
            const parsed = new Date(viewingDate.trim().replace(' ', 'T'));
            if (Number.isNaN(parsed.getTime()) || parsed <= new Date()) { Alert.alert('Choose a future time', 'Enter a valid date and time after now.'); return; }
            viewing.mutate(parsed.toISOString());
          }} style={styles.viewingButton} />
        </SurfaceCard>
        <SurfaceCard>
          <Text style={styles.label}>Request this rental</Text>
          <Text style={styles.muted}>Choose your move-in date and share a short introduction with the landlord.</Text>
          <Text style={styles.inputLabel}>Move-in date (optional, YYYY-MM-DD)</Text>
          <TextInput accessibilityLabel="Move-in date" placeholder="2026-12-01" placeholderTextColor={theme.colors.textSubtle} value={moveInDate} onChangeText={setMoveInDate} style={styles.input} />
          <View style={styles.inputRow}>
            <View style={styles.inputHalf}><Text style={styles.inputLabel}>Months</Text><TextInput accessibilityLabel="Rental duration in months" keyboardType="number-pad" value={duration} onChangeText={setDuration} style={styles.input} /></View>
            <View style={styles.inputHalf}><Text style={styles.inputLabel}>Occupants</Text><TextInput accessibilityLabel="Occupants" keyboardType="number-pad" value={occupants} onChangeText={setOccupants} style={styles.input} /></View>
          </View>
          <Text style={styles.inputLabel}>Message (optional)</Text>
          <TextInput accessibilityLabel="Message to landlord" placeholder="Introduce yourself or ask a question" placeholderTextColor={theme.colors.textSubtle} value={message} onChangeText={setMessage} multiline maxLength={2000} style={[styles.input, styles.messageInput]} />
          {request.isError ? <Text style={styles.error}>{(request.error as any)?.response?.data?.message ?? 'Your request could not be sent. Please try again.'}</Text> : null}
          <ActionButton title="Send rental request" onPress={() => {
            const validDate = !moveInDate.trim() || (!Number.isNaN(Date.parse(moveInDate)) && /^\d{4}-\d{2}-\d{2}$/.test(moveInDate.trim()));
            if (!validDate || !Number.isInteger(Number(duration)) || Number(duration) < 1 || !Number.isInteger(Number(occupants)) || Number(occupants) < 1) {
              Alert.alert('Check your details', 'Enter a valid date (YYYY-MM-DD), duration and occupant count.');
              return;
            }
            request.mutate();
          }} loading={request.isPending} disabled={request.isSuccess} style={styles.submit} />
        </SurfaceCard>
        </>
      ) : (
        <Notice title="Interested in this home?" message="Sign in with a tenant account to send a rental request." action={{ title: 'Sign in', onPress: () => navigation.navigate('Login') }} />
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  state: { flex: 1, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center', gap: 12 },
  back: { alignSelf: 'flex-start', paddingHorizontal: 0, marginBottom: 6 },
  hero: { width: '100%', height: 230, borderRadius: theme.radius.medium, backgroundColor: theme.colors.surfaceMuted, marginBottom: 16 },
  heroEmpty: { alignItems: 'center', justifyContent: 'center' },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: -7, marginBottom: 14 },
  thumbnail: { width: 68, height: 58, borderRadius: 8, backgroundColor: theme.colors.surfaceMuted },
  favorite: { marginBottom: 12 },
  messageLandlord: { marginTop: 12 },
  viewingButton: { marginTop: 13, backgroundColor: theme.colors.green },
  price: { color: theme.colors.text, fontSize: 23, fontWeight: '800' },
  period: { color: theme.colors.textMuted, fontSize: 13, fontWeight: '500' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 13 },
  fact: { color: theme.colors.text, backgroundColor: theme.colors.surfaceMuted, borderRadius: theme.radius.pill, paddingHorizontal: 11, paddingVertical: 7, fontSize: 12 },
  label: { color: theme.colors.text, fontWeight: '700', fontSize: 15, marginBottom: 8 },
  body: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 21 },
  muted: { color: theme.colors.textSubtle, fontSize: 13 },
  inputLabel: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 13, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10, backgroundColor: theme.colors.surface, minHeight: 46, paddingHorizontal: 12, paddingVertical: 10, color: theme.colors.text, fontSize: 14 },
  inputRow: { flexDirection: 'row', gap: 12 },
  inputHalf: { flex: 1 },
  messageInput: { minHeight: 88, textAlignVertical: 'top' },
  error: { color: theme.colors.danger, fontSize: 13, marginTop: 12 },
  submit: { marginTop: 16, backgroundColor: theme.colors.green },
});

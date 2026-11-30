import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MobileListing } from '../api/listings';
import { rentraTheme as theme } from '../theme';

const firstImage = (item: MobileListing) => item.images?.[0]?.url ?? item.photos?.[0];

export function PropertyCard({
  listing,
  onPress,
}: {
  listing: MobileListing;
  onPress: () => void;
}) {
  const image = firstImage(listing);
  const amenities = (listing.amenities ?? [])
    .map((item) => item.amenity?.name ?? item.name)
    .filter((name): name is string => Boolean(name))
    .slice(0, 3);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, PKR ${listing.rent} per ${listing.rentalDuration?.toLowerCase() ?? 'month'}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {image ? (
        <Image source={{ uri: image }} style={styles.image} resizeMode="cover" />
      ) : (
        <View style={[styles.image, styles.imageEmpty]}>
          <Text style={styles.imageEmptyText}>Rentra home</Text>
        </View>
      )}
      <View style={styles.body}>
        <View style={styles.titleLine}>
          <Text numberOfLines={1} style={styles.title}>{listing.title}</Text>
          {listing.isRentraVerified ? <Text style={styles.verified}>✓ Verified</Text> : null}
        </View>
        <Text numberOfLines={1} style={styles.location}>{[listing.area, listing.city].filter(Boolean).join(', ')}</Text>
        <Text style={styles.price}>Rs. {Number(listing.rent).toLocaleString()} <Text style={styles.period}>/ {listing.rentalDuration?.toLowerCase() ?? 'monthly'}</Text></Text>
        <View style={styles.metaRow}>
          {listing.bedrooms !== undefined ? <Text style={styles.meta}>{listing.bedrooms} bed</Text> : null}
          {listing.bathrooms !== undefined ? <Text style={styles.meta}>{listing.bathrooms} bath</Text> : null}
          {listing.sqft ? <Text style={styles.meta}>{Number(listing.sqft).toLocaleString()} sqft</Text> : null}
        </View>
        {amenities.length ? <Text numberOfLines={1} style={styles.amenities}>{amenities.join('  ·  ')}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', backgroundColor: theme.colors.surface, borderRadius: theme.radius.medium, borderWidth: 1, borderColor: theme.colors.border, marginBottom: theme.spacing.md },
  pressed: { opacity: 0.88 },
  image: { width: '100%', height: 190, backgroundColor: theme.colors.surfaceMuted },
  imageEmpty: { alignItems: 'center', justifyContent: 'center' },
  imageEmptyText: { color: theme.colors.textSubtle, fontSize: 13, fontWeight: '600' },
  body: { padding: theme.spacing.lg },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: theme.colors.text, fontSize: 17, fontWeight: '700' },
  verified: { color: theme.colors.green, fontSize: 11, fontWeight: '700' },
  location: { marginTop: 4, color: theme.colors.textMuted, fontSize: 13 },
  price: { marginTop: 13, color: theme.colors.text, fontSize: 19, fontWeight: '800' },
  period: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '500' },
  metaRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  meta: { color: theme.colors.text, fontSize: 12, backgroundColor: theme.colors.surfaceMuted, borderRadius: theme.radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  amenities: { color: theme.colors.textSubtle, fontSize: 12, marginTop: 9 },
});

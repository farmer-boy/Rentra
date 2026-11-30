import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Role } from '../types';
import { ScreenHeading } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { rentraTheme as theme } from '../theme';
import { useAuthStore } from '../store/authStore';

const tenant = [
  { title: 'Profile and settings', screen: 'Account', icon: '◉' },
  { title: 'Post a property', screen: 'PropertyEditor', icon: '+' },
  { title: 'Browse homes', screen: 'BrowseListings', icon: '⌕' },
  { title: 'Compare and area tools', screen: 'DiscoveryTools', icon: '⚖' },
  { title: 'Saved homes', resource: 'favorites', icon: '♡' },
  { title: 'Saved searches', resource: 'savedSearches', icon: '⌖' },
  { title: 'Bookings', resource: 'bookings', icon: '▦' },
  { title: 'Viewings', screen: 'Viewings', icon: '◷' },
  { title: 'Availability', screen: 'Availability', icon: '▦' },
  { title: 'Agreements', screen: 'Agreements', icon: '▤' },
  { title: 'Payments', resource: 'payments', icon: '₨' },
  { title: 'Maintenance', screen: 'Maintenance', icon: '⚙' },
  { title: 'Messages', screen: 'Messages', icon: '☏' },
  { title: 'Notifications', screen: 'Notifications', icon: '♧' },
  { title: 'Reviews and trust', screen: 'Reviews', icon: '☆' },
  { title: 'Disputes', screen: 'Disputes', icon: '!' },
  { title: 'Support', screen: 'Support', icon: '?' },
  { title: 'Rentra AI tools', screen: 'RentraTools', icon: '✧' },
];
const landlord = [
  { title: 'Profile and settings', screen: 'Account', icon: '◉' },
  { title: 'Add a property', screen: 'PropertyEditor', icon: '+' },
  { title: 'My properties', screen: 'LandlordProperties', icon: '⌂' },
  { title: 'Compare and rent tools', screen: 'DiscoveryTools', icon: '⚖' },
  { title: 'Rental requests', screen: 'LandlordRequests', icon: '▤' },
  { title: 'Bookings', resource: 'bookings', icon: '▦' },
  { title: 'Viewings', screen: 'Viewings', icon: '◷' },
  { title: 'Agreements', screen: 'Agreements', icon: '▤' },
  { title: 'Income report', resource: 'income', icon: '₨' },
  { title: 'My tenants', resource: 'tenants', icon: '♙' },
  { title: 'Rentra Boost', resource: 'boostCatalog', icon: '⚡' },
  { title: 'Maintenance', screen: 'Maintenance', icon: '⚙' },
  { title: 'Verification', resource: 'verification', icon: '✓' },
  { title: 'Messages', screen: 'Messages', icon: '☏' },
  { title: 'Notifications', screen: 'Notifications', icon: '♧' },
  { title: 'Reviews and trust', screen: 'Reviews', icon: '☆' },
  { title: 'Disputes', screen: 'Disputes', icon: '!' },
  { title: 'Support', screen: 'Support', icon: '?' },
  { title: 'Rentra AI tools', screen: 'RentraTools', icon: '✧' },
];
const admin = [
  { title: 'Profile and settings', screen: 'Account', icon: '◉' },
  { title: 'Verification queue', screen: 'AdminVerification', icon: '✓' },
  { title: 'Users', screen: 'AdminUsers', icon: '♙' },
  { title: 'Listings', resource: 'adminListings', icon: '⌂' },
  { title: 'Properties', resource: 'adminProperties', icon: '⌂' },
  { title: 'Rental requests', resource: 'adminRequests', icon: '▤' },
  { title: 'Bookings', resource: 'adminBookings', icon: '▦' },
  { title: 'Agreements', resource: 'adminAgreements', icon: '▤' },
  { title: 'Payments', resource: 'adminPayments', icon: '₨' },
  { title: 'Reviews', resource: 'adminReviews', icon: '☆' },
  { title: 'Reports', screen: 'AdminReports', icon: '⚑' },
  { title: 'Disputes', resource: 'adminDisputes', icon: '!' },
  { title: 'Support queue', screen: 'AdminSupport', icon: '?' },
  { title: 'Notifications', resource: 'adminNotifications', icon: '♧' },
  { title: 'Audit log', resource: 'adminAudit', icon: '⌁' },
  { title: 'Rentra AI tools', screen: 'RentraTools', icon: '✧' },
];

export function WorkspaceMenuScreen({ navigation, route }: any) {
  const user = useAuthStore((state) => state.user);
  const setActiveWorkspace = useAuthStore((state) => state.setActiveWorkspace);
  const role = (route.params?.role ?? 'TENANT') as Role;
  const items = role === 'ADMIN' ? admin : role === 'LANDLORD' ? landlord : tenant;
  const eyebrow = role === 'ADMIN' ? 'ADMIN WORKSPACE' : role === 'LANDLORD' ? 'LANDLORD WORKSPACE' : 'TENANT WORKSPACE';
  return <View style={styles.frame}>
    <ScrollView contentContainerStyle={styles.content}>
      <ScreenHeading eyebrow={eyebrow} title="All services" subtitle="Open the Rentra tools available in your workspace." />
      {user?.roles?.includes('TENANT') && user.roles.includes('LANDLORD') ? <View style={styles.switchCard}><Text style={styles.switchTitle}>Switch workspace</Text><View style={styles.switchRow}>{(['TENANT', 'LANDLORD'] as const).map((workspace) => <Pressable key={workspace} accessibilityRole="button" onPress={() => setActiveWorkspace(workspace)} style={styles.switchButton}><Text style={styles.switchLabel}>{workspace === 'TENANT' ? 'Tenant' : 'Landlord'}</Text></Pressable>)}</View></View> : null}
      <View style={styles.grid}>{items.map((item) => <Pressable key={item.title} accessibilityRole="button" onPress={() => item.screen ? navigation.navigate(item.screen) : navigation.navigate('WorkspaceResource', { resource: item.resource })} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <Text style={styles.icon}>{item.icon}</Text><Text style={styles.title}>{item.title}</Text><Text style={styles.arrow}>›</Text>
      </Pressable>)}</View>
    </ScrollView>
    <WorkspaceTabBar role={role} active="account" navigation={navigation} />
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 16, paddingBottom: 26 }, switchCard: { marginBottom: 12, padding: 13, borderRadius: 13, backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1 }, switchTitle: { color: theme.colors.text, fontSize: 12, fontWeight: '800', marginBottom: 9 }, switchRow: { flexDirection: 'row', gap: 8 }, switchButton: { flex: 1, minHeight: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceMuted }, switchLabel: { color: theme.colors.primary, fontSize: 13, fontWeight: '700' }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, card: { width: '48%', minHeight: 106, padding: 14, backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 14, justifyContent: 'space-between' }, pressed: { opacity: 0.76 }, icon: { color: theme.colors.green, fontSize: 21, fontWeight: '800' }, title: { color: theme.colors.text, fontSize: 13, fontWeight: '700', paddingRight: 10 }, arrow: { color: theme.colors.textMuted, position: 'absolute', right: 12, bottom: 11, fontSize: 21 } });

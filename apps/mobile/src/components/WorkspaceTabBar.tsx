import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Role } from '../types';
import { rentraTheme as theme } from '../theme';

type TabKey = 'home' | 'browse' | 'requests' | 'verify' | 'users' | 'account';
type TabItem = { key: TabKey; label: string; icon: string; screen: string };

const tabsFor: Record<Role, TabItem[]> = {
  TENANT: [
    { key: 'home', label: 'Home', icon: '⌂', screen: 'TenantHome' },
    { key: 'browse', label: 'Search', icon: '⌕', screen: 'BrowseListings' },
    { key: 'requests', label: 'Requests', icon: '▤', screen: 'TenantRequests' },
    { key: 'account', label: 'More', icon: '☰', screen: 'WorkspaceMenu' },
  ],
  LANDLORD: [
    { key: 'home', label: 'Home', icon: '⌂', screen: 'LandlordHome' },
    { key: 'browse', label: 'Search', icon: '⌕', screen: 'BrowseListings' },
    { key: 'requests', label: 'Requests', icon: '▤', screen: 'LandlordRequests' },
    { key: 'account', label: 'More', icon: '☰', screen: 'WorkspaceMenu' },
  ],
  ADMIN: [
    { key: 'home', label: 'Overview', icon: '⌂', screen: 'AdminHome' },
    { key: 'verify', label: 'Verify', icon: '✓', screen: 'AdminVerification' },
    { key: 'users', label: 'Users', icon: '♙', screen: 'AdminUsers' },
    { key: 'account', label: 'More', icon: '☰', screen: 'WorkspaceMenu' },
  ],
};

export function WorkspaceTabBar({
  role,
  active,
  navigation,
}: {
  role: Role;
  active: TabKey;
  navigation: { navigate: (screen: string, params?: Record<string, unknown>) => void };
}) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {tabsFor[role].map((tab) => {
        const selected = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            onPress={() => navigation.navigate(tab.screen, tab.key === 'account' ? { role } : undefined)}
            style={styles.item}
          >
            <Text style={[styles.icon, selected && styles.selectedText]}>{tab.icon}</Text>
            <Text style={[styles.label, selected && styles.selectedText]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingTop: 8, paddingBottom: 10, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: theme.colors.border, backgroundColor: theme.colors.surface },
  item: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  icon: { fontSize: 19, color: theme.colors.textSubtle, fontWeight: '700' },
  label: { color: theme.colors.textSubtle, fontSize: 10, fontWeight: '600' },
  selectedText: { color: theme.colors.primary, fontWeight: '800' },
});

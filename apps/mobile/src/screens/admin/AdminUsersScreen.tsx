import React from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { Notice, ScreenHeading } from '../../components/MobileKit';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';
import { rentraTheme as theme } from '../../theme';

interface AdminUser { id: string; fullName: string; email: string; roles: string[]; trustScore: number; isSuspended: boolean; emailVerifiedAt?: string | null }
interface PageResult { data: AdminUser[]; pagination?: { total: number; page: number; totalPages: number } }

export function AdminUsersScreen({ navigation }: any) {
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const query = useQuery({ queryKey: ['admin-users', search], queryFn: async () => (await api.get<PageResult>('/admin/users', { params: { page: 1, limit: 30, search: search || undefined } })).data });
  return (
    <View style={styles.frame}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />} keyboardShouldPersistTaps="handled">
        <ScreenHeading eyebrow="ADMIN WORKSPACE" title="Users" subtitle="Search Rentra accounts and inspect their current status." />
        <View style={styles.searchRow}><TextInput accessibilityLabel="Search users" value={searchInput} onChangeText={setSearchInput} onSubmitEditing={() => setSearch(searchInput.trim())} placeholder="Name, email, phone or ID" placeholderTextColor={theme.colors.textSubtle} style={styles.input} returnKeyType="search" /><Text onPress={() => setSearch(searchInput.trim())} style={styles.search}>Search</Text></View>
        {query.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading accounts…</Text></View> : null}
        {query.isError ? <Notice title="Users could not be loaded" message="Check your admin access and retry." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
        {!query.isLoading && !query.isError && !query.data?.data?.length ? <Notice title="No users found" message="Try a different search term." /> : null}
        {query.data?.data?.map((user) => <View key={user.id} style={styles.card}>
          <View style={styles.row}><Text numberOfLines={1} style={styles.name}>{user.fullName}</Text><Text style={[styles.status, user.isSuspended ? styles.suspended : styles.active]}>{user.isSuspended ? 'SUSPENDED' : 'ACTIVE'}</Text></View>
          <Text style={styles.muted}>{user.email}</Text>
          <Text style={styles.meta}>{user.roles?.join(', ') ?? 'User'} · Trust {user.trustScore}/100 · {user.emailVerifiedAt ? 'Email verified' : 'Email pending'}</Text>
        </View>)}
      </ScrollView>
      <WorkspaceTabBar role="ADMIN" active="users" navigation={navigation} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: 16, paddingBottom: 25 },
  searchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface, borderRadius: 10, paddingHorizontal: 10 },
  input: { flex: 1, minHeight: 46, color: theme.colors.text, fontSize: 13 },
  search: { padding: 10, color: theme.colors.primary, fontWeight: '800', fontSize: 13 },
  loading: { alignItems: 'center', gap: 8, padding: 22 },
  muted: { color: theme.colors.textMuted, fontSize: 12, marginTop: 4 },
  card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 14, marginBottom: 9 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: theme.colors.text, fontSize: 15, fontWeight: '700' },
  status: { fontSize: 9, fontWeight: '800' },
  active: { color: theme.colors.green },
  suspended: { color: theme.colors.danger },
  meta: { color: theme.colors.textSubtle, fontSize: 11, marginTop: 8 },
});

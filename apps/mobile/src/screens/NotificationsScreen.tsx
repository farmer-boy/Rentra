import React from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActionButton, Notice, ScreenHeading } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { useAuthStore } from '../store/authStore';
import { rentraTheme as theme } from '../theme';
import type { Role } from '../types';

type Notification = { id: string; title: string; message: string; type: string; isRead: boolean; createdAt: string; data?: any };
const list = (value: any): Notification[] => Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];

export function NotificationsScreen({ navigation }: any) {
  const user = useAuthStore((state) => state.user);
  const role = (useAuthStore((state) => state.activeWorkspace) ?? user?.role ?? 'TENANT') as Role;
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['mobile-notifications'], queryFn: async () => list((await api.get('/notifications')).data) });
  const update = useMutation({ mutationFn: async ({ id, all }: { id?: string; all?: boolean }) => all ? api.patch('/notifications/read-all') : api.patch(`/notifications/${encodeURIComponent(id!)}/read`), onSuccess: () => client.invalidateQueries({ queryKey: ['mobile-notifications'] }) });
  const clear = useMutation({ mutationFn: () => api.delete('/notifications'), onSuccess: () => client.invalidateQueries({ queryKey: ['mobile-notifications'] }) });
  const unread = query.data?.filter((item) => !item.isRead).length ?? 0;
  return <View style={styles.frame}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />}>
      <ScreenHeading eyebrow="YOUR RENTRA UPDATES" title="Notifications" subtitle={unread ? `${unread} unread update${unread === 1 ? '' : 's'}` : 'You are all caught up.'} />
      {unread ? <ActionButton title="Mark all as read" variant="secondary" disabled={update.isPending} onPress={() => update.mutate({ all: true })} style={styles.topAction} /> : null}
      {query.data?.length ? <ActionButton title="Clear notifications" variant="quiet" disabled={clear.isPending} onPress={() => Alert.alert('Clear all notifications?', 'This removes them from your notification list.', [{ text: 'Keep', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: () => clear.mutate() }])} style={styles.clear} /> : null}
      {query.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading updates…</Text></View> : null}
      {query.isError ? <Notice title="Notifications could not be loaded" message="Check your connection and retry." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      {!query.isLoading && !query.isError && !query.data?.length ? <Notice title="No notifications yet" message="Rentra updates will appear here." /> : null}
      {query.data?.map((item) => <Pressable key={item.id} onPress={() => { if (!item.isRead) update.mutate({ id: item.id }); const route = item.data?.href?.split('/').filter(Boolean).at(-1); if (route === 'viewings') navigation.navigate('Viewings'); else if (route === 'messages') navigation.navigate('Messages'); }} style={[styles.card, !item.isRead && styles.unreadCard]}><View style={styles.header}><Text style={styles.title}>{item.title}</Text>{!item.isRead ? <View style={styles.dot} /> : null}</View><Text style={styles.body}>{item.message}</Text><Text style={styles.meta}>{item.type?.replaceAll('_', ' ')} · {new Date(item.createdAt).toLocaleString()}</Text></Pressable>)}
      {update.isError || clear.isError ? <Notice title="Notification change was not saved" message="Refresh the list and try again." tone="error" /> : null}
    </ScrollView>
    <WorkspaceTabBar role={role} active="account" navigation={navigation} />
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, scroll: { flex: 1 }, content: { padding: 16, paddingBottom: 24 }, topAction: { marginBottom: 8 }, clear: { alignSelf: 'flex-end' }, loading: { alignItems: 'center', padding: 22 }, muted: { color: theme.colors.textMuted, fontSize: 12, marginTop: 8 }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 13, marginBottom: 8 }, unreadCard: { borderColor: theme.colors.green }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, title: { color: theme.colors.text, fontSize: 14, fontWeight: '800', flex: 1 }, dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.green }, body: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 5 }, meta: { color: theme.colors.textSubtle, fontSize: 10, marginTop: 8 } });

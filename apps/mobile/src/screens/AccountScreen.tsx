import React from 'react';
import { Alert, ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authAPI } from '../api/auth';
import { ActionButton, Notice, ScreenFrame, ScreenHeading, SurfaceCard } from '../components/MobileKit';
import { WorkspaceTabBar } from '../components/WorkspaceTabBar';
import { useAuthStore } from '../store/authStore';
import { rentraTheme as theme } from '../theme';
import type { Role } from '../types';

export function AccountScreen({ navigation }: any) {
  const client = useQueryClient();
  const cachedUser = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const query = useQuery({ queryKey: ['current-account'], queryFn: authAPI.getMe });
  const user = query.data ?? cachedUser;
  const [editing, setEditing] = React.useState(false);
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [bio, setBio] = React.useState('');
  const saveProfile = useMutation({
    mutationFn: async () => (await (await import('../api/client')).api.patch('/users/me', { fullName: fullName.trim(), phone: phone.trim(), bio: bio.trim() })).data,
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['current-account'] }); setEditing(false); },
  });
  const role = (user?.roles?.includes('ADMIN') ? 'ADMIN' : user?.role ?? 'TENANT') as Role;

  return (
    <ScreenFrame footer={<WorkspaceTabBar role={role} active="account" navigation={navigation} />}>
      <ScreenHeading eyebrow="YOUR ACCOUNT" title="Profile" subtitle="Your Rentra account is shared across the roles enabled for you." />
      {query.isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /><Text style={styles.muted}>Loading profile…</Text></View> : null}
      {query.isError ? <Notice title="Latest account details could not be loaded" message="Showing the saved account summary. Check your connection to refresh." tone="error" action={{ title: 'Retry', onPress: () => void query.refetch() }} /> : null}
      <SurfaceCard>
        <Text style={styles.name}>{user?.fullName ?? 'Rentra user'}</Text>
        <Text style={styles.value}>{user?.email}</Text>
        <Text style={styles.value}>{user?.phone}</Text>
        <View style={styles.divider} />
        <View style={styles.row}><Text style={styles.muted}>Roles</Text><Text style={styles.value}>{user?.roles?.join(', ') ?? user?.role ?? 'TENANT'}</Text></View>
        <View style={styles.row}><Text style={styles.muted}>Trust score</Text><Text style={styles.value}>{user?.trustScore ?? 0}/100</Text></View>
        <View style={styles.row}><Text style={styles.muted}>Email status</Text><Text style={styles.value}>{(user as any)?.emailVerified ? 'Verified' : 'Not verified'}</Text></View>
        <View style={styles.row}><Text style={styles.muted}>Phone status</Text><Text style={styles.value}>{(user as any)?.phoneVerified ? 'Verified' : 'Not verified'}</Text></View>
        {editing ? <>
          <View style={styles.divider} />
          <Text style={styles.label}>Edit profile</Text>
          <TextInput accessibilityLabel="Full name" value={fullName} onChangeText={setFullName} placeholder="Full name" placeholderTextColor={theme.colors.textSubtle} style={styles.input} />
          <TextInput accessibilityLabel="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Phone number" placeholderTextColor={theme.colors.textSubtle} style={styles.input} />
          <TextInput accessibilityLabel="Profile bio" value={bio} onChangeText={setBio} maxLength={1000} multiline placeholder="A short introduction (optional)" placeholderTextColor={theme.colors.textSubtle} style={[styles.input, styles.bio]} />
          {saveProfile.isError ? <Notice title="Profile was not saved" message={(saveProfile.error as any)?.response?.data?.message ?? 'Check your details and retry.'} tone="error" /> : null}
          <ActionButton title="Save profile" loading={saveProfile.isPending} disabled={!fullName.trim() || !phone.trim()} onPress={() => saveProfile.mutate()} />
        </> : <ActionButton title="Edit profile" variant="secondary" onPress={() => { setFullName(user?.fullName ?? ''); setPhone(user?.phone ?? ''); setBio((user as any)?.bio ?? ''); setEditing(true); }} style={styles.edit} />}
      </SurfaceCard>
      <ActionButton title="All services  ›" variant="secondary" onPress={() => navigation.navigate('WorkspaceMenu', { role })} style={styles.edit} />
      <ActionButton title="Sign out" variant="secondary" onPress={() => Alert.alert('Sign out?', 'You can sign in again at any time.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void logout() }])} />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: 8, padding: 12 },
  muted: { color: theme.colors.textMuted, fontSize: 13 },
  name: { color: theme.colors.text, fontSize: 21, fontWeight: '800', marginBottom: 5 },
  value: { color: theme.colors.text, fontSize: 13, fontWeight: '600', marginTop: 5 },
  divider: { height: 1, backgroundColor: theme.colors.border, marginVertical: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  label: { color: theme.colors.text, fontSize: 14, fontWeight: '700', marginBottom: 10 },
  input: { color: theme.colors.text, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10, minHeight: 45, paddingHorizontal: 11, marginBottom: 9 },
  bio: { minHeight: 82, textAlignVertical: 'top', paddingTop: 11 },
  edit: { marginBottom: 10 },
});

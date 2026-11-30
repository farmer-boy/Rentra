import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActionButton, Notice, ScreenFrame, ScreenHeading, SurfaceCard } from '../components/MobileKit';
import { rentraTheme as theme } from '../theme';

export function PublicContactScreen({ navigation }: any) {
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [message, setMessage] = React.useState('');
  const contact = useMutation({
    mutationFn: async () => api.post('/contact/message', { name: name.trim(), email: email.trim(), phone: phone.trim(), message: message.trim() }),
    onSuccess: () => { setName(''); setEmail(''); setPhone(''); setMessage(''); },
  });
  return <ScreenFrame>
    <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.back}><Text style={styles.backText}>‹  Back</Text></Pressable>
    <ScreenHeading eyebrow="RENTRA SUPPORT" title="Get in touch" subtitle="Send a message to the Rentra support inbox. We’ll get back to you when the team is available." />
    {contact.isSuccess ? <Notice title="Message sent" message="Your message reached the Rentra support inbox." tone="success" /> : null}
    {contact.isError ? <Notice title="Message could not be sent" message={(contact.error as any)?.response?.data?.message ?? 'Check your connection and try again.'} tone="error" action={{ title: 'Retry', onPress: () => contact.mutate() }} /> : null}
    <SurfaceCard>
      <Text style={styles.title}>Send us a message</Text>
      <Text style={styles.label}>Full name</Text><TextInput accessibilityLabel="Full name" value={name} onChangeText={setName} maxLength={120} autoComplete="name" placeholder="Your name" placeholderTextColor={theme.colors.textSubtle} style={styles.input} />
      <Text style={styles.label}>Email</Text><TextInput accessibilityLabel="Email" value={email} onChangeText={setEmail} maxLength={254} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@example.com" placeholderTextColor={theme.colors.textSubtle} style={styles.input} />
      <Text style={styles.label}>Phone (optional)</Text><TextInput accessibilityLabel="Phone (optional)" value={phone} onChangeText={setPhone} maxLength={40} keyboardType="phone-pad" placeholder="Phone number" placeholderTextColor={theme.colors.textSubtle} style={styles.input} />
      <Text style={styles.label}>Message</Text><TextInput accessibilityLabel="Message" value={message} onChangeText={setMessage} maxLength={5000} multiline placeholder="How can we help?" placeholderTextColor={theme.colors.textSubtle} style={[styles.input, styles.message]} />
      <Text style={styles.counter}>{message.length}/5000</Text>
      {contact.isPending ? <ActivityIndicator color={theme.colors.primary} /> : null}
      <ActionButton title="Send message" loading={contact.isPending} disabled={!name.trim() || !email.trim() || !message.trim()} onPress={() => contact.mutate()} />
    </SurfaceCard>
    <Text style={styles.note}>A public support email, phone number, and office address are not configured in the app.</Text>
  </ScreenFrame>;
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', minHeight: 42, justifyContent: 'center', marginBottom: 8 },
  backText: { color: theme.colors.primary, fontWeight: '800', fontSize: 14 },
  title: { color: theme.colors.text, fontSize: 17, fontWeight: '800', marginBottom: 14 },
  label: { color: theme.colors.text, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: { borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.background, color: theme.colors.text, borderRadius: 10, paddingHorizontal: 12, minHeight: 46, marginBottom: 14 },
  message: { minHeight: 130, textAlignVertical: 'top', paddingTop: 12 },
  counter: { color: theme.colors.textSubtle, fontSize: 10, textAlign: 'right', marginTop: -10, marginBottom: 12 },
  note: { color: theme.colors.textSubtle, fontSize: 11, lineHeight: 16, marginTop: 6 },
});

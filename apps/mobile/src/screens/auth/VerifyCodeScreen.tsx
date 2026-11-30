import React from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { authAPI } from '../../api/auth';
import { ActionButton, ScreenHeading } from '../../components/MobileKit';
import { useAuthStore } from '../../store/authStore';
import { rentraTheme as theme } from '../../theme';

export function VerifyCodeScreen({ route }: any) {
  const { email, mode } = route.params as { email: string; mode: 'login' | 'register' };
  const [code, setCode] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const login = useAuthStore((state) => state.login);

  const verify = async () => {
    if (!/^\d{6}$/.test(code)) {
      Alert.alert('Enter the 6-digit code', 'Use the code sent to your email address.');
      return;
    }
    setLoading(true);
    try {
      const result = mode === 'register'
        ? await authAPI.verifyRegistration(email, code)
        : await authAPI.verifyLoginCode(email, code);
      await login(result.user, result.accessToken, result.refreshToken);
    } catch (error: any) {
      Alert.alert('Code not accepted', error.response?.data?.message ?? 'Check the code and try again.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      const result = await authAPI.resendRegistrationCode(email);
      Alert.alert('New code sent', result.message);
    } catch (error: any) {
      Alert.alert('Could not send a new code', error.response?.data?.message ?? 'Please try again later.');
    } finally {
      setResending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.content}>
        <Text style={styles.brand}>RENTRA</Text>
        <ScreenHeading title={mode === 'register' ? 'Verify your email' : 'Confirm it’s you'} subtitle={`Enter the 6-digit code sent to ${email}.`} />
        <Text style={styles.label}>Verification code</Text>
        <TextInput accessibilityLabel="Six digit verification code" autoComplete="one-time-code" keyboardType="number-pad" maxLength={6} value={code} onChangeText={(value) => setCode(value.replace(/\D/g, ''))} style={styles.input} placeholder="000000" placeholderTextColor={theme.colors.textSubtle} />
        <ActionButton title={mode === 'register' ? 'Verify and create account' : 'Verify and sign in'} loading={loading} onPress={() => void verify()} style={styles.submit} />
        {mode === 'register' ? <ActionButton title="Resend code" variant="quiet" loading={resending} onPress={() => void resend()} style={styles.resend} /> : <Text style={styles.note}>If the code expired, return to sign-in and request a new one.</Text>}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center' },
  content: { padding: 24 },
  brand: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 3, marginBottom: 8 },
  label: { color: theme.colors.textMuted, fontSize: 13, fontWeight: '600', marginBottom: 7 },
  input: { height: 58, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface, paddingHorizontal: 18, color: theme.colors.text, fontSize: 24, fontWeight: '700', letterSpacing: 8 },
  submit: { marginTop: 18 },
  resend: { marginTop: 8 },
  note: { marginTop: 16, color: theme.colors.textMuted, fontSize: 13, lineHeight: 19 },
});

import React from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { authAPI } from '../../api/auth';
import { ActionButton, ScreenHeading } from '../../components/MobileKit';
import { rentraTheme as theme } from '../../theme';

export function PasswordRecoveryScreen({ route, navigation }: any) {
  const tokenFromLink = route.params?.token ?? '';
  const [email, setEmail] = React.useState('');
  const [token, setToken] = React.useState(tokenFromLink);
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const isReset = Boolean(tokenFromLink || token);

  const submit = async () => {
    setLoading(true);
    try {
      if (isReset) {
        if (password.length < 8) throw new Error('Password must contain at least 8 characters.');
        await authAPI.resetPassword(token.trim(), password);
        Alert.alert('Password updated', 'You can now sign in with your new password.', [{ text: 'Continue', onPress: () => navigation.navigate('Login') }]);
      } else {
        const result = await authAPI.requestPasswordReset(email.trim());
        Alert.alert('Check your email', result.message);
      }
    } catch (error: any) {
      Alert.alert('Could not continue', error.response?.data?.message ?? error.message ?? 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.content}>
        <ScreenHeading title={isReset ? 'Choose a new password' : 'Reset your password'} subtitle={isReset ? 'Choose a strong password with at least 8 characters.' : 'We’ll send a password reset link if an account matches this email.'} />
        {isReset ? <>
          {!tokenFromLink ? <TextInput accessibilityLabel="Reset token" value={token} onChangeText={setToken} placeholder="Reset token" autoCapitalize="none" style={styles.input} /> : null}
          <TextInput accessibilityLabel="New password" value={password} onChangeText={setPassword} placeholder="New password" secureTextEntry style={styles.input} />
        </> : <TextInput accessibilityLabel="Email address" value={email} onChangeText={setEmail} placeholder="Email address" keyboardType="email-address" autoCapitalize="none" style={styles.input} />}
        <ActionButton title={isReset ? 'Update password' : 'Send reset link'} loading={loading} onPress={() => void submit()} style={styles.submit} />
        <ActionButton title="Back to sign in" variant="quiet" onPress={() => navigation.navigate('Login')} style={styles.back} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center' },
  content: { padding: 24 },
  input: { minHeight: 50, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface, paddingHorizontal: 13, marginTop: 12, color: theme.colors.text },
  submit: { marginTop: 18 },
  back: { marginTop: 8 },
});

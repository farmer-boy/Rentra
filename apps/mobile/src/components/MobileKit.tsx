import React, { PropsWithChildren, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { rentraTheme as theme } from '../theme';

export function ScreenFrame({
  children,
  scroll = true,
  contentStyle,
  footer,
}: PropsWithChildren<{ scroll?: boolean; contentStyle?: ViewStyle; footer?: ReactNode }>) {
  if (!scroll) return <View style={[styles.frame, contentStyle]}>{children}{footer}</View>;
  return (
    <View style={styles.frame}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

export function ScreenHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.heading}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text style={styles.headingTitle}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function SurfaceCard({
  children,
  style,
}: PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ActionButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'quiet';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'quiet' && styles.buttonQuiet,
        (pressed || disabled) && styles.buttonDim,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#fff' : theme.colors.primary} />
      ) : (
        <Text style={[styles.buttonText, variant !== 'primary' && styles.secondaryButtonText]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Notice({
  title,
  message,
  tone = 'muted',
  action,
}: {
  title: string;
  message: string;
  tone?: 'muted' | 'error' | 'success';
  action?: { title: string; onPress: () => void };
}) {
  return (
    <View style={[styles.notice, tone === 'error' && styles.noticeError, tone === 'success' && styles.noticeSuccess]}>
      <Text style={styles.noticeTitle}>{title}</Text>
      <Text style={styles.noticeText}>{message}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.noticeAction}>
          <Text style={styles.noticeActionText}>{action.title}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flex: 1 },
  content: { padding: theme.spacing.lg, paddingBottom: 40 },
  heading: { marginTop: 8, marginBottom: 18 },
  eyebrow: { color: theme.colors.textMuted, fontSize: 11, letterSpacing: 2, fontWeight: '700', marginBottom: 7 },
  headingTitle: { color: theme.colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: theme.colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 6 },
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.medium, padding: theme.spacing.lg, marginBottom: theme.spacing.md },
  button: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 12, borderRadius: theme.radius.small, alignItems: 'center', justifyContent: 'center' },
  buttonPrimary: { backgroundColor: theme.colors.primary },
  buttonSecondary: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.borderStrong },
  buttonQuiet: { backgroundColor: 'transparent' },
  buttonDim: { opacity: 0.72 },
  buttonText: { color: theme.colors.white, fontSize: 15, fontWeight: '700' },
  secondaryButtonText: { color: theme.colors.text },
  notice: { padding: 16, borderRadius: theme.radius.medium, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  noticeError: { borderColor: '#E7B8B8', backgroundColor: theme.colors.dangerSoft },
  noticeSuccess: { borderColor: '#A7DDB9', backgroundColor: theme.colors.greenSoft },
  noticeTitle: { color: theme.colors.text, fontSize: 15, fontWeight: '700' },
  noticeText: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 5 },
  noticeAction: { alignSelf: 'flex-start', paddingTop: 12, minHeight: 42, justifyContent: 'center' },
  noticeActionText: { color: theme.colors.primary, fontSize: 14, fontWeight: '700' },
});

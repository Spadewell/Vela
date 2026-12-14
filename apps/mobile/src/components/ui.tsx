// Small building blocks shared by every screen, so the app looks consistent.
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const theme = useTheme();
  const body = <View style={styles.screenBody}>{children}</View>;
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.background }}>
      {scroll ? <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>{body}</ScrollView> : body}
    </SafeAreaView>
  );
}

export function Heading({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <View style={{ gap: Spacing.one, marginBottom: Spacing.three }}>
      <ThemedText style={styles.heading}>{children}</ThemedText>
      {sub ? <ThemedText themeColor="textSecondary">{sub}</ThemedText> : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <ThemedText style={styles.sectionTitle}>{children}</ThemedText>;
}

export function Card({
  children,
  onPress,
  selected,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  selected?: boolean;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  const cardStyle = [
    styles.card,
    { backgroundColor: theme.backgroundElement, borderColor: selected ? theme.accent : theme.border },
    style,
  ];
  if (!onPress) return <View style={cardStyle}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [...cardStyle, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

export function Button({
  title,
  variant = 'primary',
  loading,
  disabled,
  ...rest
}: PressableProps & { title: string; variant?: 'primary' | 'secondary' | 'danger'; loading?: boolean }) {
  const theme = useTheme();
  const bg = variant === 'primary' ? theme.accent : 'transparent';
  const fg = variant === 'primary' ? theme.accentText : variant === 'danger' ? theme.danger : theme.text;
  const border = variant === 'primary' ? theme.accent : variant === 'danger' ? theme.danger : theme.border;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
      {...rest}>
      {loading ? <ActivityIndicator color={fg} /> : <ThemedText style={{ color: fg, fontWeight: 600 }}>{title}</ThemedText>}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.accent : theme.backgroundElement,
          borderColor: selected ? theme.accent : theme.border,
        },
      ]}>
      <ThemedText type="small" style={{ color: selected ? theme.accentText : theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const theme = useTheme();
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: Spacing.one }}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <TextInput
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }, style]}
        {...rest}
      />
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Loading() {
  const theme = useTheme();
  return <ActivityIndicator style={{ marginTop: Spacing.five }} color={theme.accent} />;
}

export function ErrorText({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return children ? <ThemedText style={{ color: theme.danger }}>{children}</ThemedText> : null;
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <ThemedText themeColor="textSecondary" style={{ textAlign: 'center', marginTop: Spacing.four }}>
      {children}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  screenBody: { padding: Spacing.three, gap: Spacing.three },
  heading: { fontSize: 30, lineHeight: 36, fontWeight: 600, letterSpacing: -0.5 },
  sectionTitle: { fontSize: 18, fontWeight: 600, marginTop: Spacing.two },
  card: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, gap: Spacing.one },
  button: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: { borderRadius: 999, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 14 },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
});

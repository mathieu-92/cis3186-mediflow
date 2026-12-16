import { useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { colors } from './medi-flow-theme';

export function MediFlowShell({ children }: PropsWithChildren) {
  return (
    <SafeAreaView edges={['top']} style={styles.shell}>
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

export function PageScroll({ children }: PropsWithChildren) {
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.pageContent}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  trailing,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingText}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      {trailing}
    </View>
  );
}

export function SectionTitle({ children }: PropsWithChildren) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function Surface({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.surface, style]}>{children}</View>;
}

export function AnimatedButton({
  title,
  children,
  onPress,
  disabled = false,
  variant = 'primary',
  containerStyle,
  style,
  textStyle,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityState,
}: PropsWithChildren<{
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'plain';
  containerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
}>) {
  const [scale] = useState(() => new Animated.Value(1));

  const animateScale = (toValue: number) => {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      stiffness: 340,
      damping: 22,
      mass: 0.6,
    }).start();
  };

  const handlePressIn = () => {
    animateScale(0.96);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch((error: unknown) => {
      console.warn('Haptic feedback unavailable:', error);
    });
  };

  return (
    <Animated.View style={[styles.animatedButton, containerStyle, { transform: [{ scale }] }]}>
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
        disabled={disabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={() => animateScale(1)}
        style={[
          styles.button,
          variant === 'primary' && styles.primaryButton,
          variant === 'secondary' && styles.secondaryButton,
          variant === 'danger' && styles.dangerButton,
          variant === 'plain' && styles.plainButton,
          disabled && styles.disabledButton,
          style,
        ]}
      >
        {children ?? (
          <Text
            style={[
              styles.buttonText,
              variant !== 'primary' && styles.secondaryButtonText,
              variant === 'danger' && styles.dangerButtonText,
              disabled && styles.disabledButtonText,
              textStyle,
            ]}
          >
            {title}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

export const uiStyles = StyleSheet.create({
  label: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  body: { color: colors.text, fontSize: 16, lineHeight: 23 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wrapRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  fieldLabel: { color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 8 },
});

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1 },
  page: { flex: 1 },
  pageContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 160,
    gap: 18,
  },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  headingText: { flex: 1, gap: 3 },
  eyebrow: { color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1.15, textTransform: 'uppercase' },
  title: { color: colors.text, fontSize: 26, fontWeight: '600', letterSpacing: -0.55 },
  description: { color: colors.muted, fontSize: 14, lineHeight: 19, marginTop: 1 },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  surface: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    gap: 14,
    shadowColor: '#15322F',
    shadowOpacity: 0.045,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  animatedButton: { alignSelf: 'stretch' },
  button: {
    minHeight: 52,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 18,
  },
  primaryButton: { backgroundColor: colors.primary },
  secondaryButton: { backgroundColor: colors.primaryTint },
  dangerButton: { backgroundColor: colors.dangerTint, borderWidth: 1, borderColor: '#FFD6D6' },
  plainButton: { backgroundColor: 'transparent', paddingHorizontal: 8 },
  buttonText: { color: colors.surface, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  secondaryButtonText: { color: colors.primaryDark },
  dangerButtonText: { color: colors.danger },
  disabledButton: { backgroundColor: '#E8ECEF' },
  disabledButtonText: { color: colors.disabled },
});

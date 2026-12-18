import { Pressable, StyleSheet } from 'react-native';
import { color, hairline, radius, space } from '@/theme';
import { Text } from './Text';

interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  disabled?: boolean;
}

export function Button({ label, onPress, kind = 'secondary', disabled }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        kind === 'primary' ? styles.primary : styles.secondary,
        pressed && (kind === 'primary' ? styles.primaryPressed : styles.secondaryPressed),
        disabled && styles.disabled,
      ]}
    >
      <Text variant="callout" style={[styles.label, kind === 'primary' && { color: color.onAccent }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 44,
    paddingHorizontal: space[5],
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: color.accent },
  primaryPressed: { backgroundColor: color.accentBright },
  secondary: { borderWidth: hairline, borderColor: color.borderStrong },
  secondaryPressed: { backgroundColor: color.surfaceElevated },
  disabled: { opacity: 0.4 },
  label: { fontFamily: 'Inter_500Medium' },
});

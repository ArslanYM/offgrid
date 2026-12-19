import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { color, hairline, radius, space } from '@/theme';
import { Text } from './Text';

/** A titled group of rows, in the manner of a system settings list. */
export function Section({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? (
        <Text variant="callout" tone="secondary" style={styles.sectionTitle}>
          {title}
        </Text>
      ) : null}
      <View style={styles.group}>{children}</View>
      {footer ? (
        <Text variant="caption" tone="tertiary" style={styles.footer}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export function Row({ label, value, detail, last }: { label: string; value?: string; detail?: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <View style={styles.rowText}>
        <Text>{label}</Text>
        {detail ? (
          <Text variant="callout" tone="secondary">
            {detail}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="meta" tone="secondary">
          {value}
        </Text>
      ) : null}
    </View>
  );
}

/** A row with a switch on the right. */
export function SwitchRow({ label, detail, value, onChange, last }: { label: string; detail?: string; value: boolean; onChange: (value: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <View style={styles.rowText}>
        <Text>{label}</Text>
        {detail ? (
          <Text variant="callout" tone="secondary">
            {detail}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: color.borderStrong, true: color.accentMuted }}
        thumbColor={value ? color.accent : color.textSecondary}
        accessibilityLabel={label}
      />
    </View>
  );
}

/** A row that shows a current choice and opens something to change it when tapped. */
export function ChoiceRow({ label, value, onPress, last }: { label: string; value: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && { backgroundColor: color.surfaceElevated }]}
    >
      <Text>{label}</Text>
      <Text variant="callout" tone="accent" numberOfLines={1} style={styles.choiceValue}>
        {value}
      </Text>
    </Pressable>
  );
}

/** A row that does something when tapped. */
export function ActionRow({ label, onPress, destructive, last }: { label: string; onPress: () => void; destructive?: boolean; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && { backgroundColor: color.surfaceElevated }]}
    >
      <Text tone={destructive ? 'danger' : undefined}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: space[8], paddingHorizontal: space[5] },
  sectionTitle: { marginBottom: space[2] },
  group: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: hairline,
    borderColor: color.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[4],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    minHeight: 52,
  },
  rowDivider: { borderBottomWidth: hairline, borderBottomColor: color.border },
  rowText: { flexShrink: 1, gap: 2 },
  choiceValue: { flexShrink: 1, textAlign: 'right' },
  footer: { marginTop: space[2], paddingHorizontal: space[1] },
});

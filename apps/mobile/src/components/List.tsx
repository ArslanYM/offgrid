import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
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
  footer: { marginTop: space[2], paddingHorizontal: space[1] },
});

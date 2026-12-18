import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, space } from '@/theme';
import { Text } from './Text';

interface ScreenProps {
  title: string;
  /** Small element aligned with the title: a status, a count. */
  accessory?: ReactNode;
  scroll?: boolean;
  children: ReactNode;
}

/** A tab's root: safe-area aware, large left-aligned title, optional scrolling. */
export function Screen({ title, accessory, scroll = true, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const header = (
    <View style={styles.header}>
      <Text variant="title1" accessibilityRole="header">
        {title}
      </Text>
      {accessory}
    </View>
  );

  if (!scroll) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + space[4] }]}>
        {header}
        {children}
      </View>
    );
  }
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingTop: insets.top + space[4], paddingBottom: space[12] }}
    >
      {header}
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.background },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: space[5],
    marginBottom: space[6],
  },
});

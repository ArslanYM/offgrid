import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { modalTopInset } from '@/lib/modal';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { useLibrary } from '@/state/library';
import { getStore } from '@/storage/db';
import { color, hairline, radius, space } from '@/theme';

/** Shows a saved document passage by passage, as the model would be given it. */
export default function DocumentScreen() {
  const insets = useSafeAreaInsets();
  const { id, passage } = useLocalSearchParams<{ id: string; passage?: string }>();
  const document = useLibrary((s) => s.documents.find((d) => d.id === id));
  const remove = useLibrary((s) => s.remove);
  const [passages, setPassages] = useState<string[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const highlighted = passage === undefined ? -1 : Number(passage);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let current = true;
    getStore()
      .then((store) => store.getDocumentPassages(id))
      .then((found) => {
        if (current) setPassages(found);
      });
    return () => {
      current = false;
    };
  }, [id]);

  return (
    <View style={[styles.root, { paddingTop: modalTopInset(insets.top) + space[3] }]}>
      <View style={styles.header}>
        <Pressable onPress={() => setConfirming(true)} accessibilityRole="button" hitSlop={8} disabled={!document}>
          <Text variant="callout" tone="danger">
            Delete
          </Text>
        </Pressable>
        <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={8}>
          <Text variant="callout" tone="accent">
            Done
          </Text>
        </Pressable>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space[8] }]}>
        <Text variant="title2" accessibilityRole="header" selectable>
          {document?.title ?? 'Document'}
        </Text>
        {document?.sourceName ? (
          <Text variant="meta" tone="tertiary">
            {document.sourceName}
          </Text>
        ) : null}
        {passages && passages.length === 0 ? <Text tone="secondary">This document is no longer in the library.</Text> : null}
        {passages?.map((text, i) => (
          <View
            key={i}
            style={[styles.passage, i === highlighted && styles.highlighted]}
            // Bring the passage a search result or a reply pointed at into view.
            onLayout={i === highlighted ? (e) => scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - space[4]), animated: false }) : undefined}
          >
            <Text variant="meta" tone={i === highlighted ? 'accent' : 'tertiary'}>
              {i + 1}
            </Text>
            <Text selectable style={styles.text}>
              {text}
            </Text>
          </View>
        ))}
      </ScrollView>
      <Sheet
        visible={confirming}
        title="Delete this document?"
        message={`“${document?.title ?? ''}” and its search index will be removed from this device. The original file, if there was one, is not touched.`}
        actions={[
          {
            label: 'Delete',
            kind: 'destructive',
            onPress: async () => {
              await remove(id);
              router.back();
            },
          },
        ]}
        onClose={() => setConfirming(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[5],
    paddingBottom: space[3],
    borderBottomWidth: hairline,
    borderBottomColor: color.border,
  },
  content: { paddingHorizontal: space[5], paddingTop: space[5], gap: space[3] },
  passage: { flexDirection: 'row', gap: space[3], paddingVertical: space[2], paddingRight: space[2], borderRadius: radius.md },
  highlighted: { backgroundColor: color.surface, paddingLeft: space[2], marginLeft: -space[2] },
  text: { flex: 1 },
});

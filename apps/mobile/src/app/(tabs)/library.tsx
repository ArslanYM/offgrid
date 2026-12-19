import { excerpt } from '@offgrid/knowledge';
import { formatBytes } from '@offgrid/model-manager';
import type { LibraryHit } from '@offgrid/local-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button } from '@/components/Button';
import { SwitchRow, Section } from '@/components/List';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { relativeDay } from '@/lib/time';
import { useLibrary } from '@/state/library';
import { getStore } from '@/storage/db';
import { color, hairline, radius, space, text as textStyles } from '@/theme';

const passages = (n: number) => `${n} ${n === 1 ? 'passage' : 'passages'}`;

export default function LibraryScreen() {
  const { loaded, documents, adding, error, useInChat, addFromDevice, setUseInChat } = useLibrary();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<LibraryHit[] | null>(null);

  // Search as the user types. Results for an older query are ignored if a newer one has started.
  useEffect(() => {
    const wanted = query.trim();
    if (!wanted) {
      setHits(null);
      return;
    }
    let current = true;
    const timer = setTimeout(async () => {
      const found = await (await getStore()).searchLibrary(wanted, 8);
      if (current) setHits(found);
    }, 150);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, documents]);

  const empty = loaded && documents.length === 0;

  return (
    <Screen title="Library">
      <Text tone="secondary" style={styles.intro}>
        {empty
          ? 'Save notes, manuals and reference text here. OFFGRID finds the passages that match your question and gives them to the model, so it can answer from your own documents with no connection.'
          : 'Documents saved on this device. Matching passages are given to the model when you ask a question.'}
      </Text>

      <View style={styles.actions}>
        <Button label="Add a file" kind={empty ? 'primary' : 'secondary'} disabled={adding !== null} onPress={addFromDevice} />
        <Button label="Paste text" disabled={adding !== null} onPress={() => router.push('/add-text')} />
      </View>
      {adding ? (
        <Text variant="callout" tone="secondary" style={styles.note}>
          Reading and indexing {adding}…
        </Text>
      ) : null}
      {error ? (
        <Text variant="callout" tone="danger" style={styles.note}>
          {error}
        </Text>
      ) : null}
      {empty ? (
        <Text variant="callout" tone="tertiary" style={styles.note}>
          PDF, text, Markdown, HTML, CSV and JSON files. Scanned PDFs, which are pictures of pages, cannot be read.
        </Text>
      ) : null}

      {documents.length > 0 ? (
        <>
          <TextInput
            style={styles.search}
            value={query}
            onChangeText={setQuery}
            placeholder="Search your documents"
            placeholderTextColor={color.textTertiary}
            selectionColor={color.accent}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search your documents"
          />

          {hits ? (
            <View style={styles.list}>
              {hits.length === 0 ? (
                <Text tone="secondary" style={styles.none}>
                  No passage shares a word with that. Search matches words, not meaning, so try the terms the document
                  would use.
                </Text>
              ) : (
                hits.map((hit) => (
                  <Pressable
                    key={`${hit.documentId}:${hit.position}`}
                    onPress={() => router.push({ pathname: '/document/[id]', params: { id: hit.documentId, passage: String(hit.position) } })}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <Text variant="meta" tone="accent" numberOfLines={1}>
                      {hit.title}
                    </Text>
                    <Text variant="callout" tone="secondary">
                      {excerpt(hit.text, query, 180)}
                    </Text>
                  </Pressable>
                ))
              )}
            </View>
          ) : (
            <View style={styles.list}>
              {documents.map((document) => (
                <Pressable
                  key={document.id}
                  onPress={() => router.push({ pathname: '/document/[id]', params: { id: document.id } })}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <Text numberOfLines={1}>{document.title}</Text>
                  <Text variant="meta" tone="tertiary">
                    {passages(document.chunkCount)}    {formatBytes(document.charCount)}    {relativeDay(document.createdAt)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.section}>
            <Section footer="When on, each question you ask in Chat is matched against these documents by its words, and the best three passages are given to the model with your question. Replies list the documents they were given.">
              <SwitchRow label="Use in chat" value={useInChat} onChange={setUseInChat} last />
            </Section>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { paddingHorizontal: space[5], maxWidth: 560 },
  actions: { flexDirection: 'row', gap: space[3], paddingHorizontal: space[5], marginTop: space[5] },
  note: { paddingHorizontal: space[5], marginTop: space[3] },
  search: {
    ...textStyles.body,
    color: color.textPrimary,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: hairline,
    borderColor: color.border,
    marginHorizontal: space[5],
    marginTop: space[6],
    paddingHorizontal: space[4],
    minHeight: 44,
  },
  list: { marginTop: space[4], borderTopWidth: hairline, borderTopColor: color.border },
  row: {
    paddingHorizontal: space[5],
    paddingVertical: space[4],
    borderBottomWidth: hairline,
    borderBottomColor: color.border,
    gap: space[1],
  },
  pressed: { backgroundColor: color.surface },
  none: { paddingHorizontal: space[5], paddingVertical: space[4] },
  section: { marginTop: space[6] },
});

import { tokensPerSecond } from '@offgrid/ai-core';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityDot } from '@/components/ActivityDot';
import { Appear } from '@/components/Appear';
import { ArrowUpIcon, LibraryIcon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { Markdown } from '@/components/Markdown';
import { ModelPicker } from '@/components/ModelPicker';
import { PressableScale } from '@/components/PressableScale';
import { Text } from '@/components/Text';
import { tap } from '@/lib/haptics';
import { clockTime } from '@/lib/time';
import { useChat, type Turn } from '@/state/chat';
import { useLibrary } from '@/state/library';
import { color, hairline, radius, space, text as textStyles } from '@/theme';

/** Starting points offered in an empty conversation. Tapping one sends it. */
const SUGGESTIONS = [
  'How do I purify water without electricity?',
  'Explain how a transistor works, simply.',
  'Write a Python function that removes duplicates from a list.',
];

/** Messages newer than this animate in; history that is being reopened does not. */
const isFresh = (turn: Turn) => Date.now() - turn.createdAt < 1500;

const STOP_NOTES: Record<string, string> = {
  max_tokens: 'Stopped at the length limit.',
  cancelled: 'Stopped.',
  context_full: 'Stopped: the conversation filled the model’s memory. Start a new one to continue.',
};

function TextAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button">
      <Text variant="meta" tone="secondary">
        {label}
      </Text>
    </Pressable>
  );
}

function AssistantMessage({ turn, streaming, isLast }: { turn: Turn; streaming: boolean; isLast: boolean }) {
  const regenerate = useChat((s) => s.regenerate);
  const [copied, setCopied] = useState(false);
  const [showReasoning, setShowReasoning] = useState(false);
  const stats = turn.stats;
  const thinking = streaming && !turn.content;

  const copy = async () => {
    await Clipboard.setStringAsync(turn.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Appear animate={isFresh(turn)} style={styles.assistant}>
      {turn.reasoning ? (
        <Pressable onPress={() => setShowReasoning((v) => !v)} accessibilityRole="button" style={styles.reasoning}>
          <Text variant="meta" tone="tertiary">
            {thinking ? 'thinking' : showReasoning ? 'hide reasoning' : 'show reasoning'}
          </Text>
          {thinking || showReasoning ? (
            <Text variant="callout" tone="tertiary" selectable>
              {turn.reasoning}
            </Text>
          ) : null}
        </Pressable>
      ) : null}
      {thinking && !turn.reasoning ? <ActivityDot active size={8} /> : null}
      {turn.content ? <Markdown source={turn.content} /> : null}
      {turn.sources.length > 0 ? (
        <View style={styles.sources}>
          <Text variant="meta" tone="tertiary">
            given from your library
          </Text>
          {turn.sources.map((source, i) => (
            <Pressable
              key={`${source.documentId}:${source.position}`}
              onPress={() => router.push({ pathname: '/document/[id]', params: { id: source.documentId, passage: String(source.position) } })}
              accessibilityRole="button"
              accessibilityLabel={`Open ${source.title}, passage ${source.position + 1}`}
              hitSlop={6}
            >
              <Text variant="meta" tone="secondary" numberOfLines={1}>
                [{i + 1}] {source.title}, passage {source.position + 1}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {turn.error ? <Text tone="danger">{turn.error}</Text> : null}
      {stats && stats.stopReason !== 'end' ? (
        <Text variant="callout" tone="secondary">
          {STOP_NOTES[stats.stopReason]}
        </Text>
      ) : null}
      {stats && stats.droppedMessages > 0 ? (
        <Text variant="callout" tone="secondary">
          Earlier messages no longer fit in the model’s memory and were left out.
        </Text>
      ) : null}
      {!streaming ? (
        <View style={styles.meta}>
          <Text variant="meta" tone="tertiary">
            {clockTime(turn.createdAt)}
            {stats && stats.generatedTokens > 0 ? `    ${tokensPerSecond(stats).toFixed(1)} tok/s` : ''}
          </Text>
          {turn.content ? <TextAction label={copied ? 'copied' : 'copy'} onPress={copy} /> : null}
          {isLast ? <TextAction label="regenerate" onPress={regenerate} /> : null}
        </View>
      ) : null}
    </Appear>
  );
}

function UserMessage({ turn }: { turn: Turn }) {
  return (
    <Appear animate={isFresh(turn)} style={styles.user}>
      <View style={styles.userBubble}>
        <Text selectable>{turn.content}</Text>
      </View>
      <Text variant="meta" tone="tertiary">
        {clockTime(turn.createdAt)}
      </Text>
    </Appear>
  );
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const model = useChat((s) => s.model);
  const turns = useChat((s) => s.turns);
  const generating = useChat((s) => s.generating);
  const hasHistory = useChat((s) => s.conversations.length > 0);
  const send = useChat((s) => s.send);
  const stop = useChat((s) => s.stop);
  const newConversation = useChat((s) => s.newConversation);
  const unloadModel = useChat((s) => s.unloadModel);
  const hasLibrary = useLibrary((s) => s.documents.length > 0);
  const useInChat = useLibrary((s) => s.useInChat);
  const setUseInChat = useLibrary((s) => s.setUseInChat);
  const [draft, setDraft] = useState('');
  const list = useRef<FlatList<Turn>>(null);

  const ready = model.status === 'ready';
  const canSend = ready && !generating && draft.trim().length > 0;
  const submit = () => {
    if (!canSend) return;
    tap();
    send(draft);
    setDraft('');
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top + space[3] }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="title2" accessibilityRole="header">
            Chat
          </Text>
          {ready ? (
            <Pressable onPress={unloadModel} accessibilityRole="button" accessibilityLabel="Change model" hitSlop={8} style={styles.modelLine}>
              <ActivityDot active={generating} />
              <Text variant="meta" tone="secondary" numberOfLines={1}>
                {model.info.description}    on device
              </Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.headerActions}>
          {hasHistory ? (
            <Pressable onPress={() => router.push('/conversations')} accessibilityRole="button" hitSlop={8}>
              <Text variant="callout" tone="secondary">
                Recent
              </Text>
            </Pressable>
          ) : null}
          {turns.length > 0 ? (
            <Pressable onPress={newConversation} accessibilityRole="button" accessibilityLabel="New conversation" hitSlop={8}>
              <Text variant="callout" tone="accent">
                New
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {!ready && turns.length === 0 ? (
        <View style={styles.picker}>
          <ModelPicker />
        </View>
      ) : (
        <>
          <FlatList
            ref={list}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            data={turns}
            keyExtractor={(turn) => turn.id}
            renderItem={({ item, index }) =>
              item.role === 'user' ? (
                <UserMessage turn={item} />
              ) : (
                <AssistantMessage
                  turn={item}
                  isLast={ready && index === turns.length - 1}
                  streaming={generating && index === turns.length - 1}
                />
              )
            }
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.empty}>
                <Logo size={44} />
                <Text variant="title2" style={styles.emptyTitle}>
                  Ask anything
                </Text>
                <Text tone="secondary" style={styles.hint}>
                  The answer is computed on this device and works with no connection.
                </Text>
                {ready ? (
                  <View style={styles.suggestions}>
                    {SUGGESTIONS.map((suggestion) => (
                      <PressableScale
                        key={suggestion}
                        accessibilityRole="button"
                        disabled={generating}
                        onPress={() => {
                          tap();
                          send(suggestion);
                        }}
                        style={styles.suggestion}
                        pressedScale={0.98}
                      >
                        <Text variant="callout" tone="secondary">
                          {suggestion}
                        </Text>
                      </PressableScale>
                    ))}
                  </View>
                ) : null}
              </View>
            }
          />
          {ready && hasLibrary ? (
            <Pressable
              onPress={() => setUseInChat(!useInChat)}
              accessibilityRole="switch"
              accessibilityState={{ checked: useInChat }}
              accessibilityLabel="Answer using your library"
              hitSlop={6}
              style={styles.libraryLine}
            >
              <LibraryIcon color={useInChat ? color.accent : color.textTertiary} size={14} />
              <Text variant="meta" tone={useInChat ? 'secondary' : 'tertiary'}>
                {useInChat ? 'library on' : 'library off'}
              </Text>
            </Pressable>
          ) : null}
          {ready ? (
            <View style={styles.composer}>
              <TextInput
                style={styles.input}
                value={draft}
                onChangeText={setDraft}
                placeholder="Message"
                placeholderTextColor={color.textTertiary}
                selectionColor={color.accent}
                multiline
                accessibilityLabel="Message"
              />
              {generating ? (
                <PressableScale onPress={() => { tap(); stop(); }} accessibilityRole="button" accessibilityLabel="Stop generating" style={[styles.action, styles.stop]} pressedScale={0.9}>
                  <View style={styles.stopIcon} />
                </PressableScale>
              ) : (
                <PressableScale
                  onPress={submit}
                  disabled={!canSend}
                  accessibilityRole="button"
                  accessibilityLabel="Send"
                  style={[styles.action, styles.send, !canSend && styles.sendDisabled]}
                  pressedScale={0.9}
                >
                  <ArrowUpIcon color={canSend ? color.onAccent : color.textTertiary} />
                </PressableScale>
              )}
            </View>
          ) : (
            // A saved conversation is open but no model is loaded to continue it.
            <View style={styles.needsModel}>
              <ModelPicker />
            </View>
          )}
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.background },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: space[5],
    paddingBottom: space[3],
    borderBottomWidth: hairline,
    borderBottomColor: color.border,
  },
  headerText: { flexShrink: 1, gap: 2 },
  headerActions: { flexDirection: 'row', gap: space[5], paddingTop: space[2] },
  modelLine: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  picker: { flex: 1, paddingTop: space[6] },
  needsModel: { maxHeight: 280, paddingVertical: space[4], borderTopWidth: hairline, borderTopColor: color.border },
  list: { flex: 1 },
  listContent: { paddingHorizontal: space[5], paddingVertical: space[5], gap: space[6] },
  empty: { alignItems: 'center', paddingTop: space[12], gap: space[2] },
  emptyTitle: { marginTop: space[4] },
  hint: { maxWidth: 300, textAlign: 'center' },
  suggestions: { alignSelf: 'stretch', marginTop: space[8], gap: space[2] },
  suggestion: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: hairline,
    borderColor: color.border,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  user: { alignItems: 'flex-end', gap: space[1] },
  userBubble: {
    maxWidth: '86%',
    backgroundColor: color.surfaceElevated,
    borderRadius: radius.xl,
    borderBottomRightRadius: radius.sm,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  assistant: { gap: space[3], alignItems: 'flex-start' },
  reasoning: { gap: space[1], alignSelf: 'stretch' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space[5] },
  sources: { gap: space[1], alignSelf: 'stretch' },
  libraryLine: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[5], paddingTop: space[2] },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingTop: space[2],
    paddingBottom: space[3],
  },
  input: {
    ...textStyles.body,
    flex: 1,
    minHeight: 44,
    maxHeight: 140,
    color: color.textPrimary,
    backgroundColor: color.surface,
    borderRadius: 22,
    borderWidth: hairline,
    borderColor: color.border,
    paddingHorizontal: space[4],
    paddingTop: 10,
    paddingBottom: 10,
  },
  action: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  send: { backgroundColor: color.accent },
  sendDisabled: { backgroundColor: color.surfaceElevated },
  stop: { borderWidth: hairline, borderColor: color.borderStrong },
  stopIcon: { width: 12, height: 12, borderRadius: 2, backgroundColor: color.textPrimary },
});

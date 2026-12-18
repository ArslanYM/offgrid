import { tokensPerSecond } from '@offgrid/ai-core';
import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityDot } from '@/components/ActivityDot';
import { ModelPicker } from '@/components/ModelPicker';
import { Text } from '@/components/Text';
import { useChat, type Turn } from '@/state/chat';
import { color, hairline, radius, space, text as textStyles } from '@/theme';

const STOP_NOTES: Record<string, string> = {
  max_tokens: 'Stopped at the length limit.',
  cancelled: 'Stopped.',
  context_full: 'Stopped: the conversation filled the model’s memory. Start a new one to continue.',
};

function Message({ turn, streaming }: { turn: Turn; streaming: boolean }) {
  if (turn.role === 'user') {
    return (
      <View style={styles.userBubble}>
        <Text selectable>{turn.content}</Text>
      </View>
    );
  }
  const waiting = streaming && !turn.content;
  const stats = turn.stats;
  return (
    <View style={styles.assistant}>
      {turn.reasoning ? (
        <Text variant="callout" tone="tertiary" selectable numberOfLines={turn.content ? 3 : undefined}>
          {turn.reasoning}
        </Text>
      ) : null}
      {waiting && !turn.reasoning ? <ActivityDot active size={8} /> : null}
      {turn.content ? <Text selectable>{turn.content}</Text> : null}
      {turn.error ? <Text tone="danger">{turn.error}</Text> : null}
      {stats ? (
        <Text variant="meta" tone="tertiary">
          {[
            `${tokensPerSecond(stats).toFixed(1)} tokens/s`,
            `${stats.generatedTokens} tokens`,
            `first after ${(stats.firstTokenMs / 1000).toFixed(1)} s`,
          ].join('    ')}
          {stats.stopReason !== 'end' ? `\n${STOP_NOTES[stats.stopReason]}` : ''}
          {stats.droppedMessages > 0 ? '\nEarlier messages no longer fit and were left out.' : ''}
        </Text>
      ) : null}
    </View>
  );
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const model = useChat((s) => s.model);
  const turns = useChat((s) => s.turns);
  const generating = useChat((s) => s.generating);
  const send = useChat((s) => s.send);
  const stop = useChat((s) => s.stop);
  const newConversation = useChat((s) => s.newConversation);
  const unloadModel = useChat((s) => s.unloadModel);
  const [draft, setDraft] = useState('');
  const list = useRef<FlatList<Turn>>(null);

  const ready = model.status === 'ready';
  const canSend = ready && !generating && draft.trim().length > 0;
  const submit = () => {
    if (!canSend) return;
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
        {ready && turns.length > 0 ? (
          <Pressable onPress={newConversation} accessibilityRole="button" hitSlop={8}>
            <Text variant="callout" tone="accent">
              New
            </Text>
          </Pressable>
        ) : null}
      </View>

      {!ready ? (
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
            renderItem={({ item, index }) => <Message turn={item} streaming={generating && index === turns.length - 1} />}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text tone="secondary" style={styles.hint}>
                Ask a question. The answer is computed on this device and works with no connection.
              </Text>
            }
          />
          <View style={[styles.composer, { paddingBottom: space[3] }]}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask anything"
              placeholderTextColor={color.textTertiary}
              selectionColor={color.accent}
              multiline
              accessibilityLabel="Message"
            />
            {generating ? (
              <Pressable onPress={stop} accessibilityRole="button" accessibilityLabel="Stop generating" style={[styles.action, styles.stop]}>
                <View style={styles.stopIcon} />
              </Pressable>
            ) : (
              <Pressable
                onPress={submit}
                disabled={!canSend}
                accessibilityRole="button"
                accessibilityLabel="Send"
                style={[styles.action, styles.send, !canSend && styles.sendDisabled]}
              >
                <Text style={styles.sendArrow}>↑</Text>
              </Pressable>
            )}
          </View>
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
  modelLine: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  picker: { flex: 1, paddingTop: space[6] },
  list: { flex: 1 },
  listContent: { paddingHorizontal: space[5], paddingVertical: space[5], gap: space[5] },
  hint: { maxWidth: 320 },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    backgroundColor: color.surfaceElevated,
    borderRadius: radius.xl,
    borderBottomRightRadius: radius.sm,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  assistant: { gap: space[2], alignItems: 'flex-start' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingTop: space[2],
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
  sendArrow: { color: color.onAccent, fontSize: 20, lineHeight: 24, fontFamily: 'Inter_600SemiBold' },
  stop: { borderWidth: hairline, borderColor: color.borderStrong },
  stopIcon: { width: 12, height: 12, borderRadius: 2, backgroundColor: color.textPrimary },
});

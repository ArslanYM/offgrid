import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { modalTopInset } from '@/lib/modal';
import { Text } from '@/components/Text';
import { useLibrary } from '@/state/library';
import { color, hairline, space, text as textStyles } from '@/theme';

/** Adds text typed or pasted by the user to the library. */
export default function AddTextScreen() {
  const insets = useSafeAreaInsets();
  const addText = useLibrary((s) => s.addText);
  const adding = useLibrary((s) => s.adding);
  const error = useLibrary((s) => s.error);
  const clearError = useLibrary((s) => s.clearError);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const canSave = body.trim().length > 0 && !adding;

  const save = async () => {
    if (!canSave) return;
    if (await addText(title, body)) router.back();
  };
  const close = () => {
    clearError();
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: modalTopInset(insets.top) + space[3], paddingBottom: insets.bottom }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.header}>
        <Pressable onPress={close} accessibilityRole="button" hitSlop={8}>
          <Text variant="callout" tone="secondary">
            Cancel
          </Text>
        </Pressable>
        <Text variant="title3" accessibilityRole="header">
          Paste text
        </Text>
        <Pressable onPress={save} disabled={!canSave} accessibilityRole="button" accessibilityState={{ disabled: !canSave }} hitSlop={8}>
          <Text variant="callout" tone={canSave ? 'accent' : 'tertiary'}>
            {adding ? 'Saving…' : 'Save'}
          </Text>
        </Pressable>
      </View>
      <TextInput
        style={styles.title}
        value={title}
        onChangeText={setTitle}
        placeholder="Title"
        placeholderTextColor={color.textTertiary}
        selectionColor={color.accent}
        accessibilityLabel="Title"
        maxLength={120}
      />
      <TextInput
        style={styles.body}
        value={body}
        onChangeText={setBody}
        placeholder="Type or paste the text to save"
        placeholderTextColor={color.textTertiary}
        selectionColor={color.accent}
        accessibilityLabel="Text"
        multiline
        textAlignVertical="top"
        autoFocus
      />
      {error ? (
        <Text variant="callout" tone="danger" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </KeyboardAvoidingView>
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
  title: {
    ...textStyles.title3,
    color: color.textPrimary,
    paddingHorizontal: space[5],
    paddingVertical: space[4],
    borderBottomWidth: hairline,
    borderBottomColor: color.border,
  },
  body: { ...textStyles.body, flex: 1, color: color.textPrimary, paddingHorizontal: space[5], paddingVertical: space[4] },
  error: { paddingHorizontal: space[5], paddingVertical: space[3] },
});

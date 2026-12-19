import { MAX_INSTRUCTIONS_LENGTH } from '@offgrid/ai-core';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { modalTopInset } from '@/lib/modal';
import { usePrefs } from '@/state/prefs';
import { color, hairline, space, text as textStyles } from '@/theme';

/** Edits the standing instructions sent to the model with every conversation. */
export default function InstructionsScreen() {
  const insets = useSafeAreaInsets();
  const saved = usePrefs((s) => s.generation.instructions);
  const setGeneration = usePrefs((s) => s.setGeneration);
  const [body, setBody] = useState(saved);

  const save = () => {
    setGeneration({ instructions: body });
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: modalTopInset(insets.top) + space[3], paddingBottom: insets.bottom }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={8}>
          <Text variant="callout" tone="secondary">
            Cancel
          </Text>
        </Pressable>
        <Text variant="title3" accessibilityRole="header">
          Your instructions
        </Text>
        <Pressable onPress={save} accessibilityRole="button" hitSlop={8}>
          <Text variant="callout" tone="accent">
            Save
          </Text>
        </Pressable>
      </View>
      <TextInput
        style={styles.body}
        value={body}
        onChangeText={setBody}
        placeholder="For example: Answer in short, plain sentences. I am a nurse working in a rural clinic."
        placeholderTextColor={color.textTertiary}
        selectionColor={color.accent}
        accessibilityLabel="Instructions"
        maxLength={MAX_INSTRUCTIONS_LENGTH}
        multiline
        textAlignVertical="top"
        autoFocus
      />
      <Text variant="caption" tone="tertiary" style={styles.note}>
        {body.length} of {MAX_INSTRUCTIONS_LENGTH} characters. Stored on this device only. Small models follow short, direct
        instructions best. Leave empty for none.
      </Text>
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
  body: { ...textStyles.body, flex: 1, color: color.textPrimary, paddingHorizontal: space[5], paddingVertical: space[4] },
  note: { paddingHorizontal: space[5], paddingVertical: space[3] },
});

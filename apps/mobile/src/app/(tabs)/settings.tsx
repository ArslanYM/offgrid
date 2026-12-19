import { ANSWER_STYLES, CONTEXT_CHOICES, REPLY_LENGTHS, type GenerationSettings } from '@offgrid/ai-core';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';
import { ActionRow, ChoiceRow, Row, Section, SwitchRow } from '@/components/List';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { useChat } from '@/state/chat';
import { usePrefs } from '@/state/prefs';

export default function SettingsScreen() {
  const version = Constants.expoConfig?.version ?? 'unknown';
  const thinking = usePrefs((s) => s.thinking);
  const setThinking = usePrefs((s) => s.setThinking);
  const count = useChat((s) => s.conversations.length);
  const deleteAll = useChat((s) => s.deleteAllConversations);
  const [confirming, setConfirming] = useState(false);
  const generation = usePrefs((s) => s.generation);
  const setGeneration = usePrefs((s) => s.setGeneration);
  const loadModel = useChat((s) => s.loadModel);
  const [choosing, setChoosing] = useState<'style' | 'length' | 'context' | null>(null);
  const labelOf = <T,>(options: ReadonlyArray<{ value: T; label: string }>, value: T) => options.find((o) => o.value === value)?.label ?? '';
  const choose = (change: Partial<GenerationSettings>) => {
    setGeneration(change);
    // The context size is fixed when a model is loaded, so a loaded model is loaded again with the new size.
    if (change.context !== undefined && change.context !== generation.context && model.status === 'ready' && !busy) loadModel(model.file);
  };
  const choices = {
    style: { title: 'Answer style', message: ANSWER_STYLES.map((o) => `${o.label}: ${o.detail}`).join('\n\n'), options: ANSWER_STYLES, current: generation.style, pick: (value: unknown) => choose({ style: value as GenerationSettings['style'] }) },
    length: { title: 'Reply length', message: REPLY_LENGTHS.map((o) => `${o.label}: ${o.detail}`).join('\n\n'), options: REPLY_LENGTHS, current: generation.length, pick: (value: unknown) => choose({ length: value as GenerationSettings['length'] }) },
    context: { title: 'Conversation memory', message: CONTEXT_CHOICES.map((o) => `${o.label}: ${o.detail}`).join('\n\n'), options: CONTEXT_CHOICES, current: generation.context, pick: (value: unknown) => choose({ context: value as GenerationSettings['context'] }) },
  } as const;
  const open = choosing ? choices[choosing] : null;
  const model = useChat((s) => s.model);
  const busy = useChat((s) => s.generating);
  const measureSpeed = useChat((s) => s.measureSpeed);
  const [speed, setSpeed] = useState<{ model: string; value: number | null } | 'measuring' | null>(null);
  const measure = async () => {
    if (model.status !== 'ready' || busy) return;
    setSpeed('measuring');
    setSpeed({ model: model.info.description, value: await measureSpeed() });
  };
  const speedText =
    speed === 'measuring'
      ? 'measuring…'
      : speed
        ? speed.value
          ? `${speed.value.toFixed(1)} tok/s`
          : 'failed'
        : model.status === 'ready'
          ? 'not measured'
          : 'load a model first';

  return (
    <Screen title="Settings">
      <Section
        title="Answers"
        footer="When on, models that support it reason step by step before answering. Answers take longer and can be better on hard questions."
      >
        <ChoiceRow label="Style" value={labelOf(ANSWER_STYLES, generation.style)} onPress={() => setChoosing('style')} />
        <ChoiceRow label="Length" value={labelOf(REPLY_LENGTHS, generation.length)} onPress={() => setChoosing('length')} />
        <SwitchRow label="Think before answering" value={thinking} onChange={setThinking} last />
      </Section>
      <Section
        title="Your instructions"
        footer="Sent to the model at the start of every conversation: how to address you, what language to answer in, what to keep in mind."
      >
        <ChoiceRow
          label={generation.instructions ? generation.instructions.split('\n')[0]!.slice(0, 28) + (generation.instructions.length > 28 ? '…' : '') : 'None'}
          value={generation.instructions ? 'Edit' : 'Add'}
          onPress={() => router.push('/instructions')}
          last
        />
      </Section>
      <Section
        title="Memory"
        footer={
          model.status === 'ready'
            ? `The loaded model keeps ${model.info.contextSize.toLocaleString('en-US')} tokens of conversation in view. A larger size uses more of the device's memory.`
            : "How much of a conversation the model keeps in view. A larger size uses more of the device's memory."
        }
      >
        <ChoiceRow label="Conversation memory" value={labelOf(CONTEXT_CHOICES, generation.context)} onPress={() => setChoosing('context')} last />
      </Section>
      <Section
        title="Speed"
        footer="Generates a fixed 128-token passage with the loaded model and nothing on screen. Useful for comparing devices and for bug reports. Takes up to a minute."
      >
        <Row label={speed && speed !== 'measuring' ? speed.model : 'This device'} value={speedText} />
        <ActionRow label="Measure speed" onPress={measure} last />
      </Section>
      <Section title="Conversations" footer="Conversations are stored only on this device. Deleting them cannot be undone.">
        <Row label="Saved" value={String(count)} />
        <ActionRow label="Delete all conversations" destructive onPress={() => setConfirming(true)} last />
      </Section>
      <Section title="Privacy" footer="OFFGRID has no accounts, analytics or crash reporting.">
        <Row label="Inference" value="on device" />
        <Row label="Telemetry" value="none" last />
      </Section>
      <Section title="About">
        <Row label="Version" value={version} />
        <Row label="Platform" value={`${Platform.OS} ${Platform.Version}`} />
        <Row label="License" value="Apache-2.0" last />
      </Section>
      <Sheet
        visible={open !== null}
        title={open?.title ?? ''}
        message={open?.message}
        actions={(open?.options ?? []).map((option) => ({
          label: option.label,
          kind: option.value === open?.current ? ('primary' as const) : undefined,
          onPress: () => open?.pick(option.value),
        }))}
        onClose={() => setChoosing(null)}
      />
      <Sheet
        visible={confirming}
        title="Delete all conversations?"
        message={`${count} saved ${count === 1 ? 'conversation' : 'conversations'} will be removed from this device.`}
        actions={[{ label: 'Delete all', kind: 'destructive', onPress: deleteAll }]}
        onClose={() => setConfirming(false)}
      />
    </Screen>
  );
}

import Constants from 'expo-constants';
import { useState } from 'react';
import { Platform } from 'react-native';
import { ActionRow, Row, Section, SwitchRow } from '@/components/List';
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
        <SwitchRow label="Think before answering" value={thinking} onChange={setThinking} last />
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
        visible={confirming}
        title="Delete all conversations?"
        message={`${count} saved ${count === 1 ? 'conversation' : 'conversations'} will be removed from this device.`}
        actions={[{ label: 'Delete all', kind: 'destructive', onPress: deleteAll }]}
        onClose={() => setConfirming(false)}
      />
    </Screen>
  );
}

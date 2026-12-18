import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { Row, Section } from '@/components/List';
import { Screen } from '@/components/Screen';

export default function SettingsScreen() {
  const version = Constants.expoConfig?.version ?? 'unknown';
  return (
    <Screen title="Settings">
      <Section
        title="Privacy"
        footer="OFFGRID has no accounts, analytics or crash reporting. Conversations are stored only on this device."
      >
        <Row label="Inference" value="on device" />
        <Row label="Telemetry" value="none" last />
      </Section>
      <Section title="About">
        <Row label="Version" value={version} />
        <Row label="Platform" value={`${Platform.OS} ${Platform.Version}`} />
        <Row label="License" value="Apache-2.0" last />
      </Section>
    </Screen>
  );
}

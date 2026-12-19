import { formatBytes } from '@offgrid/model-manager';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { getModelDirectories, isInferenceAvailable, type ModelFile } from '@/inference/engine';
import { isTooLarge } from '@/lib/fit';
import { useChat } from '@/state/chat';
import { useModels } from '@/state/models';
import { color, hairline, radius, space } from '@/theme';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { Text } from './Text';

/** Shown in place of the conversation until a model is loaded. */
export function ModelPicker() {
  const model = useChat((s) => s.model);
  const loadModel = useChat((s) => s.loadModel);
  // One list of files for the whole app, so a download or delete in the Models tab shows up here at once.
  const files = useModels((s) => s.files);
  const refresh = useModels((s) => s.refresh);
  const device = useModels((s) => s.device);
  // A model larger than the device's memory still loads, then spends its time swapping. Ask first.
  const [oversized, setOversized] = useState<ModelFile | null>(null);
  const choose = (file: ModelFile) => {
    if (device && isTooLarge(file, device.totalRamBytes)) setOversized(file);
    else loadModel(file);
  };
  useEffect(() => {
    refresh();
    // Files copied over USB arrive while the app is in the background; look again when it comes back.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  if (!isInferenceAvailable) {
    return (
      <View style={styles.block}>
        <Text variant="title3">Not available on this platform yet</Text>
        <Text tone="secondary">The inference engine is not part of this build, so models cannot run here.</Text>
      </View>
    );
  }

  if (model.status === 'loading') {
    return (
      <View style={styles.block}>
        <Text variant="title3">Loading {model.file.name}</Text>
        <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(model.progress * 100) }}>
          <View style={[styles.fill, { width: `${Math.round(model.progress * 100)}%` }]} />
        </View>
        <Text variant="meta" tone="secondary">
          {Math.round(model.progress * 100)}%
        </Text>
      </View>
    );
  }

  const folder = getModelDirectories()[0];

  return (
    <ScrollView contentContainerStyle={styles.block}>
      {model.status === 'error' ? (
        <View style={styles.error}>
          <Text tone="danger">Could not load {model.file.name}</Text>
          <Text variant="callout" tone="secondary">
            {model.message}
          </Text>
        </View>
      ) : null}

      {files.length > 0 ? (
        <>
          <Text variant="title3">Choose a model</Text>
          <Text tone="secondary">The model is loaded into this device's memory. Nothing is sent anywhere.</Text>
          <View style={styles.list}>
            {files.map((file, i) => (
              <Pressable
                key={file.path}
                accessibilityRole="button"
                onPress={() => choose(file)}
                style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}
              >
                <Text style={styles.name} numberOfLines={1}>
                  {file.name.replace(/\.gguf$/i, '')}
                </Text>
                <Text variant="meta" tone="secondary">
                  {formatBytes(file.sizeBytes)}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <>
          <Text variant="title3">No models on this device</Text>
          <Text tone="secondary">
            OFFGRID needs a model to answer. Download one once; after that it works without a connection.
          </Text>
          <View style={styles.actions}>
            <Button label="Choose a model" kind="primary" onPress={() => router.push('/models')} />
          </View>
          <Text variant="callout" tone="tertiary">
            {Platform.OS === 'ios'
              ? 'You can also put a GGUF file in this folder with the Files app:'
              : 'You can also copy a GGUF file into this folder from a computer:'}
          </Text>
          <Text variant="meta" tone="secondary" selectable style={styles.path}>
            {Platform.OS === 'ios' ? 'On My iPhone / OFFGRID / models' : folder}
          </Text>
        </>
      )}
      <View style={styles.actions}>
        <Button label="Check again" onPress={refresh} />
      </View>
      <Sheet
        visible={oversized !== null}
        title="This model is too large for this device"
        message={`${oversized?.name.replace(/\.gguf$/i, '') ?? 'It'} needs more memory than this device has. It will load, but answers can take many minutes. A smaller model will be much faster.`}
        actions={[
          { label: 'See smaller models', kind: 'primary', onPress: () => router.push('/models') },
          { label: 'Load anyway', onPress: () => oversized && loadModel(oversized) },
        ]}
        onClose={() => setOversized(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  block: { paddingHorizontal: space[5], gap: space[3] },
  error: { gap: space[1], marginBottom: space[4] },
  list: {
    marginTop: space[2],
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: hairline,
    borderColor: color.border,
    overflow: 'hidden',
  },
  row: {
    minHeight: 56,
    paddingHorizontal: space[4],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[4],
  },
  divider: { borderTopWidth: hairline, borderTopColor: color.border },
  pressed: { backgroundColor: color.surfaceElevated },
  name: { flexShrink: 1 },
  path: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: hairline,
    borderColor: color.border,
    padding: space[3],
    lineHeight: 18,
  },
  actions: { flexDirection: 'row', marginTop: space[2] },
  track: { height: 3, borderRadius: 2, backgroundColor: color.border, overflow: 'hidden', marginTop: space[2] },
  fill: { height: 3, backgroundColor: color.accent },
});

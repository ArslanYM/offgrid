import { catalog, defaultFile, fitFor, formatBytes, type Fit } from '@offgrid/model-manager';
import type { CatalogModel } from '@offgrid/shared-types';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Sheet, type SheetAction } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { isInferenceAvailable, type ModelFile } from '@/inference/engine';
import { useChat } from '@/state/chat';
import { useModels, type Download } from '@/state/models';
import { color, hairline, space } from '@/theme';

const FIT_NOTE: Record<Fit, string> = {
  comfortable: 'Should run well on this device.',
  tight: 'May run on this device, but memory will be tight.',
  'too-large': 'Too large for this device’s memory. It would run extremely slowly.',
};

function Progress({ download }: { download: Download }) {
  const known = download.totalBytes > 0;
  const fraction = known ? Math.min(1, download.receivedBytes / download.totalBytes) : 0;
  return (
    <View style={styles.progress}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round(fraction * 100)}%` }, download.status !== 'downloading' && styles.fillPaused]} />
      </View>
      <Text variant="meta" tone="secondary">
        {formatBytes(download.receivedBytes)}
        {known ? ` of ${formatBytes(download.totalBytes)}` : ''}
        {download.status === 'paused' ? '    paused' : ''}
      </Text>
    </View>
  );
}

function ModelActions({ file, onRemove }: { file: ModelFile; onRemove: () => void }) {
  const model = useChat((s) => s.model);
  const loadModel = useChat((s) => s.loadModel);
  const active = model.status !== 'none' && model.file.path === file.path;
  return (
    <View style={styles.actions}>
      {active && model.status === 'ready' ? (
        <Text variant="meta" tone="accent" style={styles.inUse}>
          in use
        </Text>
      ) : (
        <Button label={active && model.status === 'loading' ? 'Loading' : 'Use'} kind="primary" disabled={active} onPress={() => loadModel(file)} />
      )}
      <Button label="Delete" onPress={onRemove} />
    </View>
  );
}

export default function ModelsScreen() {
  const { device, freeStorageBytes, files, downloads, importing, importError, refresh, download, cancelDownload, importFromDevice, remove } =
    useModels();
  useFocusEffect(useCallback(refresh, [refresh]));

  const [sheet, setSheet] = useState<{ title: string; message: string; actions: SheetAction[] } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const ask = (next: { title: string; message: string; actions: SheetAction[] }) => {
    setSheet(next);
    setSheetOpen(true);
  };

  const confirmRemove = (file: ModelFile) =>
    ask({
      title: 'Delete this model?',
      message: `${file.name} (${formatBytes(file.sizeBytes)}) will be removed from this device.`,
      actions: [{ label: 'Delete', kind: 'destructive', onPress: () => remove(file) }],
    });

  const confirmDownload = (model: CatalogModel) => {
    const file = defaultFile(model);
    ask({
      title: `Download ${model.name}?`,
      message: `${formatBytes(file.sizeBytes)} from ${model.source.name}. This is the only time OFFGRID uses the network. The file is checked against its published checksum before use.`,
      actions: [{ label: 'Download', kind: 'primary', onPress: () => download(model) }],
    });
  };

  const catalogNames = new Set(catalog.models.map((m) => defaultFile(m).filename));
  const otherFiles = files.filter((f) => !catalogNames.has(f.name));

  if (!isInferenceAvailable) {
    return (
      <Screen title="Models">
        <Text tone="secondary" style={styles.intro}>
          The inference engine is not part of this build, so models cannot run here.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen
      title="Models"
      accessory={
        <Text variant="meta" tone="secondary">
          {formatBytes(freeStorageBytes)} free
        </Text>
      }
    >
      <Text tone="secondary" style={styles.intro}>
        Models run entirely on this device. Download one once and it works without a connection.
      </Text>

      {catalog.models.map((model) => {
        const file = defaultFile(model);
        const installed = files.find((f) => f.name === file.filename);
        const active = downloads[file.filename];
        const fit = device ? fitFor(model, device.totalRamBytes) : null;
        const noSpace = !installed && freeStorageBytes > 0 && freeStorageBytes < file.sizeBytes - (active?.receivedBytes ?? 0);
        return (
          <View key={model.id} style={styles.model}>
            <View style={styles.heading}>
              <Text variant="title3">{model.name}</Text>
              <Text variant="meta" tone="secondary">
                {formatBytes(file.sizeBytes)}
              </Text>
            </View>
            <Text tone="secondary">{model.summary}</Text>
            <Text variant="meta" tone="tertiary" style={styles.meta}>
              {[file.quantization, model.license.spdx, model.developer].join('    ')}
            </Text>
            {fit && (!installed || fit === 'too-large') ? (
              <Text variant="callout" tone={fit === 'too-large' ? 'danger' : 'secondary'}>
                {FIT_NOTE[fit]}
              </Text>
            ) : null}

            {installed ? (
              <ModelActions file={installed} onRemove={() => confirmRemove(installed)} />
            ) : active ? (
              <>
                <Progress download={active} />
                {active.error ? (
                  <Text variant="callout" tone="danger">
                    {active.error}
                  </Text>
                ) : null}
                <View style={styles.actions}>
                  {active.status === 'downloading' ? (
                    <Button label="Pause" onPress={() => cancelDownload(file.filename)} />
                  ) : (
                    <Button label="Resume" kind="primary" onPress={() => download(model)} />
                  )}
                </View>
              </>
            ) : (
              <View style={styles.actions}>
                <Button label="Download" disabled={noSpace} onPress={() => confirmDownload(model)} />
                {noSpace ? (
                  <Text variant="callout" tone="secondary" style={styles.inUse}>
                    Not enough free storage.
                  </Text>
                ) : null}
              </View>
            )}
          </View>
        );
      })}

      {otherFiles.length > 0 ? (
        <>
          <Text variant="callout" tone="secondary" style={styles.sectionTitle}>
            Other models on this device
          </Text>
          {otherFiles.map((file) => (
            <View key={file.path} style={styles.model}>
              <View style={styles.heading}>
                <Text variant="title3" numberOfLines={1} style={styles.fileName}>
                  {file.name.replace(/\.gguf$/i, '')}
                </Text>
                <Text variant="meta" tone="secondary">
                  {formatBytes(file.sizeBytes)}
                </Text>
              </View>
              <ModelActions file={file} onRemove={() => confirmRemove(file)} />
            </View>
          ))}
        </>
      ) : null}

      <View style={styles.model}>
        <Text variant="title3">Use a file you already have</Text>
        <Text tone="secondary">
          Pick a GGUF model from this device’s storage. It is copied into OFFGRID and checked to be a GGUF file. Models
          from outside the list above are not verified or tested by this project.
        </Text>
        {importing ? (
          <>
            <Progress download={{ ...importing, status: 'downloading' }} />
            <View style={styles.actions}>
              <Button label="Cancel" onPress={() => cancelDownload(importing.filename)} />
            </View>
          </>
        ) : (
          <View style={styles.actions}>
            <Button label="Choose a file" onPress={importFromDevice} />
          </View>
        )}
        {importError ? (
          <Text variant="callout" tone="danger">
            {importError}
          </Text>
        ) : null}
      </View>

      {device ? (
        <Text variant="caption" tone="tertiary" style={styles.footnote}>
          {device.model}, {formatBytes(device.totalRamBytes)} memory, {device.cpuCores} cores. Fit is an estimate from total
          memory; other apps share it.
        </Text>
      ) : null}
      <Sheet
        visible={sheetOpen}
        title={sheet?.title ?? ''}
        message={sheet?.message}
        actions={sheet?.actions ?? []}
        onClose={() => setSheetOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { paddingHorizontal: space[5], marginBottom: space[4] },
  model: {
    paddingHorizontal: space[5],
    paddingVertical: space[5],
    borderTopWidth: hairline,
    borderTopColor: color.border,
    gap: space[2],
  },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space[4] },
  fileName: { flexShrink: 1 },
  meta: { marginTop: space[1] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginTop: space[2] },
  inUse: { paddingHorizontal: space[2] },
  progress: { gap: space[2], marginTop: space[2] },
  track: { height: 3, borderRadius: 2, backgroundColor: color.border, overflow: 'hidden' },
  fill: { height: 3, backgroundColor: color.accent },
  fillPaused: { backgroundColor: color.accentMuted },
  sectionTitle: { paddingHorizontal: space[5], marginTop: space[6], marginBottom: space[2] },
  footnote: { paddingHorizontal: space[5], marginTop: space[6] },
});

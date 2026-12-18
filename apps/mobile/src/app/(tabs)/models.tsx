import { catalog, defaultFile, formatBytes } from '@offgrid/model-manager';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { color, hairline, space } from '@/theme';

export default function ModelsScreen() {
  return (
    <Screen title="Models">
      <Text tone="secondary" style={styles.intro}>
        Models run entirely on this device. Downloading and importing are being built; these are the models
        OFFGRID is being tested with.
      </Text>
      {catalog.models.map((model) => {
        const file = defaultFile(model);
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
              {[file.quantization, `${model.minDeviceRamGb} GB RAM or more`, model.license.spdx].join('   ')}
            </Text>
          </View>
        );
      })}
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
    gap: space[1],
  },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  meta: { marginTop: space[2] },
});

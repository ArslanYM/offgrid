import { StyleSheet, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { space } from '@/theme';

export default function LibraryScreen() {
  return (
    <Screen title="Library">
      <View style={styles.empty}>
        <Text variant="title3">Nothing here yet</Text>
        <Text tone="secondary">
          The library will hold documents and knowledge packs you import, indexed on this device so models can
          search and cite them. It is planned and not built yet.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { paddingHorizontal: space[5], gap: space[2], maxWidth: 520 },
});

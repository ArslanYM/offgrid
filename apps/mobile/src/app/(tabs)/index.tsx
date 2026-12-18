import { StyleSheet, View } from 'react-native';
import { Logo } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { space } from '@/theme';

export default function ChatScreen() {
  return (
    <Screen title="Chat" scroll={false}>
      <View style={styles.empty}>
        <Logo size={56} dim />
        <Text variant="title3" style={styles.title}>
          No model loaded
        </Text>
        <Text tone="secondary" style={styles.body}>
          OFFGRID answers using a model stored on this device. Local inference is the next thing being built.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[8], paddingBottom: space[16] },
  title: { marginTop: space[5] },
  body: { marginTop: space[2], textAlign: 'center', maxWidth: 320 },
});

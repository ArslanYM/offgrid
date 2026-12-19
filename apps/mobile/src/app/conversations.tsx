import { router } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { modalTopInset } from '@/lib/modal';
import { Text } from '@/components/Text';
import { relativeDay } from '@/lib/time';
import { useChat } from '@/state/chat';
import { color, hairline, space } from '@/theme';

export default function ConversationsScreen() {
  const insets = useSafeAreaInsets();
  const conversations = useChat((s) => s.conversations);
  const current = useChat((s) => s.conversationId);
  const openConversation = useChat((s) => s.openConversation);
  const deleteConversation = useChat((s) => s.deleteConversation);

  const open = async (id: string) => {
    await openConversation(id);
    router.back();
  };

  const confirmDelete = (id: string, title: string) =>
    Alert.alert('Delete conversation?', `“${title}” will be removed from this device. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteConversation(id) },
    ]);

  return (
    <View style={[styles.root, { paddingTop: modalTopInset(insets.top) + space[3] }]}>
      <View style={styles.header}>
        <Text variant="title2" accessibilityRole="header">
          Recent
        </Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={8}>
          <Text variant="callout" tone="accent">
            Done
          </Text>
        </Pressable>
      </View>
      <FlatList
        data={conversations}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + space[6] }}
        ListEmptyComponent={
          <Text tone="secondary" style={styles.empty}>
            Conversations you have are saved on this device and listed here.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => open(item.id)}
            onLongPress={() => confirmDelete(item.id, item.title)}
            accessibilityRole="button"
            accessibilityHint="Opens the conversation. Long press to delete."
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowText}>
              <Text numberOfLines={1} tone={item.id === current ? 'accent' : 'primary'}>
                {item.title}
              </Text>
              <Text variant="meta" tone="tertiary">
                {relativeDay(item.updatedAt)}    {item.messageCount} {item.messageCount === 1 ? 'message' : 'messages'}
              </Text>
            </View>
          </Pressable>
        )}
      />
      {conversations.length > 0 ? (
        <Text variant="caption" tone="tertiary" style={[styles.footnote, { paddingBottom: insets.bottom + space[3] }]}>
          Press and hold a conversation to delete it.
        </Text>
      ) : null}
    </View>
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
  row: {
    paddingHorizontal: space[5],
    paddingVertical: space[4],
    borderBottomWidth: hairline,
    borderBottomColor: color.border,
  },
  pressed: { backgroundColor: color.surface },
  rowText: { gap: space[1] },
  empty: { padding: space[5] },
  footnote: { paddingHorizontal: space[5], paddingTop: space[2] },
});

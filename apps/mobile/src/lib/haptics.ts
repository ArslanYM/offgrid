import * as Haptics from 'expo-haptics';

// Small, specific taps, in the places iOS apps use them. Failures (no vibrator,
// haptics turned off in system settings) are ignored: feedback is never essential.
const quietly = (run: () => Promise<void>) => {
  run().catch(() => {});
};

/** A control was activated: send, stop, use a model. */
export const tap = () => quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
/** The selection moved: switching tabs, opening a conversation. */
export const select = () => quietly(() => Haptics.selectionAsync());
/** Something finished well: a reply completed, a download verified. */
export const success = () => quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
/** Something needs attention before it happens: a destructive confirmation. */
export const warn = () => quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));

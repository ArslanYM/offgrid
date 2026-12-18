import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { warn } from '@/lib/haptics';
import { color, hairline, radius, space } from '@/theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface SheetAction {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'destructive';
}

interface SheetProps {
  visible: boolean;
  title: string;
  message?: string;
  actions: SheetAction[];
  onClose: () => void;
}

/**
 * A confirmation sheet that rises from the bottom edge. It replaces the system
 * alert so decisions look and move like the rest of the app.
 */
export function Sheet({ visible, title, message, actions, onClose }: SheetProps) {
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  // Stay mounted while the closing animation plays.
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      if (actions.some((action) => action.kind === 'destructive')) warn();
      Animated.spring(progress, { toValue: 1, useNativeDriver: true, damping: 26, stiffness: 300, mass: 0.9 }).start();
    } else {
      Animated.timing(progress, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
    // Only the visibility change should replay the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, progress]);

  if (!mounted) return null;

  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
      <View style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { paddingBottom: insets.bottom + space[4] },
            { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [360, 0] }) }] },
          ]}
        >
          <View style={styles.grabber} />
          <Text variant="title3" accessibilityRole="header">
            {title}
          </Text>
          {message ? (
            <Text tone="secondary" style={styles.message}>
              {message}
            </Text>
          ) : null}
          <View style={styles.actions}>
            {actions.map((action) => (
              <PressableScale
                key={action.label}
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  action.onPress();
                }}
                style={[styles.action, action.kind === 'primary' && styles.primary, action.kind === 'destructive' && styles.destructive]}
              >
                <Text
                  style={[
                    styles.actionLabel,
                    action.kind === 'primary' && { color: color.onAccent },
                    action.kind === 'destructive' && { color: color.danger },
                  ]}
                >
                  {action.label}
                </Text>
              </PressableScale>
            ))}
            <PressableScale accessibilityRole="button" onPress={onClose} style={styles.action}>
              <Text style={[styles.actionLabel, { color: color.textSecondary }]}>Cancel</Text>
            </PressableScale>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  sheet: {
    backgroundColor: color.surfaceElevated,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: hairline,
    borderBottomWidth: 0,
    borderColor: color.borderStrong,
    paddingHorizontal: space[5],
    paddingTop: space[3],
  },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: color.borderStrong, marginBottom: space[5] },
  message: { marginTop: space[2] },
  actions: { marginTop: space[6], gap: space[2] },
  action: {
    minHeight: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface,
    borderWidth: hairline,
    borderColor: color.border,
  },
  primary: { backgroundColor: color.accent, borderColor: color.accent },
  destructive: { backgroundColor: color.surface },
  actionLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 16 },
});

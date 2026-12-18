import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

/** Fades and lifts its children into place once, when `animate` is true on mount. */
export function Appear({ children, animate, style }: { children: ReactNode; animate: boolean; style?: StyleProp<ViewStyle> }) {
  const progress = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) return;
    Animated.timing(progress, { toValue: 1, duration: 320, easing: Easing.bezier(0.2, 0, 0, 1), useNativeDriver: true }).start();
  }, [animate, progress]);

  return (
    <Animated.View
      style={[style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

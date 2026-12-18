import { useRef, type ReactNode } from 'react';
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far it shrinks while held. */
  pressedScale?: number;
}

/**
 * A pressable that gives slightly under the finger and springs back, the way
 * controls do on iOS. The scale runs on the native thread.
 */
export function PressableScale({ children, style, pressedScale = 0.96, onPressIn, onPressOut, disabled, ...rest }: PressableScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (value: number) =>
    Animated.spring(scale, { toValue: value, useNativeDriver: true, speed: 40, bounciness: value === 1 ? 8 : 0 }).start();

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(event) => {
        to(pressedScale);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        to(1);
        onPressOut?.(event);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

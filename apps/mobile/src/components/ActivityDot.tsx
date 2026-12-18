import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { color } from '@/theme';

/** How long the dot stays in each state while the engine is working. */
const BLINK_MS = 600;

/**
 * Shows that the engine is working by blinking like a terminal cursor.
 *
 * It switches between two states instead of fading. A fade redraws the screen
 * on every frame for as long as a reply takes, and that drawing competes with
 * the model for the same few processor cores.
 */
export function ActivityDot({ active, size = 6 }: { active: boolean; size?: number }) {
  const [dim, setDim] = useState(false);

  useEffect(() => {
    if (!active) {
      setDim(false);
      return;
    }
    const timer = setInterval(() => setDim((value) => !value), BLINK_MS);
    return () => clearInterval(timer);
  }, [active]);

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color.accent, opacity: dim ? 0.3 : 1 }}
    />
  );
}

import { color, font, hairline, motion, radius, space, syntax, type, type TypeToken } from '@offgrid/design-tokens';
import type { TextStyle } from 'react-native';

export { color, hairline, motion, radius, space, syntax };

/** Font family names as registered with expo-font in the root layout. */
export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
} as const;

const sansFor = (weight: string) =>
  weight === '600' ? fontFamily.semibold : weight === '500' ? fontFamily.medium : fontFamily.regular;

const style = (name: TypeToken, mono = false): TextStyle => {
  const t = type[name];
  return {
    fontFamily: mono ? (t.weight === '400' ? fontFamily.mono : fontFamily.monoMedium) : sansFor(t.weight),
    fontSize: t.size,
    lineHeight: t.lineHeight,
    letterSpacing: t.letterSpacing,
  };
};

export const text = {
  title1: style('title1'),
  title2: style('title2'),
  title3: style('title3'),
  body: style('body'),
  callout: style('callout'),
  caption: style('caption'),
  meta: style('meta', true),
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof text;
export const fonts = font;

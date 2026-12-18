import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { color, text, type TextVariant } from '@/theme';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'danger';

const toneColor: Record<Tone, string> = {
  primary: color.textPrimary,
  secondary: color.textSecondary,
  tertiary: color.textTertiary,
  accent: color.accent,
  danger: color.danger,
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: Tone;
}

export function Text({ variant = 'body', tone = 'primary', style, ...rest }: TextProps) {
  return <RNText {...rest} style={[text[variant], { color: toneColor[tone] }, style]} />;
}

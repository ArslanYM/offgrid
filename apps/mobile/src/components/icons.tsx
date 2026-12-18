import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { ColorValue } from 'react-native';

interface IconProps {
  color: ColorValue;
  size?: number;
}

const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none' as const });
const stroke = (color: ColorValue) => ({ stroke: color, strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export function ChatIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" {...stroke(color)} />
    </Svg>
  );
}

export function LibraryIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Rect x="4" y="4.5" width="4" height="15" rx="1" {...stroke(color)} />
      <Rect x="10" y="4.5" width="4" height="15" rx="1" {...stroke(color)} />
      <Path d="m16.2 7.2 2.9-.8 3 11.4-2.9.8z" {...stroke(color)} />
    </Svg>
  );
}

export function ModelsIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Rect x="7" y="7" width="10" height="10" rx="1.5" {...stroke(color)} />
      <Path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5" {...stroke(color)} />
    </Svg>
  );
}

export function SettingsIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9" {...stroke(color)} />
      <Circle cx="15" cy="7.5" r="2" {...stroke(color)} />
      <Circle cx="9" cy="16.5" r="2" {...stroke(color)} />
    </Svg>
  );
}

export function ArrowUpIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M12 19V5.5M5.5 11.5 12 5l6.5 6.5" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

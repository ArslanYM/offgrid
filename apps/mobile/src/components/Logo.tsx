import Svg, { Circle } from 'react-native-svg';
import { color } from '@/theme';

const GRID: Array<[number, number]> = [
  [11, 15], [23, 15],
  [11, 27], [23, 27], [35, 27],
  [11, 39], [23, 39], [35, 39],
];

/** The OFFGRID mark: a 3×3 grid with one node lifted off it. Geometry mirrors brand/mark.svg. */
export function Logo({ size = 48, dim = false }: { size?: number; dim?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="OFFGRID">
      {GRID.map(([cx, cy]) => (
        <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={3.5} fill={dim ? color.borderStrong : color.textPrimary} />
      ))}
      <Circle cx={40} cy={10} r={3.5} fill={color.accent} />
    </Svg>
  );
}

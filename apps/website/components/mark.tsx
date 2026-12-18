const GRID: Array<[number, number]> = [
  [11, 15], [23, 15],
  [11, 27], [23, 27], [35, 27],
  [11, 39], [23, 39], [35, 39],
];

/** The OFFGRID mark. Geometry mirrors brand/mark.svg. */
export function Mark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={className}>
      {GRID.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.5" fill="currentColor" />
      ))}
      <circle cx="40" cy="10" r="3.5" className="fill-accent" />
    </svg>
  );
}

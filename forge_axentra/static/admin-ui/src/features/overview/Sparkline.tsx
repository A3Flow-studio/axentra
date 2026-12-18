interface SparklineProps {
  values: number[];
  color: string;
  className?: string;
}

export function Sparkline({ values, color, className = '' }: SparklineProps) {
  const width = 180;
  const height = 28;
  const padX = 4;
  const padY = 5;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const series = values.length >= 2 ? values : values.length === 1 ? [values[0], values[0]] : [0, 0];
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min;

  const coords = series.map((val, idx) => {
    const x = padX + (idx / Math.max(1, series.length - 1)) * innerW;
    const y =
      span === 0
        ? height / 2
        : padY + (1 - (val - min) / span) * innerH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const pointsAttr = coords.map((pt) => `${pt.x},${pt.y}`).join(' ');
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={`h-7 w-full overflow-visible ${className}`}
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pointsAttr}
      />
      <circle cx={last.x} cy={last.y} r="2.75" fill={color} />
    </svg>
  );
}

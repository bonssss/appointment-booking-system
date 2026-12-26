export interface TrendPoint {
  label: string;
  value: number;
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

/**
 * Build a small daily-count series (oldest -> newest) from a list of ISO dates.
 * Used by both the sparklines and the activity trend so the charts show real data.
 */
export function buildDailyTrend(dates: string[], days = 7): TrendPoint[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets = Array.from({ length: days }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (days - 1 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return {
      key,
      label: date.toLocaleDateString(undefined, { weekday: "short" }),
      value: 0,
    };
  });
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  for (const iso of dates) {
    if (!iso) continue;
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
    const bucket = byKey.get(key);
    if (bucket) bucket.value += 1;
  }

  return buckets.map(({ label, value }) => ({ label, value }));
}

/** A sparkline is only rendered when real numeric points are explicitly supplied. */
export function MiniSparkline({ points }: { points?: number[] }) {
  const values = (points ?? []).filter((p) => Number.isFinite(p));
  if (values.length < 2) return null;

  const max = Math.max(...values);
  const min = Math.min(...values);
  if (max === min) return null;

  const range = max - min;
  const width = 64;
  const height = 22;

  const coords = values
    .map((point, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((point - min) / range) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
      aria-hidden="true"
    >
      <polyline
        className="animate-draw"
        fill="none"
        stroke="var(--color-brand)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

/** Generic donut chart. Each segment supplies its own label, value and colour. */
export function StatusDonutChart({ data }: { data: DonutSegment[] }) {
  const segments = data
    .map((segment) => ({
      ...segment,
      value: Number.isFinite(segment.value) ? Math.max(0, segment.value) : 0,
    }))
    .filter((segment) => segment.value > 0);
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  if (total === 0) {
    return (
      <div className="rounded-2xl bg-canvas px-4 py-6 text-center text-xs text-accent">
        No data to display yet.
      </div>
    );
  }

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const segmentLength = (value: number) => (value / total) * circumference;
  const cumulativeOffsets = segments.map((_, index) =>
    segments
      .slice(0, index)
      .reduce((sum, segment) => sum + segmentLength(segment.value), 0)
  );
  const renderedSegments = segments.map((segment, index) => ({
    ...segment,
    length: segmentLength(segment.value),
    dashOffset: -cumulativeOffsets[index],
  }));

  return (
    <div className="flex items-center gap-5">
      <svg
        width="78"
        height="78"
        viewBox="0 0 78 78"
        className="-rotate-90 shrink-0"
        role="img"
        aria-label={segments
          .map((segment) => `${segment.label}: ${segment.value}`)
          .join(", ")}
      >
        <circle cx="39" cy="39" r={radius} fill="none" stroke="var(--color-sunken)" strokeWidth="11" />
        {renderedSegments.map((segment) => (
          <circle
            key={segment.label}
            cx="39"
            cy="39"
            r={radius}
            fill="none"
            stroke={segment.color}
            strokeWidth="11"
            className="animate-donut-draw"
            strokeDasharray={`${segment.length} ${circumference}`}
            strokeDashoffset={segment.dashOffset}
          />
        ))}
      </svg>

      <ul className="space-y-1.5 text-xs">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: segment.color }}
            />
            <span className="text-body">
              {segment.label} ({segment.value})
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Activity trend built from real daily values, with an honest empty state. */
export function ActivityTrendChart({ data }: { data: TrendPoint[] }) {
  const points = (data ?? []).filter((point) => Number.isFinite(point.value));
  const max = points.reduce((highest, point) => Math.max(highest, point.value), 0);

  if (points.length === 0 || max === 0) {
    return (
      <div className="mt-4 rounded-2xl bg-canvas px-4 py-5 text-center text-xs text-accent">
        No activity to chart yet.
      </div>
    );
  }

  const width = 220;
  const height = 68;
  const coords = points.map((point, index) => ({
    x:
      points.length === 1
        ? width / 2
        : (index / (points.length - 1)) * width,
    y: height - (point.value / max) * (height - 10) - 5,
  }));

  const linePath = coords
    .map((coord, index) => `${index === 0 ? "M" : "L"}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-16 w-full overflow-visible"
        role="img"
        aria-label={`Activity trend: ${points.map((point) => `${point.label} ${point.value}`).join(", ")}`}
      >
        <defs>
          <linearGradient id="activityArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-mint)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="var(--color-mint)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#activityArea)" />
        <path
          className="animate-draw"
          d={linePath}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.length > 0 && (
          <circle
            className="animate-soft-pulse opacity-50"
            cx={coords[coords.length - 1].x}
            cy={coords[coords.length - 1].y}
            r="7"
            fill="var(--color-mint)"
          />
        )}
        {coords.map((coord, index) => (
          <circle
            key={`${points[index].label}-${index}`}
            cx={coord.x}
            cy={coord.y}
            r="3"
            fill="var(--color-canvas)"
            stroke="var(--color-heading)"
            strokeWidth="1.5"
            className="transition-opacity duration-200 hover:opacity-60"
          />
        ))}
      </svg>
      <p className="mt-1 text-[11px] text-faint">
        {points[0].label} – {points[points.length - 1].label}
      </p>
    </div>
  );
}

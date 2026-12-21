export function MiniSparkline({ points = [12, 18, 14, 24, 19, 28, 25] }: { points?: number[] }) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = max - min || 1;
  const width = 64;
  const height = 22;

  const coords = points
    .map((p, i) => {
      const x = (i / Math.max(points.length - 1, 1)) * width;
      const y = height - ((p - min) / range) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <polyline
        fill="none"
        stroke="#8b6f56"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

export function StatusDonutChart({
  confirmed,
  pending,
  completed,
}: {
  confirmed: number;
  pending: number;
  completed: number;
}) {
  const total = confirmed + pending + completed;
  const r = 28;
  const c = 2 * Math.PI * r;

  const seg1 = total > 0 ? (confirmed / total) * c : c * 0.45;
  const seg2 = total > 0 ? (pending / total) * c : c * 0.3;
  const seg3 = total > 0 ? (completed / total) * c : c * 0.25;

  return (
    <div className="flex items-center gap-5">
      <svg width="78" height="78" viewBox="0 0 78 78" className="-rotate-90 shrink-0">
        <circle cx="39" cy="39" r={r} fill="none" stroke="#f3ecea" strokeWidth="11" />
        <circle
          cx="39"
          cy="39"
          r={r}
          fill="none"
          stroke="#8b6f56"
          strokeWidth="11"
          strokeDasharray={`${seg1} ${c}`}
          strokeDashoffset="0"
        />
        <circle
          cx="39"
          cy="39"
          r={r}
          fill="none"
          stroke="#dec1ac"
          strokeWidth="11"
          strokeDasharray={`${seg2} ${c}`}
          strokeDashoffset={-seg1}
        />
        <circle
          cx="39"
          cy="39"
          r={r}
          fill="none"
          stroke="#322214"
          strokeWidth="11"
          strokeDasharray={`${seg3} ${c}`}
          strokeDashoffset={-(seg1 + seg2)}
        />
      </svg>

      <div className="space-y-1.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#8b6f56]" />
          <span className="text-[#4e453e]">Confirmed ({confirmed})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#dec1ac]" />
          <span className="text-[#4e453e]">Pending ({pending})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#322214]" />
          <span className="text-[#4e453e]">Completed ({completed})</span>
        </div>
      </div>
    </div>
  );
}

export function ActivityTrendChart() {
  return (
    <svg viewBox="0 0 220 68" className="h-16 w-full overflow-visible">
      <defs>
        <linearGradient id="sandArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dec1ac" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#dec1ac" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,52 C25,46 40,26 65,30 C90,34 105,48 130,24 C155,8 175,38 220,14 L220,68 L0,68 Z"
        fill="url(#sandArea)"
      />
      <path
        d="M0,52 C25,46 40,26 65,30 C90,34 105,48 130,24 C155,8 175,38 220,14"
        fill="none"
        stroke="#8b6f56"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {[
        [65, 30],
        [130, 24],
        [220, 14],
      ].map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="3"
          fill="#fff8f5"
          stroke="#322214"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

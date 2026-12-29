export default function Sparkline({ points }: { points: { rows: number; flagged: boolean }[] }) {
  if (points.length < 2) return <span className="text-xs text-mute">not enough data</span>;
  const w = 110, h = 30, max = Math.max(...points.map((p) => p.rows)), min = Math.min(...points.map((p) => p.rows)), span = Math.max(max - min, 1);
  const xy = points.map((p, i) => [(i / (points.length - 1)) * (w - 6) + 3, h - 4 - ((p.rows - min) / span) * (h - 8)] as const);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Rows per batch, recent batches; red dots are flagged batches">
      <polyline fill="none" stroke="var(--color-brand)" strokeWidth="1.6" strokeLinejoin="round" points={xy.map(([x, y]) => `${x},${y}`).join(" ")} />
      {xy.map(([x, y], i) => points[i].flagged && <circle key={i} cx={x} cy={y} r="3" fill="var(--color-crit)" />)}
    </svg>
  );
}

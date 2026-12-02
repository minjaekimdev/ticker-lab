interface SparklineProps {
  values: number[];
  up: boolean;
}

/**
 * 최근 가격 흐름을 그리는 작은 꺾은선 그래프 (SVG).
 *
 * ⚠️ 일부러 남아있는 문제: 렌더링될 때마다 좌표를 매번 새로 계산하고,
 *    필요 없을 때도 다시 그려진다.
 *    → 미션 4(useMemo)와 미션 7(Canvas 전환)의 소재.
 */
export function Sparkline({ values, up }: SparklineProps) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const range = max - min || 1;

  const W = 100;
  const H = 28;
  const points = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * W;
      const y = H - 2 - ((v - min) / range) * (H - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      width={110}
      height={28}
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={up ? "var(--up)" : "var(--down)"}
        strokeWidth={1.5}
      />
    </svg>
  );
}

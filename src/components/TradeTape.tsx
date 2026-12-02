import { useRenderCount } from "../hooks/useRenderCount";
import type { Tick } from "../feed/types";
import { formatPrice, formatSize, formatTime } from "../lib/format";

interface TradeTapeProps {
  ticks: Tick[];
  showRenderCount: boolean;
}

/**
 * 실시간 체결 목록 (최근 것이 맨 위).
 *
 * ⚠️ 일부러 남아있는 문제:
 *    1. 새 체결이 올 때마다 300개 행 전부를 처음부터 다시 그린다.
 *    2. 화면에 없는 과거 데이터까지 DOM에 쭉 그려둔다 (스크롤 밖 영역).
 *    → 미션 3(목록 분리)과 미션 5(가상화)의 소재.
 */
export function TradeTape({ ticks, showRenderCount }: TradeTapeProps) {
  const renderCount = useRenderCount("TradeTape");

  return (
    <div className="table-scroll">
      {showRenderCount && <span className="rc-badge corner">렌더 {renderCount}</span>}
      <table className="tape-table">
        <thead>
          <tr>
            <th>시각</th>
            <th>심볼</th>
            <th className="num">가격</th>
            <th className="num">수량</th>
          </tr>
        </thead>
        <tbody>
          {ticks.map((tick) => (
            <tr key={tick.id}>
              <td className="dim">{formatTime(tick.ts)}</td>
              <td>{tick.symbol}</td>
              <td className={`num ${tick.side === "buy" ? "up" : "down"}`}>{formatPrice(tick.price)}</td>
              <td className="num dim">{formatSize(tick.size)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

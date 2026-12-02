import { useRenderCount } from "../hooks/useRenderCount";
import type { SymbolState } from "../feed/types";
import { formatPrice } from "../lib/format";

interface OrderBookProps {
  state: SymbolState | undefined;
  showRenderCount: boolean;
}

const LEVELS = 12;

/** 호가(사려는 사람들/팔려는 사람들 목록) 크기를 그럴듯하게 흉내 내는 함수 */
function levelSize(price: number, level: number): number {
  const wave = Math.sin(price * 0.0007 + level * 1.7) + Math.cos(level * 2.3);
  return ((wave + 2) / 4) * 10 + 0.1;
}

/**
 * 선택한 심볼의 호가창.
 *
 * ⚠️ 일부러 남아있는 문제: 내가 보고 있는 심볼이 아니라 "아무 심볼"이나 체결되면
 *    App 전체가 리렌더링되면서 이 컴포넌트도 매번 재계산 + 다시 그려진다.
 *    → 미션 3(구독 분리)에서 "내 심볼이 움직일 때만 그리기"로 해결해 볼 것.
 */
export function OrderBook({ state, showRenderCount }: OrderBookProps) {
  const renderCount = useRenderCount("OrderBook");

  if (!state) {
    return <div className="empty">왼쪽 티커보드에서 심볼을 선택하세요</div>;
  }

  const unit = state.price * 0.0004;

  // 매도(팔게)는 현재가 위쪽, 매수(사게)는 아래쪽
  const asks = Array.from({ length: LEVELS }, (_, i) => state.price + unit * (i + 1));
  const bids = Array.from({ length: LEVELS }, (_, i) => Math.max(unit, state.price - unit * (i + 1)));

  const askSizes = asks.map((p, i) => levelSize(p, i));
  const bidSizes = bids.map((p, i) => levelSize(p, i + LEVELS));
  const maxSize = Math.max(...askSizes, ...bidSizes);

  const row = (price: number, size: number, side: "ask" | "bid") => (
    <div className={`book-row ${side}`} key={`${side}-${price}`}>
      <div className="bar" style={{ width: `${(size / maxSize) * 100}%` }} />
      <span className={`num ${side === "ask" ? "down" : "up"}`}>{formatPrice(price)}</span>
      <span className="num dim">{size.toFixed(4)}</span>
    </div>
  );

  return (
    <div className="orderbook">
      {showRenderCount && <span className="rc-badge corner">렌더 {renderCount}</span>}
      {asks
        .map((p, i) => row(p, askSizes[i], "ask"))
        .reverse()}
      <div className="spread">
        <span className={`num ${state.price >= state.prevClose ? "up" : "down"}`}>
          {formatPrice(state.price)}
        </span>
        <span className="dim small">현재가</span>
      </div>
      {bids.map((p, i) => row(p, bidSizes[i], "bid"))}
    </div>
  );
}

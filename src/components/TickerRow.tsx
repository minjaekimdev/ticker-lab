import { useRenderCount } from "../hooks/useRenderCount";
import type { SymbolState } from "../feed/types";
import { Sparkline } from "./Sparkline";
import { formatCompact, formatPct, formatPrice } from "../lib/format";

interface TickerRowProps {
  state: SymbolState;
  selected: boolean;
  onSelect: (symbol: string) => void;
  showRenderCount: boolean;
}

/**
 * 티커보드의 한 줄.
 *
 * ⚠️ 일부러 남아있는 문제: 아무것도 메모이제이션하지 않는다.
 *    App이 리렌더링되면(=어떤 심볼이든 체결이 오면) 48개 줄이 전부 다시 그려진다.
 *    → 미션 2에서 React.memo + 안정적인 props로 해결해 볼 것.
 */
export function TickerRow({ state, selected, onSelect, showRenderCount }: TickerRowProps) {
  const renderCount = useRenderCount(`row:${state.symbol}`);

  const changePct = ((state.price - state.prevClose) / state.prevClose) * 100;
  const up = changePct >= 0;

  return (
    <tr className={selected ? "selected" : undefined} onClick={() => onSelect(state.symbol)}>
      <td className="symbol-cell">
        {state.symbol}
        {showRenderCount && <span className="rc-badge">{renderCount}</span>}
      </td>
      <td className={`num ${up ? "up" : "down"}`}>{formatPrice(state.price)}</td>
      <td className={`num ${up ? "up" : "down"}`}>{formatPct(changePct)}</td>
      <td className="num dim">{formatCompact(state.volume)}</td>
      <td className="spark-cell">
        <Sparkline values={state.history} up={up} />
      </td>
    </tr>
  );
}

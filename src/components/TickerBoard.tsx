import { useRenderCount } from "../hooks/useRenderCount";
import type { SymbolState } from "../feed/types";
import { TickerRow } from "./TickerRow";

interface TickerBoardProps {
  symbols: SymbolState[];
  selected: string;
  onSelect: (symbol: string) => void;
  showRenderCount: boolean;
}

/**
 * 전체 종목 현황 표 (48개 종목).
 * 행을 클릭하면 그 심볼이 호가창에 표시된다.
 */
export function TickerBoard({ symbols, selected, onSelect, showRenderCount }: TickerBoardProps) {
  const renderCount = useRenderCount("TickerBoard");

  return (
    <div className="table-scroll">
      {showRenderCount && <span className="rc-badge corner">렌더 {renderCount}</span>}
      <table className="ticker-table">
        <thead>
          <tr>
            <th>심볼</th>
            <th className="num">현재가</th>
            <th className="num">등락률</th>
            <th className="num">거래량</th>
            <th>추이</th>
          </tr>
        </thead>
        <tbody>
          {symbols.map((state) => (
            <TickerRow
              key={state.symbol}
              state={state}
              selected={state.symbol === selected}
              onSelect={onSelect}
              showRenderCount={showRenderCount}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

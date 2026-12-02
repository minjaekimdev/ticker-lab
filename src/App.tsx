import { useEffect, useState } from "react";
import { feed } from "./feed/marketFeed";
import type { FeedMode, Tick } from "./feed/types";
import { ControlPanel } from "./components/ControlPanel";
import { StatsOverlay } from "./components/StatsOverlay";
import { TickerBoard } from "./components/TickerBoard";
import { OrderBook } from "./components/OrderBook";
import { TradeTape } from "./components/TradeTape";
import { useRenderCount } from "./hooks/useRenderCount";

/** 브라우저가 죽지 않도록 state에 쌓아두는 체결 데이터의 상한 (학습용 안전장치) */
const MAX_TICKS = 2000;
/** 체결 테이프에 표시할 행 수 */
const TAPE_ROWS = 300;

/**
 * ============================================================
 *  이 App은 "일부러 최적화하지 않은" 기준선(baseline)이다.
 *  소스 곳곳의 ⚠️ 주석이 문제 지점이다. 검색: ⚠️
 *  학습 순서는 docs/MISSIONS.md 참고.
 * ============================================================
 */
export default function App() {
  // ⚠️ 문제 1의 주인공: 도착한 모든 체결을 쌓아두는 배열 (안전장치로 최대 MAX_TICKS=2000건).
  //    이 값이 바뀔 때마다 App 전체가 리렌더링되므로 아래 모든 자식이 함께 다시 그려진다.
  //    미션 3에서 제거 대상 — 피드가 이미 최신 상태를 갖고 있으므로 App이 들고 있을 필요가 없다.
  const [ticks, setTicks] = useState<Tick[]>([]);
  // 피드 실행 여부. 컨트롤 패널의 ▶ 시작/■ 정지 버튼과 연결되고, 바뀔 때 feed.start()/stop()이 호출된다.
  const [running, setRunning] = useState(false);
  // 목표 체결량(초당 건수). 컨트롤 패널의 슬라이더와 연결되고, feed.setRate()로 전달된다.
  const [rate, setRate] = useState(500);
  // 발사 방식: "batch"(묶음) | "solo"(개별). 컨트롤 패널의 선택과 연결되고, feed.setMode()로 전달된다.
  const [mode, setMode] = useState<FeedMode>("batch");
  // 호가창에 보여줄 종목(심볼). 티커보드에서 행을 클릭하면 바뀐다. 기본값은 BTC/KRW.
  const [selected, setSelected] = useState("BTC/KRW");
  // 렌더 횟수 뱃지(학습용 계측 도구) 표시 여부. 컨트롤 패널의 체크박스와 연결된다.
  const [showRenderCount, setShowRenderCount] = useState(false);

  const renderCount = useRenderCount("App");

  useEffect(() => {
    // ⚠️ 문제 1: 도착하는 모든 체결을 App의 state에 쌓는다.
    //    체결이 초당 수백 번 도착하면 App 아래 전체 트리가 그만큼 리렌더링된다.
    //
    // ⚠️ 문제 2: 메시지마다 배열 전체 복사([...] 연산) + 뒤쪽 잘라내기(slice).
    //    배열이 클수록 복사 비용도 계속 나간다.

    // 아래가 실행되는 순간 feed.subscribe가 실행되면서 메시지 구독이 발생하고,
    // 동시에 구독을 해제하는 클린업 함수가 반환된다. (marketFeed.ts > marketFeed > subscribe 참고)
    return feed.subscribe((message) => {
      setTicks((prev) => [...prev, ...message].slice(-MAX_TICKS));
    });
  }, []);

  useEffect(() => {
    feed.setRate(rate);
    feed.setMode(mode);
    if (running) {
      feed.start();
    } else {
      feed.stop();
    }
    // 피드를 시작해둔 채로 App이 언마운트되면 타이머는 계속 돈다.
    // 클린업을 통해 해제하기
    return () => feed.stop();
  }, [running, rate, mode]);

  // ⚠️ 문제 3: 렌더링할 때마다 파생 데이터를 전부 새로 만든다.
  const symbols = feed.getSymbols();
  const tapeTicks: Tick[] = [];
  for (let i = ticks.length - 1; i >= 0 && tapeTicks.length < TAPE_ROWS; i--) {
    tapeTicks.push(ticks[i]);
  }
  const selectedState = symbols.find((s) => s.symbol === selected);

  return (
    <div className="app">
      <StatsOverlay />

      <header className="app-header">
        <h1>
          실시간 시세 피드{" "}
          <small>React 최적화 실험실 · 미션 노트: docs/MISSIONS.md</small>
        </h1>
      </header>

      <ControlPanel
        running={running}
        rate={rate}
        mode={mode}
        showRenderCount={showRenderCount}
        onRunningChange={setRunning}
        onRateChange={setRate}
        onModeChange={setMode}
        onShowRenderCountChange={setShowRenderCount}
      />

      <main className="layout">
        <section className="panel">
          <div className="panel-title">
            티커보드 (48종목)
            {showRenderCount && (
              <span className="rc-badge">App 렌더 {renderCount}</span>
            )}
          </div>
          <TickerBoard
            symbols={symbols}
            selected={selected}
            onSelect={setSelected}
            showRenderCount={showRenderCount}
          />
        </section>

        <div className="right-col">
          <section className="panel">
            <div className="panel-title">호가창 — {selected}</div>
            <OrderBook
              state={selectedState}
              showRenderCount={showRenderCount}
            />
          </section>

          <section className="panel">
            <div className="panel-title">체결 테이프 (최근 {TAPE_ROWS}건)</div>
            <TradeTape ticks={tapeTicks} showRenderCount={showRenderCount} />
          </section>
        </div>
      </main>
    </div>
  );
}

import type { FeedMode } from "../feed/types";

interface ControlPanelProps {
  running: boolean;
  rate: number;
  mode: FeedMode;
  showRenderCount: boolean;
  onRunningChange: (running: boolean) => void;
  onRateChange: (rate: number) => void;
  onModeChange: (mode: FeedMode) => void;
  onShowRenderCountChange: (show: boolean) => void;
}

const RATE_PRESETS = [100, 500, 1000, 3000, 5000];

/**
 * 피드를 조종하는 패널.
 * - 시작/정지
 * - 초당 체결량 프리셋 (100 ~ 5000)
 * - 발사 방식: 묶음(현실적) vs 개별(최악의 시나리오)
 * - 렌더 횟수 뱃지 표시 (학습용)
 */
export function ControlPanel({
  running,
  rate,
  mode,
  showRenderCount,
  onRunningChange,
  onRateChange,
  onModeChange,
  onShowRenderCountChange,
}: ControlPanelProps) {
  return (
    <div className="control-panel">
      <button
        className={`primary-btn ${running ? "stop" : "start"}`}
        onClick={() => onRunningChange(!running)}
      >
        {running ? "■ 정지" : "▶ 시작"}
      </button>

      <div className="group">
        <span className="label">체결량/초</span>
        {RATE_PRESETS.map((r) => (
          <button
            key={r}
            className={rate === r ? "chip active" : "chip"}
            onClick={() => onRateChange(r)}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="group">
        <span className="label">발사 방식</span>
        <button
          className={mode === "batch" ? "chip active" : "chip"}
          onClick={() => onModeChange("batch")}
          title="체결 여러 건을 프레임마다 뭉쳐서 전송 (현실적인 거래소)"
        >
          묶음(배치)
        </button>
        <button
          className={mode === "solo" ? "chip active" : "chip"}
          onClick={() => onModeChange("solo")}
          title="체결 1건마다 메시지 1개씩 전송 (raw WebSocket 최악의 시나리오)"
        >
          개별(최악)
        </button>
      </div>

      <label className="group check">
        <input
          type="checkbox"
          checked={showRenderCount}
          onChange={(e) => onShowRenderCountChange(e.target.checked)}
        />
        렌더 횟수 뱃지
      </label>
    </div>
  );
}

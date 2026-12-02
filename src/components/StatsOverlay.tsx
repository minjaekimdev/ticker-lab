import { useEffect, useState } from "react";
import { feed } from "../feed/marketFeed";

interface Stats {
  fps: number;
  longTasks: number;
  tps: number;
  mps: number;
}

/**
 * 화면 오른쪽 위에 떠 있는 성능 계기판.
 *
 * - FPS:                초당 프레임. 60(또는 모니터 주사율)에 가까울수록 부드럽다.
 * - Long Task:          50ms 넘게 메인 스레드를 점유한 작업 수. 많으면 "뚝뚝 끊긴다".
 * - 체결/초:            실제로 UI에 도착한 체결 데이터 건수.
 * - 메시지/초:          도착한 메시지(프레임) 수. 60 근처면 묶음, 수백이면 개별 모드.
 *
 * 이 컴포넌트 자체는 0.5초에 한 번만 화면을 갱신하므로 계측 부담이 거의 없다.
 */
export function StatsOverlay() {
  const [stats, setStats] = useState<Stats>({ fps: 0, longTasks: 0, tps: 0, mps: 0 });

  useEffect(() => {
    const WINDOW_MS = 500;

    let frames = 0;
    let longTasks = 0;
    let ticks = 0;
    let messages = 0;

    let raf = requestAnimationFrame(function loop() {
      frames += 1;
      raf = requestAnimationFrame(loop);
    });

    // 50ms 넘게 끌리는 작업(long task)을 브라우저에게 보고받는다
    const observer = new PerformanceObserver((list) => {
      longTasks += list.getEntries().length;
    });
    observer.observe({ entryTypes: ["longtask"] });

    const unsubscribe = feed.subscribe((message) => {
      ticks += message.length;
      messages += 1;
    });

    const timer = setInterval(() => {
      setStats({
        fps: Math.round(frames / (WINDOW_MS / 1000)),
        longTasks,
        tps: Math.round(ticks / (WINDOW_MS / 1000)),
        mps: Math.round(messages / (WINDOW_MS / 1000)),
      });
      frames = 0;
      longTasks = 0;
      ticks = 0;
      messages = 0;
    }, WINDOW_MS);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      unsubscribe();
      clearInterval(timer);
    };
  }, []);

  const fpsClass = stats.fps < 25 ? "bad" : stats.fps < 50 ? "warn" : "good";

  return (
    <div className="stats-overlay" role="status">
      <div className={`stat-fps ${fpsClass}`}>{stats.fps} FPS</div>
      <div className="stat-row">
        <span>Long Task</span>
        <b>{stats.longTasks}</b>
      </div>
      <div className="stat-row">
        <span>체결/초</span>
        <b>{stats.tps}</b>
      </div>
      <div className="stat-row">
        <span>메시지/초</span>
        <b>{stats.mps}</b>
      </div>
    </div>
  );
}

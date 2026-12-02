import { bumpRenderCount } from "./renderCounter";

/**
 * 학습용 계측 도구: 컴포넌트가 "지금까지 총 몇 번 렌더링됐는지" 센다.
 *
 * 사용법:
 *   const renderCount = useRenderCount("내컴포넌트");
 *   {showRenderCount && <span className="rc-badge">{renderCount}</span>}
 *
 * 최적화가 잘됐다면 필요한 컴포넌트만 아주 가끔 증가해야 한다.
 * 반대로 리렌더링이 남발되면 이 숫자가 폭주한다 — 그걸 보는 게 목적.
 *
 * 참고: 렌더링 도중에 세는 순수하지 않은 동작이라 실제 서비스에선 쓰지 마세요.
 * (학습/실습 목적으로만 사용)
 */
export function useRenderCount(key: string): number {
  return bumpRenderCount(key);
}

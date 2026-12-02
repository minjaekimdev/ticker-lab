/**
 * 렌더 횟수를 모아두는 아주 단순한 저장소.
 * (useRenderCount 훅이 내부적으로 사용한다)
 */
const renderCounts = new Map<string, number>();

export function bumpRenderCount(key: string): number {
  const next = (renderCounts.get(key) ?? 0) + 1;
  renderCounts.set(key, next);
  return next;
}

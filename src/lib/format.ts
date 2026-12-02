/** 숫자/시간을 화면에 보기 좋게 바꿔주는 헬퍼들 */

const compactFormatter = new Intl.NumberFormat("ko-KR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** 가격: 1,234,567 처럼 천 단위 콤마. 작은 가격은 소수점 허용 */
export function formatPrice(price: number): string {
  const digits = price < 1 ? 4 : price < 100 ? 2 : 0;
  return price.toLocaleString("ko-KR", { maximumFractionDigits: digits });
}

/** 등락률: +1.23% / -0.45% */
export function formatPct(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

/** 체결 수량: 소수 4자리 */
export function formatSize(size: number): string {
  return size.toFixed(4);
}

/** 큰 숫자 축약: 1234567 -> 123.5만 */
export function formatCompact(value: number): string {
  return compactFormatter.format(value);
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}

/** 시각: 14:03:27.482 */
export function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

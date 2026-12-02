/**
 * 피드가 주고받는 데이터의 모양을 정의한다.
 * 실제 거래소 WebSocket이 주는 데이터와 비슷한 구조로 만들었다.
 */

/** 체결 방향 (사려고 하는 건지, 팔려고 하는 건지) */
export type Side = "buy" | "sell";

/** 체결(트레이드) 1건. "이 가격에 이 수량만큼 거래가 체결됐다"는 기록 */
export interface Tick {
  id: number;
  symbol: string; // 예: "BTC/KRW"
  price: number; // 체결 가격 (KRW)
  size: number; // 체결 수량
  side: Side; // 방향
  ts: number; // 체결 시각 (밀리초)
}

/** 심볼(코인) 하나의 최신 상태. 피드가 내부에서 항상 최신으로 유지한다. */
export interface SymbolState {
  symbol: string;
  price: number; // 현재가
  prevClose: number; // 시작 기준가 (등락률 계산용)
  dayHigh: number;
  dayLow: number;
  volume: number; // 누적 체결량
  history: number[]; // 최근 가격 이력 (스파크라인 그리기용)
}

/**
 * 구독자에게 전달되는 "메시지".
 * 실제 거래소도 체결 여러 건을 하나의 프레임에 뭉쳐 보내므로 배열 형태다.
 */
export type FeedMessage = readonly Tick[];

/** 메시지를 받는 함수. subscribe()의 반환값으로 구독을 끊을 수 있다. */
export type FeedListener = (message: FeedMessage) => void;

/**
 * 발사 방식:
 * - "batch": 체결 여러 건을 16ms(≈프레임 1개)마다 뭉쳐 보냄 (현실적인 시나리오)
 * - "solo":  체결 1건마다 메시지 1개씩 따로 보냄 (raw WebSocket 최악의 시나리오)
 */
export type FeedMode = "batch" | "solo";

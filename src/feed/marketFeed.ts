import type { FeedListener, FeedMessage, FeedMode, SymbolState, Tick } from "./types";

/** 스파크라인에 남길 최근 가격 개수 */
const HISTORY_LENGTH = 40;

/** 데이터가 도착하는 주기(ms). 대략 화면 주사율(60Hz)의 한 프레임 간격 */
const FRAME_MS = 16;

/** 초당 체결 건수를 프레임당 건수로 환산 */
const FIRES_PER_SECOND = 1000 / FRAME_MS;

/** [티커, 시작 가격(KRW), 체결 가중치] — 가중치가 클수록 체결이 자주 몰린다 */
const MAJOR: Array<[string, number, number]> = [
  ["BTC/KRW", 96_800_000, 20],
  ["ETH/KRW", 3_590_000, 12],
  ["SOL/KRW", 245_000, 9],
  ["XRP/KRW", 3_150, 8],
  ["DOGE/KRW", 385, 7],
  ["ADA/KRW", 1_120, 5],
  ["AVAX/KRW", 42_500, 4],
  ["DOT/KRW", 8_900, 4],
  ["LINK/KRW", 26_400, 4],
  ["TRX/KRW", 415, 3],
  ["SUI/KRW", 4_050, 3],
  ["PEPE/KRW", 0.085, 3],
];

const ALTS = [
  "ATOM", "NEAR", "APT", "ARB", "OP", "INJ", "SEI", "TIA", "STX", "FIL",
  "ETC", "BCH", "LTC", "UNI", "AAVE", "MKR", "GRT", "SAND", "MANA", "AXS",
  "EOS", "XTZ", "ALGO", "ICP", "HBAR", "VET", "THETA", "FTM", "RUNE", "KAVA",
  "ZIL", "ENJ", "CRV", "SNX", "BLUR", "GAS",
];

/** 업비트식 호가 단위: 가격 구간마다 가격을 끊는 단위가 다르다 */
function quoteUnit(price: number): number {
  if (price >= 1_000_000) return 1000;
  if (price >= 100_000) return 100;
  if (price >= 10_000) return 10;
  if (price >= 1_000) return 5;
  if (price >= 100) return 1;
  if (price >= 1) return 0.1;
  return 0.0001;
}

function normalizePrice(price: number): number {
  const unit = quoteUnit(price);
  return Math.round(price / unit) * unit;
}

function buildSeedStates(): SymbolState[] {
  const seeds: Array<[string, number, number]> = MAJOR.map((row) => [...row] as [string, number, number]);
  ALTS.forEach((ticker, i) => {
    // 이름 순서만으로 그럴듯한 가격 분포를 만든다 (50,000원부터 기하급수적으로 감소)
    const price = Math.max(1, Math.round(50_000 / Math.pow(1.35, i)));
    seeds.push([`${ticker}/KRW`, price, 1]);
  });

  return seeds.map(([symbol, price]) => ({
    symbol,
    price,
    prevClose: price,
    dayHigh: price,
    dayLow: price,
    volume: 0,
    history: [price],
  }));
}

/**
 * 시장 데이터 피드 시뮬레이터.
 *
 * 실제 서비스라면 WebSocket으로 받을 데이터를 대신 만들어내는 계층이다.
 * - UI(React)는 이 클래스가 무엇을 하든 신경 쓰지 않는다. 그저 메시지를 구독할 뿐.
 * - 심볼별 최신 상태도 여기서 유지하므로, 나중에 UI가 "스토어"로 바로 붙을 수 있다.
 */
export class MarketFeed {
  /** 목표 체결량 (초당 건수) */
  rate = 500;

  /** 발사 방식: "batch" | "solo" */
  mode: FeedMode = "batch";

  /**
   * 심볼별 최신 상태 저장소. key: "BTC/KRW" 같은 심볼 문자열, value: 그 종목의 SymbolState.
   * 체결이 일어날 때마다 해당 심볼의 값을 "새 객체"로 교체한다(참조가 바뀌어야 변화 감지 가능).
   * 피드가 스스로 최신 상태를 갖고 있으므로, 미션 3에서 React 밖의 "스토어"로 그대로 쓸 수 있다.
   */
  private states = new Map<string, SymbolState>();

  /**
   * 가중치 뽑기 표. { 심볼, 가중치 누적합(end) }의 목록.
   * pickSymbol()이 0~totalWeight 사이 랜덤 수 r을 뽑아 "r <= end"가 처음 되는 심볼을 고른다.
   * 가중치가 큰 종목(BTC 등)일수록 당첨 구간이 넓어서 체결이 몰린다 — 현실 거래소처럼.
   */
  private pickTable: Array<{ symbol: string; end: number }> = [];

  /** pickTable에 담긴 가중치의 총합. 랜덤 수를 뽑을 범위(0~totalWeight)를 정할 때 사용. */
  private totalWeight = 0;

  /** 구독자 명부. dispatch()가 메시지가 도착할 때마다 여기 등록된 모든 함수를 호출한다.
   *  App(테이프용)과 StatsOverlay(계기판용)처럼 서로 모르는 여러 구독자가 공존할 수 있다. */
  private listeners = new Set<FeedListener>();

  /** getSymbols()의 결과 캐시. 체결이 일어나기 전까지는 "같은 배열 참조"를 돌려주기 위함.
   *  매번 새 배열을 만들면 참조가 계속 바뀌어 React에서 무한 렌더링 위험이 있다(미션 3 참고).
   *  generateTick()에서 상태를 바꾼 뒤 null로 무효화 → 다음 호출 때 새로 만든다. */
  private cache: SymbolState[] | null = null;

  /** 체결 고유 번호 카운터. 체결 1건마다 1씩 늘려 Tick.id로 부여한다 (테이프 행 식별용). */
  private tickId = 0;

  /** 피드 실행 스위치. start()/stop()이 토글하고, schedule()/fire()가 이 값을 보고 작동 여부를 판단한다. */
  private running = false;

  /** 현재 걸려 있는 setTimeout 예약표(타이머 id). stop()이 clearTimeout으로
   *  "이미 예약된 다음 fire"를 취소하기 위해 저장해둔다. 없으면 정지해도 한 번은 더 실행된다. */
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** 다음 fire가 실행되어야 할 계획 시각(ms). schedule()이 호출될 때마다 16ms씩 누적시켜
   *  "프레임 1개 간격"의 일정한 리듬을 유지하는 기준점이다. */
  private nextFireAt = 0;

  /**
   * 개별 모드에서 체결 1건 = 메시지 1개로 처리하기 위한 통로.
   * setTimeout은 최소 간격이 ~4ms로 제한(클램프)되지만,
   * MessageChannel의 메시지는 그런 제한 없이 건건이 별도 태스크로 처리된다.
   * → 실제 WebSocket으로 메시지가 폭풍처럼 쏟아지는 상황을 충실히 재현한다.
   */
  private channel = new MessageChannel();
  /** solo 모드에서 이번 프레임에 만든 체결들의 대기줄.
   *  onmessage 핸들러가 여기서 한 건씩 shift()해 "메시지 1개"로 배달하고,
   *  큐가 비면 schedule()로 다음 프레임의 fire를 예약한다. */
  private soloQueue: Tick[] = [];

  constructor() {
    for (const state of buildSeedStates()) {
      this.states.set(state.symbol, state);
    }
    let acc = 0;
    for (const [symbol, , weight] of MAJOR) {
      acc += weight;
      this.pickTable.push({ symbol, end: acc });
    }
    for (const [symbol, , weight] of ALTS.map((t) => [`${t}/KRW`, 0, 1] as [string, number, number])) {
      acc += weight;
      this.pickTable.push({ symbol, end: acc });
    }
    this.totalWeight = acc;

    this.channel.port1.onmessage = () => {
      if (!this.running) {
        this.soloQueue.length = 0;
        return;
      }
      const next = this.soloQueue.shift();
      if (next === undefined) {
        this.schedule();
        return;
      }
      this.dispatch([next]);
      if (this.soloQueue.length > 0) {
        this.channel.port2.postMessage(null);
      } else {
        this.schedule();
      }
    };
  }

  get isRunning(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.nextFireAt = performance.now();
    this.schedule();
  }

  stop(): void {
    this.running = false;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  setRate(rate: number): void {
    this.rate = rate;
  }

  setMode(mode: FeedMode): void {
    this.mode = mode;
  }

  /** 메시지 구독. 반환된 함수를 호출하면 구독이 해제된다. */
  subscribe(listener: FeedListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** 심볼 상태 스냅샷. 체결이 일어나기 전까지는 항상 같은 배열을 돌려준다. */
  getSymbols(): SymbolState[] {
    if (!this.cache) this.cache = [...this.states.values()];
    return this.cache;
  }

  getSymbol(symbol: string): SymbolState | undefined {
    return this.states.get(symbol);
  }

  /** 다음 발사 시각을 정한다. 타이머를 매번 16ms 뒤로 걸어 "프레임마다 도착"을 흉내 낸다. */
  private schedule(): void {
    if (!this.running) return;
    const now = performance.now();
    // this.nextFireAt - now는 음수 -> 타이머를 16ms를 뒤로 건다는 것의 의미?
    const delay = Math.max(0, this.nextFireAt - now);
    this.timer = setTimeout(this.fire, delay);
    this.nextFireAt = Math.max(now, this.nextFireAt) + FRAME_MS;
  }

  private fire = (): void => {
    if (!this.running) return;
    // 초당 rate 장을 체결해야 한다면 한 번 왕복(프레임)마다 몇 장이 필요한지
    const count = Math.max(1, Math.round(this.rate / FIRES_PER_SECOND));

    if (this.mode === "batch") {
      const batch: Tick[] = [];
      for (let i = 0; i < count; i++) batch.push(this.generateTick());
      this.dispatch(batch);
      this.schedule();
      return;
    }

    // 개별 모드: 체결 1건 = 메시지 1개. 태스크 하나하나가 별도 이벤트로 처리되므로
    // (React 입장에서는) 메시지당 렌더링 1회가 발생하는 최악의 시나리오다.
    const ticks: Tick[] = [];
    for (let i = 0; i < count; i++) ticks.push(this.generateTick());
    this.soloQueue = ticks;
    this.channel.port2.postMessage(null);
  };

  private dispatch(message: FeedMessage): void {
    for (const listener of this.listeners) {
      listener(message);
    }
  }

  /** 체결 1건을 만들고, 그 심볼의 상태를 갱신한다. */
  private generateTick(): Tick {
    const symbol = this.pickSymbol();
    const prev = this.states.get(symbol);
    if (!prev) throw new Error(`알 수 없는 심볼: ${symbol}`);

    // 소폭 랜덤 워크 + 아주 가끔 큰 점프
    const jump = Math.random() < 0.02 ? 0.008 : 0;
    const jumpDirection = Math.random() < 0.5 ? -1 : 1;
    const ratio = 1 + (Math.random() - 0.5) * 0.002 + jump * jumpDirection;
    const price = normalizePrice(Math.max(quoteUnit(prev.price), prev.price * ratio));

    const big = prev.price > 1_000_000 ? 0.8 : 500;
    const size = Number((Math.random() ** 2 * big + 0.0001).toFixed(4));

    const tick: Tick = {
      id: ++this.tickId,
      symbol,
      price,
      size,
      side: price >= prev.price ? "buy" : "sell",
      ts: Date.now(),
    };

    const history = prev.history.length >= HISTORY_LENGTH ? prev.history.slice(1) : prev.history.slice();
    history.push(price);

    // 상태를 "새 객체"로 갈아끼운다. 참조가 바뀌므로 UI가 변화를 감지하기 쉽다.
    this.states.set(symbol, {
      ...prev,
      price,
      dayHigh: Math.max(prev.dayHigh, price),
      dayLow: Math.min(prev.dayLow, price),
      volume: Number((prev.volume + size).toFixed(4)),
      history,
    });
    this.cache = null;

    return tick;
  }

  private pickSymbol(): string {
    const r = Math.random() * this.totalWeight;
    for (const entry of this.pickTable) {
      if (r <= entry.end) return entry.symbol;
    }
    return this.pickTable[this.pickTable.length - 1].symbol;
  }
}

/** 앱 전체에서 하나의 피드 인스턴스를 공유한다 */
export const feed = new MarketFeed();

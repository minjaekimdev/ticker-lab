import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

/**
 * 참고: 이 프로젝트에서는 성능 측정의 순수성을 위해 StrictMode를 일부러 끄고 출발한다.
 * StrictMode는 개발 모드에서 렌더링을 2번씩 실행해서 "렌더 횟수" 계측이 2배로 튄다.
 * 실제 서비스 개발에서는 StrictMode를 켜는 것을 권장한다 (버그를 일찍 잡아줌).
 */
createRoot(document.getElementById("root")!).render(<App />);

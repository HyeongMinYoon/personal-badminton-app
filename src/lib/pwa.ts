/**
 * 휴대폰 홈 화면에 설치해 쓰는 앱으로 동작하게 하는 부분.
 * - 서비스 워커를 등록해 앱 파일을 기기에 저장하고(오프라인에서도 열림), 새 판이 올라오면 받아서 바꾼다.
 * - 브라우저에 저장 공간을 지우지 말아 달라고 요청한다.
 * 기록은 localStorage에 그대로 있고, 판이 바뀌어도 주소가 같으면 같은 기록을 읽는다.
 */
export function startApp(): void {
  if (!import.meta.env.PROD) return;
  // 저장 공간이 부족할 때 브라우저가 이 앱의 기록을 지우지 않도록 요청한다. 지원하지 않거나 거절해도 그대로 쓴다.
  try {
    void navigator.storage?.persist?.().catch(() => {});
  } catch {
    // 일부 환경(끼워 넣은 화면 등)에서는 요청 자체가 막힌다.
  }
  // 다른 화면 안에 끼워 넣어 보여줄 때(미리보기)는 서비스 워커를 쓰지 않는다.
  if (!('serviceWorker' in navigator) || window.self !== window.top) return;

  // 화면을 맡은 서비스 워커가 바뀌면 새 판의 파일로 다시 연다.
  // 입력하던 내용이 사라지지 않게, 아직 아무것도 누르지 않았을 때만 바로 다시 열고
  // 그 밖에는 앱이 화면 뒤로 갔을 때 다시 연다.
  let controlled = navigator.serviceWorker.controller !== null;
  let touched = false;
  let waiting = false;
  const reload = () => window.location.reload();
  const markTouched = () => {
    touched = true;
  };
  window.addEventListener('pointerdown', markTouched, { once: true, capture: true });
  window.addEventListener('keydown', markTouched, { once: true, capture: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // 처음 설치할 때는 이미 최신 파일로 열려 있으므로 다시 열지 않는다.
    if (!controlled) {
      controlled = true;
      return;
    }
    if (!touched || document.visibilityState === 'hidden') reload();
    else waiting = true;
  });

  const register = () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'hidden') {
            if (waiting) reload();
            return;
          }
          // 앱으로 돌아올 때마다 새 판이 있는지 확인한다.
          registration.update().catch(() => {});
        });
      })
      .catch(() => {
        // 서비스 워커를 쓸 수 없는 환경에서는 일반 웹 화면으로 쓴다.
      });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

// 서비스 워커: 앱 파일을 기기에 저장해 두고, 새 판이 올라오면 파일만 바꾼다.
// 기록(localStorage)은 읽거나 쓰지 않는다.
// 아래 두 값은 빌드할 때 vite.config.ts가 채운다.
const BUILD = '__BUILD_ID__';
const FILES = ['__FILES__'];
const PREFIX = 'badminton-';
const CACHE = PREFIX + BUILD;

// 설치: 이 판의 파일을 모두 새로 받아 이 판의 저장 공간에 넣는다. 하나라도 실패하면 설치하지 않고 이전 판을 계속 쓴다.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

// 활성화: 이전 판의 파일을 지우고, 열려 있는 화면을 이 판이 맡는다.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// 요청: 같은 주소의 파일은 저장해 둔 것을 주고, 없으면 네트워크에서 받는다. 화면을 여는 요청에는 index.html을 준다.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true }))
      .then((hit) => hit || fetch(request)),
  );
});

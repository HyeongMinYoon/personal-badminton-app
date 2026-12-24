import { useEffect, useState } from 'react';
import { healthGames } from '../lib/healthGames';

type HealthState = Awaited<ReturnType<typeof healthGames.state>>;

export function HealthGamesPage() {
  const [status, setStatus] = useState<HealthState>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        void healthGames.state().then(setStatus).catch(() => setMessage('헬스 커넥트 상태를 확인하지 못했어요.'));
      }
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const run = async (action: () => Promise<HealthState>, success: (state: HealthState) => string) => {
    setBusy(true);
    setMessage('');
    try {
      const result = await action();
      setStatus(result);
      setMessage(success(result));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '연동 상태를 바꾸지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app">
      <section className="backup">
        <a className="btn btn--quiet" href="./">캘린더로 돌아가기</a>
        <h1>삼성 헬스 경기 수 추정</h1>
        <p>삼성 헬스 설정의 헬스 커넥트에서 운동과 심박 공유를 켜 주세요. 등록한 체육관에 머문 시간 안의 운동만 사용해요.</p>
        {status && !status.available && <p>이 휴대폰에서 헬스 커넥트를 설치하거나 업데이트한 뒤 다시 열어 주세요.</p>}
        {status?.available && !status.linked && (
          <button className="btn btn--primary" type="button" disabled={busy}
            onClick={() => void run(() => healthGames.authorize(), (result) => result.linked ? '삼성 헬스를 연결했어요.' : '운동과 심박 읽기 권한을 모두 허용해 주세요.')}>
            삼성 헬스 연결
          </button>
        )}
        {status?.linked && <>
          <p>{status.background
            ? '앱을 닫아도 안드로이드가 허용하는 주기에 맞춰 운동 정보를 확인해요.'
            : '운동을 마치고 이 앱을 열면 동기화된 운동 정보를 확인해요.'}</p>
          {status.backgroundAvailable && !status.background && (
            <button className="btn btn--tonal" type="button" disabled={busy}
              onClick={() => void run(() => healthGames.authorizeBackground(), (result) => result.background ? '백그라운드 동기화를 켰어요.' : '앱을 열 때 운동 기록을 확인해요.')}>
              백그라운드 동기화 켜기
            </button>
          )}
          <button className="btn btn--quiet" type="button" disabled={busy}
            onClick={() => void run(() => healthGames.disconnect(), () => '삼성 헬스 연동을 껐어요.')}>연동 끄기</button>
        </>}
        {message && <p role="status">{message}</p>}
      </section>
    </main>
  );
}

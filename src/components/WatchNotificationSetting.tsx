import { useEffect, useState } from 'react';
import { watchResults, type WatchNotificationState } from '../lib/watchResults';

export function WatchNotificationSetting() {
  const [status, setStatus] = useState<WatchNotificationState>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        void watchResults.notificationState().then(setStatus).catch(() => setMessage('워치 승패 알림 설정을 읽지 못했어요.'));
      }
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const run = async (action: () => Promise<WatchNotificationState | void>) => {
    setBusy(true);
    setMessage('');
    try {
      const next = await action();
      if (next) {
        setStatus(next);
        if (!next.allowed) setMessage('휴대폰 설정에서 배드민턴 기록의 알림을 허용해 주세요.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '워치 알림 설정을 바꾸지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="watch-notification-setting">
      <h2>워치 승패 알림</h2>
      {status?.enabled ? (
        <p>{status.inside ? (status.visible ? '폰에 승패 알림이 떠 있어요.' : '현재 체육관에 있어요. 알림을 다시 보낼 수 있어요.')
          : '켜져 있어요. 등록한 체육관에 들어가면 알림을 보내요. 에이원은 제외돼요.'}</p>
      ) : <p>한 번 켜두면 등록한 체육관에 들어갈 때마다 알림을 보내요. 에이원은 제외돼요.</p>}
      <button className="btn btn--tonal" type="button" disabled={busy || !status}
        onClick={() => void run(() => status?.enabled ? watchResults.disableNotification() : watchResults.enableNotification())}>
        {status?.enabled ? '워치 승패 알림 끄기' : '워치 승패 알림 켜기'}
      </button>
      {status?.enabled && status.allowed && status.inside && !status.visible && (
        <button className="btn btn--quiet" type="button" disabled={busy} onClick={() => void run(() => watchResults.enableNotification())}>
          알림 다시 보내기
        </button>
      )}
      {status && !status.allowed && (
        <button className="btn btn--quiet" type="button" disabled={busy} onClick={() => void run(() => watchResults.notificationSettings())}>
          휴대폰 알림 설정
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

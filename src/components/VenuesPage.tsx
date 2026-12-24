import { useEffect, useState, type FormEvent } from 'react';
import { addableTypes, knownPlaces } from '../lib/activities';
import { loadData } from '../lib/storage';
import { venueVisits, type Venue, type VenueMonitorState } from '../lib/venueVisits';
import { DeleteButton } from './DeleteButton';
import { WatchNotificationSetting } from './WatchNotificationSetting';

const detectionTime = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
const eventLabels: Record<number, string> = { 1: '도착', 2: '퇴장', 4: '1시간 체류' };

export function VenuesPage() {
  const [monitor, setMonitor] = useState<VenueMonitorState>();
  const [editing, setEditing] = useState<Venue | 'new' | null>(null);
  const [position, setPosition] = useState<{ latitude: string; longitude: string }>({ latitude: '', longitude: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [places] = useState(() => knownPlaces(loadData().activities).filter((place) => addableTypes(place).includes('game')));

  const refresh = async () => setMonitor(await venueVisits.state());
  useEffect(() => {
    const refreshOnOpen = () => {
      if (document.visibilityState === 'visible') {
        void venueVisits.state().then(setMonitor).catch(() => setMessage('체육관 설정을 읽지 못했어요.'));
      }
    };
    refreshOnOpen();
    document.addEventListener('visibilitychange', refreshOnOpen);
    window.addEventListener('focus', refreshOnOpen);
    const interval = window.setInterval(refreshOnOpen, 15_000);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshOnOpen);
      window.removeEventListener('focus', refreshOnOpen);
    };
  }, []);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '작업을 완료하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const edit = (venue: Venue | 'new') => {
    setMessage('');
    setPosition(venue === 'new' ? { latitude: '', longitude: '' } : {
      latitude: String(venue.latitude), longitude: String(venue.longitude),
    });
    setEditing(venue);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      await venueVisits.saveVenue({
        id: editing && editing !== 'new' ? editing.id : undefined,
        club: String(form.get('club')).trim(),
        name: String(form.get('name')).trim(),
        latitude: Number(position.latitude),
        longitude: Number(position.longitude),
        radius: Number(form.get('radius')),
        enabled: form.get('enabled') === 'on',
      });
      setEditing(null);
    });
  };

  return (
    <main className="app">
      <section className="backup venues">
        <a className="btn btn--quiet" href="./">캘린더로 돌아가기</a>
        <h1>자동 기록 설정</h1>
        <p>등록한 체육관에서 1시간 머물면 연결된 클럽에 게임 활동이 추가돼요. 에이원은 레슨으로 추가돼요. 위치와 기록은 휴대폰에 저장돼요.</p>
        {monitor && !monitor.precise && <>
          <p>체육관 방문을 감지하려면 정확한 위치를 허용해 주세요.</p>
          <button className="btn btn--tonal" type="button" disabled={busy} onClick={() => void run(async () => {
            const permission = await venueVisits.requestPosition();
            if (!permission.precise) setMessage('안드로이드 앱 설정에서 정확한 위치를 켤 수 있어요.');
          })}>위치 권한 요청</button>
        </>}
        {monitor && !monitor.background && <>
          <p>화면이 꺼져 있을 때도 감지하려면 앱 권한의 위치에서 ‘항상 허용’을 선택해 주세요.</p>
          <button className="btn btn--tonal" type="button" disabled={busy} onClick={() => void run(() => venueVisits.openSettings())}>안드로이드 앱 설정</button>
        </>}
        {monitor?.locationEnabled === false && <>
          <p>휴대폰 위치가 꺼져 있어 체육관 방문을 감지할 수 없어요.</p>
          <button className="btn btn--tonal" type="button" disabled={busy} onClick={() => void run(() => venueVisits.openLocationSettings())}>휴대폰 위치 설정</button>
        </>}
        {monitor?.monitorError && monitor.background && monitor.locationEnabled && (
          <p role="status">위치 감지 등록을 다시 시도할 예정이에요.
            {monitor.monitorErrorCode > 0 && ` (오류 ${monitor.monitorErrorCode})`}
          </p>
        )}
        {!!monitor?.registeredAt && <p>마지막 감지 등록 {detectionTime.format(monitor.registeredAt)}</p>}
        {!editing && !!monitor?.preset?.length && <>
          <p>{monitor.preset.map(({ name }) => name).join(' · ')}</p>
          <button className="btn btn--primary" type="button" disabled={busy || !monitor.background} onClick={() => void run(async () => {
            await venueVisits.enablePreset();
            setMessage(`체육관 ${monitor.preset.length}곳의 자동 기록을 켰어요.`);
          })}>{monitor.preset.length}곳 등록하고 자동 기록 켜기</button>
        </>}
        {monitor?.venues.some((venue) => venue.enabled) && monitor.background && monitor.locationEnabled &&
          <button type="button" className="btn btn--tonal" disabled={busy} onClick={() => void run(async () => {
            await venueVisits.restartMonitoring();
            setMessage('자동 기록을 다시 시작했어요.');
          })}>감지 다시 시작</button>}
        {editing ? (
          <form className="venue-form" onSubmit={submit}>
            <fieldset disabled={busy}>
              <label>클럽
                <select className="career__input" name="club" defaultValue={editing === 'new' ? places[0] : editing.club}>
                  {[...(editing !== 'new' && !places.includes(editing.club) ? [editing.club] : []), ...places].map((place) => (
                    <option key={place}>{place}</option>
                  ))}
                </select>
              </label>
              <label>체육관 이름<input className="career__input" name="name" maxLength={60} required defaultValue={editing === 'new' ? '' : editing.name} /></label>
              <button className="btn btn--tonal" type="button" onClick={() => void run(async () => {
                const permission = await venueVisits.requestPosition();
                if (!permission.precise) throw new Error('현재 위치를 읽으려면 정확한 위치를 허용해 주세요.');
                const current = await venueVisits.currentPosition();
                setPosition({ latitude: current.latitude.toFixed(6), longitude: current.longitude.toFixed(6) });
              })}>현재 위치 사용</button>
              <div className="venue-coordinates">
                <label>위도<input className="career__input" type="number" step="any" min={-90} max={90} required value={position.latitude}
                  onChange={(event) => setPosition({ ...position, latitude: event.target.value })} /></label>
                <label>경도<input className="career__input" type="number" step="any" min={-180} max={180} required value={position.longitude}
                  onChange={(event) => setPosition({ ...position, longitude: event.target.value })} /></label>
              </div>
              <label>감지 반경(m)<input className="career__input" name="radius" type="number" min={100} max={500} required defaultValue={editing === 'new' ? 150 : editing.radius} /></label>
              <label className="venue-check"><input type="checkbox" name="enabled" disabled={!monitor?.background}
                defaultChecked={monitor?.background && (editing === 'new' || editing.enabled)} /> 자동 기록 켜기</label>
              <button className="btn btn--primary" type="submit">체육관 저장</button>
              <button className="btn btn--quiet" type="button" onClick={() => setEditing(null)}>취소</button>
            </fieldset>
          </form>
        ) : monitor && (
          <>
            <ul className="venue-list">
              {monitor.venues.map((venue) => {
                const lastEvent = monitor.lastEvents?.[venue.id];
                const monitoring = venue.enabled && monitor.background && monitor.locationEnabled;
                return (
                  <li key={venue.id}>
                    <strong>{venue.name}</strong>
                    <p>{venue.club} · {venue.radius}m · {monitoring ? (monitor.monitorError ? '감지 복구 대기' : '감지 켜짐') : '감지 꺼짐'}</p>
                    {lastEvent && eventLabels[lastEvent.transition] && <p>마지막 감지 {eventLabels[lastEvent.transition]} · {detectionTime.format(lastEvent.time)}</p>}
                    <button type="button" className="btn btn--tonal" disabled={busy} onClick={() => edit(venue)}>수정</button>
                    {!busy && <DeleteButton quiet question={`${venue.name}의 감지 설정을 삭제할까요?`} onConfirm={() => void run(() => venueVisits.deleteVenue({ id: venue.id }))} />}
                  </li>
                );
              })}
            </ul>
            <button className="btn btn--primary" type="button" disabled={busy} onClick={() => edit('new')}>체육관 등록</button>
          </>
        )}
        {message && <p role="status">{message}</p>}
        <WatchNotificationSetting />
      </section>
    </main>
  );
}

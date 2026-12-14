import { useState } from 'react';
import { exportBackup, readBackup, restoreBackup } from '../lib/backup';
import { toISODate } from '../lib/date';
import { isAndroidApp, venueVisits } from '../lib/venueVisits';

export function BackupPage() {
  const [message, setMessage] = useState('');
  const [candidate, setCandidate] = useState<{ file: string; summary: string } | null>(null);
  const [restored, setRestored] = useState(false);
  const [reading, setReading] = useState(false);

  const download = async () => {
    try {
      const file = exportBackup();
      if (file === null) {
        setMessage('이 앱에 저장된 기록이 없어요.');
        return;
      }
      const filename = `배드민턴-백업-${toISODate(new Date())}.json`;
      if (isAndroidApp) {
        const result = await venueVisits.saveBackupFile({ name: filename, contents: file });
        setMessage(result.saved ? '백업 파일을 저장했어요.' : '');
        return;
      }
      const url = URL.createObjectURL(new Blob([file], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setMessage('다운로드에서 백업 파일을 확인해 주세요.');
    } catch {
      setMessage('저장된 기록을 읽을 수 없어요.');
    }
  };

  const chooseFile = async (file: File) => {
    setReading(true);
    setCandidate(null);
    setMessage('');
    try {
      const contents = await file.text();
      const { data } = readBackup(contents);
      setCandidate({
        file: contents,
        summary: `활동 ${data.activities.length}건 · 경기 ${data.matches.length}건 · 선수 ${data.people.length}명 · 지출 ${data.expenses.length}건 · 기본기 ${data.basics.length}장 · 헬스 종목 ${data.exercises.length}개`,
      });
    } catch (error) {
      setMessage(error instanceof SyntaxError ? '읽을 수 없는 백업 파일이에요.' : error instanceof Error ? error.message : '백업 파일을 열 수 없어요.');
    } finally {
      setReading(false);
    }
  };

  const restore = () => {
    if (!candidate) return;
    try {
      restoreBackup(candidate.file);
      setMessage('복원했어요. 캘린더와 각 메뉴에서 기록을 확인해 주세요.');
      setCandidate(null);
      setRestored(true);
    } catch (error) {
      setMessage(error instanceof DOMException ? '기기에 저장하지 못했어요. 백업 파일을 보관해 주세요.'
        : error instanceof Error ? error.message : '복원하지 못했어요.');
    }
  };

  return (
    <main className="app">
      <section className="backup">
        <a className="btn btn--quiet" href="./">캘린더로 돌아가기</a>
        <h1>기록 백업</h1>
        <p>기록을 입력했던 브라우저에서 전체 백업 파일을 내려받을 수 있어요.</p>
        <button type="button" className="btn btn--primary" onClick={download}>백업 파일 다운로드</button>
        <h2>백업 가져오기</h2>
        <p>저장된 기록이 없는 앱에서 복원할 수 있어요.</p>
        <input type="file" aria-label="백업 파일 선택" accept=".json,application/json" disabled={reading || restored} onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void chooseFile(file);
          event.currentTarget.value = '';
        }} />
        {candidate && <>
          <p>{candidate.summary}</p>
          <button type="button" className="btn btn--primary" onClick={restore}>이 기기에 복원</button>
        </>}
        {message && <p role="status">{message}</p>}
      </section>
    </main>
  );
}

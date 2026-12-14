import { describe, expect, it, vi } from 'vitest';
import { exportBackup, readBackup, restoreBackup } from './backup';
import { emptyData, STORAGE_KEY } from './storage';

const source = JSON.stringify({
  ...emptyData(),
  startDate: '2026-08-21',
  activities: [
    { id: 'game-1', date: '2026-12-14', type: 'game', place: 'REM2', createdAt: '' },
    { id: 'lesson-1', date: '2026-12-14', type: 'lesson', place: '에이원', createdAt: '', note: '드라이브' },
    { id: 'training-1', date: '2026-12-14', type: 'training', place: '집', createdAt: '', drills: { wall: 20 } },
    { id: 'tournament-1', date: '2026-12-13', type: 'tournament', place: null, createdAt: '' },
  ],
  matches: [{ id: 'match-1', activityId: 'game-1', result: 'win', loserScore: 27, partnerId: 'player-1', opponentIds: [], createdAt: '' }],
  people: [{ id: 'player-1', name: '테스트 선수', place: 'REM²', createdAt: '' }],
  expenses: [{ id: 'expense-1', date: '2026-12-14', amount: 3000, category: 'lesson', memo: '', activityId: 'lesson-1', createdAt: '' }],
  basics: [{ id: 'basic-1', text: '스플릿 스텝', status: 'active', createdAt: '' }],
  exercises: ['스쿼트'],
  extraSetting: { theme: 'test' },
}, null, 2);

const backup = exportBackup({ getItem: () => source })!;

describe('기록 백업', () => {
  it('백업과 복원에서 기록과 연결 정보, 추가 필드까지 원문 그대로 옮긴다', () => {
    const target = { getItem: () => null, setItem: vi.fn() };
    expect(readBackup(backup).data.matches[0].partnerId).toBe('player-1');
    restoreBackup(backup, target);
    expect(target.setItem).toHaveBeenCalledExactlyOnceWith(STORAGE_KEY, source);
  });

  it('이미 저장된 값이 있으면 읽을 수 없는 값이라도 덮어쓰지 않는다', () => {
    const target = { getItem: () => 'broken-data', setItem: vi.fn() };
    expect(() => restoreBackup(backup, target)).toThrow('이미');
    expect(target.setItem).not.toHaveBeenCalled();
  });

  it.each([
    '잘못된 파일',
    exportBackup({ getItem: () => source.replace('"schemaVersion": 1', '"schemaVersion": 2') })!,
    exportBackup({ getItem: () => source.replace('"activityId": "game-1"', '"activityId": "missing"') })!,
    exportBackup({ getItem: () => source.replace('"loserScore": 27', '"loserScore": -27') })!,
  ])('읽을 수 없거나 자료가 유실될 백업은 저장하지 않는다', (file) => {
    const target = { getItem: () => null, setItem: vi.fn() };
    expect(() => restoreBackup(file, target)).toThrow();
    expect(target.setItem).not.toHaveBeenCalled();
  });

  it('기기 저장에 실패하면 성공으로 처리하거나 추가 쓰기를 하지 않는다', () => {
    const target = { getItem: () => null, setItem: vi.fn(() => { throw new Error('quota'); }) };
    expect(() => restoreBackup(backup, target)).toThrow('quota');
    expect(target.setItem).toHaveBeenCalledTimes(1);
  });
});

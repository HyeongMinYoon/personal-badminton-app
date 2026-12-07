import { describe, expect, it } from 'vitest';
import { createActivity } from './activities';
import { emptyData, loadData, parseData, saveData, SCHEMA_VERSION, STORAGE_KEY } from './storage';

function memoryStore(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

describe('저장', () => {
  it('저장한 입문일과 활동을 다시 읽는다', () => {
    const store = memoryStore();
    const activity = createActivity({ date: '2026-12-10', type: 'game', place: '수도클럽' });
    expect(saveData({ ...emptyData(), startDate: '2025-08-21', activities: [activity] }, store)).toBe(true);
    const loaded = loadData(store);
    expect(loaded.startDate).toBe('2025-08-21');
    expect(loaded.activities).toEqual([activity]);
    expect(loaded.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('값이 없거나 깨져 있으면 빈 데이터로 시작한다', () => {
    expect(loadData(memoryStore())).toEqual(emptyData());
    expect(parseData('{깨진 값')).toEqual(emptyData());
    expect(parseData('[1,2]')).toEqual(emptyData());
  });

  it('형식이 틀린 활동과 입문일은 제외한다', () => {
    const raw = JSON.stringify({
      startDate: '2025-02-30',
      activities: [
        { id: 'a', date: '2026-12-10', type: 'lesson', place: 'REM2', createdAt: 'x' },
        { id: 'b', date: '2026-13-01', type: 'game' },
        { id: 'c', date: '2026-12-10', type: 'swim' },
        null,
      ],
    });
    const data = parseData(raw);
    expect(data.startDate).toBeNull();
    expect(data.activities.map((a) => a.id)).toEqual(['a']);
  });

  it('이 버전이 모르는 항목은 다시 저장해도 남는다', () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      startDate: null,
      expenses: [{ id: 'e1', amount: 30000 }],
      activities: [{ id: 'a', date: '2026-12-10', type: 'game', place: null, createdAt: '', matchIds: ['m1'] }],
    });
    const store = memoryStore({ [STORAGE_KEY]: raw });
    saveData(loadData(store), store);
    const again = JSON.parse(store.getItem(STORAGE_KEY)!);
    expect(again.expenses).toEqual([{ id: 'e1', amount: 30000 }]);
    expect(again.activities[0].matchIds).toEqual(['m1']);
  });

  it('저장에 실패하면 false를 돌려준다', () => {
    const store = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(saveData(emptyData(), store)).toBe(false);
  });
});

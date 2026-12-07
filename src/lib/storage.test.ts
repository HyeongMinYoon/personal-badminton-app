import { describe, expect, it } from 'vitest';
import { createActivity } from './activities';
import { createBasic } from './basics';
import { createExpense } from './expenses';
import { addPerson, createMatch } from './matches';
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
      trainingPlans: [{ id: 't1', title: '스텝' }],
      activities: [{ id: 'a', date: '2026-12-10', type: 'game', place: null, createdAt: '', matchIds: ['m1'] }],
    });
    const store = memoryStore({ [STORAGE_KEY]: raw });
    saveData(loadData(store), store);
    const again = JSON.parse(store.getItem(STORAGE_KEY)!);
    expect(again.trainingPlans).toEqual([{ id: 't1', title: '스텝' }]);
    expect(again.activities[0].matchIds).toEqual(['m1']);
  });

  it('경기와 사람을 저장하고 다시 읽는다', () => {
    const store = memoryStore();
    const activity = createActivity({ date: '2026-12-10', type: 'game', place: '수도클럽' });
    const { people, person } = addPerson([], '김민수', '수도클럽');
    const match = createMatch(activity.id, { result: 'loss', loserScore: 27, partnerId: person!.id, opponentIds: [] });
    saveData({ ...emptyData(), activities: [activity], matches: [match], people }, store);
    const loaded = loadData(store);
    expect(loaded.matches).toEqual([match]);
    expect(loaded.people).toEqual(people);
  });

  it('경기와 사람 항목이 없는 예전 데이터도 읽고, 형식이 틀린 경기와 사람은 제외한다', () => {
    const old = parseData(JSON.stringify({ schemaVersion: 1, startDate: null, activities: [] }));
    expect(old.matches).toEqual([]);
    expect(old.people).toEqual([]);

    const data = parseData(
      JSON.stringify({
        matches: [
          { id: 'm1', activityId: 'a', result: 'win', loserScore: 17 },
          { id: 'm2', activityId: 'a', result: 'draw', loserScore: 17 },
          { id: 'm3', activityId: 'a', result: 'win', loserScore: -1 },
          { id: 'm4', activityId: 'a', result: 'loss', loserScore: 1.5 },
          { id: 'm5', activityId: 'a', result: 'loss', loserScore: 3, partnerId: 'p1', opponentIds: ['p1', 'p2', 'p2', 7] },
        ],
        people: [{ id: 'p1', name: '김민수', place: '수도클럽' }, { id: 'p2', name: '' }, 'x'],
      }),
    );
    expect(data.matches).toEqual([
      { id: 'm1', activityId: 'a', result: 'win', loserScore: 17, partnerId: null, opponentIds: [], createdAt: '' },
      { id: 'm5', activityId: 'a', result: 'loss', loserScore: 3, partnerId: 'p1', opponentIds: ['p2'], createdAt: '' },
    ]);
    expect(data.people.map((p) => p.id)).toEqual(['p1']);
  });

  it('지출을 저장하고 다시 읽으며, 형식이 틀린 지출은 제외한다', () => {
    const store = memoryStore();
    const expense = createExpense({ date: '2026-12-01', amount: 160000, category: 'lesson', memo: '12월 레슨' });
    saveData({ ...emptyData(), expenses: [expense] }, store);
    expect(loadData(store).expenses).toEqual([expense]);

    const data = parseData(
      JSON.stringify({
        expenses: [
          { id: 'e1', date: '2026-12-05', amount: 12000, category: 'court' },
          { id: 'e2', date: '2026-12-05', amount: 0, category: 'court' },
          { id: 'e3', date: '2026-02-30', amount: 1000, category: 'court' },
          { id: 'e4', date: '2026-12-05', amount: 1000, category: 'food' },
        ],
      }),
    );
    expect(data.expenses).toEqual([
      { id: 'e1', date: '2026-12-05', amount: 12000, category: 'court', memo: '', activityId: null, createdAt: '' },
    ]);
    expect(parseData(JSON.stringify({ schemaVersion: 1 })).expenses).toEqual([]);
  });

  it('기본기 카드를 저장하고 다시 읽으며, 형식이 틀린 카드는 제외한다', () => {
    const store = memoryStore();
    const card = createBasic('스플릿 스텝 하기')!;
    saveData({ ...emptyData(), basics: [card] }, store);
    expect(loadData(store).basics).toEqual([card]);

    const data = parseData(
      JSON.stringify({
        basics: [
          { id: 'b1', text: '라켓 들고 기다리기', status: 'dim', movedAt: 7, order: 'x' },
          { id: 'b5', text: '자리가 있는 카드', status: 'active', order: 2 },
          { id: 'b2', text: '   ', status: 'active' },
          { id: 'b3', text: '클리어는 길게', status: 'done' },
          { text: '아이디 없음', status: 'active' },
        ],
      }),
    );
    expect(data.basics).toEqual([
      { id: 'b1', text: '라켓 들고 기다리기', status: 'dim', createdAt: '' },
      { id: 'b5', text: '자리가 있는 카드', status: 'active', createdAt: '', order: 2 },
    ]);
    expect(parseData(JSON.stringify({ schemaVersion: 1 })).basics).toEqual([]);
  });

  it('예시 기록을 넣었다는 표시는 true일 때만 넣은 것으로 읽는다', () => {
    expect(parseData(JSON.stringify({ schemaVersion: 1, sampleSeeded: true })).sampleSeeded).toBe(true);
    expect(parseData(JSON.stringify({ schemaVersion: 1, sampleSeeded: 'yes' })).sampleSeeded).toBe(false);
    expect('sampleSeeded' in parseData(JSON.stringify({ schemaVersion: 1 }))).toBe(false);
  });

  it('저장에 실패하면 false를 돌려준다', () => {
    const store = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(saveData(emptyData(), store)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { rosterPeople, withRoster } from './roster';
import { hasSample, withoutSample } from './sample';
import { emptyData, type AppData } from './storage';

/** 예전 판이 넣어 둔 예시 기록과 직접 적은 기록이 섞인 기기 데이터 */
function mixed(): AppData {
  const base = withRoster(emptyData());
  const [p1, p2, p3] = rosterPeople();
  return {
    ...base,
    sampleSeeded: true,
    sampleVersion: 2,
    activities: [
      { id: 'sample-a1', date: '2026-12-02', type: 'game', place: '수도클럽', createdAt: '1' },
      { id: 'sample-a2', date: '2026-12-03', type: 'training', place: '수도클럽', createdAt: '2' },
      { id: 'mine-a', date: '2026-12-07', type: 'game', place: '수도클럽', createdAt: '3' },
    ],
    matches: [
      { id: 'sample-m1', activityId: 'sample-a1', result: 'win', loserScore: 20, partnerId: p1.id, opponentIds: [p2.id, p3.id], createdAt: '1' },
      { id: 'mine-m', activityId: 'mine-a', result: 'loss', loserScore: 18, partnerId: p1.id, opponentIds: [p2.id, p3.id], createdAt: '2' },
    ],
    expenses: [
      { id: 'sample-e1', date: '2026-12-01', category: 'club', amount: 30000, memo: '', activityId: null, createdAt: '1' },
      { id: 'mine-e', date: '2026-12-05', category: 'club', amount: 5000, memo: '', activityId: null, createdAt: '2' },
    ],
    basics: [
      { id: 'sample-b1', text: '예시 카드', status: 'active', createdAt: '1' },
      { id: 'mine-b', text: '내 카드', status: 'active', createdAt: '2' },
    ],
  };
}

describe('예시 기록 지우기', () => {
  it('예시 기록만 지우고 직접 적은 기록과 미리 등록한 사람은 남긴다', () => {
    const data = mixed();
    expect(hasSample(data)).toBe(true);
    const next = withoutSample(data);
    expect(hasSample(next)).toBe(false);
    expect(next.activities.map((a) => a.id)).toEqual(['mine-a']);
    expect(next.matches.map((m) => m.id)).toEqual(['mine-m']);
    expect(next.expenses.map((e) => e.id)).toEqual(['mine-e']);
    expect(next.basics.map((b) => b.id)).toEqual(['mine-b']);
    expect(next.people).toEqual(data.people);
    expect(next.people).toHaveLength(rosterPeople().length);
  });

  it('직접 적은 경기가 달린 예시 활동은 남긴다', () => {
    const data = mixed();
    data.matches.push({ ...data.matches[1], id: 'mine-m2', activityId: 'sample-a1' });
    const next = withoutSample(data);
    expect(next.activities.map((a) => a.id)).toEqual(['sample-a1', 'mine-a']);
    expect(next.matches.map((m) => m.id)).toEqual(['mine-m', 'mine-m2']);
    // 남긴 예시 활동만 있으면 더 지울 것이 없으므로 같은 객체를 돌려준다.
    expect(withoutSample(next)).toBe(next);
  });

  it('예시 기록이 없으면 받은 객체를 그대로 돌려준다', () => {
    const data = withRoster(emptyData());
    expect(hasSample(data)).toBe(false);
    expect(withoutSample(data)).toBe(data);
  });
});

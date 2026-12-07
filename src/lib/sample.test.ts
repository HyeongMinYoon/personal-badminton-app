import { describe, expect, it } from 'vitest';
import { parseISODate } from './date';
import { winnerScore } from './matches';
import { hasSample, SAMPLE_PREFIX, sampleRecords, withoutSample, withSample } from './sample';
import { emptyData, parseData } from './storage';

describe('예시 기록', () => {
  const s = sampleRecords();

  it('언제 만들어도 같은 기록이 나온다', () => {
    expect(sampleRecords()).toEqual(s);
  });

  it('활동은 모두 2026년 12월 수도클럽이고 게임·레슨·훈련이 섞여 있다', () => {
    expect(s.activities.every((a) => a.date.startsWith('2026-12-') && parseISODate(a.date) && a.place === '수도클럽')).toBe(true);
    expect(new Set(s.activities.map((a) => a.type))).toEqual(new Set(['game', 'lesson', 'training']));
    expect(s.activities.filter((a) => a.date === '2026-12-19')).toHaveLength(2);
  });

  it('id는 모두 예시 앞머리로 시작하고 겹치지 않는다', () => {
    const ids = [...s.activities, ...s.matches, ...s.people, ...s.expenses, ...s.basics].map((r) => r.id);
    expect(ids.every((id) => id.startsWith(SAMPLE_PREFIX))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('경기는 게임 활동마다 3~5판이고, 점수와 선수가 규칙에 맞는다', () => {
    const games = s.activities.filter((a) => a.type === 'game');
    for (const g of games) {
      const n = s.matches.filter((m) => m.activityId === g.id).length;
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(5);
    }
    expect(s.matches.every((m) => games.some((g) => g.id === m.activityId))).toBe(true);
    const personIds = new Set(s.people.map((p) => p.id));
    for (const m of s.matches) {
      expect(m.loserScore).toBeGreaterThanOrEqual(8);
      expect(m.loserScore).toBeLessThanOrEqual(26);
      expect(winnerScore(m.loserScore) - m.loserScore).toBeGreaterThanOrEqual(2);
      const players = m.partnerId ? [m.partnerId, ...m.opponentIds] : m.opponentIds;
      expect(players.every((id) => personIds.has(id))).toBe(true);
      expect(new Set(players).size).toBe(players.length);
      expect([0, 3]).toContain(players.length);
    }
    expect(s.matches.some((m) => m.result === 'win') && s.matches.some((m) => m.result === 'loss')).toBe(true);
    expect(s.matches.some((m) => m.loserScore >= 24)).toBe(true);
    expect(s.matches.some((m) => !m.partnerId)).toBe(true);
  });

  it('지출과 기본기 카드는 저장 형식을 통과한다', () => {
    const parsed = parseData(JSON.stringify({ ...emptyData(), ...s }));
    expect(parsed.expenses).toEqual(s.expenses);
    expect(parsed.basics).toEqual(s.basics);
    expect(parsed.activities).toEqual(s.activities);
    expect(parsed.matches).toEqual(s.matches);
    expect(parsed.people).toEqual(s.people);
    expect(new Set(s.basics.map((b) => b.status))).toEqual(new Set(['active', 'dim', 'mastered']));
  });
});

describe('예시 기록 넣고 지우기', () => {
  const mine = {
    ...emptyData(),
    startDate: '2025-08-21',
    activities: [{ id: 'a1', date: '2026-12-04', type: 'game' as const, place: '수도클럽', createdAt: '1' }],
    people: [{ id: 'p-mine', name: '김민수', place: '수도클럽', createdAt: '1' }],
    basics: [{ id: 'b1', text: '내 카드', status: 'active' as const, createdAt: '1' }],
  };

  it('원래 기록은 그대로 두고 예시 기록을 더하며, 넣었다는 표시를 남긴다', () => {
    const seeded = withSample(mine);
    const s = sampleRecords();
    expect(seeded.sampleSeeded).toBe(true);
    expect(seeded.startDate).toBe('2025-08-21');
    expect(seeded.activities).toEqual([...mine.activities, ...s.activities]);
    expect(seeded.basics).toEqual([...mine.basics, ...s.basics]);
    expect(seeded.expenses).toEqual(s.expenses);
    expect(hasSample(seeded)).toBe(true);
    expect(hasSample(mine)).toBe(false);
  });

  it('같은 장소에 같은 이름의 사람이 있으면 새로 만들지 않고 그 사람을 쓴다', () => {
    const seeded = withSample(mine);
    expect(seeded.people.filter((p) => p.name === '김민수')).toEqual(mine.people);
    expect(seeded.people).toHaveLength(6);
    const ids = new Set(seeded.people.map((p) => p.id));
    expect(seeded.matches.every((m) => [m.partnerId, ...m.opponentIds].every((id) => id === null || ids.has(id)))).toBe(true);
    expect(seeded.matches.some((m) => m.partnerId === 'p-mine')).toBe(true);
  });

  it('두 번 넣어도 늘어나지 않는다', () => {
    const once = withSample(mine);
    expect(withSample(once)).toEqual(once);
  });

  it('지우면 직접 적은 기록만 남고, 표시는 남아 다시 넣지 않는다', () => {
    const cleared = withoutSample(withSample(mine));
    expect(cleared).toEqual({ ...mine, sampleSeeded: true });
    expect(hasSample(cleared)).toBe(false);
  });

  it('직접 적은 경기가 달린 예시 활동과 그 경기의 예시 사람은 남긴다', () => {
    const seeded = withSample(emptyData());
    const game = seeded.activities.find((a) => a.type === 'game')!;
    const person = seeded.people[0];
    const myMatch = { id: 'm-mine', activityId: game.id, result: 'win' as const, loserScore: 11, partnerId: person.id, opponentIds: [], createdAt: '1' };
    const cleared = withoutSample({ ...seeded, matches: [...seeded.matches, myMatch] });
    expect(cleared.matches).toEqual([myMatch]);
    expect(cleared.activities).toEqual([game]);
    expect(cleared.people).toEqual([person]);
    expect(cleared.expenses).toEqual([]);
    expect(cleared.basics).toEqual([]);
  });
});

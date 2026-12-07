import { describe, expect, it } from 'vitest';
import type { Activity } from './activities';
import type { Match, Person } from './matches';
import { placeMonthStats, sortStats, type PersonStat } from './stats';

const activity = (id: string, date: string, type: Activity['type'], place: string | null): Activity => ({ id, date, type, place, createdAt: date });
const person = (id: string, name: string): Person => ({ id, name, place: '수도클럽', createdAt: id });
const match = (id: string, activityId: string, result: Match['result'], loserScore: number, partnerId: string | null, opponentIds: string[]): Match => ({
  id,
  activityId,
  result,
  loserScore,
  partnerId,
  opponentIds,
  createdAt: id,
});

describe('장소·월별 경기 집계', () => {
  const activities = [
    activity('g1', '2026-12-03', 'game', '수도클럽'),
    activity('g2', '2026-12-10', 'game', '수도클럽'),
    activity('g3', '2026-12-10', 'game', 'REM2'),
    activity('g4', '2026-11-30', 'game', '수도클럽'),
    activity('l1', '2026-12-08', 'lesson', '수도클럽'),
  ];
  const people = [person('a', '김민수'), person('b', '박지훈'), person('c', '이서연'), person('d', '최동현')];
  const matches = [
    match('m1', 'g1', 'win', 17, 'a', ['c', 'd']), // 25–17
    match('m2', 'g1', 'loss', 20, 'a', ['c', 'd']), // 20–25
    match('m3', 'g2', 'win', 24, 'a', ['b', 'c']), // 26–24
    match('m4', 'g2', 'loss', 10, 'b', ['c']), // 10–25
    match('m5', 'g2', 'win', 5, null, []), // 선수 미입력
    match('m6', 'g3', 'win', 1, 'a', ['b']), // 다른 장소
    match('m7', 'g4', 'win', 1, 'a', ['b']), // 다른 달
    match('m8', 'l1', 'win', 1, 'a', ['b']), // 게임 활동이 아님
    match('m9', 'g1', 'win', 15, 'gone', ['gone']), // 찾을 수 없는 사람
  ];

  it('조건에 맞는 경기만 세고 파트너별 승률과 평균 득실점을 구한다', () => {
    const s = placeMonthStats(activities, matches, people, '수도클럽', 2026, 12);
    // 25–17, 20–25, 26–24, 10–25, 25–5, 25–15
    expect(s.total).toMatchObject({ games: 6, wins: 4, losses: 2 });
    expect(s.total.winRate).toBeCloseTo(4 / 6);
    expect(s.total.avgFor).toBeCloseTo((25 + 20 + 26 + 10 + 25 + 25) / 6);
    expect(s.total.avgAgainst).toBeCloseTo((17 + 25 + 24 + 25 + 5 + 15) / 6);
    expect(s.partners.map((p) => p.name)).toEqual(['김민수', '박지훈']);
    expect(s.partners[0]).toMatchObject({ games: 3, wins: 2, losses: 1 });
    expect(s.partners[0].winRate).toBeCloseTo(2 / 3);
    expect(s.partners[0].avgFor).toBeCloseTo((25 + 20 + 26) / 3);
    expect(s.partners[0].avgAgainst).toBeCloseTo((17 + 25 + 24) / 3);
    expect(s.partners[1]).toMatchObject({ games: 1, wins: 0, losses: 1, winRate: 0, avgFor: 10, avgAgainst: 25 });
  });

  it('상대가 두 명인 경기는 두 사람 모두에게 센다', () => {
    const s = placeMonthStats(activities, matches, people, '수도클럽', 2026, 12);
    expect(s.opponents.map((p) => [p.name, p.games, p.wins])).toEqual([
      ['이서연', 4, 2],
      ['최동현', 2, 1],
      ['박지훈', 1, 1],
    ]);
    expect(s.opponents[0].avgFor).toBeCloseTo((25 + 20 + 26 + 10) / 4);
    expect(s.opponents[0].avgAgainst).toBeCloseTo((17 + 25 + 24 + 25) / 4);
  });

  it('예전 장소 이름도 같은 장소로 보고, 기록이 없으면 비어 있다', () => {
    expect(placeMonthStats(activities, matches, people, 'REM²', 2026, 12).total.games).toBe(1);
    expect(placeMonthStats(activities, matches, people, '수도클럽', 2026, 10)).toEqual({
      total: { games: 0, wins: 0, losses: 0, winRate: 0, avgFor: 0, avgAgainst: 0 },
      partners: [],
      opponents: [],
    });
  });
});

describe('사람별 표 줄 세우기', () => {
  const stat = (name: string, games: number, wins: number, avgFor: number, avgAgainst: number): PersonStat => ({
    personId: name,
    name,
    games,
    wins,
    losses: games - wins,
    winRate: wins / games,
    avgFor,
    avgAgainst,
  });
  const list = [stat('가', 4, 1, 20, 23), stat('나', 6, 3, 22, 19), stat('다', 2, 2, 25, 12), stat('라', 6, 3, 18, 24)];
  const names = (key: Parameters<typeof sortStats>[1]) => sortStats(list, key).map((s) => s.name);

  it('고른 기준의 큰 값부터 놓는다', () => {
    expect(names('games')).toEqual(['나', '라', '가', '다']);
    expect(names('winRate')).toEqual(['다', '나', '라', '가']);
    expect(names('avgFor')).toEqual(['다', '나', '가', '라']);
    expect(names('avgAgainst')).toEqual(['라', '가', '나', '다']);
  });

  it('값이 같으면 경기 수, 승률, 이름순으로 정하고 원래 목록은 바꾸지 않는다', () => {
    const tied = [stat('하', 3, 1, 20, 20), stat('가', 3, 1, 20, 20), stat('마', 5, 1, 20, 20)];
    expect(sortStats(tied, 'avgFor').map((s) => s.name)).toEqual(['마', '가', '하']);
    expect(tied.map((s) => s.name)).toEqual(['하', '가', '마']);
  });
});

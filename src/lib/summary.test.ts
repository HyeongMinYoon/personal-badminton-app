import { describe, expect, it } from 'vitest';
import type { Activity } from './activities';
import type { Match } from './matches';
import { monthSummary } from './summary';

const activity = (id: string, date: string, type: Activity['type']): Activity => ({ id, date, type, place: null, createdAt: date });
const match = (id: string, activityId: string, result: Match['result']): Match => ({
  id,
  activityId,
  result,
  loserScore: 10,
  partnerId: null,
  opponentIds: [],
  createdAt: id,
});

describe('월별 요약', () => {
  const activities = [
    activity('g1', '2026-12-03', 'game'),
    activity('g2', '2026-12-10', 'game'),
    activity('l1', '2026-12-08', 'lesson'),
    activity('l2', '2026-12-10', 'lesson'),
    activity('t1', '2026-12-12', 'tournament'),
    activity('g0', '2026-11-30', 'game'),
    activity('l0', '2027-01-01', 'lesson'),
  ];
  const matches = [
    match('m1', 'g1', 'win'),
    match('m2', 'g1', 'loss'),
    match('m3', 'g2', 'win'),
    match('m4', 'g0', 'win'),
    match('m5', 't1', 'win'),
    match('m6', 'gone', 'loss'),
  ];

  it('그 달의 레슨 수와 게임 활동의 경기 수, 승패를 센다', () => {
    expect(monthSummary(activities, matches, 2026, 12)).toEqual({ lessons: 2, games: 3, wins: 2, losses: 1 });
  });

  it('다른 달의 활동과 경기는 넣지 않는다', () => {
    expect(monthSummary(activities, matches, 2026, 11)).toEqual({ lessons: 0, games: 1, wins: 1, losses: 0 });
    expect(monthSummary(activities, matches, 2027, 1)).toEqual({ lessons: 1, games: 0, wins: 0, losses: 0 });
  });

  it('기록이 없는 달은 모두 0이다', () => {
    expect(monthSummary(activities, matches, 2026, 2)).toEqual({ lessons: 0, games: 0, wins: 0, losses: 0 });
    expect(monthSummary([], [], 2026, 12)).toEqual({ lessons: 0, games: 0, wins: 0, losses: 0 });
  });
});

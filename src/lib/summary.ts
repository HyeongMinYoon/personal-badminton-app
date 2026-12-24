import type { Activity } from './activities';
import { shownGameTotal } from './gameTotals';
import type { Match } from './matches';

/** 한 달의 요약 숫자. */
export interface MonthSummary {
  /** 레슨 활동 수 */
  lessons: number;
  /** 총 경기 수. 승패 기록이 없는 경기도 포함할 수 있다. */
  games: number;
  estimated?: true;
  wins: number;
  losses: number;
}

/**
 * 해당 연·월의 요약을 계산한다. 활동 날짜를 기준으로 한다.
 * 레슨은 레슨 활동의 수, 게임은 그 달 게임 활동에 기록한 경기(판)의 수다.
 */
export function monthSummary(
  activities: readonly Activity[],
  matches: readonly Match[],
  year: number,
  month: number,
): MonthSummary {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  const gameIds = new Set<string>();
  const detailCounts = new Map<string, number>();
  let lessons = 0;
  for (const a of activities) {
    if (!a.date.startsWith(prefix)) continue;
    if (a.type === 'lesson') lessons += 1;
    else if (a.type === 'game') gameIds.add(a.id);
  }
  let wins = 0;
  let losses = 0;
  for (const m of matches) {
    if (!gameIds.has(m.activityId)) continue;
    detailCounts.set(m.activityId, (detailCounts.get(m.activityId) ?? 0) + 1);
    if (m.result === 'win') wins += 1;
    else losses += 1;
  }
  let games = 0;
  let estimated = false;
  for (const activity of activities) {
    if (!gameIds.has(activity.id)) continue;
    const total = shownGameTotal(activity, detailCounts.get(activity.id) ?? 0);
    games += total.count;
    estimated ||= total.approximate;
  }
  return { lessons, games, wins, losses, ...(estimated ? { estimated: true as const } : {}) };
}

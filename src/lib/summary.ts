import type { Activity } from './activities';
import type { Match } from './matches';

/** 한 달의 요약 숫자. */
export interface MonthSummary {
  /** 레슨 활동 수 */
  lessons: number;
  /** 게임 활동에 기록한 경기 수. wins + losses와 같다. */
  games: number;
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
    if (m.result === 'win') wins += 1;
    else losses += 1;
  }
  return { lessons, games: wins + losses, wins, losses };
}

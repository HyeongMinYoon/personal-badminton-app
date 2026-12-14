import type { Activity } from './activities';
import { fullScore, placeKey, type Match, type Person } from './matches';

/** 경기 묶음 하나의 집계. 점수는 항상 우리 팀 기준이다. 경기가 없으면 비율과 평균은 0이다. */
export interface ScoreStat {
  /** 경기 수 */
  games: number;
  wins: number;
  losses: number;
  /** 승률(0~1) = wins / games */
  winRate: number;
  /** 점수가 있는 경기만 평균에 포함한다. */
  avgFor: number;
  avgAgainst: number;
  scoredGames?: number;
}

/** 한 사람과 함께했거나 맞붙은 경기의 집계. */
export interface PersonStat extends ScoreStat {
  personId: string;
  name: string;
}

export interface PlaceMonthStats {
  /** 조건에 맞는 모든 경기(선수를 입력하지 않은 경기 포함)의 집계 */
  total: ScoreStat;
  /** 파트너별 집계 */
  partners: PersonStat[];
  /** 상대별 집계. 상대가 두 명인 경기는 두 사람 모두에게 한 경기로 센다. */
  opponents: PersonStat[];
}

interface Tally {
  games: number;
  wins: number;
  pointsFor: number;
  pointsAgainst: number;
  scoredGames: number;
}

const emptyTally = (): Tally => ({ games: 0, wins: 0, pointsFor: 0, pointsAgainst: 0, scoredGames: 0 });

function addTo(t: Tally, win: boolean, score: ReturnType<typeof fullScore> | null): void {
  t.games += 1;
  if (win) t.wins += 1;
  if (score) {
    t.scoredGames += 1;
    t.pointsFor += score.ours;
    t.pointsAgainst += score.theirs;
  }
}

function toStat(t: Tally): ScoreStat {
  // 경기가 없을 때 0으로 나누지 않도록 분모를 1로 둔다. 이때 분자도 0이라 결과는 0이다.
  const n = Math.max(t.games, 1);
  return {
    games: t.games,
    wins: t.wins,
    losses: t.games - t.wins,
    winRate: t.wins / n,
    avgFor: t.pointsFor / Math.max(t.scoredGames, 1),
    avgAgainst: t.pointsAgainst / Math.max(t.scoredGames, 1),
    ...(t.scoredGames === t.games ? {} : { scoredGames: t.scoredGames }),
  };
}

function finish(tallies: Map<string, Tally>, people: readonly Person[]): PersonStat[] {
  const stats: PersonStat[] = [];
  for (const [personId, t] of tallies) {
    const person = people.find((p) => p.id === personId);
    // 지워졌거나 찾을 수 없는 사람은 이름을 보여줄 수 없으므로 뺀다.
    if (!person) continue;
    stats.push({ personId, name: person.name, ...toStat(t) });
  }
  // 경기 수가 많은 사람부터, 같으면 승률이 높은 사람부터, 그다음은 이름순
  return stats.sort((a, b) => b.games - a.games || b.winRate - a.winRate || a.name.localeCompare(b.name, 'ko'));
}

/** 사람별 표를 줄 세우는 기준. 모두 큰 값부터 놓는다. */
export const STAT_SORT_KEYS = ['games', 'winRate', 'avgFor', 'avgAgainst'] as const;
export type StatSortKey = (typeof STAT_SORT_KEYS)[number];

export const STAT_SORT_LABEL: Record<StatSortKey, string> = {
  games: '경기 수',
  winRate: '승률',
  avgFor: '평균 득점',
  avgAgainst: '평균 실점',
};

/**
 * 사람별 집계를 고른 기준의 내림차순으로 줄 세운 새 목록을 돌려준다.
 * 값이 같으면 경기 수가 많은 사람, 승률이 높은 사람, 이름순으로 정한다.
 */
export function sortStats(list: readonly PersonStat[], key: StatSortKey): PersonStat[] {
  return [...list].sort(
    (a, b) => b[key] - a[key] || b.games - a.games || b.winRate - a.winRate || a.name.localeCompare(b.name, 'ko'),
  );
}

/**
 * 한 장소에서 한 달 동안 한 게임 활동의 경기를 파트너별, 상대별로 집계한다.
 * 달은 활동 날짜를 기준으로 하고, 장소는 예전 이름을 지금 이름으로 합쳐 비교한다.
 */
export function placeMonthStats(
  activities: readonly Activity[],
  matches: readonly Match[],
  people: readonly Person[],
  place: string,
  year: number,
  month: number,
): PlaceMonthStats {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  const key = placeKey(place);
  const activityIds = new Set(
    activities.filter((a) => a.type === 'game' && a.date.startsWith(prefix) && placeKey(a.place) === key).map((a) => a.id),
  );
  const partners = new Map<string, Tally>();
  const opponents = new Map<string, Tally>();
  const total = emptyTally();
  const add = (map: Map<string, Tally>, id: string, win: boolean, score: ReturnType<typeof fullScore> | null) => {
    const t = map.get(id) ?? emptyTally();
    addTo(t, win, score);
    map.set(id, t);
  };
  for (const m of matches) {
    if (!activityIds.has(m.activityId)) continue;
    const score = m.loserScore === null ? null : fullScore(m.result, m.loserScore);
    const win = m.result === 'win';
    addTo(total, win, score);
    if (m.partnerId) add(partners, m.partnerId, win, score);
    for (const id of m.opponentIds) add(opponents, id, win, score);
  }
  return { total: toStat(total), partners: finish(partners, people), opponents: finish(opponents, people) };
}

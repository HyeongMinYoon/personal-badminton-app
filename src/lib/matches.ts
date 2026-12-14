import { displayPlace } from './activities';

/** 내 팀 기준의 경기 결과. */
export type MatchResult = 'win' | 'loss';

export const RESULT_LABEL: Record<MatchResult, string> = { win: '승', loss: '패' };

/**
 * 장소별로 등록하는 사람. 파트너와 상대가 같은 목록을 쓴다.
 * 경기는 person.id를 참조하므로 이후 전적 기능에서 같은 사람의 경기를 모을 수 있다.
 */
export interface Person {
  id: string;
  name: string;
  /** 등록한 장소 이름(지금 표시하는 이름). 장소 없는 활동에서 등록했으면 빈 문자열 */
  place: string;
  createdAt: string;
}

/** 게임 활동 하나에 속한 경기 한 판. */
export interface Match {
  id: string;
  /** 이 경기가 속한 활동의 id */
  activityId: string;
  result: MatchResult;
  /** 패한 팀의 점수. 워치에서 승패만 기록했으면 null이다. */
  loserScore: number | null;
  /** 파트너의 person.id. 아직 입력하지 않았으면 null */
  partnerId: string | null;
  /** 상대의 person.id. 0~2명 */
  opponentIds: string[];
  createdAt: string;
}

/** 25점제에서 한 판을 끝내는 점수와 듀스에서 필요한 점수 차. */
export const GAME_POINT = 25;
export const DEUCE_MARGIN = 2;
export const MAX_OPPONENTS = 2;

/** 패한 팀 점수로 이긴 팀 점수를 구한다. 23점 이하면 25점, 24점 이상이면 2점 차. */
export function winnerScore(loserScore: number): number {
  return Math.max(GAME_POINT, loserScore + DEUCE_MARGIN);
}

/** 전체 점수를 우리 팀, 상대 팀 순서로 돌려준다. */
export function fullScore(result: MatchResult, loserScore: number): { ours: number; theirs: number } {
  const winner = winnerScore(loserScore);
  return result === 'win' ? { ours: winner, theirs: loserScore } : { ours: loserScore, theirs: winner };
}

/** 화면에 쓰는 점수 표기. 예: 25–17 */
export function scoreText(result: MatchResult, loserScore: number | null): string {
  if (loserScore === null) return '점수 미입력';
  const { ours, theirs } = fullScore(result, loserScore);
  return `${ours}–${theirs}`;
}

/** 입력한 글자를 패한 팀 점수로 읽는다. 0 이상의 정수가 아니면 null */
export function parseLoserScore(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  return Number(t);
}

export function isMatchResult(v: unknown): v is MatchResult {
  return v === 'win' || v === 'loss';
}

function newId(now: Date): string {
  return `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface MatchInput {
  result: MatchResult;
  loserScore: number | null;
  partnerId: string | null;
  opponentIds: string[];
}

/** 같은 사람이 두 자리에 들어가지 않게 정리한다. 파트너가 우선이고 상대는 2명까지다. */
function cleanPlayers(input: MatchInput): Pick<Match, 'partnerId' | 'opponentIds'> {
  const opponentIds = [...new Set(input.opponentIds)].filter((id) => id !== input.partnerId).slice(0, MAX_OPPONENTS);
  return { partnerId: input.partnerId, opponentIds };
}

export function createMatch(activityId: string, input: MatchInput, now: Date = new Date()): Match {
  return {
    id: newId(now),
    activityId,
    result: input.result,
    loserScore: input.loserScore,
    ...cleanPlayers(input),
    createdAt: now.toISOString(),
  };
}

/** id가 같은 경기의 내용을 바꾼 새 목록을 돌려준다. 경기 수와 순서는 그대로다. */
export function updateMatch(list: readonly Match[], id: string, input: MatchInput): Match[] {
  return list.map((m) =>
    m.id === id ? { ...m, result: input.result, loserScore: input.loserScore, ...cleanPlayers(input) } : m,
  );
}

/** id가 같은 경기 한 판만 뺀 새 목록을 돌려준다. 나머지 경기의 내용과 순서는 그대로다. */
export function removeMatch(list: readonly Match[], id: string): Match[] {
  return list.filter((m) => m.id !== id);
}

/** 활동 하나의 경기를 기록한 순서대로 돌려준다. */
export function matchesOf(list: readonly Match[], activityId: string): Match[] {
  return list.filter((m) => m.activityId === activityId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** 활동 id별 경기 수. */
export function matchCounts(list: readonly Match[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const m of list) counts.set(m.activityId, (counts.get(m.activityId) ?? 0) + 1);
  return counts;
}

/** 사람을 등록하고 고를 때 쓰는 장소 이름. 예전 이름은 지금 이름으로 합치고, 장소가 없으면 빈 문자열이다. */
export function placeKey(place: string | null): string {
  return place ? displayPlace(place) : '';
}

/** 해당 장소에 등록한 사람을 등록한 순서대로 돌려준다. */
export function peopleAt(list: readonly Person[], place: string | null): Person[] {
  const key = placeKey(place);
  return list.filter((p) => placeKey(p.place) === key).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * 장소에 사람 한 명을 등록한다. 같은 장소에 같은 이름이 있으면 새로 만들지 않고 그 사람을 돌려준다.
 * 이름이 비어 있으면 person은 null이다.
 */
export function addPerson(
  list: readonly Person[],
  name: string,
  place: string | null,
  now: Date = new Date(),
): { people: Person[]; person: Person | null } {
  const trimmed = name.trim();
  if (!trimmed) return { people: [...list], person: null };
  const existing = peopleAt(list, place).find((p) => p.name === trimmed);
  if (existing) return { people: [...list], person: existing };
  const person: Person = { id: newId(now), name: trimmed, place: placeKey(place), createdAt: now.toISOString() };
  return { people: [...list, person], person };
}

/** 경기의 선수 이름. 지워졌거나 찾을 수 없는 사람은 제외한다. */
export function playerNames(
  match: Pick<Match, 'partnerId' | 'opponentIds'>,
  people: readonly Person[],
): { partner: string | null; opponents: string[] } {
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? null;
  return {
    partner: match.partnerId ? nameOf(match.partnerId) : null,
    opponents: match.opponentIds.map(nameOf).filter((n): n is string => n !== null),
  };
}

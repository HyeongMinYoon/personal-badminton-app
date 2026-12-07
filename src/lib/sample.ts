import type { Activity, ActivityType } from './activities';
import type { BasicCard, BasicStatus } from './basics';
import type { ISODate } from './date';
import type { Expense, ExpenseCategory } from './expenses';
import { placeKey, type Match, type Person } from './matches';
import { rosterPeople } from './roster';
import type { AppData } from './storage';

/** 예시 기록의 id 앞머리. 이 앞머리로 예시 기록을 가려내 한 번에 지운다. */
export const SAMPLE_PREFIX = 'sample-';
/**
 * 예시 기록의 판. 내용을 바꾸면 올린다. 기기에 예전 판의 예시 기록이 남아 있으면 새 판으로 바꿔 넣는다.
 * 1: 임의로 지은 이름 6명, 2: 수도클럽에 미리 등록한 사람 10명
 */
export const SAMPLE_VERSION = 2;
const PLACE = '수도클럽';

const isSample = (r: { id: string }) => r.id.startsWith(SAMPLE_PREFIX);

/**
 * 예시 경기에 나오는 사람: 수도클럽에 미리 등록한 사람(가나다순). 예시용 사람을 따로 만들지 않는다.
 * STRENGTHS는 같은 순서의 값으로, 예시 경기의 승패 확률을 만드는 데만 쓰고 저장하지 않는다.
 * 값이 클수록 그 사람이 파트너일 때 이기기 쉽고, 상대일 때 이기기 어렵다. 실제 실력과는 관계없이 임의로 정했다.
 */
const STRENGTHS: readonly number[] = [0.2, 0.05, 0.15, -0.05, 0.1, -0.12, 0, -0.18, 0.08, -0.08];

/** 2026년 12월 수도클럽 활동: [일, 종류]. 같은 날 두 건(8일, 19일, 26일)도 넣는다. */
const DAYS: readonly (readonly [number, ActivityType])[] = [
  [1, 'lesson'], [2, 'game'], [3, 'training'], [5, 'game'],
  [8, 'lesson'], [8, 'game'], [9, 'game'], [10, 'training'], [12, 'game'],
  [15, 'lesson'], [16, 'game'], [17, 'training'], [19, 'game'], [19, 'game'],
  [22, 'lesson'], [23, 'game'], [24, 'training'], [26, 'game'], [26, 'training'],
  [29, 'lesson'], [30, 'game'],
];

const EXPENSES: readonly (readonly [ISODate, number, ExpenseCategory, string])[] = [
  ['2026-10-06', 200_000, 'lesson', '10월 레슨'],
  ['2026-10-06', 50_000, 'club', '10월 회비'],
  ['2026-10-17', 129_000, 'gear', '배드민턴화'],
  ['2026-11-03', 200_000, 'lesson', '11월 레슨'],
  ['2026-11-03', 50_000, 'club', '11월 회비'],
  ['2026-11-14', 189_000, 'gear', '라켓'],
  ['2026-11-21', 12_000, 'court', '주말 코트'],
  ['2026-12-01', 200_000, 'lesson', '12월 레슨'],
  ['2026-12-01', 50_000, 'club', '12월 회비'],
  ['2026-12-02', 28_000, 'gear', '셔틀콕 1통'],
  ['2026-12-05', 12_000, 'court', '주말 코트'],
  ['2026-12-06', 6_000, 'gear', '그립'],
];

const BASICS: readonly (readonly [BasicStatus, string])[] = [
  ['active', '스플릿 스텝 먼저'],
  ['active', '라켓 들고 준비'],
  ['active', '타점은 몸 앞에서'],
  ['dim', '백핸드 클리어 손목 회전'],
  ['dim', '헤어핀 뒤 한 발 앞으로'],
  ['mastered', '그립 가볍게 잡기'],
  ['mastered', '스매시 뒤 바로 복귀'],
];

/**
 * 0 이상 1 미만의 수를 정해진 순서로 내놓는다(선형 합동 생성기).
 * x(n+1) = (1664525 · x(n) + 1013904223) mod 2^32, u = x / 2^32.
 * 시작값이 같으면 언제 실행해도 같은 예시 기록이 나온다.
 */
function sequence(seed: number): () => number {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
/** 예시 기록의 만든 시각. 날짜와 순번만으로 정해 표시 순서가 늘 같게 한다. */
const stamp = (date: ISODate, minute: number) => `${date}T10:${pad(minute)}:00.000Z`;

export interface SampleRecords {
  activities: Activity[];
  matches: Match[];
  people: Person[];
  expenses: Expense[];
  basics: BasicCard[];
}

/**
 * 예시 기록을 만든다. 2026년 12월 수도클럽의 레슨·게임·훈련과 게임별 경기 3~5판,
 * 10~12월 지출, 기본기 카드다. people은 경기에 나오는, 수도클럽에 미리 등록한 사람이며 예시 기록이 아니다.
 */
export function sampleRecords(): SampleRecords {
  const next = sequence(20261207);
  const people: Person[] = rosterPeople().filter((p) => p.place === PLACE);
  const strength = (i: number) => STRENGTHS[i % STRENGTHS.length];
  const activities: Activity[] = DAYS.map(([day, type], i) => {
    const date = `2026-12-${pad(day)}`;
    return { id: `${SAMPLE_PREFIX}a${i + 1}`, date, type, place: PLACE, createdAt: stamp(date, i) };
  });
  const matches: Match[] = [];
  for (const a of activities) {
    if (a.type !== 'game') continue;
    const count = 3 + Math.floor(next() * 3);
    for (let k = 0; k < count; k += 1) {
      const n = matches.length;
      // 등록한 사람 가운데 서로 다른 세 명: 파트너 1명과 상대 2명
      const picked: number[] = [];
      while (picked.length < 3) {
        const i = Math.floor(next() * people.length);
        if (!picked.includes(i)) picked.push(i);
      }
      const [p, o1, o2] = picked;
      // 이길 확률 = 0.5 + 파트너 실력 − 상대 두 명 실력의 평균. 0.1~0.9로 제한한다.
      const chance = Math.min(0.9, Math.max(0.1, 0.5 + strength(p) - (strength(o1) + strength(o2)) / 2));
      const result = next() < chance ? 'win' : 'loss';
      // 여섯 판에 한 판쯤은 듀스(패한 팀 24~26점), 나머지는 8~23점
      const loserScore = next() < 1 / 6 ? 24 + Math.floor(next() * 3) : 8 + Math.floor(next() * 16);
      // 아홉 판에 한 판은 선수를 입력하지 않은 경기로 둔다.
      const named = n % 9 !== 8;
      matches.push({
        id: `${SAMPLE_PREFIX}m${n + 1}`,
        activityId: a.id,
        result,
        loserScore,
        partnerId: named ? people[p].id : null,
        opponentIds: named ? [people[o1].id, people[o2].id] : [],
        createdAt: stamp(a.date, 20 + k),
      });
    }
  }
  const expenses: Expense[] = EXPENSES.map(([date, amount, category, memo], i) => ({
    id: `${SAMPLE_PREFIX}e${i + 1}`,
    date,
    amount,
    category,
    memo,
    activityId: null,
    createdAt: stamp(date, i),
  }));
  const basics: BasicCard[] = BASICS.map(([status, text], i) => ({
    id: `${SAMPLE_PREFIX}b${i + 1}`,
    text,
    status,
    createdAt: stamp('2026-12-01', i),
  }));
  return { activities, matches, people, expenses, basics };
}

/** 이미 있는 id는 빼고 뒤에 붙인다. */
function appendNew<T extends { id: string }>(list: readonly T[], added: readonly T[]): T[] {
  const ids = new Set(list.map((r) => r.id));
  return [...list, ...added.filter((r) => !ids.has(r.id))];
}

/**
 * 예시 기록을 더한 새 데이터를 돌려준다. 원래 있던 기록은 바꾸지 않는다.
 * 예시 경기의 사람은 같은 장소에 같은 이름으로 등록한 사람을 쓰고, 없을 때만 등록한다.
 * 한 번 넣었다는 표시(sampleSeeded)와 넣은 판(sampleVersion)을 남겨 다음에 열 때 다시 넣지 않는다.
 */
export function withSample(data: AppData): AppData {
  const sample = sampleRecords();
  const sameName = (p: Person) => data.people.find((q) => q.name === p.name && placeKey(q.place) === placeKey(p.place));
  const idOf = new Map(sample.people.map((p) => [p.id, sameName(p)?.id ?? p.id]));
  const matches = sample.matches.map((m) => ({
    ...m,
    partnerId: m.partnerId && (idOf.get(m.partnerId) ?? m.partnerId),
    opponentIds: m.opponentIds.map((id) => idOf.get(id) ?? id),
  }));
  return {
    ...data,
    sampleSeeded: true,
    sampleVersion: SAMPLE_VERSION,
    activities: appendNew(data.activities, sample.activities),
    matches: appendNew(data.matches, matches),
    people: appendNew(data.people, sample.people.filter((p) => idOf.get(p.id) === p.id)),
    expenses: appendNew(data.expenses, sample.expenses),
    basics: appendNew(data.basics, sample.basics),
  };
}

/** 예시 기록이 하나라도 남아 있는지. */
export function hasSample(data: AppData): boolean {
  return [data.activities, data.matches, data.people, data.expenses, data.basics].some((list) => list.some(isSample));
}

/**
 * 예시 기록을 지운 새 데이터를 돌려준다. 직접 적은 기록은 지우지 않는다.
 * 그래서 직접 적은 경기가 달린 예시 활동과, 남은 경기에 나오는 예시 사람은 남긴다.
 */
export function withoutSample(data: AppData): AppData {
  const matches = data.matches.filter((m) => !isSample(m));
  const usedActivities = new Set(matches.map((m) => m.activityId));
  const usedPeople = new Set(matches.flatMap((m) => (m.partnerId ? [m.partnerId, ...m.opponentIds] : m.opponentIds)));
  return {
    ...data,
    activities: data.activities.filter((a) => !isSample(a) || usedActivities.has(a.id)),
    matches,
    people: data.people.filter((p) => !isSample(p) || usedPeople.has(p.id)),
    expenses: data.expenses.filter((e) => !isSample(e)),
    basics: data.basics.filter((b) => !isSample(b)),
  };
}

/**
 * 앱을 열 때 예시 기록을 맞춘다.
 * - 한 번도 넣지 않았으면 넣는다.
 * - 예전 판의 예시 기록이 남아 있으면 지우고 새 판으로 넣는다. 직접 적은 기록은 건드리지 않는다.
 * - 이미 새 판이거나, 사용자가 예시 기록을 지운 뒤라면 그대로 돌려준다(같은 객체).
 */
export function refreshSample(data: AppData): AppData {
  if (!data.sampleSeeded) return withSample(data);
  if ((data.sampleVersion ?? 1) < SAMPLE_VERSION && hasSample(data)) return withSample(withoutSample(data));
  return data;
}

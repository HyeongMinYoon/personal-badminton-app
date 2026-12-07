import type { AppData } from './storage';

/**
 * 예전 판에서 넣던 예시 기록의 id 앞머리. 지금은 예시 기록을 넣지 않고,
 * 기기에 남아 있는 예시 기록을 이 앞머리로 가려내 지우기만 한다.
 */
export const SAMPLE_PREFIX = 'sample-';

const isSample = (r: { id: string }) => r.id.startsWith(SAMPLE_PREFIX);

/** 예시 기록이 하나라도 남아 있는지. */
export function hasSample(data: AppData): boolean {
  return [data.activities, data.matches, data.people, data.expenses, data.basics].some((list) => list.some(isSample));
}

/**
 * 예시 기록을 지운 데이터를 돌려준다. 직접 적은 기록과 미리 등록한 사람은 지우지 않는다.
 * 그래서 직접 적은 경기가 달린 예시 활동과, 남은 경기에 나오는 예시 사람은 남긴다.
 * 지울 것이 없으면 받은 객체를 그대로 돌려준다.
 */
export function withoutSample(data: AppData): AppData {
  if (!hasSample(data)) return data;
  const matches = data.matches.filter((m) => !isSample(m));
  const usedActivities = new Set(matches.map((m) => m.activityId));
  const usedPeople = new Set(matches.flatMap((m) => (m.partnerId ? [m.partnerId, ...m.opponentIds] : m.opponentIds)));
  const next = {
    ...data,
    activities: data.activities.filter((a) => !isSample(a) || usedActivities.has(a.id)),
    matches,
    people: data.people.filter((p) => !isSample(p) || usedPeople.has(p.id)),
    expenses: data.expenses.filter((e) => !isSample(e)),
    basics: data.basics.filter((b) => !isSample(b)),
  };
  const lists = ['activities', 'matches', 'people', 'expenses', 'basics'] as const;
  return lists.every((k) => next[k].length === data[k].length) ? data : next;
}

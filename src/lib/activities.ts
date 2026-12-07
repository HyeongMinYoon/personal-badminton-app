import type { ISODate } from './date';

/** 달력에 표시하는 순서와 같다. */
export const ACTIVITY_TYPES = ['game', 'lesson', 'tournament', 'training'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const TYPE_LABEL: Record<ActivityType, string> = {
  game: '게임',
  lesson: '레슨',
  tournament: '대회',
  training: '훈련',
};

/**
 * 날짜 하나에 여러 개를 둘 수 있는 활동 기록.
 * 경기, 레슨 내용, 지출 같은 세부 기록은 이후 작업에서 activity.id를 참조해 연결한다.
 */
export interface Activity {
  id: string;
  date: ISODate;
  type: ActivityType;
  /** 장소 이름. 장소 없이 만든 활동은 null */
  place: string | null;
  /** 만든 시각(ISO 8601). 같은 날 활동의 표시 순서에 쓴다. */
  createdAt: string;
}

export const DEFAULT_PLACES = ['수도클럽', 'REM²', '에이원', '신원클럽'];

/** 예전에 쓰던 장소 이름과 지금 표시하는 이름. 저장된 기록은 바꾸지 않고 표시할 때 바꿔 읽는다. */
const PLACE_ALIASES: Record<string, string> = {
  REM2: 'REM²',
  에이원민턴: '에이원',
};

/** 화면에 표시하고 새 기록에 저장할 장소 이름. 예전 이름은 지금 이름으로 바꾼다. */
export function displayPlace(place: string): string {
  return PLACE_ALIASES[place] ?? place;
}

export function isActivityType(v: unknown): v is ActivityType {
  return typeof v === 'string' && (ACTIVITY_TYPES as readonly string[]).includes(v);
}

export function createActivity(
  input: { date: ISODate; type: ActivityType; place: string | null },
  now: Date = new Date(),
): Activity {
  const id = `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const place = input.place ? displayPlace(input.place) : null;
  return { id, date: input.date, type: input.type, place, createdAt: now.toISOString() };
}

/** 해당 날짜의 활동을 만든 순서대로 돌려준다. */
export function activitiesOn(list: readonly Activity[], date: ISODate): Activity[] {
  return list.filter((a) => a.date === date).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** 날짜별로 기록된 활동 종류. 종류는 중복 없이 ACTIVITY_TYPES 순서로 정렬한다. */
export function typesByDate(list: readonly Activity[]): Map<ISODate, ActivityType[]> {
  const sets = new Map<ISODate, Set<ActivityType>>();
  for (const a of list) {
    if (!sets.has(a.date)) sets.set(a.date, new Set());
    sets.get(a.date)!.add(a.type);
  }
  const result = new Map<ISODate, ActivityType[]>();
  for (const [date, set] of sets) result.set(date, ACTIVITY_TYPES.filter((t) => set.has(t)));
  return result;
}

/** 장소 선택 목록: 기본 장소 뒤에 지금까지 기록한 다른 장소를 붙인다. 예전 이름은 지금 이름으로 합친다. */
export function knownPlaces(list: readonly Activity[]): string[] {
  const places = [...DEFAULT_PLACES];
  for (const a of list) {
    if (!a.place) continue;
    const place = displayPlace(a.place);
    if (!places.includes(place)) places.push(place);
  }
  return places;
}

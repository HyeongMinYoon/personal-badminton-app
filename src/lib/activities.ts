import type { ISODate } from './date';
import type { GymEntry } from './gym';
import type { GameTotal } from './gameTotals';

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
  /** 세부 내용(여러 줄). 훈련 활동에서 헬스 내용 등을 적는다. 적지 않았으면 없다. */
  note?: string;
  /** 집에서 한 훈련의 종목별 횟수. 키는 training.ts의 DrillKey다. 0회인 종목과 적지 않은 활동에는 없다. */
  drills?: Partial<Record<'wall' | 'grip', number>>;
  /** 헬스장에서 한 훈련의 종목 줄(종목, 횟수, 세트). 적지 않았으면 없다. */
  gym?: GymEntry[];
  source?: 'venue';
  gameTotal?: GameTotal;
}

export const DEFAULT_PLACES = ['수도클럽', 'REM²', '에이원', '신원클럽', '집', '헬스장'];

/** 예전에 쓰던 장소 이름과 지금 표시하는 이름. 저장된 기록은 바꾸지 않고 표시할 때 바꿔 읽는다. */
const PLACE_ALIASES: Record<string, string> = {
  REM2: 'REM²',
  에이원민턴: '에이원',
};

/** 화면에 표시하고 새 기록에 저장할 장소 이름. 예전 이름은 지금 이름으로 바꾼다. */
export function displayPlace(place: string): string {
  return PLACE_ALIASES[place] ?? place;
}

/** 날짜 패널에서 추가할 수 있는 종류. 대회 입력은 해당 기능 작업에서 더한다. */
const ADDABLE_TYPES: ActivityType[] = ['game', 'lesson', 'training'];

/** 훈련만 하는 장소. 게임과 레슨은 고를 수 없다. */
const TRAINING_ONLY_PLACES = ['집', '헬스장'];

/** 그 장소에서 추가할 수 있는 활동 종류. 집과 헬스장은 훈련뿐이다. */
export function addableTypes(place: string): ActivityType[] {
  return TRAINING_ONLY_PLACES.includes(displayPlace(place.trim())) ? ['training'] : ADDABLE_TYPES;
}

/**
 * 레슨만 받으러 가는 장소. 이곳의 자동 방문 기록은 게임이 아니라 레슨으로 남긴다.
 * 승패 알림도 띄우지 않으므로 WatchNotificationReceiver.java의 LESSON_CLUBS와 같게 둔다.
 */
const LESSON_PLACES = ['에이원'];

/** 체육관 방문을 감지했을 때 추가할 활동 종류. */
export function visitActivityType(club: string): ActivityType {
  return LESSON_PLACES.includes(displayPlace(club.trim())) ? 'lesson' : 'game';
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

/** 날짜별 활동. 달력이 한 건당 한 줄씩 표시하며, 각 날짜의 순서는 activitiesOn과 같다. */
export function activitiesByDate(list: readonly Activity[]): Map<ISODate, Activity[]> {
  const result = new Map<ISODate, Activity[]>();
  for (const a of list) {
    const day = result.get(a.date);
    if (day) day.push(a);
    else result.set(a.date, [a]);
  }
  for (const day of result.values()) day.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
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

/** 기록 화면의 장소 선택에서 빼는 장소. 에이원은 자주 가지 않고, 집과 헬스장에서는 경기를 하지 않는다. */
const RECORD_HIDDEN_PLACES = ['에이원', ...TRAINING_ONLY_PLACES];

/**
 * 기록 화면의 장소 선택 목록. 장소 선택 목록(knownPlaces)과 같되,
 * RECORD_HIDDEN_PLACES의 장소는 그곳에서 한 게임 활동이 있을 때만 넣는다.
 * 기록 화면은 경기를 보여주므로 레슨이나 훈련만 한 장소는 넣지 않는다.
 */
export function recordPlaces(list: readonly Activity[]): string[] {
  const played = new Set(list.filter((a) => a.type === 'game').map((a) => (a.place ? displayPlace(a.place) : '')));
  return knownPlaces(list).filter((p) => !RECORD_HIDDEN_PLACES.includes(p) || played.has(p));
}

/**
 * 기록 화면에서 고를 수 있는 연도(오름차순).
 * 가장 이른 활동의 연도부터 가장 늦은 활동의 연도까지이며, 올해는 기록이 없어도 넣는다.
 */
export function activityYears(list: readonly Activity[], currentYear: number): number[] {
  let first = currentYear;
  let last = currentYear;
  for (const a of list) {
    const year = Number(a.date.slice(0, 4));
    if (year < first) first = year;
    if (year > last) last = year;
  }
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}


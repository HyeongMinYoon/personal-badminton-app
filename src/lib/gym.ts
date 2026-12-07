import type { Activity } from './activities';

/** 헬스장 훈련에서 한 종목 한 줄: 종목 이름, 한 세트의 횟수, 세트 수. */
export interface GymEntry {
  id: string;
  /** 종목 이름. 예: 스쿼트 */
  exercise: string;
  /** 한 세트에 한 횟수. 1 이상의 정수 */
  reps: number;
  /** 세트 수. 1 이상의 정수 */
  sets: number;
  createdAt: string;
}

export interface GymEntryInput {
  exercise: string;
  reps: number;
  sets: number;
}

export const MAX_REPS = 999;
export const MAX_SETS = 99;
export const MAX_EXERCISE_NAME = 20;

/** 종목 이름을 정리한다. 이어진 공백은 하나로 줄이고 앞뒤 공백을 지운다. */
export function cleanExercise(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_EXERCISE_NAME).trim();
}

/** 입력한 글자를 횟수나 세트 수로 읽는다. 1 이상 max 이하의 정수가 아니면 null */
export function parseGymNumber(text: string, max: number): number | null {
  const t = text.trim();
  if (!/^\d{1,4}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= max ? n : null;
}

/** 종목 목록에 이름을 더한 새 목록을 돌려준다. 빈 이름이거나 이미 있으면 그대로다. */
export function addExercise(list: readonly string[], name: string): string[] {
  const cleaned = cleanExercise(name);
  return !cleaned || list.includes(cleaned) ? [...list] : [...list, cleaned];
}

/** 활동에 적은 종목 줄. 없으면 빈 목록 */
export function gymEntriesOf(activity: Pick<Activity, 'gym'>): GymEntry[] {
  return activity.gym ?? [];
}

/** 고를 수 있는 종목: 등록한 순서대로, 그 뒤에 등록하지 않았지만 기록에 나온 종목을 붙인다. */
export function knownExercises(registered: readonly string[], activities: readonly Activity[]): string[] {
  const names = [...registered];
  for (const a of activities) {
    for (const e of gymEntriesOf(a)) if (!names.includes(e.exercise)) names.push(e.exercise);
  }
  return names;
}

function newId(now: Date): string {
  return `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 활동의 종목 줄을 더하거나 고친 새 활동 목록을 돌려준다.
 * entryId가 null이면 맨 아래에 새 줄을 더하고, 아니면 그 줄의 내용만 바꾼다.
 */
export function saveGymEntry(
  activities: readonly Activity[],
  activityId: string,
  entryId: string | null,
  input: GymEntryInput,
  now: Date = new Date(),
): Activity[] {
  const exercise = cleanExercise(input.exercise);
  if (!exercise) return [...activities];
  const values = { exercise, reps: input.reps, sets: input.sets };
  return activities.map((a) => {
    if (a.id !== activityId) return a;
    const entries = gymEntriesOf(a);
    const gym = entryId
      ? entries.map((e) => (e.id === entryId ? { ...e, ...values } : e))
      : [...entries, { id: newId(now), ...values, createdAt: now.toISOString() }];
    return { ...a, gym };
  });
}

/** 활동에서 종목 줄 하나를 뺀 새 활동 목록을 돌려준다. 남은 줄이 없으면 항목 자체를 지운다. */
export function removeGymEntry(activities: readonly Activity[], activityId: string, entryId: string): Activity[] {
  return activities.map((a) => {
    if (a.id !== activityId) return a;
    const gym = gymEntriesOf(a).filter((e) => e.id !== entryId);
    if (gym.length > 0) return { ...a, gym };
    const { gym: _removed, ...rest } = a;
    return rest;
  });
}

/** 화면에 쓰는 횟수와 세트 표기. 예: 10회 × 5세트 */
export function entryText(e: Pick<GymEntry, 'reps' | 'sets'>): string {
  return `${e.reps}회 × ${e.sets}세트`;
}

/** 활동 목록에 보여주는 한 줄 요약: 종목 이름을 적은 순서대로 잇는다. 없으면 빈 문자열 */
export function gymSummary(entries: readonly GymEntry[]): string {
  return [...new Set(entries.map((e) => e.exercise))].join(' · ');
}

/** 저장된 값에서 형식이 맞는 종목 줄만 남긴다. 남는 것이 없으면 null */
export function parseGymEntries(value: unknown): GymEntry[] | null {
  if (!Array.isArray(value)) return null;
  const entries: GymEntry[] = [];
  for (const v of value) {
    if (typeof v !== 'object' || v === null) continue;
    const e = v as Record<string, unknown>;
    const exercise = typeof e.exercise === 'string' ? cleanExercise(e.exercise) : '';
    const ok = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= max;
    if (typeof e.id !== 'string' || !exercise || !ok(e.reps, MAX_REPS) || !ok(e.sets, MAX_SETS)) continue;
    entries.push({ id: e.id, exercise, reps: e.reps, sets: e.sets, createdAt: typeof e.createdAt === 'string' ? e.createdAt : '' });
  }
  return entries.length > 0 ? entries : null;
}

/** 저장된 값에서 종목 이름 목록을 읽는다. 정리한 뒤 비었거나 겹치는 이름은 뺀다. */
export function parseExercises(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.reduce<string[]>((list, v) => (typeof v === 'string' ? addExercise(list, v) : list), []);
}

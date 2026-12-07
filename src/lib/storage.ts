import { isActivityType, type Activity } from './activities';
import { parseISODate, type ISODate } from './date';

export const STORAGE_KEY = 'personal-badminton-app';
export const SCHEMA_VERSION = 1;

/**
 * 기기에 저장하는 전체 데이터.
 * 이후 기능은 최상위에 새 항목(경기, 지출 등)을 더하는 방식으로 넓히고,
 * 기존 항목의 뜻을 바꿀 때만 schemaVersion을 올려 변환한다.
 */
export interface AppData {
  schemaVersion: number;
  /** 입문일. 아직 설정하지 않았으면 null */
  startDate: ISODate | null;
  activities: Activity[];
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

export function emptyData(): AppData {
  return { schemaVersion: SCHEMA_VERSION, startDate: null, activities: [] };
}

function parseActivity(v: unknown): Activity | null {
  if (typeof v !== 'object' || v === null) return null;
  const a = v as Record<string, unknown>;
  if (typeof a.id !== 'string' || typeof a.date !== 'string' || !parseISODate(a.date)) return null;
  if (!isActivityType(a.type)) return null;
  return {
    // 다른 작업이 활동에 더한 항목은 그대로 유지한다.
    ...a,
    id: a.id,
    date: a.date,
    type: a.type,
    place: typeof a.place === 'string' && a.place ? a.place : null,
    createdAt: typeof a.createdAt === 'string' ? a.createdAt : '',
  };
}

/** 저장된 문자열을 읽는다. 읽을 수 없는 값은 빈 데이터로, 형식이 틀린 활동은 제외한다. */
export function parseData(raw: string | null): AppData {
  if (!raw) return emptyData();
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return emptyData();
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return emptyData();
  const o = obj as Record<string, unknown>;
  const startDate = typeof o.startDate === 'string' && parseISODate(o.startDate) ? o.startDate : null;
  const activities = Array.isArray(o.activities)
    ? o.activities.map(parseActivity).filter((a): a is Activity => a !== null)
    : [];
  // 이 버전이 모르는 최상위 항목도 다시 저장할 때 잃지 않도록 유지한다.
  return { ...o, schemaVersion: SCHEMA_VERSION, startDate, activities };
}

export function loadData(store: KeyValueStore = localStorage): AppData {
  try {
    return parseData(store.getItem(STORAGE_KEY));
  } catch {
    return emptyData();
  }
}

/** 저장에 성공하면 true. 저장 공간 부족이나 사생활 보호 모드에서는 false. */
export function saveData(data: AppData, store: KeyValueStore = localStorage): boolean {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

import { isActivityType, type Activity } from './activities';
import { cleanText, isBasicStatus, type BasicCard } from './basics';
import { parseISODate, type ISODate } from './date';
import { isExpenseCategory, MAX_AMOUNT, type Expense } from './expenses';
import { isGameTotal } from './gameTotals';
import { parseExercises, parseGymEntries } from './gym';
import { isMatchResult, MAX_OPPONENTS, type Match, type Person } from './matches';
import { cleanDrills } from './training';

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
  /** 게임 활동에 속한 경기. match.activityId로 활동과 연결한다. */
  matches: Match[];
  /** 장소별로 등록한 사람. 경기의 파트너와 상대가 person.id로 참조한다. */
  people: Person[];
  /** 결제 기록. 합계는 결제일을 기준으로 계산한다. */
  expenses: Expense[];
  /** 기본기 한 줄 카드. 레슨·경기 기록과 따로 저장한다. */
  basics: BasicCard[];
  /** 헬스 훈련에서 고를 수 있게 등록한 종목 이름(등록한 순서) */
  exercises: string[];
  /** 예시 기록을 한 번 넣었으면 true. 지운 뒤에도 남겨 다시 넣지 않는다. */
  sampleSeeded?: boolean;
  /** 넣은 예시 기록의 판. 없으면 첫 판(1)이다. */
  sampleVersion?: number;
  /** 미리 등록하는 사람을 한 번 넣었으면 true */
  rosterSeeded?: boolean;
  /** 마지막으로 넣은 미리 등록하는 사람 목록의 판 */
  rosterVersion?: number;
  /** 네이티브 방문 대기열의 재전송으로 이미 처리한 활동이 되살아나지 않게 한다. */
  receivedVenueVisits?: string[];
  /** 워치에서 재전송된 경기가 중복되거나, 삭제한 뒤 되살아나는 것을 막는다. */
  receivedWatchResults?: string[];
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

export function emptyData(): AppData {
  return { schemaVersion: SCHEMA_VERSION, startDate: null, activities: [], matches: [], people: [], expenses: [], basics: [], exercises: [] };
}

function parseActivity(v: unknown): Activity | null {
  if (typeof v !== 'object' || v === null) return null;
  const a = v as Record<string, unknown>;
  if (typeof a.id !== 'string' || typeof a.date !== 'string' || !parseISODate(a.date)) return null;
  if (!isActivityType(a.type)) return null;
  const activity: Activity = {
    // 다른 작업이 활동에 더한 항목은 그대로 유지한다.
    ...a,
    id: a.id,
    date: a.date,
    type: a.type,
    place: typeof a.place === 'string' && a.place ? a.place : null,
    createdAt: typeof a.createdAt === 'string' ? a.createdAt : '',
  };
  // 세부 내용은 비어 있지 않은 글자일 때만 남긴다.
  if (typeof a.note !== 'string' || !a.note) delete activity.note;
  // 종목별 횟수는 아는 종목의 1 이상인 정수만 남긴다.
  const drills = cleanDrills(a.drills);
  if (drills) activity.drills = drills;
  else delete activity.drills;
  // 헬스 종목 줄은 형식이 맞는 것만 남긴다.
  const gym = parseGymEntries(a.gym);
  if (gym) activity.gym = gym;
  else delete activity.gym;
  if (!isGameTotal(a.gameTotal)) delete activity.gameTotal;
  return activity;
}

function parseMatch(v: unknown): Match | null {
  if (typeof v !== 'object' || v === null) return null;
  const m = v as Record<string, unknown>;
  if (typeof m.id !== 'string' || typeof m.activityId !== 'string' || !isMatchResult(m.result)) return null;
  if (m.loserScore !== null
    && (typeof m.loserScore !== 'number' || !Number.isInteger(m.loserScore) || m.loserScore < 0)) return null;
  const partnerId = typeof m.partnerId === 'string' ? m.partnerId : null;
  // 같은 사람이 파트너와 상대에 함께 있으면 화면에서 선택을 풀 수 없으므로 상대에서 뺀다.
  const opponentIds = Array.isArray(m.opponentIds)
    ? [...new Set(m.opponentIds.filter((id): id is string => typeof id === 'string' && id !== partnerId))].slice(0, MAX_OPPONENTS)
    : [];
  return {
    ...m,
    id: m.id,
    activityId: m.activityId,
    result: m.result,
    loserScore: m.loserScore,
    partnerId,
    opponentIds,
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : '',
  };
}

function parsePerson(v: unknown): Person | null {
  if (typeof v !== 'object' || v === null) return null;
  const p = v as Record<string, unknown>;
  if (typeof p.id !== 'string' || typeof p.name !== 'string' || !p.name) return null;
  return {
    ...p,
    id: p.id,
    name: p.name,
    place: typeof p.place === 'string' ? p.place : '',
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : '',
  };
}

function parseExpense(v: unknown): Expense | null {
  if (typeof v !== 'object' || v === null) return null;
  const e = v as Record<string, unknown>;
  if (typeof e.id !== 'string' || typeof e.date !== 'string' || !parseISODate(e.date)) return null;
  if (typeof e.amount !== 'number' || !Number.isInteger(e.amount) || e.amount < 1 || e.amount > MAX_AMOUNT) return null;
  if (!isExpenseCategory(e.category)) return null;
  return {
    ...e,
    id: e.id,
    date: e.date,
    amount: e.amount,
    category: e.category,
    memo: typeof e.memo === 'string' ? e.memo : '',
    activityId: typeof e.activityId === 'string' ? e.activityId : null,
    createdAt: typeof e.createdAt === 'string' ? e.createdAt : '',
  };
}

function parseBasic(v: unknown): BasicCard | null {
  if (typeof v !== 'object' || v === null) return null;
  const b = v as Record<string, unknown>;
  if (typeof b.id !== 'string' || typeof b.text !== 'string' || !isBasicStatus(b.status)) return null;
  const text = cleanText(b.text);
  if (!text) return null;
  const card: BasicCard = { ...b, id: b.id, text, status: b.status, createdAt: typeof b.createdAt === 'string' ? b.createdAt : '' };
  // 옮긴 시각은 글자일 때만 남긴다.
  if (typeof b.movedAt !== 'string') delete card.movedAt;
  // 구역 안의 자리는 유한한 수일 때만 남긴다.
  if (typeof b.order !== 'number' || !Number.isFinite(b.order)) delete card.order;
  return card;
}

function parseList<T>(v: unknown, parse: (item: unknown) => T | null): T[] {
  return Array.isArray(v) ? v.map(parse).filter((item): item is T => item !== null) : [];
}

/** 저장된 문자열을 읽는다. 읽을 수 없는 값은 빈 데이터로, 형식이 틀린 활동·경기·사람·지출·기본기 카드는 제외한다. */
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
  const activities = parseList(o.activities, parseActivity);
  const matches = parseList(o.matches, parseMatch);
  const people = parseList(o.people, parsePerson);
  const expenses = parseList(o.expenses, parseExpense);
  const basics = parseList(o.basics, parseBasic);
  const exercises = parseExercises(o.exercises);
  // 이 버전이 모르는 최상위 항목도 다시 저장할 때 잃지 않도록 유지한다.
  const data: AppData = { ...o, schemaVersion: SCHEMA_VERSION, startDate, activities, matches, people, expenses, basics, exercises };
  // 표시는 true일 때만 뜻이 있다. 다른 값이 들어 있으면 넣지 않은 것으로 본다.
  if ('sampleSeeded' in o) data.sampleSeeded = o.sampleSeeded === true;
  if ('rosterSeeded' in o) data.rosterSeeded = o.rosterSeeded === true;
  if (typeof o.sampleVersion !== 'number' || !Number.isFinite(o.sampleVersion)) delete data.sampleVersion;
  if (typeof o.rosterVersion !== 'number' || !Number.isFinite(o.rosterVersion)) delete data.rosterVersion;
  if (Array.isArray(o.receivedVenueVisits)) {
    data.receivedVenueVisits = o.receivedVenueVisits.filter((id): id is string => typeof id === 'string');
  } else {
    delete data.receivedVenueVisits;
  }
  if (Array.isArray(o.receivedWatchResults)) {
    data.receivedWatchResults = o.receivedWatchResults.filter((id): id is string => typeof id === 'string');
  } else {
    delete data.receivedWatchResults;
  }
  return data;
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

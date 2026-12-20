import type { Activity } from './activities';
import { parseData, saveData, SCHEMA_VERSION, STORAGE_KEY, type AppData } from './storage';

const FORMAT = 'personal-badminton-app-backup';
const BACKUP_VERSION = 1;
const COLLECTIONS = ['activities', 'matches', 'people', 'expenses', 'basics', 'exercises', 'receivedVenueVisits', 'receivedWatchResults'] as const;

export function exportBackup(store: Pick<Storage, 'getItem'> = localStorage): string | null {
  const source = store.getItem(STORAGE_KEY);
  // 파싱하거나 다시 저장하지 않고 원본을 그대로 보존한다.
  return source === null ? null : JSON.stringify({ format: FORMAT, version: BACKUP_VERSION, source });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readBackup(file: string) {
  const envelope: unknown = JSON.parse(file);
  if (!isRecord(envelope) || envelope.format !== FORMAT || envelope.version !== BACKUP_VERSION || typeof envelope.source !== 'string') {
    throw new Error('이 앱의 백업 파일을 선택해 주세요.');
  }

  const source: unknown = JSON.parse(envelope.source);
  if (!isRecord(source) || source.schemaVersion !== SCHEMA_VERSION || !Array.isArray(source.activities)) {
    throw new Error('이 버전에서 복원할 수 있는 백업이 아닙니다.');
  }

  const data = parseData(envelope.source);
  if ('startDate' in source && source.startDate !== data.startDate) {
    throw new Error('백업에 읽을 수 없는 입문일이 있습니다.');
  }
  for (const key of COLLECTIONS) {
    if (!(key in source)) continue; // 예전 버전에는 뒤에 추가된 목록이 없을 수 있다.
    const list = source[key];
    const parsedList = data[key];
    if (!Array.isArray(list) || !parsedList || list.length !== parsedList.length) throw new Error('백업에 읽을 수 없는 기록이 있습니다.');
    for (const [index, item] of list.entries()) {
      const parsed = parsedList[index];
      const unchanged = isRecord(item) && isRecord(parsed)
        ? Object.entries(item).every(([field, value]) => JSON.stringify(parsed[field]) === JSON.stringify(value))
        : item === parsed;
      if (!unchanged) throw new Error('백업에 읽을 수 없는 기록이 있습니다.');
    }
  }

  const gameIds = new Set(data.activities.filter((a) => a.type === 'game').map((a) => a.id));
  const personIds = new Set(data.people.map((p) => p.id));
  const activityIds = new Set(data.activities.map((a) => a.id));
  if (data.matches.some((match) => !gameIds.has(match.activityId)
    || (match.partnerId && !personIds.has(match.partnerId))
    || match.opponentIds.some((id) => !personIds.has(id)))
    || data.expenses.some((expense) => expense.activityId && !activityIds.has(expense.activityId))) {
    throw new Error('연결된 활동이나 선수를 찾을 수 없는 기록이 있습니다.');
  }

  for (const list of [data.activities, data.matches, data.people, data.expenses, data.basics]) {
    if (new Set(list.map((item) => item.id)).size !== list.length) throw new Error('백업에 중복된 기록 번호가 있습니다.');
  }

  return { source: envelope.source, data };
}

export function restoreBackup(file: string, store: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const backup = readBackup(file);
  if (store.getItem(STORAGE_KEY) !== null) {
    throw new Error('이 앱에 저장된 기록이 이미 있어요. 기존 기록을 덮어쓸 수 없습니다.');
  }
  // 단일 키에 한 번만 기록한다. Web Storage는 쓰기에 실패하면 이전 값을 유지한다.
  store.setItem(STORAGE_KEY, backup.source);
}

export function updateSavedGameTotals(
  change: (activities: Activity[]) => Activity[],
  store: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): AppData | null {
  const file = exportBackup(store);
  if (file === null) return null;
  const backup = readBackup(file);
  const previous = backup.data.activities;
  const next = change(previous);
  if (next === previous) return null;
  const original: AppData = JSON.parse(backup.source);
  // Keep every existing record and change only the requested total fields.
  const written = { ...original, activities: original.activities.map((row, index) =>
    next[index] === previous[index] ? row : { ...row, gameTotal: next[index].gameTotal }) };
  if (!saveData(written, store)) throw new Error('경기 수를 기기에 저장하지 못했어요.');
  return { ...backup.data, activities: next };
}

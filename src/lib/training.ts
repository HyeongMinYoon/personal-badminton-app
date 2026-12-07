import { displayPlace, type Activity } from './activities';
import { gymEntriesOf, gymSummary } from './gym';

/** 훈련의 종류. 장소로 정한다: 집은 종목별 횟수, 헬스장은 종목·횟수·세트, 그 밖의 장소는 훈련 내용을 글로 적는다. */
export type TrainingKind = 'home' | 'gym' | 'other';

/** 글로 적는 세부 내용 입력란의 이름표. 집과 헬스장은 숫자로 따로 적으므로 예전에 적어 둔 글만 메모로 보여준다. */
export const TRAINING_LABEL: Record<TrainingKind, string> = { home: '메모', gym: '메모', other: '훈련' };

const KIND_BY_PLACE: Record<string, TrainingKind> = { 집: 'home', 헬스장: 'gym' };

export function trainingKind(place: string | null): TrainingKind {
  return (place && KIND_BY_PLACE[displayPlace(place)]) || 'other';
}

/** 집에서 하는 훈련 종목. 화면에 보여주는 순서와 같고, 종목마다 횟수를 적는다. */
export const HOME_DRILLS = [
  { key: 'wall', label: '벽치기' },
  { key: 'grip', label: '그립 훈련' },
] as const;
export type DrillKey = (typeof HOME_DRILLS)[number]['key'];
export type DrillCounts = Partial<Record<DrillKey, number>>;

/** 한 종목에 적을 수 있는 가장 큰 횟수. */
export const MAX_DRILL_COUNT = 99_999;

/** 입력한 글자를 횟수로 읽는다. 비어 있으면 0, 0 이상 MAX_DRILL_COUNT 이하의 정수가 아니면 null */
export function parseDrillCount(text: string): number | null {
  const t = text.replace(/[,\s]/g, '');
  if (t === '') return 0;
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n <= MAX_DRILL_COUNT ? n : null;
}

/** 저장할 횟수만 남긴다: 아는 종목이고 1 이상 MAX_DRILL_COUNT 이하의 정수인 값. 남는 것이 없으면 null */
export function cleanDrills(value: unknown): DrillCounts | null {
  if (typeof value !== 'object' || value === null) return null;
  const source = value as Record<string, unknown>;
  const drills: DrillCounts = {};
  for (const { key } of HOME_DRILLS) {
    const n = source[key];
    if (typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_DRILL_COUNT) drills[key] = n;
  }
  return Object.keys(drills).length > 0 ? drills : null;
}

/** id가 같은 활동의 종목별 횟수를 바꾼 새 목록을 돌려준다. 모든 종목이 0회면 횟수를 지운다. */
export function setActivityDrills(list: readonly Activity[], id: string, counts: DrillCounts): Activity[] {
  const drills = cleanDrills(counts);
  return list.map((a) => {
    if (a.id !== id) return a;
    if (drills) return { ...a, drills };
    const { drills: _removed, ...rest } = a;
    return rest;
  });
}

/** 종목별 횟수의 한 줄 요약. 예: 벽치기 200회 · 그립 훈련 100회. 없으면 빈 문자열 */
export function drillSummary(drills: DrillCounts | undefined): string {
  if (!drills) return '';
  return HOME_DRILLS.filter(({ key }) => drills[key])
    .map(({ key, label }) => `${label} ${drills[key]!.toLocaleString('ko-KR')}회`)
    .join(' · ');
}

/** 세부 내용에 적을 수 있는 가장 긴 글자 수. */
export const MAX_NOTE = 500;

/**
 * 입력한 세부 내용을 정리한다. 줄바꿈은 그대로 두되 줄 끝 공백과 앞뒤 빈 줄을 지우고,
 * 세 줄 이상 이어진 빈 줄은 한 줄로 줄인다.
 */
export function cleanNote(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_NOTE)
    .trim();
}

/** id가 같은 활동의 세부 내용을 바꾼 새 목록을 돌려준다. 정리한 내용이 비어 있으면 세부 내용을 지운다. */
export function setActivityNote(list: readonly Activity[], id: string, text: string): Activity[] {
  const note = cleanNote(text);
  return list.map((a) => {
    if (a.id !== id) return a;
    if (note) return { ...a, note };
    const { note: _removed, ...rest } = a;
    return rest;
  });
}

/** 세부 내용의 첫 줄. 없으면 빈 문자열 */
export function noteSummary(note: string | undefined): string {
  return note ? note.split('\n')[0] : '';
}

/** 활동 목록에 보여주는 훈련의 한 줄 요약: 집 훈련의 종목별 횟수, 헬스 종목 이름, 세부 내용의 첫 줄 가운데 먼저 있는 것. */
export function trainingSummary(activity: Pick<Activity, 'note' | 'drills' | 'gym'>): string {
  return drillSummary(activity.drills) || gymSummary(gymEntriesOf(activity)) || noteSummary(activity.note);
}

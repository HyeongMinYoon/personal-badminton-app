import { displayPlace, type Activity } from './activities';

/** 훈련의 종류. 장소로 정한다: 집은 벽치기, 헬스장은 헬스, 그 밖의 장소는 일반 훈련. */
export type TrainingKind = 'wall' | 'gym' | 'other';

/** 세부 내용 입력란의 이름표. */
export const TRAINING_LABEL: Record<TrainingKind, string> = { wall: '벽치기', gym: '헬스', other: '훈련' };

const KIND_BY_PLACE: Record<string, TrainingKind> = { 집: 'wall', 헬스장: 'gym' };

export function trainingKind(place: string | null): TrainingKind {
  return (place && KIND_BY_PLACE[displayPlace(place)]) || 'other';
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

/** 활동 목록에 보여주는 한 줄 요약: 세부 내용의 첫 줄. 없으면 빈 문자열 */
export function noteSummary(note: string | undefined): string {
  return note ? note.split('\n')[0] : '';
}

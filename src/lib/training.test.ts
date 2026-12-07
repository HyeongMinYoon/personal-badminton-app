import { describe, expect, it } from 'vitest';
import type { Activity } from './activities';
import { parseData } from './storage';
import { cleanNote, MAX_NOTE, noteSummary, setActivityNote, trainingKind, TRAINING_LABEL } from './training';

const activity = (id: string, place: string | null, note?: string): Activity => ({
  id,
  date: '2026-12-07',
  type: 'training',
  place,
  createdAt: id,
  ...(note ? { note } : {}),
});

describe('훈련 세부 내용', () => {
  it('장소로 훈련 종류를 정한다: 집은 벽치기, 헬스장은 헬스, 나머지는 훈련', () => {
    expect(TRAINING_LABEL[trainingKind('집')]).toBe('벽치기');
    expect(TRAINING_LABEL[trainingKind('헬스장')]).toBe('헬스');
    expect(TRAINING_LABEL[trainingKind('수도클럽')]).toBe('훈련');
    expect(TRAINING_LABEL[trainingKind(null)]).toBe('훈련');
  });

  it('줄바꿈은 두고 줄 끝 공백, 앞뒤 빈 줄, 이어진 빈 줄을 정리한다', () => {
    expect(cleanNote('  포핸드 100개  \r\n백핸드 100개\n\n\n\n스매시 50개\n\n')).toBe('포핸드 100개\n백핸드 100개\n\n스매시 50개');
    expect(cleanNote(' \n \n')).toBe('');
    expect(cleanNote('가'.repeat(MAX_NOTE + 10))).toHaveLength(MAX_NOTE);
  });

  it('고른 활동의 세부 내용만 바꾸고, 비우면 지운다', () => {
    const list = [activity('a', '집'), activity('b', '헬스장', '스쿼트 60kg 5×5')];
    expect(setActivityNote(list, 'a', ' 포핸드 200개 ')).toEqual([activity('a', '집', '포핸드 200개'), list[1]]);
    expect(setActivityNote(list, 'b', '   ')).toEqual([list[0], activity('b', '헬스장')]);
    expect('note' in setActivityNote(list, 'b', '')[1]).toBe(false);
    expect(list[1].note).toBe('스쿼트 60kg 5×5');
  });

  it('목록에는 첫 줄만 보여준다', () => {
    expect(noteSummary('스쿼트 60kg 5×5\n데드리프트 80kg 3×5')).toBe('스쿼트 60kg 5×5');
    expect(noteSummary(undefined)).toBe('');
  });

  it('저장한 세부 내용을 다시 읽고, 글자가 아닌 값은 버린다', () => {
    const data = parseData(
      JSON.stringify({
        activities: [
          { id: 'a', date: '2026-12-07', type: 'training', place: '집', note: '포핸드 200개\n백핸드 100개' },
          { id: 'b', date: '2026-12-07', type: 'training', place: '헬스장', note: 3 },
          { id: 'c', date: '2026-12-07', type: 'training', place: '헬스장', note: '' },
        ],
      }),
    );
    expect(data.activities.map((a) => a.note)).toEqual(['포핸드 200개\n백핸드 100개', undefined, undefined]);
    expect('note' in data.activities[1]).toBe(false);
  });
});

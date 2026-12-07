import { describe, expect, it } from 'vitest';
import type { Activity } from './activities';
import {
  addExercise,
  cleanExercise,
  entryText,
  gymSummary,
  knownExercises,
  MAX_REPS,
  MAX_SETS,
  parseGymNumber,
  removeGymEntry,
  saveGymEntry,
} from './gym';
import { emptyData, parseData } from './storage';
import { trainingSummary } from './training';

const activity = (id: string): Activity => ({ id, date: '2026-12-07', type: 'training', place: '헬스장', createdAt: id });

describe('헬스 종목 줄', () => {
  it('종목 이름을 정리하고 목록에 겹치지 않게 더한다', () => {
    expect(cleanExercise('  벤치   프레스 ')).toBe('벤치 프레스');
    expect(addExercise(['스쿼트'], ' 데드리프트 ')).toEqual(['스쿼트', '데드리프트']);
    expect(addExercise(['스쿼트'], '스쿼트')).toEqual(['스쿼트']);
    expect(addExercise(['스쿼트'], '   ')).toEqual(['스쿼트']);
  });

  it('횟수와 세트는 1 이상의 정수만 받는다', () => {
    expect(parseGymNumber('10', MAX_REPS)).toBe(10);
    expect(parseGymNumber(' 5 ', MAX_SETS)).toBe(5);
    expect(parseGymNumber('0', MAX_REPS)).toBeNull();
    expect(parseGymNumber('', MAX_REPS)).toBeNull();
    expect(parseGymNumber('3.5', MAX_SETS)).toBeNull();
    expect(parseGymNumber('10회', MAX_REPS)).toBeNull();
    expect(parseGymNumber(String(MAX_SETS + 1), MAX_SETS)).toBeNull();
  });

  it('줄을 더하고, 고치고, 지운다', () => {
    const list = [activity('a'), activity('b')];
    const t1 = new Date('2026-12-07T10:00:00Z');
    const one = saveGymEntry(list, 'a', null, { exercise: ' 스쿼트 ', reps: 10, sets: 5 }, t1);
    expect(one[0].gym).toMatchObject([{ exercise: '스쿼트', reps: 10, sets: 5, createdAt: t1.toISOString() }]);
    expect(one[1]).toBe(list[1]);
    const two = saveGymEntry(one, 'a', null, { exercise: '풀업', reps: 8, sets: 3 });
    expect(two[0].gym!.map((e) => e.exercise)).toEqual(['스쿼트', '풀업']);
    const id = two[0].gym![0].id;
    const edited = saveGymEntry(two, 'a', id, { exercise: '스쿼트', reps: 12, sets: 4 });
    expect(edited[0].gym![0]).toMatchObject({ id, reps: 12, sets: 4 });
    expect(edited[0].gym).toHaveLength(2);
    const removed = removeGymEntry(edited, 'a', id);
    expect(removed[0].gym!.map((e) => e.exercise)).toEqual(['풀업']);
    expect('gym' in removeGymEntry(removed, 'a', removed[0].gym![0].id)[0]).toBe(false);
    expect(saveGymEntry(list, 'a', null, { exercise: '  ', reps: 1, sets: 1 })).toEqual(list);
    expect(list[0].gym).toBeUndefined();
  });

  it('표기와 요약', () => {
    expect(entryText({ reps: 10, sets: 5 })).toBe('10회 × 5세트');
    const a = saveGymEntry(saveGymEntry(saveGymEntry([activity('a')], 'a', null, { exercise: '스쿼트', reps: 10, sets: 5 }), 'a', null, { exercise: '풀업', reps: 8, sets: 3 }), 'a', null, { exercise: '스쿼트', reps: 8, sets: 2 })[0];
    expect(gymSummary(a.gym!)).toBe('스쿼트 · 풀업');
    expect(trainingSummary({ ...a, note: '메모' })).toBe('스쿼트 · 풀업');
  });

  it('고를 수 있는 종목: 등록한 순서, 그 뒤에 기록에만 있는 종목', () => {
    const a = saveGymEntry([activity('a')], 'a', null, { exercise: '런지', reps: 12, sets: 3 });
    expect(knownExercises(['스쿼트', '풀업'], a)).toEqual(['스쿼트', '풀업', '런지']);
    expect(knownExercises(['런지'], a)).toEqual(['런지']);
  });

  it('저장한 종목 줄과 종목 목록을 다시 읽고, 형식이 틀린 것은 버린다', () => {
    const data = parseData(
      JSON.stringify({
        exercises: ['스쿼트', ' 풀업 ', '스쿼트', 3, ''],
        activities: [
          {
            id: 'a',
            date: '2026-12-07',
            type: 'training',
            place: '헬스장',
            gym: [
              { id: 'e1', exercise: '스쿼트', reps: 10, sets: 5, createdAt: '1' },
              { id: 'e2', exercise: '', reps: 10, sets: 5 },
              { id: 'e3', exercise: '풀업', reps: 0, sets: 3 },
              { id: 'e4', exercise: '런지', reps: 12, sets: 2.5 },
              { exercise: '아이디 없음', reps: 1, sets: 1 },
            ],
          },
          { id: 'b', date: '2026-12-07', type: 'training', place: '헬스장', gym: [] },
        ],
      }),
    );
    expect(data.exercises).toEqual(['스쿼트', '풀업']);
    expect(data.activities[0].gym).toEqual([{ id: 'e1', exercise: '스쿼트', reps: 10, sets: 5, createdAt: '1' }]);
    expect('gym' in data.activities[1]).toBe(false);
    expect(emptyData().exercises).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import type { Activity } from './activities';
import { parseData } from './storage';
import {
  cleanDrills,
  cleanNote,
  drillSummary,
  MAX_DRILL_COUNT,
  MAX_NOTE,
  noteSummary,
  parseDrillCount,
  setActivityDrills,
  setActivityNote,
  trainingKind,
  trainingSummary,
} from './training';

const activity = (id: string, place: string | null, note?: string): Activity => ({
  id,
  date: '2026-12-07',
  type: 'training',
  place,
  createdAt: id,
  ...(note ? { note } : {}),
});

describe('훈련 세부 내용', () => {
  it('장소로 훈련 종류를 정한다: 집, 헬스장, 그 밖', () => {
    expect(trainingKind('집')).toBe('home');
    expect(trainingKind('헬스장')).toBe('gym');
    expect(trainingKind('수도클럽')).toBe('other');
    expect(trainingKind(null)).toBe('other');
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

describe('집 훈련의 종목별 횟수', () => {
  it('입력한 글자를 횟수로 읽는다: 빈칸은 0, 숫자가 아니거나 너무 크면 null', () => {
    expect(parseDrillCount('')).toBe(0);
    expect(parseDrillCount(' 200 ')).toBe(200);
    expect(parseDrillCount('1,000')).toBe(1000);
    expect(parseDrillCount('0')).toBe(0);
    expect(parseDrillCount('12회')).toBeNull();
    expect(parseDrillCount('-5')).toBeNull();
    expect(parseDrillCount(String(MAX_DRILL_COUNT + 1))).toBeNull();
  });

  it('1 이상인 정수만 저장하고, 모두 0이면 지운다', () => {
    const list = [activity('a', '집'), activity('b', '집')];
    expect(setActivityDrills(list, 'a', { wall: 200, grip: 0 })).toEqual([{ ...list[0], drills: { wall: 200 } }, list[1]]);
    const saved = setActivityDrills(list, 'a', { wall: 200, grip: 50 });
    expect(saved[0].drills).toEqual({ wall: 200, grip: 50 });
    expect('drills' in setActivityDrills(saved, 'a', { wall: 0, grip: 0 })[0]).toBe(false);
    expect(cleanDrills({ wall: 1.5, grip: '30', other: 9 })).toBeNull();
  });

  it('요약은 종목 순서대로 횟수를 잇고, 횟수가 없으면 글의 첫 줄을 쓴다', () => {
    expect(drillSummary({ grip: 100, wall: 1200 })).toBe('벽치기 1,200회 · 그립 훈련 100회');
    expect(drillSummary({ grip: 30 })).toBe('그립 훈련 30회');
    expect(drillSummary(undefined)).toBe('');
    expect(trainingSummary({ drills: { wall: 200 }, note: '메모' })).toBe('벽치기 200회');
    expect(trainingSummary({ note: '첫 줄\n둘째 줄' })).toBe('첫 줄');
    expect(trainingSummary({})).toBe('');
  });

  it('저장한 횟수를 다시 읽고, 형식이 틀린 값은 버린다', () => {
    const data = parseData(
      JSON.stringify({
        activities: [
          { id: 'a', date: '2026-12-07', type: 'training', place: '집', drills: { wall: 200, grip: 0, etc: 5 } },
          { id: 'b', date: '2026-12-07', type: 'training', place: '집', drills: 'x' },
        ],
      }),
    );
    expect(data.activities[0].drills).toEqual({ wall: 200 });
    expect('drills' in data.activities[1]).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { activitiesOn, createActivity, knownPlaces, typesByDate, type Activity } from './activities';

const at = (date: string, type: Activity['type'], place: string | null, minute: number): Activity =>
  createActivity({ date, type, place }, new Date(Date.UTC(2026, 11, 10, 10, minute)));

describe('활동', () => {
  const list = [
    at('2026-12-10', 'lesson', '수도클럽', 5),
    at('2026-12-10', 'game', '수도클럽', 1),
    at('2026-12-10', 'game', '친구네 체육관', 9),
    at('2026-12-12', 'tournament', null, 0),
  ];

  it('같은 날 여러 활동을 각각 보관하고 만든 순서로 돌려준다', () => {
    const day = activitiesOn(list, '2026-12-10');
    expect(day.map((a) => a.type)).toEqual(['game', 'lesson', 'game']);
    expect(new Set(day.map((a) => a.id)).size).toBe(3);
    expect(activitiesOn(list, '2026-12-11')).toEqual([]);
  });

  it('달력에는 날짜별 종류를 중복 없이 정해진 순서로 표시한다', () => {
    const types = typesByDate(list);
    expect(types.get('2026-12-10')).toEqual(['game', 'lesson']);
    expect(types.get('2026-12-12')).toEqual(['tournament']);
    expect(types.has('2026-12-11')).toBe(false);
  });

  it('장소 목록은 기본 장소 뒤에 기록한 장소를 중복 없이 붙인다', () => {
    expect(knownPlaces(list)).toEqual(['수도클럽', 'REM2', '에이원민턴', '친구네 체육관']);
  });
});

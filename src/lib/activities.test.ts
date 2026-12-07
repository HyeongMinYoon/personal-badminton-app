import { describe, expect, it } from 'vitest';
import { addableTypes, activitiesByDate, activitiesOn, activityYears, createActivity, DEFAULT_PLACES, displayPlace, knownPlaces, recordPlaces, type Activity } from './activities';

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

  it('달력에는 날짜별 활동을 한 건당 하나씩 만든 순서로 표시한다', () => {
    const byDate = activitiesByDate(list);
    expect(byDate.get('2026-12-10')?.map((a) => a.type)).toEqual(['game', 'lesson', 'game']);
    expect(byDate.get('2026-12-10')).toEqual(activitiesOn(list, '2026-12-10'));
    expect(byDate.get('2026-12-12')?.map((a) => a.type)).toEqual(['tournament']);
    expect(byDate.has('2026-12-11')).toBe(false);
  });

  it('같은 종류를 연달아 저장하면 저장한 횟수만큼 표시한다', () => {
    const same = [at('2026-12-10', 'game', '수도클럽', 0), at('2026-12-10', 'game', '수도클럽', 1), at('2026-12-10', 'lesson', '수도클럽', 2)];
    expect(activitiesByDate(same).get('2026-12-10')?.map((a) => a.type)).toEqual(['game', 'game', 'lesson']);
    expect(activitiesByDate(same).get('2026-12-10')).toHaveLength(activitiesOn(same, '2026-12-10').length);
  });

  it('장소 목록은 기본 장소 뒤에 기록한 장소를 중복 없이 붙인다', () => {
    expect(knownPlaces(list)).toEqual(['수도클럽', 'REM²', '에이원', '신원클럽', '집', '헬스장', '친구네 체육관']);
  });
});

describe('장소 이름', () => {
  it('기본 장소는 수도클럽, REM², 에이원, 신원클럽, 집, 헬스장', () => {
    expect(DEFAULT_PLACES).toEqual(['수도클럽', 'REM²', '에이원', '신원클럽', '집', '헬스장']);
  });

  it('예전 이름 REM2와 에이원민턴은 REM²와 에이원으로 표시한다', () => {
    expect(displayPlace('REM2')).toBe('REM²');
    expect(displayPlace('에이원민턴')).toBe('에이원');
    expect(displayPlace('수도클럽')).toBe('수도클럽');
    expect(displayPlace('친구네 체육관')).toBe('친구네 체육관');
  });

  it('예전 이름으로 저장된 기록은 그대로 두고, 장소 목록에는 지금 이름 하나로 합친다', () => {
    const old = [
      { id: 'a', date: '2026-12-01', type: 'game', place: 'REM2', createdAt: '' },
      { id: 'b', date: '2026-12-02', type: 'lesson', place: '에이원민턴', createdAt: '' },
    ] satisfies Activity[];
    expect(knownPlaces(old)).toEqual(['수도클럽', 'REM²', '에이원', '신원클럽', '집', '헬스장']);
    expect(old.map((a) => a.place)).toEqual(['REM2', '에이원민턴']);
  });

  it('새 활동은 지금 이름으로 저장한다', () => {
    expect(createActivity({ date: '2026-12-10', type: 'game', place: 'REM2' }).place).toBe('REM²');
    expect(createActivity({ date: '2026-12-10', type: 'game', place: '신원클럽' }).place).toBe('신원클럽');
  });

  it('기록 화면의 연도는 가장 이른 활동부터 가장 늦은 활동까지이고 올해를 포함한다', () => {
    expect(activityYears([], 2026)).toEqual([2026]);
    expect(activityYears([at('2026-12-10', 'game', null, 0)], 2026)).toEqual([2026]);
    expect(activityYears([at('2024-03-01', 'game', null, 0)], 2026)).toEqual([2024, 2025, 2026]);
    expect(activityYears([at('2027-01-05', 'lesson', null, 0)], 2026)).toEqual([2026, 2027]);
  });
});

describe('기록 화면의 장소 목록', () => {
  it('에이원·집·헬스장은 그곳에서 한 게임이 없으면 빼고, 나머지는 장소 선택 목록과 같다', () => {
    const a = at('2026-12-10', 'game', '친구네 체육관', 1);
    expect(recordPlaces([])).toEqual(['수도클럽', 'REM²', '신원클럽']);
    expect(recordPlaces([a])).toEqual(['수도클럽', 'REM²', '신원클럽', '친구네 체육관']);
    expect(knownPlaces([a])).toEqual([...DEFAULT_PLACES, '친구네 체육관']);
  });

  it('훈련이나 레슨만 한 곳은 넣지 않는다', () => {
    const list = [at('2026-12-10', 'training', '집', 1), at('2026-12-10', 'training', '헬스장', 2), at('2026-12-10', 'lesson', '에이원', 3)];
    expect(recordPlaces(list)).toEqual(['수도클럽', 'REM²', '신원클럽']);
  });

  it('게임을 한 기록이 있으면 넣는다(예전 이름 포함)', () => {
    expect(recordPlaces([at('2026-12-10', 'game', '에이원', 1)])).toEqual(['수도클럽', 'REM²', '에이원', '신원클럽']);
    const old: Activity = { id: 'x', date: '2026-12-10', type: 'game', place: '에이원민턴', createdAt: '1' };
    expect(recordPlaces([old])).toEqual(['수도클럽', 'REM²', '에이원', '신원클럽']);
    expect(recordPlaces([at('2026-12-10', 'game', '집', 1)])).toEqual(['수도클럽', 'REM²', '신원클럽', '집']);
  });
});

describe('추가할 수 있는 종류', () => {
  it('집과 헬스장은 훈련만, 그 밖의 장소는 게임·레슨·훈련', () => {
    expect(addableTypes('집')).toEqual(['training']);
    expect(addableTypes(' 헬스장 ')).toEqual(['training']);
    expect(addableTypes('수도클럽')).toEqual(['game', 'lesson', 'training']);
    expect(addableTypes('집 앞 체육관')).toEqual(['game', 'lesson', 'training']);
  });
});

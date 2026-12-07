import { describe, expect, it } from 'vitest';
import { peopleAt } from './matches';
import { rosterPeople, withRoster } from './roster';
import { withoutSample, withSample } from './sample';
import { emptyData, parseData } from './storage';

describe('미리 등록하는 사람', () => {
  it('수도클럽 10명을 가나다순으로 넣는다', () => {
    const seeded = withRoster(emptyData());
    expect(seeded.rosterSeeded).toBe(true);
    expect(peopleAt(seeded.people, '수도클럽').map((p) => p.name)).toEqual([
      '기봉 행님',
      '민주',
      '성철 행님',
      '수민',
      '시명 행님',
      '재환',
      '주빈',
      '준혁 행님',
      '형권 행님',
      '회장님',
    ]);
    expect(new Set(seeded.people.map((p) => p.id)).size).toBe(10);
    expect(parseData(JSON.stringify(seeded)).people).toEqual(rosterPeople());
  });

  it('같은 장소에 같은 이름이 있으면 더하지 않고, 두 번 넣어도 늘지 않는다', () => {
    const mine = { ...emptyData(), people: [{ id: 'p1', name: '수민', place: '수도클럽', createdAt: '2026-12-07T01:00:00.000Z' }] };
    const seeded = withRoster(mine);
    expect(seeded.people.filter((p) => p.name === '수민')).toEqual(mine.people);
    expect(seeded.people).toHaveLength(10);
    expect(withRoster(seeded)).toEqual(seeded);
  });

  it('직접 등록한 사람보다 앞에 오고, 예시 기록을 지워도 남는다', () => {
    const seeded = withRoster(withSample(emptyData()));
    expect(peopleAt(seeded.people, '수도클럽').slice(0, 10).map((p) => p.id)).toEqual(rosterPeople().map((p) => p.id));
    expect(withoutSample(seeded).people).toEqual(rosterPeople());
  });
});

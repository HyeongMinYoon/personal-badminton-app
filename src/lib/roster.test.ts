import { describe, expect, it } from 'vitest';
import { peopleAt } from './matches';
import { ROSTER_VERSION, rosterPeople, withRoster } from './roster';
import { withoutSample } from './sample';
import { emptyData, parseData } from './storage';

const CLUB = ['기봉 행님', '민주', '성철 행님', '수민', '시명 행님', '재환', '주빈', '준혁 행님', '형권 행님', '회장님'];
const REM2 = ['규진', '다민', '동윤', '보민', '상민', '연욱', '정준', '지혁', '창현', '태호'];

describe('미리 등록하는 사람', () => {
  it('수도클럽과 REM² 각 10명을 장소별 가나다순으로 넣는다', () => {
    const seeded = withRoster(emptyData());
    expect(seeded.rosterSeeded).toBe(true);
    expect(seeded.rosterVersion).toBe(ROSTER_VERSION);
    expect(peopleAt(seeded.people, '수도클럽').map((p) => p.name)).toEqual(CLUB);
    expect(peopleAt(seeded.people, 'REM²').map((p) => p.name)).toEqual(REM2);
    // 예전 이름으로 기록한 활동에서도 같은 사람이 나온다.
    expect(peopleAt(seeded.people, 'REM2').map((p) => p.name)).toEqual(REM2);
    expect(new Set(seeded.people.map((p) => p.id)).size).toBe(20);
    expect(parseData(JSON.stringify(seeded)).people).toEqual(rosterPeople());
  });

  it('같은 장소에 같은 이름이 있으면 더하지 않고, 두 번 넣어도 늘지 않는다', () => {
    const mine = { ...emptyData(), people: [{ id: 'p1', name: '수민', place: '수도클럽', createdAt: '2026-12-07T01:00:00.000Z' }] };
    const seeded = withRoster(mine);
    expect(seeded.people.filter((p) => p.name === '수민')).toEqual(mine.people);
    expect(seeded.people).toHaveLength(20);
    expect(withRoster(seeded)).toBe(seeded);
  });

  it('첫 판(수도클럽)만 넣은 기기에는 REM² 사람만 더한다', () => {
    // 수도클럽 사람 한 명을 지운 것과 같은 상태: 다시 넣지 않아야 한다.
    const first = { ...emptyData(), rosterSeeded: true, people: rosterPeople().filter((p) => p.place === '수도클럽').slice(1) };
    const next = withRoster(first);
    expect(peopleAt(next.people, '수도클럽')).toHaveLength(9);
    expect(peopleAt(next.people, 'REM²').map((p) => p.name)).toEqual(REM2);
    expect(next.rosterVersion).toBe(ROSTER_VERSION);
  });

  it('예시 기록을 지워도 남는다', () => {
    const seeded = withRoster(emptyData());
    const withOld = { ...seeded, activities: [{ id: 'sample-a1', date: '2026-12-02', type: 'game' as const, place: '수도클럽', createdAt: '1' }] };
    expect(peopleAt(seeded.people, '수도클럽').map((p) => p.name)).toEqual(CLUB);
    expect(withoutSample(withOld).people).toEqual(rosterPeople());
    expect(withoutSample(withOld).activities).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { createActivity } from './activities';
import { emptyData } from './storage';
import { withVenueVisits } from './venueVisits';

const startedAt = new Date(2026, 11, 14, 18).getTime();
const visit = { id: 'visit-1', club: 'Test club', startedAt };

describe('자동 활동 적용', () => {
  it('같은 날 같은 클럽의 수동 활동을 보존하고, 별도 방문은 각각 남긴다', () => {
    const manual = createActivity({ date: '2026-12-14', type: 'game', place: visit.club });
    const stored = withVenueVisits({ ...emptyData(), activities: [manual] }, [
      visit, visit, { ...visit, id: 'visit-2', startedAt: startedAt + 2 * 3600_000 },
    ]);
    expect(stored.activities).toHaveLength(3);
    expect(stored.activities[0]).toBe(manual);
    expect(stored.activities[1]).toMatchObject({ id: 'venue-visit-1', date: '2026-12-14', type: 'game', place: visit.club, source: 'venue' });
    expect(stored.matches).toEqual([]);
    expect(withVenueVisits(stored, [visit])).toBe(stored);
  });

  it('레슨만 받는 에이원 방문은 레슨으로, 다른 클럽 방문은 게임으로 남긴다', () => {
    const clubs = ['에이원', '에이원민턴', '수도클럽'];
    const stored = withVenueVisits(emptyData(), clubs.map((club, i) => ({ ...visit, id: `visit-${i}`, club })));
    expect(stored.activities.map(({ type, place, source }) => [type, place, source])).toEqual([
      ['lesson', '에이원', 'venue'],
      ['lesson', '에이원', 'venue'],
      ['game', '수도클럽', 'venue'],
    ]);
  });

  it('이미 게임으로 저장된 에이원 활동은 바꾸지 않는다', () => {
    const old = { ...createActivity({ date: '2026-12-14', type: 'game', place: '에이원' }), id: 'venue-visit-1', source: 'venue' as const };
    const stored = withVenueVisits({ ...emptyData(), activities: [old] }, [visit, { ...visit, id: 'visit-2', club: '에이원' }]);
    expect(stored.activities[0]).toBe(old);
    expect(stored.activities).toHaveLength(2);
  });

  it('자동 활동을 지운 뒤 방문 사건을 다시 받아도 되살리지 않는다', () => {
    const deleted = { ...withVenueVisits(emptyData(), [visit]), activities: [] };
    expect(withVenueVisits(deleted, [visit])).toBe(deleted);
  });
});

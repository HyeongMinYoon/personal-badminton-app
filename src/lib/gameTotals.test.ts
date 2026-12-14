import { describe, expect, it } from 'vitest';
import { type Activity } from './activities';
import { updateSavedGameTotals } from './backup';
import { shownGameTotal, withHealthGameCounts } from './gameTotals';
import { emptyData, STORAGE_KEY } from './storage';
import { monthSummary } from './summary';

const game: Activity = { id: 'venue-visit', type: 'game', place: 'Test club', source: 'venue', createdAt: '', date: '2026-12-14' };

describe('health game counts', () => {
  it('does not count a generic workout until the player confirms it', () => {
    const [candidate] = withHealthGameCounts([game], [{ activityId: game.id, count: 5, kind: 'review' }]);
    expect(candidate.gameTotal?.kind).toBe('review');
    expect(shownGameTotal(candidate, 1)).toEqual({ count: 1, approximate: false });
  });

  it('only enriches an automatic venue activity and never overwrites a correction', () => {
    const activities: Activity[] = [
      { ...game, gameTotal: { count: 7, kind: 'manual' } },
      { ...game, id: 'manual', source: undefined },
    ];
    expect(withHealthGameCounts(activities, [
      { activityId: game.id, count: 4, kind: 'health' },
      { activityId: 'manual', count: 3, kind: 'health' },
      { activityId: 'deleted', count: 3, kind: 'health' },
    ])).toBe(activities);
  });

  it('writes only the total field without rewriting any existing 경기 or other saved fields', () => {
    const original = {
      ...emptyData(), savedSetting: { old: true },
      activities: [{ ...game, fixtureExtra: 'preserve' }],
      matches: [{ id: 'match', activityId: game.id, result: 'win', loserScore: 28, opponentIds: [], partnerId: null, createdAt: '' }],
    };
    let saved = JSON.stringify(original);
    const store = { getItem: () => saved, setItem: (key: string, value: string) => {
      expect(key).toBe(STORAGE_KEY);
      saved = value;
    } };
    const result = updateSavedGameTotals((activities) => withHealthGameCounts(activities, [
      { activityId: game.id, count: 5, kind: 'health' },
    ]), store);
    expect(result).not.toBeNull();
    expect(JSON.parse(saved)).toEqual({ ...original, activities: [{ ...original.activities[0], gameTotal: { count: 5, kind: 'health' } }] });
    expect(monthSummary(result!.activities, result!.matches, 2026, 12)).toEqual({
      lessons: 0, games: 5, wins: 1, losses: 0, estimated: true,
    });
  });
});

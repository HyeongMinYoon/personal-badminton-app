import { describe, expect, it } from 'vitest';
import { type Activity } from './activities';
import { emptyData, parseData } from './storage';
import { placeMonthStats } from './stats';
import { applyWatchResults, saveWatchResults } from './watchResults';

const venue: Activity = { id: 'venue-record', date: '2026-12-14', type: 'game', place: '테스트', createdAt: '' };
const tap = { id: 'first', activityId: venue.id, time: Date.UTC(2026, 11, 14, 10), result: 'win' as const };
const source = {
  ...emptyData(), activities: [venue], preserve: { prior: true },
  matches: [{ id: 'original', activityId: venue.id, result: 'loss', loserScore: 15,
    partnerId: null, opponentIds: [], createdAt: '2026-12-14T09:00:00.000Z' }],
};

describe('watch game results', () => {
  it('saves a scoreless result and preserves old score, settings, and point averages', () => {
    let raw = JSON.stringify(source);
    const store = { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } };
    const saved = saveWatchResults([tap, tap], store);
    expect(saved.acknowledgements).toEqual([tap.id]);
    const { matches, activities, people } = parseData(raw);
    expect(matches[0]).toEqual(source.matches[0]);
    expect(matches[1]).toMatchObject({ id: 'watch-first', loserScore: null, result: 'win' });
    expect(JSON.parse(raw).preserve).toEqual(source.preserve);
    expect(placeMonthStats(activities, matches, people, '테스트', 2026, 12).total).toEqual({
      games: 2, wins: 1, losses: 1, winRate: 0.5, avgFor: 15, avgAgainst: 25, scoredGames: 1,
    });
  });

  it('keeps results for unlinked or missing activities and will not resurrect a deleted match', () => {
    const data = { ...emptyData(), activities: [venue], receivedWatchResults: [tap.id] };
    const results = applyWatchResults(data, [
      tap, { ...tap, id: 'second', activityId: undefined }, { ...tap, id: 'third', activityId: 'missing' },
    ]);
    expect(results.added).toEqual([]);
    expect(results.acknowledgements).toEqual([tap.id]);
  });
});

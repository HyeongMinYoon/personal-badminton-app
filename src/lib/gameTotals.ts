import type { Activity } from './activities';

export interface GameTotal {
  count: number;
  kind: 'health' | 'review' | 'manual';
}

export interface HealthGameCount {
  activityId: string;
  count: number;
  kind: 'health' | 'review';
}

export function isGameTotal(value: unknown): value is GameTotal {
  if (typeof value !== 'object' || value === null) return false;
  const { count, kind } = value as Partial<GameTotal>;
  return typeof count === 'number' && Number.isInteger(count) && count >= 0 && count <= 99
    && (kind === 'health' || kind === 'review' || kind === 'manual');
}

export function shownGameTotal(activity: Activity, detailed: number) {
  const total = activity.gameTotal;
  if (!total || total.kind === 'review' || total.count <= detailed) return { count: detailed, approximate: false };
  return { count: total.count, approximate: total.kind === 'health' };
}

export function withHealthGameCounts(activities: Activity[], readings: readonly HealthGameCount[]): Activity[] {
  const byId = new Map(readings.map(({ activityId, count, kind }) => [activityId, { count, kind }]));
  let changed = false;
  const next = activities.map((activity) => {
    const incoming = byId.get(activity.id);
    const previous = activity.gameTotal;
    if (activity.type !== 'game' || activity.source !== 'venue' || !isGameTotal(incoming)
      || previous?.kind === 'manual' || (previous?.kind === 'health' && incoming.kind === 'review')
      || (previous?.kind === incoming.kind && previous.count === incoming.count)) return activity;
    changed = true;
    return { ...activity, gameTotal: incoming };
  });
  return changed ? next : activities;
}

import { registerPlugin } from '@capacitor/core';
import { exportBackup, readBackup } from './backup';
import { isMatchResult, type Match, type MatchResult } from './matches';
import { saveData, type AppData } from './storage';

export interface WatchResult {
  id: string;
  result: MatchResult;
  time: number;
  activityId?: string;
}

export interface WatchNotificationState {
  enabled: boolean;
  allowed: boolean;
  inside: boolean;
  visible: boolean;
}

interface WatchResultsPlugin {
  pending(): Promise<{ results: WatchResult[] }>;
  acknowledge(options: { ids: string[] }): Promise<void>;
  notificationState(): Promise<WatchNotificationState>;
  enableNotification(): Promise<WatchNotificationState>;
  disableNotification(): Promise<WatchNotificationState>;
  notificationSettings(): Promise<void>;
}

export const watchResults = registerPlugin<WatchResultsPlugin>('WatchResults');

export function applyWatchResults(data: AppData, results: readonly WatchResult[]) {
  const received = new Set(data.receivedWatchResults ?? []);
  const matchIds = new Set(data.matches.map((match) => match.id));
  const games = new Set(data.activities.filter((activity) => activity.type === 'game').map((activity) => activity.id));
  const added: Match[] = [];
  const acknowledgements: string[] = [];
  for (const event of results) {
    const id = `watch-${event.id}`;
    if (received.has(event.id) || matchIds.has(id)) {
      acknowledgements.push(event.id);
      continue;
    }
    const time = new Date(event.time);
    if (!event.activityId || !games.has(event.activityId) || Number.isNaN(time.getTime()) || !isMatchResult(event.result)) continue;
    added.push({ id, activityId: event.activityId, result: event.result, loserScore: null,
      partnerId: null, opponentIds: [], createdAt: time.toISOString() });
    received.add(event.id);
    acknowledgements.push(event.id);
  }
  return { added, received: [...received], acknowledgements: [...new Set(acknowledgements)] };
}

export function saveWatchResults(results: readonly WatchResult[], store: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const file = exportBackup(store);
  if (file === null) return { data: null, acknowledgements: [] };
  const backup = readBackup(file);
  const { added, received, acknowledgements } = applyWatchResults(backup.data, results);
  if (added.length === 0) return { data: null, acknowledgements };
  const original: AppData = JSON.parse(backup.source);
  if (!saveData({ ...original, matches: [...(original.matches ?? []), ...added], receivedWatchResults: received }, store)) {
    throw new Error('워치 결과를 기기에 저장하지 못했어요.');
  }
  return { data: { ...backup.data, matches: [...backup.data.matches, ...added], receivedWatchResults: received }, acknowledgements };
}

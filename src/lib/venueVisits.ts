import { Capacitor, registerPlugin } from '@capacitor/core';
import { createActivity, visitActivityType } from './activities';
import { toISODate } from './date';
import type { AppData } from './storage';

interface Position {
  latitude: number;
  longitude: number;
}

export interface VenueInput extends Position {
  club: string;
  name: string;
  radius: number;
  enabled: boolean;
}

export interface Venue extends VenueInput {
  id: string;
}

export interface Visit {
  id: string;
  club: string;
  startedAt: number;
}

interface PermissionState {
  precise: boolean;
  background: boolean;
}

export interface VenueMonitorState extends PermissionState {
  monitorError: boolean;
  monitorErrorCode: number;
  locationEnabled: boolean;
  registeredAt: number;
  lastEvents: Record<string, { time: number; transition: number }>;
  venues: Venue[];
  preset: Pick<Venue, 'club' | 'name'>[];
}

interface VenueVisitsPlugin {
  state(): Promise<VenueMonitorState>;
  requestPosition(): Promise<PermissionState>;
  openSettings(): Promise<void>;
  openLocationSettings(): Promise<void>;
  currentPosition(): Promise<Position>;
  saveVenue(options: VenueInput & { id?: string }): Promise<void>;
  enablePreset(): Promise<void>;
  deleteVenue(options: { id: string }): Promise<void>;
  restartMonitoring(): Promise<void>;
  pendingVisits(): Promise<{ visits: Visit[] }>;
  acknowledgeVisits(options: { ids: string[] }): Promise<void>;
  saveBackupFile(options: { name: string; contents: string }): Promise<{ saved: boolean }>;
}

export const isAndroidApp = Capacitor.getPlatform() === 'android';
export const venueVisits = registerPlugin<VenueVisitsPlugin>('VenueVisits');

export function withVenueVisits(data: AppData, visits: readonly Visit[]): AppData {
  const received = new Set(data.receivedVenueVisits ?? []);
  const activityIds = new Set(data.activities.map((activity) => activity.id));
  const added = [];
  for (const visit of visits) {
    const id = `venue-${visit.id}`;
    if (received.has(visit.id) || activityIds.has(id)) continue;
    const arrived = new Date(visit.startedAt);
    const activity = createActivity({ date: toISODate(arrived), type: visitActivityType(visit.club), place: visit.club }, arrived);
    added.push({ ...activity, id, source: 'venue' as const });
    received.add(visit.id);
  }
  return added.length === 0 ? data : {
    ...data,
    activities: [...data.activities, ...added],
    receivedVenueVisits: [...received],
  };
}

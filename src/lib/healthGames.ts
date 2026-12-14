import { registerPlugin } from '@capacitor/core';
import type { HealthGameCount } from './gameTotals';

interface HealthState {
  available: boolean;
  linked: boolean;
  backgroundAvailable: boolean;
  background: boolean;
}

interface HealthGamesPlugin {
  state(): Promise<HealthState>;
  authorize(): Promise<HealthState>;
  authorizeBackground(): Promise<HealthState>;
  disconnect(): Promise<HealthState>;
  sync(): Promise<{ counts: HealthGameCount[] }>;
}

export const healthGames = registerPlugin<HealthGamesPlugin>('HealthGames');

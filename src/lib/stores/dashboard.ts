import { writable } from 'svelte/store';

export type DashboardView = 'data' | 'statistics' | 'compounding';

export const dashboardView = writable<DashboardView>('data');

export const dashboardCommands = writable({
  addCategory: () => {},
  addAsset: () => {}
});

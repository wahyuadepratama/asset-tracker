import { writable } from 'svelte/store';

export type DashboardView = 'data' | 'statistics' | 'compounding' | 'rebalancing' | 'settings';

export const DASHBOARD_VIEWS: { id: DashboardView; label: string; title: string; icon: string }[] = [
  { id: 'data', label: 'Aset', title: 'Aset', icon: 'mdi:wallet-outline' },
  { id: 'statistics', label: 'Statistik', title: 'Statistik', icon: 'mdi:chart-line' },
  { id: 'compounding', label: 'Simulasi', title: 'Simulasi Compounding', icon: 'mdi:calculator-variant-outline' },
  { id: 'rebalancing', label: 'Rebalancing', title: 'Rebalancing Aset', icon: 'mdi:chart-donut' }
];

/** Pengaturan tidak masuk tab utama: aksesnya dari sidebar (desktop) dan menu akun (mobile). */
export const SETTINGS_VIEW = { id: 'settings', label: 'Pengaturan', title: 'Pengaturan', icon: 'mdi:cog-outline' } as const;

export function dashboardTitle(id: DashboardView): string {
  return [...DASHBOARD_VIEWS, SETTINGS_VIEW].find((view) => view.id === id)?.title ?? '';
}

/** View aktif disimpan di URL (?view=) supaya tombol back, refresh, dan bookmark tetap jalan. */
export function parseDashboardView(value: string | null): DashboardView {
  return [...DASHBOARD_VIEWS, SETTINGS_VIEW].find((view) => view.id === value)?.id ?? 'data';
}

export function dashboardHref(view: DashboardView): string {
  return view === 'data' ? '/dashboard' : `/dashboard?view=${view}`;
}

/** Aksi milik halaman yang dipicu dari navigasi di layout. `null` selama data belum siap. */
export type DashboardCommands = {
  addCategory: () => void;
  addAsset: () => void;
  recordValue: () => void;
};

export const dashboardCommands = writable<DashboardCommands | null>(null);

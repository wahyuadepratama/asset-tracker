import { writable } from 'svelte/store';

export type Toast = { id: number; kind: 'success' | 'error'; message: string };

export const toasts = writable<Toast[]>([]);

let nextId = 1;

export function dismissToast(id: number) {
  toasts.update((items) => items.filter((item) => item.id !== id));
}

export function showToast(message: string, kind: Toast['kind'] = 'success') {
  const id = nextId++;
  toasts.update((items) => [...items.slice(-2), { id, kind, message }]);
  setTimeout(() => dismissToast(id), kind === 'error' ? 6000 : 3000);
}

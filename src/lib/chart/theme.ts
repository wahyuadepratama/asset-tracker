import type { Plugin } from 'chart.js';

/** Urutan warna kategori, sudah divalidasi aman untuk buta warna (pasangan bersebelahan). Jangan diacak. */
export const SERIES_COLORS = [
  '#2563eb', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'
];
/** Warna kategori aset: hanya biru, hijau, ungu, dan variasinya (tanpa merah/kuning). Urutan juga sudah divalidasi. */
export const CATEGORY_COLORS = [
  '#2563eb', '#00b894', '#7c3aed', '#22a7e0', '#8b2fc9', '#3fae4a', '#4f46e5', '#0e9f9a'
];
export const NEUTRAL_COLOR = '#94a3b8';

export const CHART_INK = '#5b6779';
export const CHART_GRID = '#eceff3';
export const CHART_FONT = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";

/**
 * Warna mengikuti entitas, bukan peringkat: id yang sudah punya warna mempertahankannya saat filter berubah.
 * `ids` diurutkan dari nilai terbesar; di luar 8 teratas memakai warna netral.
 */
export function assignSeriesColors(
  ids: string[],
  previous: Record<string, string> = {},
  palette: string[] = SERIES_COLORS
): Record<string, string> {
  const result: Record<string, string> = {};
  const used = new Set<string>();
  const top = ids.slice(0, palette.length);
  for (const id of top) {
    const color = previous[id];
    if (color && color !== NEUTRAL_COLOR && !used.has(color)) {
      result[id] = color;
      used.add(color);
    }
  }
  const free = palette.filter((color) => !used.has(color));
  for (const id of top) if (!result[id]) result[id] = free.shift() ?? NEUTRAL_COLOR;
  for (const id of ids.slice(palette.length)) result[id] = NEUTRAL_COLOR;
  return result;
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Garis vertikal tipis di titik yang sedang di-hover/tap. */
export const crosshair: Plugin<'line'> = {
  id: 'crosshair',
  beforeDatasetsDraw(chart) {
    const active = chart.tooltip?.getActiveElements?.() ?? [];
    if (!active.length) return;
    const { ctx, chartArea } = chart;
    const x = active[0].element.x;
    ctx.save();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.restore();
  }
};

export const tooltipStyle = {
  backgroundColor: '#0f172a',
  titleColor: '#cbd5e1',
  bodyColor: '#ffffff',
  titleFont: { family: CHART_FONT, size: 12, weight: 500 as const },
  bodyFont: { family: CHART_FONT, size: 13, weight: 600 as const },
  padding: 10,
  cornerRadius: 8,
  boxPadding: 4,
  usePointStyle: true
};

import { currentYearMonth, type ChartPoint } from '$lib/utils/asset-carry-forward';
import { formatPeriod } from '$lib/utils/format';

export type TrendRange = '12m' | 'ytd' | '3y' | '5y' | 'all' | 'custom';
export type TrendGroupBy = 'mom' | 'yoy';
export type TrendPoint = { label: string; value: number };

export const TREND_RANGES: { value: TrendRange; label: string }[] = [
  { value: '12m', label: '12 bulan terakhir' },
  { value: 'ytd', label: 'Tahun ini' },
  { value: '3y', label: '3 tahun' },
  { value: '5y', label: '5 tahun' },
  { value: 'all', label: 'Semua data' },
  { value: 'custom', label: 'Pilih tahun' }
];

export function resolveRangeYears(
  range: TrendRange,
  firstYear: number,
  custom: { startYear: number; endYear: number }
): { startYear: number; endYear: number } {
  const { year } = currentYearMonth();
  if (range === 'custom') {
    return {
      startYear: Math.min(custom.startYear, custom.endYear),
      endYear: Math.max(custom.startYear, custom.endYear)
    };
  }
  const start = { '12m': year - 1, ytd: year, '3y': year - 2, '5y': year - 4, all: firstYear }[range];
  return { startYear: start, endYear: year };
}

/** Buang bulan kosong sebelum catatan pertama, lalu kelompokkan per bulan atau posisi akhir tahun. */
export function buildTrend(
  points: ChartPoint[],
  field: 'total_assets' | 'total_unit_assets',
  groupBy: TrendGroupBy,
  range: TrendRange
): TrendPoint[] {
  const values = points.map((point) => ({
    year: Number(point.date.slice(0, 4)),
    month: Number(point.date.slice(5, 7)),
    value: Math.abs(point[field])
  }));
  const first = values.findIndex((item) => item.value > 0);
  if (first === -1) return [];
  let trimmed = values.slice(first);
  if (range === '12m') trimmed = trimmed.slice(-12);

  if (groupBy === 'yoy') {
    const byYear = new Map<number, number>();
    for (const item of trimmed) byYear.set(item.year, item.value);
    return [...byYear.entries()].map(([year, value]) => ({ label: String(year), value }));
  }
  return trimmed.map((item) => ({ label: formatPeriod(item.year, item.month), value: item.value }));
}

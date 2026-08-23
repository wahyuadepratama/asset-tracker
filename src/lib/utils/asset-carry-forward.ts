export type AssetHistoryRow = {
  id?: string;
  asset_id: string;
  year: number | string;
  month: number | string;
  value?: number | string;
  value_in_currency?: number | string;
  note?: string;
};

export type AssetRow = {
  id: string;
  category_id: string;
  [key: string]: any;
};

export type CategoryRow = {
  id: string;
  is_liability?: boolean;
  [key: string]: any;
};

export type ChartPoint = {
  date: string;
  total_assets: number;
  total_unit_assets: number;
};

export function toYearMonthKey(year: number | string, month: number | string): number {
  return Number(year) * 100 + Number(month);
}

export function currentYearMonth(): { year: number; month: number; key: number } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return { year, month, key: year * 100 + month };
}

export function sortHistoryAsc(rows: AssetHistoryRow[]): AssetHistoryRow[] {
  return [...rows].sort((a, b) => {
    const diff = toYearMonthKey(a.year, a.month) - toYearMonthKey(b.year, b.month);
    if (diff !== 0) return diff;
    return String(a.id ?? '').localeCompare(String(b.id ?? ''));
  });
}

export function getLatestHistory(
  history: AssetHistoryRow[],
  assetId: string
): AssetHistoryRow | null {
  const id = String(assetId);
  const rows = sortHistoryAsc(history.filter((row) => String(row.asset_id) === id));
  return rows.length ? rows[rows.length - 1] : null;
}

export function resolveHistoryAt(
  history: AssetHistoryRow[],
  assetId: string,
  year: number,
  month: number
): AssetHistoryRow | null {
  const id = String(assetId);
  const key = toYearMonthKey(year, month);
  const rows = sortHistoryAsc(
    history.filter(
      (row) => String(row.asset_id) === id && toYearMonthKey(row.year, row.month) <= key
    )
  );
  return rows.length ? rows[rows.length - 1] : null;
}

export function monthSeries(
  startYear: number,
  startMonth: number,
  endYear: number,
  endMonth: number
): { year: number; month: number }[] {
  const out: { year: number; month: number }[] = [];
  let year = startYear;
  let month = startMonth;
  while (year < endYear || (year === endYear && month <= endMonth)) {
    out.push({ year, month });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return out;
}

export function applyCurrentSnapshots(
  assets: AssetRow[],
  history: AssetHistoryRow[],
  asOfYear?: number,
  asOfMonth?: number
): AssetRow[] {
  const asOf =
    asOfYear && asOfMonth
      ? { year: asOfYear, month: asOfMonth, key: toYearMonthKey(asOfYear, asOfMonth) }
      : currentYearMonth();

  return assets.map((asset) => {
    const snapshot = resolveHistoryAt(history, asset.id, asOf.year, asOf.month);
    const latest = getLatestHistory(history, asset.id);
    const latestKey = latest ? toYearMonthKey(latest.year, latest.month) : 0;

    return {
      ...asset,
      total_value: snapshot ? Number(snapshot.value_in_currency) || 0 : 0,
      last_update_year: latest ? Number(latest.year) : null,
      last_update_month: latest ? Number(latest.month) : null,
      is_stale: !latest || latestKey < asOf.key
    };
  });
}

export function buildCarryForwardChartData(params: {
  assets: AssetRow[];
  categories: CategoryRow[];
  history: AssetHistoryRow[];
  startYear: number;
  endYear: number;
  categoryId?: string;
  excludeAssetIds?: string[];
  includeLiabilities?: boolean;
}): ChartPoint[] {
  const { assets, categories, history, categoryId = 'all', excludeAssetIds = [], includeLiabilities = false } = params;
  if (!history.length) return [];

  const now = currentYearMonth();
  const startYear = params.startYear || now.year;
  const endYear = params.endYear || now.year;
  const lastYear = Math.min(endYear, now.year);
  const lastMonth = lastYear === now.year ? now.month : 12;
  const categoryMap = Object.fromEntries(categories.map((category) => [category.id, category]));
  const excluded = new Set(excludeAssetIds);
  const selectedAssets = assets.filter((asset) => {
    if (excluded.has(asset.id)) return false;
    if (categoryId && categoryId !== 'all') return asset.category_id === categoryId;
    return true;
  });

  return monthSeries(startYear, 1, lastYear, lastMonth).map(({ year, month }) => {
    let totalAssets = 0;
    let totalUnits = 0;

    for (const asset of selectedAssets) {
      const category = categoryMap[asset.category_id];
      const row = resolveHistoryAt(history, asset.id, year, month);
      if (!row) continue;

      const amount = Number(row.value_in_currency) || 0;
      const units = Number(row.value) || 0;

      if (categoryId === 'all' && !includeLiabilities && category?.is_liability) continue;

      totalAssets += amount;
      totalUnits += units;
    }

    return {
      date: `${year}-${String(month).padStart(2, '0')}-15`,
      total_assets: totalAssets,
      total_unit_assets: totalUnits
    };
  });
}

import {
  resolveHistoryAt,
  sortHistoryAsc,
  toYearMonthKey,
  type AssetHistoryRow,
  type AssetRow
} from '$lib/utils/asset-carry-forward';

export type CompoundingHistoryEstimate = {
  monthlyContribution: number;
  annualRate: number;
  sampleMonths: number;
  method: 'price' | 'balance';
};

function monthDiffFromKeys(startKey: number, endKey: number): number {
  const startYear = Math.floor(startKey / 100);
  const startMonth = startKey % 100;
  const endYear = Math.floor(endKey / 100);
  const endMonth = endKey % 100;
  return (endYear - startYear) * 12 + (endMonth - startMonth);
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[mid - 1] + sorted[mid]) / 2;
  return sorted[mid];
}

function isCashLike(qty: number, value: number): boolean {
  if (qty <= 0 || value <= 0) return true;
  return Math.abs(qty - value) / value < 0.02;
}

function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function annualFromMonthly(monthlyRate: number): number {
  return (Math.pow(1 + monthlyRate, 12) - 1) * 100;
}

/**
 * Estimate average monthly contribution + annual rate from category history.
 * 1) Prefer unit-price path when qty != currency (investment assets)
 * 2) Fallback: gap-aware balance fit end = start*(1+r)^m + C*annuity
 */
export function estimateCompoundingFromCategory(params: {
  categoryId: string;
  assets: AssetRow[];
  history: AssetHistoryRow[];
}): CompoundingHistoryEstimate | null {
  const { categoryId, assets, history } = params;
  const categoryAssets = assets.filter((asset) => String(asset.category_id) === String(categoryId));
  if (!categoryAssets.length) return null;

  const priceEstimate = estimateFromUnitPrice(categoryAssets, history);
  if (priceEstimate) return priceEstimate;

  return estimateFromCategoryBalances(categoryAssets, history);
}

function estimateFromUnitPrice(
  categoryAssets: AssetRow[],
  history: AssetHistoryRow[]
): CompoundingHistoryEstimate | null {
  const monthlyRateSamples: number[] = [];
  const monthlyContribSamples: number[] = [];
  let sampleMonths = 0;

  for (const asset of categoryAssets) {
    const rows = sortHistoryAsc(history.filter((row) => String(row.asset_id) === String(asset.id)));
    for (let i = 1; i < rows.length; i++) {
      const prev = rows[i - 1];
      const curr = rows[i];
      const months = monthDiffFromKeys(
        toYearMonthKey(prev.year, prev.month),
        toYearMonthKey(curr.year, curr.month)
      );
      if (months <= 0) continue;

      const prevVal = Number(prev.value_in_currency) || 0;
      const currVal = Number(curr.value_in_currency) || 0;
      const prevQty = Number(prev.value) || 0;
      const currQty = Number(curr.value) || 0;
      if (prevVal <= 0 || prevQty <= 0 || currQty <= 0) continue;
      if (isCashLike(prevQty, prevVal) || isCashLike(currQty, currVal)) continue;

      const prevPrice = prevVal / prevQty;
      const currPrice = currVal / currQty;
      if (!(prevPrice > 0) || !(currPrice > 0)) continue;

      const periodReturn = currPrice / prevPrice - 1;
      if (periodReturn <= -0.999) continue;
      const monthlyRate = Math.pow(1 + periodReturn, 1 / months) - 1;
      if (!Number.isFinite(monthlyRate)) continue;

      const contribTotal = (currQty - prevQty) * prevPrice;
      monthlyRateSamples.push(monthlyRate);
      monthlyContribSamples.push(contribTotal / months);
      sampleMonths += months;
    }
  }

  if (monthlyRateSamples.length < 2) return null;

  const monthlyRate = median(monthlyRateSamples);
  // Mean for contribution: qty buys are sparse, median tends to collapse to 0.
  const monthlyContribution = mean(monthlyContribSamples);

  return {
    monthlyContribution: Math.max(0, Math.round(monthlyContribution)),
    annualRate: Number(Math.max(0, annualFromMonthly(monthlyRate)).toFixed(2)),
    sampleMonths,
    method: 'price'
  };
}

function estimateFromCategoryBalances(
  categoryAssets: AssetRow[],
  history: AssetHistoryRow[]
): CompoundingHistoryEstimate | null {
  const assetIds = new Set(categoryAssets.map((asset) => String(asset.id)));
  const updateKeys = Array.from(
    new Set(
      history
        .filter((row) => assetIds.has(String(row.asset_id)))
        .map((row) => toYearMonthKey(row.year, row.month))
        .filter((key) => Number.isFinite(key) && key > 0)
    )
  ).sort((a, b) => a - b);

  if (updateKeys.length < 3) return null;

  const points = updateKeys.map((key) => {
    const year = Math.floor(key / 100);
    const month = key % 100;
    let balance = 0;
    for (const asset of categoryAssets) {
      const row = resolveHistoryAt(history, asset.id, year, month);
      balance += row ? Number(row.value_in_currency) || 0 : 0;
    }
    return { key, balance };
  });

  const intervals: Array<{ start: number; end: number; months: number }> = [];
  for (let i = 1; i < points.length; i++) {
    const months = monthDiffFromKeys(points[i - 1].key, points[i].key);
    const start = points[i - 1].balance;
    const end = points[i].balance;
    if (months <= 0 || start <= 0) continue;
    intervals.push({ start, end, months });
  }
  if (intervals.length < 2) return null;

  let best: { score: number; contribution: number; annualRate: number } | null = null;

  // Gap-aware fit: end = start*(1+r)^m + C*((1+r)^m-1)/r
  // Skip carry-forward flat months (they force annual rate to 0).
  for (let annualPct = 0; annualPct <= 60; annualPct += 0.25) {
    const monthlyRate = Math.pow(1 + annualPct / 100, 1 / 12) - 1;

    let num = 0;
    let den = 0;
    for (const interval of intervals) {
      const growth = Math.pow(1 + monthlyRate, interval.months);
      const annuity =
        Math.abs(monthlyRate) < 1e-12 ? interval.months : (growth - 1) / monthlyRate;
      num += annuity * (interval.end - interval.start * growth);
      den += annuity * annuity;
    }
    const contribution = Math.abs(den) < 1e-12 ? 0 : num / den;

    let relativeSse = 0;
    for (const interval of intervals) {
      const growth = Math.pow(1 + monthlyRate, interval.months);
      const annuity =
        Math.abs(monthlyRate) < 1e-12 ? interval.months : (growth - 1) / monthlyRate;
      const predicted = interval.start * growth + contribution * annuity;
      const err = interval.end - predicted;
      relativeSse += Math.pow(err / interval.start, 2);
    }

    if (!best || relativeSse < best.score) {
      best = { score: relativeSse, contribution, annualRate: annualPct };
    }
  }

  if (!best) return null;

  const totalMonths = intervals.reduce((sum, item) => sum + item.months, 0);

  return {
    monthlyContribution: Math.max(0, Math.round(best.contribution)),
    annualRate: Number(Math.max(0, best.annualRate).toFixed(2)),
    sampleMonths: totalMonths,
    method: 'balance'
  };
}

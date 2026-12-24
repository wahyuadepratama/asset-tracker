export const BASE_CURRENCY = 'IDR';
export const CURRENCIES = ['IDR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD'];

/** Nilai 1 unit mata uang dalam rupiah, mis. { USD: 16250 }. */
export type ExchangeRates = Record<string, number>;

export function parseExchangeRates(raw: unknown): ExchangeRates {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw)
      .map(([currency, rate]) => [currency, Number(rate)] as const)
      .filter(([, rate]) => Number.isFinite(rate) && rate > 0)
  );
}

/** Kurs ke rupiah, atau null jika belum diisi. */
export function rateFor(currency: string | null | undefined, rates: ExchangeRates): number | null {
  if (!currency || currency === BASE_CURRENCY) return 1;
  return rates[currency] ?? null;
}

/** Mata uang yang dipakai aset tapi belum punya kurs. */
export function missingRates(assets: any[], rates: ExchangeRates): string[] {
  const missing = assets.filter((asset) => rateFor(asset.currency, rates) === null).map((asset) => String(asset.currency));
  return [...new Set(missing)].sort();
}

/** Riwayat dengan nilai dalam rupiah. Aset tanpa kurs bernilai 0 supaya tidak merusak total. */
export function convertHistory(history: any[], assets: any[], rates: ExchangeRates): any[] {
  const rateByAsset = new Map(assets.map((asset) => [String(asset.id), rateFor(asset.currency, rates) ?? 0]));
  return history.map((row) => {
    const rate = rateByAsset.get(String(row.asset_id)) ?? 1;
    return rate === 1 ? row : { ...row, value_in_currency: (Number(row.value_in_currency) || 0) * rate };
  });
}

const RATES_API = 'https://api.frankfurter.dev/v1/latest';

/**
 * Kurs referensi harian Bank Sentral Eropa lewat Frankfurter (gratis, tanpa API key, hari kerja saja).
 * Diambil berbasis EUR lalu disilangkan, karena kurs berbasis IDR terlalu kecil dan kehilangan presisi.
 */
export async function fetchLatestRates(currencies: string[]): Promise<{ rates: ExchangeRates; date: string }> {
  const response = await fetch(RATES_API, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Exchange rate API responded ${response.status}`);
  const data = await response.json();
  const perEur: ExchangeRates = { ...parseExchangeRates(data?.rates), EUR: 1 };
  const idrPerEur = perEur[BASE_CURRENCY];
  if (!idrPerEur) throw new Error('Exchange rate API did not return IDR');

  const rates: ExchangeRates = {};
  for (const code of currencies) {
    if (perEur[code]) rates[code] = Math.round((idrPerEur / perEur[code]) * 100) / 100;
  }
  return { rates, date: String(data.date ?? '') };
}

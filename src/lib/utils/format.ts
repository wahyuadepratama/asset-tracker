export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const MONTHS_LONG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export function currencyPrefix(currency = 'IDR'): string {
  return currency === 'IDR' ? 'Rp' : `${currency} `;
}

export function formatNumber(value: number, maximumFractionDigits = 0): string {
  return (Number(value) || 0).toLocaleString('id-ID', { maximumFractionDigits });
}

export function formatMoney(value: number, currency = 'IDR'): string {
  const amount = Number(value) || 0;
  const body = formatNumber(Math.abs(amount), currency === 'IDR' ? 0 : 2);
  return `${amount < 0 && body !== '0' ? '-' : ''}${currencyPrefix(currency)}${body}`;
}

/** Ringkas ala Indonesia: rb, jt, mlr, tn. "mlr" dipakai (bukan "M") supaya tidak rancu dengan million. */
export function formatCompact(value: number): string {
  const amount = Number(value) || 0;
  const abs = Math.abs(amount);
  const units: [number, string][] = [[1e12, 'tn'], [1e9, 'mlr'], [1e6, 'jt'], [1e3, 'rb']];
  const unit = units.find(([size]) => abs >= size);
  if (!unit) return formatNumber(amount, 2);
  const scaled = amount / unit[0];
  return `${formatNumber(scaled, Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2)} ${unit[1]}`;
}

export function formatPercent(value: number, maximumFractionDigits = 1): string {
  return `${formatNumber(value, maximumFractionDigits)}%`;
}

export function formatPeriod(year: number | string, month: number | string): string {
  return `${MONTHS_SHORT[Number(month) - 1] ?? '?'} ${year}`;
}

/** Format teks angka mentah (digit + maksimal satu koma desimal) dengan titik pemisah ribuan. */
export function groupThousands(raw: string): string {
  const [intPart, ...rest] = raw.split(',');
  const digits = intPart.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (!rest.length) return grouped;
  return `${grouped || '0'},${rest.join('').replace(/\D/g, '')}`;
}

/** Normalkan teks yang di-paste ("10.000.000", "1,250,000.50", "Rp 1.500,75") ke bentuk digit + koma desimal. */
export function normalizePastedNumber(text: string): string {
  const cleaned = text.replace(/[^\d.,]/g, '');
  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  if (lastDot === -1 && lastComma === -1) return cleaned;
  if (lastDot !== -1 && lastComma !== -1) {
    const decimalAt = Math.max(lastDot, lastComma);
    return `${cleaned.slice(0, decimalAt).replace(/\D/g, '')},${cleaned.slice(decimalAt + 1)}`;
  }
  const separator = lastDot !== -1 ? '.' : ',';
  const parts = cleaned.split(separator);
  const isThousands = parts.length > 2 || (parts[1].length === 3 && parts[0].length >= 1 && parts[0].length <= 3);
  return isThousands ? parts.join('') : `${parts[0]},${parts[1]}`;
}

export function parseGrouped(display: string): number | null {
  const normalized = display.replace(/\./g, '').replace(',', '.');
  if (!/\d/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function numberToGrouped(value: number | string | null | undefined, maximumFractionDigits = 2): string {
  if (value === null || value === undefined || value === '') return '';
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return '';
  return Math.abs(parsed).toLocaleString('id-ID', { maximumFractionDigits });
}

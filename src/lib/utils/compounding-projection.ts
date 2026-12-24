export type CompoundingPoint = {
  month: number;
  balance: number;
  contribution: number;
  interest: number;
};

export type CompoundingInput = {
  initialAmount: number | null;
  monthlyContribution: number | null;
  annualRate: number | null;
  years: number | null;
  perYear: number;
};

/** Setoran dilakukan di akhir bulan, lalu di-compound tiap bulan. */
export function projectCompounding(input: CompoundingInput): CompoundingPoint[] {
  const initial = Math.max(0, Number(input.initialAmount) || 0);
  const monthly = Math.max(0, Number(input.monthlyContribution) || 0);
  const annualRate = Math.max(0, Number(input.annualRate) || 0);
  const years = Math.max(1, Math.min(60, Math.floor(Number(input.years) || 1)));
  const perYear = Math.max(1, Math.floor(Number(input.perYear) || 12));

  const monthlyRate = Math.pow(1 + annualRate / 100 / perYear, perYear / 12) - 1;

  let balance = initial;
  let contribution = initial;
  const points: CompoundingPoint[] = [{ month: 0, balance, contribution, interest: 0 }];

  for (let month = 1; month <= years * 12; month++) {
    balance = balance * (1 + monthlyRate) + monthly;
    contribution += monthly;
    points.push({ month, balance, contribution, interest: Math.max(0, balance - contribution) });
  }

  return points;
}

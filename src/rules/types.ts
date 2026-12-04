/** What happens to the money you put in: kept (fund), part-expense (insurance), spent. */
export type MoneyKind = "fund" | "insurance" | "spend" | "none";

export interface DeductionRule {
  id: string;
  label: string;
  /** Absolute cap in baht; null = no fixed cap (depends on facts we don't ask, e.g. number of children). */
  max: number | null;
  /** Extra cap: at most this fraction of gross income. */
  pctOfIncome?: number;
  /** Shared-cap group id (see TaxRules.groups). */
  group?: string;
  /** Donation multiplier (1 or 2). Donations are capped after all other deductions. */
  donation?: 1 | 2;
  /** Can the user still buy/pay this before year end? Only these get suggestions. */
  purchasable: boolean;
  money: MoneyKind;
  lockupYears?: number;
  note?: string;
  source: string;
}

export interface GroupRule {
  id: string;
  label: string;
  max: number;
  source: string;
}

export interface Bracket {
  /** Upper bound of net income for this rate; null = no upper bound. */
  upTo: number | null;
  rate: number;
}

export interface TaxRules {
  /** Buddhist-era tax year, e.g. 2569. */
  year: number;
  brackets: Bracket[];
  expense: { pct: number; max: number; source: string };
  personal: number;
  deductions: DeductionRule[];
  groups: GroupRule[];
  donation: { pctOfNet: number; source: string };
}

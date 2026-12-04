import type { DeductionRule, MoneyKind, TaxRules } from "./rules/types.js";

export interface TaxInput {
  salary: number;
  bonus?: number;
  deductions?: Partial<Record<string, number>>;
}

export interface DeductionLine {
  id: string;
  label: string;
  group?: string;
  input: number;
  claimed: number;
  cap: number | null;
  remaining: number | null;
  capped: boolean;
  purchasable: boolean;
  money: MoneyKind;
  lockupYears?: number;
  note?: string;
  taxSavedIfMaxed: number;
}

export interface GroupLine {
  id: string;
  label: string;
  max: number;
  claimed: number;
  remaining: number;
}

export interface TaxResult {
  year: number;
  grossIncome: number;
  expenseDeduction: number;
  personalAllowance: number;
  totalDeductions: number;
  netIncome: number;
  tax: number;
  effectiveRate: number;
  marginalRate: number;
  nextBracketDrop: number | null;
  deductions: DeductionLine[];
  groups: GroupLine[];
  /** Deduction ids, best first. */
  suggestions: string[];
  deadline: { date: string; daysLeft: number; note: string };
}

export const DEADLINE_NOTE =
  "กองทุน RMF/ThaiESG ปิดรับคำสั่งซื้อก่อน 31 ธ.ค. ตามแต่ละ บลจ. — เช็กวันตัดรอบกับ บลจ. ของคุณ";

const MONEY_RANK: Record<MoneyKind, number> = { fund: 0, insurance: 1, spend: 2, none: 3 };

/** Round to satang so float noise never leaks into money. */
const r2 = (n: number) => Math.round(n * 100) / 100;

function bracketTax(net: number, rules: TaxRules): number {
  let tax = 0;
  let lo = 0;
  for (const b of rules.brackets) {
    const hi = b.upTo ?? Infinity;
    if (net > lo) tax += (Math.min(net, hi) - lo) * b.rate;
    lo = hi;
  }
  return r2(tax);
}

interface Core {
  gross: number;
  expense: number;
  claimed: Record<string, number>;
  itemCap: Record<string, number | null>;
  groupClaimed: Record<string, number>;
  donationCap: number;
  donationCounted: number;
  totalDeductions: number;
  net: number;
  tax: number;
}

function itemCapOf(d: DeductionRule, gross: number): number | null {
  if (d.max === null) return null;
  return d.pctOfIncome === undefined ? d.max : r2(Math.min(d.max, gross * d.pctOfIncome));
}

function core(input: TaxInput, rules: TaxRules): Core {
  const gross = input.salary + (input.bonus ?? 0);
  const expense = r2(Math.min(gross * rules.expense.pct, rules.expense.max));
  const want = input.deductions ?? {};
  const groupMax = Object.fromEntries(rules.groups.map((g) => [g.id, g.max]));
  const groupClaimed: Record<string, number> = Object.fromEntries(rules.groups.map((g) => [g.id, 0]));
  const claimed: Record<string, number> = {};
  const itemCap: Record<string, number | null> = {};

  let sum = rules.personal;
  for (const d of rules.deductions) {
    if (d.donation) continue;
    const cap = itemCapOf(d, gross);
    itemCap[d.id] = cap;
    let c = Math.min(want[d.id] ?? 0, cap ?? Infinity);
    if (d.group) {
      c = Math.min(c, groupMax[d.group] - groupClaimed[d.group]);
      groupClaimed[d.group] += c;
    }
    claimed[d.id] = c;
    sum += c;
  }

  const donationCap = r2(Math.max(0, gross - expense - sum) * rules.donation.pctOfNet);
  let counted = 0;
  for (const d of rules.deductions) {
    if (!d.donation) continue;
    const room = Math.max(0, (donationCap - counted) / d.donation);
    const c = Math.min(want[d.id] ?? 0, room);
    claimed[d.id] = c;
    itemCap[d.id] = null;
    counted += c * d.donation;
  }

  const totalDeductions = r2(sum + counted);
  const net = Math.max(0, r2(gross - expense - totalDeductions));
  return {
    gross, expense, claimed, itemCap, groupClaimed,
    donationCap, donationCounted: counted, totalDeductions, net,
    tax: bracketTax(net, rules),
  };
}

function bracketOf(net: number, rules: TaxRules): { lo: number; rate: number } {
  let lo = 0;
  for (const b of rules.brackets) {
    const hi = b.upTo ?? Infinity;
    if (net <= hi) return { lo, rate: b.rate };
    lo = hi;
  }
  return { lo, rate: rules.brackets[rules.brackets.length - 1].rate };
}

function daysLeft(rules: TaxRules, today: Date): { date: string; daysLeft: number } {
  const gy = rules.year - 543;
  const end = Date.UTC(gy, 11, 31);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return { date: `${gy}-12-31`, daysLeft: Math.max(0, Math.round((end - now) / 86_400_000)) };
}

export function compute(input: TaxInput, rules: TaxRules, today: Date = new Date()): TaxResult {
  const c = core(input, rules);
  const groupMax = Object.fromEntries(rules.groups.map((g) => [g.id, g.max]));

  const deductions: DeductionLine[] = rules.deductions.map((d) => {
    const want = input.deductions?.[d.id] ?? 0;
    const claimed = c.claimed[d.id];
    let cap: number | null;
    let remaining: number | null;
    if (d.donation) {
      remaining = r2(Math.max(0, (c.donationCap - c.donationCounted) / d.donation));
      cap = r2(claimed + remaining);
    } else {
      cap = c.itemCap[d.id];
      const groupRoom = d.group ? groupMax[d.group] - c.groupClaimed[d.group] : Infinity;
      remaining = cap === null ? null : r2(Math.max(0, Math.min(cap - claimed, groupRoom)));
    }
    const taxSavedIfMaxed = remaining
      ? r2(c.tax - core({ ...input, deductions: { ...input.deductions, [d.id]: claimed + remaining } }, rules).tax)
      : 0;
    return {
      id: d.id, label: d.label, group: d.group, input: want, claimed, cap, remaining,
      capped: want > claimed, purchasable: d.purchasable, money: d.money,
      lockupYears: d.lockupYears, note: d.note, taxSavedIfMaxed,
    };
  });

  const groups: GroupLine[] = rules.groups.map((g) => ({
    id: g.id, label: g.label, max: g.max,
    claimed: c.groupClaimed[g.id], remaining: g.max - c.groupClaimed[g.id],
  }));

  const order = new Map(rules.deductions.map((d, i) => [d.id, i]));
  const suggestions = deductions
    .filter((d) => d.purchasable && d.taxSavedIfMaxed > 0)
    .sort((a, b) =>
      b.taxSavedIfMaxed - a.taxSavedIfMaxed ||
      MONEY_RANK[a.money] - MONEY_RANK[b.money] ||
      (a.lockupYears ?? 0) - (b.lockupYears ?? 0) ||
      order.get(a.id)! - order.get(b.id)!,
    )
    .map((d) => d.id);

  const { lo, rate } = bracketOf(c.net, rules);
  const firstBand = rules.brackets[0].upTo ?? Infinity;

  return {
    year: rules.year,
    grossIncome: c.gross,
    expenseDeduction: c.expense,
    personalAllowance: rules.personal,
    totalDeductions: c.totalDeductions,
    netIncome: c.net,
    tax: c.tax,
    effectiveRate: c.gross ? c.tax / c.gross : 0,
    marginalRate: rate,
    nextBracketDrop: c.net <= firstBand ? null : r2(c.net - lo),
    deductions,
    groups,
    suggestions,
    deadline: { ...daysLeft(rules, today), note: DEADLINE_NOTE },
  };
}

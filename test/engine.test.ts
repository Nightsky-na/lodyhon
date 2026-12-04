// test/engine.test.ts
import { describe, expect, it } from "vitest";
import { compute } from "../src/engine.js";
import { rules2569 } from "../src/rules/2569.js";

const TODAY = new Date(2026, 11, 5); // 5 Dec 2569

describe("compute: basics", () => {
  it("salary 600k, no deductions", () => {
    const r = compute({ salary: 600_000 }, rules2569, TODAY);
    expect(r.grossIncome).toBe(600_000);
    expect(r.expenseDeduction).toBe(100_000);
    expect(r.netIncome).toBe(440_000);
    expect(r.tax).toBe(21_500);
    expect(r.marginalRate).toBe(0.1);
    expect(r.effectiveRate).toBeCloseTo(0.035833, 5);
    expect(r.nextBracketDrop).toBe(140_000);
  });

  it("income too low to owe tax", () => {
    const r = compute({ salary: 200_000 }, rules2569, TODAY);
    expect(r.netIncome).toBe(40_000);
    expect(r.tax).toBe(0);
    expect(r.nextBracketDrop).toBeNull();
  });

  it("bonus counts as income", () => {
    const r = compute({ salary: 500_000, bonus: 100_000 }, rules2569, TODAY);
    expect(r.tax).toBe(21_500);
  });

  it("plain deduction capped at its max", () => {
    const r = compute({ salary: 600_000, deductions: { home_loan_interest: 150_000 } }, rules2569, TODAY);
    const line = r.deductions.find((d) => d.id === "home_loan_interest")!;
    expect(line.claimed).toBe(100_000);
    expect(line.capped).toBe(true);
    expect(line.remaining).toBe(0);
  });

  it("pct-of-income cap", () => {
    const r = compute({ salary: 300_000, deductions: { rmf: 200_000 } }, rules2569, TODAY);
    const rmf = r.deductions.find((d) => d.id === "rmf")!;
    expect(rmf.cap).toBe(90_000);
    expect(rmf.claimed).toBe(90_000);
    expect(rmf.capped).toBe(true);
  });

  it("no-fixed-cap item has null cap and remaining", () => {
    const r = compute({ salary: 600_000, deductions: { children: 90_000 } }, rules2569, TODAY);
    const kids = r.deductions.find((d) => d.id === "children")!;
    expect(kids.claimed).toBe(90_000);
    expect(kids.cap).toBeNull();
    expect(kids.remaining).toBeNull();
  });

  it("days left to 31 Dec of the tax year", () => {
    expect(compute({ salary: 1 }, rules2569, TODAY).deadline).toMatchObject({ date: "2026-12-31", daysLeft: 26 });
    expect(compute({ salary: 1 }, rules2569, new Date(2027, 0, 10)).deadline.daysLeft).toBe(0);
  });
});

describe("compute: shared caps and donations", () => {
  it("retirement group caps RMF after PVD at 500k", () => {
    const r = compute({ salary: 2_000_000, deductions: { pvd: 100_000, rmf: 500_000 } }, rules2569, TODAY);
    const rmf = r.deductions.find((d) => d.id === "rmf")!;
    expect(rmf.claimed).toBe(400_000);
    expect(rmf.capped).toBe(true);
    expect(rmf.remaining).toBe(0);
    expect(r.groups.find((g) => g.id === "retirement")).toMatchObject({ claimed: 500_000, remaining: 0 });
  });

  it("ThaiESG sits outside the retirement cap", () => {
    const r = compute({ salary: 2_000_000, deductions: { rmf: 500_000, thai_esg: 300_000 } }, rules2569, TODAY);
    expect(r.deductions.find((d) => d.id === "thai_esg")!.claimed).toBe(300_000);
  });

  it("life + health share 100k", () => {
    const r = compute({ salary: 600_000, deductions: { life_insurance: 90_000, health_insurance: 25_000 } }, rules2569, TODAY);
    const health = r.deductions.find((d) => d.id === "health_insurance")!;
    expect(health.claimed).toBe(10_000);
    expect(health.capped).toBe(true);
  });

  it("double donation counts twice within 10% of net", () => {
    const r = compute({ salary: 600_000, deductions: { donation_double: 30_000 } }, rules2569, TODAY);
    const d = r.deductions.find((x) => x.id === "donation_double")!;
    expect(d.claimed).toBe(22_000); // 22,000 × 2 = 44,000 = 10% of 440,000
    expect(d.capped).toBe(true);
    expect(r.netIncome).toBe(396_000);
    expect(r.tax).toBe(17_100);
  });
});

describe("compute: suggestions", () => {
  const r = compute({ salary: 600_000 }, rules2569, TODAY);
  const saved = (id: string) => r.deductions.find((d) => d.id === id)!.taxSavedIfMaxed;

  it("tax saved if each gap is filled", () => {
    expect(saved("thai_esg")).toBe(16_000); // 180k room → net 260k → tax 5,500
    expect(saved("rmf")).toBe(16_000);
    expect(saved("life_insurance")).toBe(10_000);
    expect(saved("pension_insurance")).toBe(9_000); // 15% of 600k = 90k
    expect(saved("donation_double")).toBe(4_400);
    expect(saved("health_insurance")).toBe(2_500);
    expect(saved("pvd")).toBeGreaterThan(0); // computed, but not suggested
  });

  it("ranks by tax saved, then money kept, then lock-up, then table order", () => {
    expect(r.suggestions).toEqual([
      "thai_esg", "rmf", "life_insurance", "pension_insurance",
      "donation_double", "donation_general", "health_insurance", "parents_health_insurance",
    ]);
  });

  it("no suggestions when no tax is owed", () => {
    expect(compute({ salary: 200_000 }, rules2569, TODAY).suggestions).toEqual([]);
  });
});

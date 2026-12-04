// test/summary.test.ts
import { expect, it } from "vitest";
import { compute } from "../src/engine.js";
import { rules2569 } from "../src/rules/2569.js";
import { baht, summarize } from "../src/summary.js";

it("formats baht with Thai grouping", () => {
  expect(baht(1234567)).toBe("฿1,234,567");
});

it("summary has the numbers the model needs", () => {
  const text = summarize(compute({ salary: 600_000 }, rules2569, new Date(2026, 11, 5)));
  expect(text).toContain("฿21,500");
  expect(text).toContain("ลดอีก ฿140,000");
  expect(text).toContain("ThaiESG / ThaiESGX");
  expect(text).toContain("เหลือ 26 วัน");
  expect(text).toContain("rd.go.th");
});

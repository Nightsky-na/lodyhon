import type { TaxResult } from "./engine.js";

const nf = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 0 });
export const baht = (n: number) => `฿${nf.format(n)}`;
const pct = (n: number) => `${(n * 100).toFixed(2).replace(/\.?0+$/, "")}%`;

export function summarize(r: TaxResult): string {
  const lines = [
    `ปีภาษี ${r.year} · เงินได้ ${baht(r.grossIncome)} · เงินได้สุทธิ ${baht(r.netIncome)}`,
    `ภาษีที่ต้องจ่าย ${baht(r.tax)} (อัตราเฉลี่ย ${pct(r.effectiveRate)}, ขั้นสูงสุด ${pct(r.marginalRate)})`,
  ];
  if (r.nextBracketDrop !== null) lines.push(`ลดอีก ${baht(r.nextBracketDrop)} จะตกขั้นภาษี`);
  const top = r.suggestions.slice(0, 3).map((id) => {
    const d = r.deductions.find((x) => x.id === id)!;
    return `${d.label} (เพิ่มได้ ${baht(d.remaining ?? 0)} ประหยัด ${baht(d.taxSavedIfMaxed)})`;
  });
  if (top.length) lines.push(`คุ้มสุด: ${top.join(", ")}`);
  const capped = r.deductions.filter((d) => d.capped).map((d) => `${d.label} เกินเพดาน (ใช้ได้ ${baht(d.claimed)})`);
  if (capped.length) lines.push(`คำเตือน: ${capped.join(", ")}`);
  lines.push(`เหลือ ${r.deadline.daysLeft} วันถึง 31 ธ.ค. — ${r.deadline.note}`);
  lines.push("ตัวเลขเป็นการประมาณ ไม่ใช่คำแนะนำทางภาษี — ตรวจสอบที่ rd.go.th");
  return lines.join("\n");
}

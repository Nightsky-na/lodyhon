import type { TaxRules } from "./types.js";

const RD = "https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf";
const RD_EXPENSE = "https://rd.go.th/556.html";
const SSO = "https://www.prachachat.net/sd/sdplus-hr/news-1936370";

export const rules2569: TaxRules = {
  year: 2569,
  brackets: [
    { upTo: 150_000, rate: 0 },
    { upTo: 300_000, rate: 0.05 },
    { upTo: 500_000, rate: 0.1 },
    { upTo: 750_000, rate: 0.15 },
    { upTo: 1_000_000, rate: 0.2 },
    { upTo: 2_000_000, rate: 0.25 },
    { upTo: 5_000_000, rate: 0.3 },
    { upTo: null, rate: 0.35 },
  ],
  expense: { pct: 0.5, max: 100_000, source: RD_EXPENSE },
  personal: 60_000,
  groups: [
    { id: "life_health", label: "ประกันชีวิต + สุขภาพ", max: 100_000, source: RD },
    { id: "retirement", label: "กลุ่มเกษียณ", max: 500_000, source: RD },
  ],
  donation: { pctOfNet: 0.1, source: RD },
  deductions: [
    { id: "spouse", label: "คู่สมรส (ไม่มีเงินได้)", max: 60_000, purchasable: false, money: "none", source: RD },
    { id: "children", label: "บุตร", max: null, purchasable: false, money: "none", note: "30,000/คน; คนที่ 2 ขึ้นไปที่เกิดปี 2561+ คนละ 60,000", source: RD },
    { id: "parents", label: "บิดามารดา", max: 120_000, purchasable: false, money: "none", note: "คนละ 30,000 อายุ 60+ เงินได้ไม่เกิน 30,000", source: RD },
    { id: "disabled_dependant", label: "อุปการะผู้พิการ", max: null, purchasable: false, money: "none", note: "คนละ 60,000", source: RD },
    { id: "pregnancy", label: "ฝากครรภ์และคลอดบุตร", max: 60_000, purchasable: false, money: "none", source: RD },
    { id: "social_security", label: "ประกันสังคม", max: 10_500, purchasable: false, money: "none", note: "เพดานค่าจ้าง 17,500 ตั้งแต่ปี 2569", source: SSO },
    { id: "life_insurance", label: "ประกันชีวิต", max: 100_000, group: "life_health", purchasable: true, money: "insurance", note: "กรมธรรม์ 10 ปีขึ้นไป", source: RD },
    { id: "health_insurance", label: "ประกันสุขภาพ", max: 25_000, group: "life_health", purchasable: true, money: "insurance", source: RD },
    { id: "parents_health_insurance", label: "ประกันสุขภาพบิดามารดา", max: 15_000, purchasable: true, money: "insurance", source: RD },
    { id: "thai_esg", label: "ThaiESG / ThaiESGX", max: 300_000, pctOfIncome: 0.3, purchasable: true, money: "fund", lockupYears: 5, note: "นอกเพดานกลุ่มเกษียณ; ThaiESGX เงินใหม่ใช้เพดานเดียวกัน; ปี 2569 เป็นปีสุดท้ายที่ 300,000", source: RD },
    { id: "pension_insurance", label: "ประกันบำนาญ", max: 200_000, pctOfIncome: 0.15, group: "retirement", purchasable: true, money: "insurance", source: RD },
    { id: "pvd", label: "กองทุนสำรองเลี้ยงชีพ / กบข.", max: 500_000, pctOfIncome: 0.15, group: "retirement", purchasable: false, money: "fund", source: RD },
    { id: "rmf", label: "RMF", max: 500_000, pctOfIncome: 0.3, group: "retirement", purchasable: true, money: "fund", lockupYears: 5, note: "ถือ 5 ปีและขายได้เมื่ออายุ 55", source: RD },
    { id: "home_loan_interest", label: "ดอกเบี้ยบ้าน", max: 100_000, purchasable: false, money: "none", source: RD },
    { id: "political_party", label: "บริจาคพรรคการเมือง", max: 10_000, purchasable: false, money: "spend", source: RD },
    { id: "art", label: "ซื้องานศิลปะ", max: 100_000, purchasable: false, money: "spend", source: RD },
    { id: "solar_rooftop", label: "โซลาร์รูฟท็อป", max: 200_000, purchasable: false, money: "spend", note: "ติดตั้งตั้งแต่ 3 มี.ค. 2569 มี e-Tax invoice", source: RD },
    { id: "donation_double", label: "บริจาคการศึกษา/โรงพยาบาลรัฐ (×2)", max: null, donation: 2, purchasable: true, money: "spend", note: "ผ่าน e-Donation", source: RD },
    { id: "donation_general", label: "บริจาคทั่วไป", max: null, donation: 1, purchasable: true, money: "spend", note: "ผ่าน e-Donation", source: RD },
  ],
};

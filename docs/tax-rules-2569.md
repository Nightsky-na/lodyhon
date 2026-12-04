# Thai Personal Income Tax Rules — Tax Year 2569 (2026)

This reference documents every rate, cap, shared group, and source implemented in [`src/rules/2569.ts`](../src/rules/2569.ts) for **salaried income type 40(1)** (salary and bonus) in tax year **2569** (1 January – 31 December 2026).

> **Disclaimer:** Figures are estimates for tax planning and are **not** formal tax advice. Verify eligibility and current announcements with the Revenue Department at [rd.go.th](https://www.rd.go.th).

---

## Automatic Deductions (40(1))

| Item | Formula / Amount | Cap | Source |
|---|---|---|---|
| **Standard expense deduction (ค่าใช้จ่ายมาตรา 40(1))** | 50% of gross income (`salary + bonus`) | ฿100,000 | [rd.go.th/556.html](https://rd.go.th/556.html) |
| **Personal allowance (ค่าลดหย่อนส่วนตัว)** | Automatic | ฿60,000 | [RD 2569 Instructions (Ins94_160669.pdf)](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |

---

## Progressive Tax Brackets

Applied to **net taxable income** (`grossIncome - expenseDeduction - totalDeductions`, floored at `฿0`):

| Net Income Band (THB) | Upper Bound (`upTo`) | Marginal Rate | Band Width (THB) | Max Tax in Band (THB) | Cumulative Max Tax (THB) |
|---|---:|---:|---:|---:|---:|
| 0 – 150,000 | 150,000 | **0%** | 150,000 | 0 | 0 |
| 150,001 – 300,000 | 300,000 | **5%** | 150,000 | 7,500 | 7,500 |
| 300,001 – 500,000 | 500,000 | **10%** | 200,000 | 20,000 | 27,500 |
| 500,001 – 750,000 | 750,000 | **15%** | 250,000 | 37,500 | 65,000 |
| 750,001 – 1,000,000 | 1,000,000 | **20%** | 250,000 | 50,000 | 115,000 |
| 1,000,001 – 2,000,000 | 2,000,000 | **25%** | 1,000,000 | 250,000 | 365,000 |
| 2,000,001 – 5,000,000 | 5,000,000 | **30%** | 3,000,000 | 900,000 | 1,265,000 |
| Over 5,000,000 | `null` | **35%** | — | — | — |

---

## Shared-Cap Groups

Deductions belonging to a shared-cap group are capped both individually and by their combined group ceiling:

| Group ID | Thai Label | Combined Cap | Members | Source |
|---|---|---:|---|---|
| `life_health` | ประกันชีวิต + สุขภาพ | ฿100,000 | `life_insurance`, `health_insurance` | [RD 2569 Instructions](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `retirement` | กลุ่มเกษียณ | ฿500,000 | `pension_insurance`, `pvd`, `rmf` | [RD 2569 Instructions](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |

Note: `thai_esg` (ThaiESG / ThaiESGX) has its own separate ฿300,000 ceiling and sits **outside** the `retirement` group cap.

---

## Donation Cap Rule

Donations are capped at **10% of net income after expense deduction, personal allowance, and all other non-donation deductions** (`donation.pctOfNet = 0.1`, source: [RD 2569 Instructions](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf)).

- **`donation_double` (×2)** is allocated first: each ฿1 donated counts as ฿2 toward the 10% ceiling (so max cash donation is half the 10% ceiling if no other donations are claimed).
- **`donation_general` (×1)** uses any remaining headroom under the same 10% ceiling.
- Both require **e-Donation**.

---

## All Deductions (2569)

Every deduction entry in [`src/rules/2569.ts`](../src/rules/2569.ts), in engine evaluation order:

| ID | Label | Fixed Cap (THB) | % of Gross Income | Shared Group | Lock-up | Notes | Source |
|---|---|---:|---:|---|---|---|---|
| `spouse` | คู่สมรส (ไม่มีเงินได้) | 60,000 | — | — | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `children` | บุตร | Actual (`null`) | — | — | — | 30,000/คน; คนที่ 2 ขึ้นไปที่เกิดปี 2561+ คนละ 60,000 | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `parents` | บิดามารดา | 120,000 | — | — | — | คนละ 30,000 อายุ 60+ เงินได้ไม่เกิน 30,000 | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `disabled_dependant` | อุปการะผู้พิการ | Actual (`null`) | — | — | — | คนละ 60,000 | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `pregnancy` | ฝากครรภ์และคลอดบุตร | 60,000 | — | — | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `social_security` | ประกันสังคม | 10,500 | — | — | — | เพดานค่าจ้าง 17,500 ตั้งแต่ปี 2569 | [SSO / Prachachat](https://www.prachachat.net/sd/sdplus-hr/news-1936370) |
| `life_insurance` | ประกันชีวิต | 100,000 | — | `life_health` | — | กรมธรรม์ 10 ปีขึ้นไป | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `health_insurance` | ประกันสุขภาพ | 25,000 | — | `life_health` | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `parents_health_insurance` | ประกันสุขภาพบิดามารดา | 15,000 | — | — | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `thai_esg` | ThaiESG / ThaiESGX | 300,000 | 30% | — | 5 years | นอกเพดานกลุ่มเกษียณ; ThaiESGX เงินใหม่ใช้เพดานเดียวกัน; ปี 2569 เป็นปีสุดท้ายที่ 300,000 | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `pension_insurance` | ประกันบำนาญ | 200,000 | 15% | `retirement` | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `pvd` | กองทุนสำรองเลี้ยงชีพ / กบข. | 500,000 | 15% | `retirement` | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `rmf` | RMF | 500,000 | 30% | `retirement` | 5 years | ถือ 5 ปีและขายได้เมื่ออายุ 55 | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `home_loan_interest` | ดอกเบี้ยบ้าน | 100,000 | — | — | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `political_party` | บริจาคพรรคการเมือง | 10,000 | — | — | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `art` | ซื้องานศิลปะ | 100,000 | — | — | — | — | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `solar_rooftop` | โซลาร์รูฟท็อป | 200,000 | — | — | — | ติดตั้งตั้งแต่ 3 มี.ค. 2569 มี e-Tax invoice | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `donation_double` | บริจาคการศึกษา/โรงพยาบาลรัฐ (×2) | 10% of net (×2) | — | Donation cap | — | ผ่าน e-Donation | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |
| `donation_general` | บริจาคทั่วไป | 10% of net (×1) | — | Donation cap | — | ผ่าน e-Donation | [RD](https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf) |

### Suggestion Eligibility Metadata

Only deductions marked `purchasable: true` appear in the ranked suggestions (`ซื้ออะไรคุ้มสุด`). Their `money` classification determines tie-breaking when two options save the same baht of tax:

- **`fund` (highest preference — money stays invested):** `thai_esg`, `rmf` (`pvd` is also `fund` but `purchasable: false` because payroll contributions are fixed by employer plan)
- **`insurance` (partial expense):** `life_insurance`, `health_insurance`, `parents_health_insurance`, `pension_insurance`
- **`spend` (outflow):** `donation_double`, `donation_general` (`political_party`, `art`, `solar_rooftop` are `spend` with `purchasable: false`)
- **`none` (household/statutory facts, `purchasable: false`):** `spouse`, `children`, `parents`, `disabled_dependant`, `pregnancy`, `social_security`, `home_loan_interest`

---

## Not Included in Tax Year 2569

- **SSF (Super Savings Fund):** Ended after tax year 2567.
- **Easy E-Receipt:** Not renewed for tax year 2569.
- **Flood-repair deductions:** Cabinet-approved in principle, not yet enacted into law when the 2569 rule set was compiled; excluded until officially published.

---

## Year-End Cut-off Reminder

Tax year 2569 purchases and contributions must settle within **31 December 2026**, but individual Asset Management Companies (บลจ.) often enforce earlier order cut-off dates and times for **RMF** and **ThaiESG / ThaiESGX** purchases. Check your AMC's year-end calendar before placing last-minute orders.

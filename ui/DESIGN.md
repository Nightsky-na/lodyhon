# lodyhon (ลดหย่อน) — UI Design & DOM Contract

## Intent
Calm Thai personal-income-tax planner for sandboxed MCP App iframes (360–720 px, zero horizontal scroll). Navy + blue-green brand leads accents; subtle paper texture (`body::before`) and torn-paper hero seam (`svg.ld-hero-edge`) add warmth without ad-style noise. `Kanit` leads `--ld-font-sans` with `--font-sans` (`applyHostFonts`) and Thai system fallbacks. Dark mode activates via `[data-theme="dark"]` (`applyDocumentTheme`) and `@media (prefers-color-scheme: dark)` on `:root:not([data-theme])`. All text pairs clear WCAG AA (≥ 5.3:1). Format Baht with `Intl.NumberFormat('th-TH')` (`฿1,234,567`) and `.ld-num-val` (`tabular-nums`).

## Design Tokens (`ui/theme.css`)
| Role | Token | Light | Dark | Host fallback |
|---|---|---|---|---|
| Page / card | `--ld-bg` / `--ld-surface` | `#f5f7f8` / `#ffffff` | `#0a1420` / `#112031` | `--color-background-primary/secondary` |
| Muted / accent bg | `--ld-surface-muted` / `--ld-surface-accent` | `#edf2f4` / `#e4f2f2` | `#182b41` / `#10323b` | — |
| Borders | `--ld-border` / `--ld-border-strong` | `#d5e0e5` / `#b2c5ce` | `#243a52` / `#355373` | `--color-border-primary` |
| Text | `--ld-text` / `--ld-text-secondary` / `--ld-text-muted` | `#102033` / `#42586e` / `#4b6175` | `#ecf3f8` / `#a9bfd4` / `#9ab3ca` | `--color-text-primary/secondary` |
| Navy hero | `--ld-navy` / `--ld-navy-deep` / `--ld-navy-soft` | `#0f2744` / `#0a1b30` / `#1b3b61` | `#0d223b` / `#081627` / `#173456` | — |
| On-navy | `--ld-on-navy` / `--ld-on-navy-muted` / `--ld-teal-on-navy` | `#f7fafc` / `#c4d6e6` / `#6ad8d4` | `#f2f7fb` / `#b6cce0` / `#6ad8d4` | — |
| Teal accent | `--ld-teal` / `--ld-teal-text` / `--ld-teal-bright` / `--ld-teal-soft` | `#0b7278` / `#096166` / `#149196` / `#e3f3f3` | `#4ad0ca` / `#62dcd6` / `#39c5bf` / `#12373e` | — |
| CTA button | `--ld-btn-bg` / `--ld-btn-bg-hover` / `--ld-btn-text` | `#0b7278` / `#085a5f` / `#ffffff` | `#39c5bf` / `#52d6d0` / `#071923` | — |
| Semantic | `--ld-success*` / `--ld-warn*` / `--ld-error*` / `--ld-expense*` | emerald / amber / crimson / slate | sea-green / gold / coral / slate | — |
| Scale | `--ld-text-xs..hero`, `--ld-sp-1..6`, `--ld-radius-sm..pill` | `12..40px`, `4..24px`, `6/10/14/999px` | same | `--border-radius-md` |
| Depth / focus | `--ld-shadow-card`, `--ld-shadow-thumb`, `--ld-track`, `--ld-focus` | soft navy tint, `#dce6eb`, `#149196` | deep shadow, `#22384f`, `#62dcd6` | — |

## Repeatable DOM & Class Contract
- **Shell**: `div.ld-app[data-state="ready"]` > `header.ld-hero` + `main.ld-main` + `footer.ld-footer` (exclude `.ld-preview-bar[data-preview-only]` in prod).
- **Hero (`header.ld-hero`)**:
  - `.ld-hero-top` > `span.ld-brand` (`span`, `span.ld-brand-year`) + `span.ld-chip--deadline`
  - `.ld-hero-main` > `div` (`p.ld-hero-label`, `p.ld-hero-amount.ld-num-val[aria-live="polite"][aria-atomic="true"]`) + `.ld-hero-metrics` > 3× `.ld-metric` (`span.ld-metric-label`, `span.ld-metric-value.ld-num-val`)
  - `.ld-hero-foot` > 2× `p` (AMC cut-off note; disclaimer + `<a href="https://www.rd.go.th">`) + `svg.ld-hero-edge[aria-hidden="true"]`
- **Stepper (`nav.ld-stepper`)**: `ol.ld-stepper-list` (3-col grid) > 3× `button.ld-stepper-btn[data-step][aria-current="step"?][data-state="done"|"current"?]` (`span.ld-stepper-num`, `span.ld-stepper-label`): `1 รายได้` → `2 ครอบครัว` → `3 วางแผนซื้อเพิ่ม`. `main` holds 3× `div.ld-panel[data-panel][hidden?]`; one visible at a time so the iframe stays short. Opens on step 3 when the tool call already has a salary, else step 1. Changing step focuses the panel's `h2[tabindex="-1"]`. Footer shows `button#next` (`ถัดไป: ครอบครัว` / `ถัดไป: วางแผนซื้อเพิ่ม`) on steps 1–2 and `ส่งแผนนี้ให้ AI` on step 3 (one primary CTA per step).
- **Form (`div.ld-card.ld-form`)**: repeatable `div.ld-field[data-id]` = `label.ld-field-label` (+ `span.ld-row-hint`) and a control: `.ld-num-wrap` (44 px tall, 140 px wide), `label.ld-check` > `input.ld-check-input[type=checkbox]` (spouse), `div.ld-count[role=group]` > `button.ld-count-btn` (44×44, `−`/`+`) + `output.ld-count-val` (parents ×30,000, disabled ×60,000), or `span.ld-field-fixed` (personal ฿60,000). Social security offers `button.ld-link-btn#ss-fill` (`ใช้ ฿X ตามเงินเดือน`, 5% of wage ≤ ฿17,500/month).
- Step 1 = income (`เงินเดือน (ต่อเดือน)`, `โบนัสทั้งปี` with `≈ N เดือน` hint) + file drop; step 2 = personal & family (replaces the old read-only `ul.ld-fixed-list`); step 3 = suggestions, bracket chart, deduction rows, `ลดหย่อนอื่นๆ`.
- **Section wrapper**: `section.ld-section` > `.ld-section-head` (`h2.ld-section-title`, `p.ld-section-sub`) + body.
- **Suggestions (`ol.ld-suggestions`)**: 1 col (<560 px), 2 cols (≥560 px). Repeatable `li.ld-suggestion`:
  - `.ld-suggestion-head` > `.ld-suggestion-id` (`span.ld-rank.ld-num-val`, `h3.ld-suggestion-name`) + `.ld-suggestion-save` (`span.ld-suggestion-save-label`, `span.ld-suggestion-save-val.ld-num-val`)
  - `.ld-suggestion-tags` > `span.ld-pill.ld-pill--asset` (fund) or `.ld-pill--expense` (insurance) + `span.ld-pill.ld-pill--lock`
- **Bracket marker (`aside.ld-bracket`)**: `div.ld-bracket-text` > `p.ld-bracket-main` (`span.ld-bracket-amount.ld-num-val`) + `p.ld-bracket-sub`; then the micro-chart.
- **Bracket micro-chart (`ol.ld-steps[aria-label]`)**: pure HTML/CSS, one `li.ld-step` per bracket from 0% up to the active bracket plus one above (max 8). Each `li` = `span.ld-step-bar[aria-hidden]` > `span.ld-step-fill[style="--pct:N%"]` (share of that bracket covered by net income) + `span.ld-step-rate.ld-num-val[aria-hidden]` (`5%`) + `span.ld-sr-only` (`ขั้น {r}% (฿lo–฿hi): ใช้ไป ฿X`). Active bracket: `li[data-state="active"]` → fill `--ld-teal-bright`, rate `--ld-teal-text` bold; its fill is exactly the baht in `ลดอีก ฿X`. Filled lower brackets use `--ld-text-muted`; unused track `--ld-track`. Segments are equal-width (`flex: 1 1 0`) so 360 px never overflows; text conveys the numbers, the bar is reinforcement.
- **Rows container**: `div.ld-rows` (flex column, `--ld-sp-3` gap) holds group cards + standalone cards.
- **Other deductions (`details.ld-more`)**: `summary.ld-more-summary` (`span.ld-more-title` `ลดหย่อนอื่นๆ`, `span.ld-more-sub.ld-num-val`) + `div.ld-more-body` > repeatable `.ld-row`. Holds parents' health insurance, political party, art, solar rooftop, donations (general / ×2). Collapsed by default; opens automatically when the tool input already has any of them.
- **File drop (`div.ld-card.ld-drop-card`)**: `label.ld-drop[data-state="over"?]` > `input.ld-drop-input[type=file][multiple][accept=".pdf,image/*,.csv,.txt"]` (visually hidden, keyboard focusable; `:focus-within` ring) + `span.ld-drop-main` (`span.ld-drop-link`) + 2× `span.ld-drop-sub`; `ul.ld-files` > `li.ld-file-chip` (`span.ld-file-name` ellipsis, `span.ld-file-meta` size, `button.ld-file-remove[aria-label]` `×`); `.ld-drop-actions` > `button.ld-btn-secondary` + `p.ld-drop-hint`; `p.ld-drop-status[role=status]` (hidden when empty).
  - Sending: text/CSV is read in the iframe (≤20k chars each); images/PDFs ≤5 MB go as `image`/`resource` blocks only when `hostCapabilities.updateModelContext` advertises them; otherwise the AI is told the file names and asked to have the user attach them in chat. Plan + files share one `updateModelContext` call (hosts keep only the last), followed by `sendMessage`.
- **Shared-cap group (`div.ld-card.ld-group[data-group]`)**:
  - `.ld-group-head` > `.ld-group-title-row` (`h3.ld-group-title`, `span.ld-group-cap.ld-num-val`) + `.ld-bar` > `.ld-bar-fill[style="--pct:N%"]` + `.ld-bar-meta.ld-num-val` (2× `span`)
  - `.ld-group-rows` > repeatable `.ld-row` children. Standalone rows (e.g. ThaiESG) wrap one `.ld-row` inside `div.ld-card`.
- **Deduction row (`div.ld-row[data-id][data-cap][data-state?]`)**:
  - `.ld-row-head` > `label.ld-row-label[for="num-{id}"]` (name + `span.ld-row-hint`) + `span.ld-row-remaining.ld-num-val`
  - `.ld-bar` > `.ld-bar-fill[style="--pct:N%"]` + `.ld-bar-meta.ld-num-val` (claimed/cap `span`, pct/status `span`)
  - `.ld-controls` > `input.ld-slider[type="range"][style="--pct:N%"][aria-label]` + `.ld-num-wrap` (`span.ld-num-prefix` `฿` + `input.ld-num#num-{id}[type="number"]`)
  - Optional `p.ld-alert.ld-alert--warn[role="status"]` (or `.ld-alert--error[role="alert"]`), linked via `aria-describedby`.
- **Fixed family list**: `div.ld-card` > `ul.ld-fixed-list` (2 cols <560 px, 3 cols ≥560 px) > `li.ld-fixed-item[data-state?]` (`span.ld-fixed-label`, `span.ld-fixed-val.ld-num-val`).
- **Footer (`footer.ld-footer`)**: `.ld-footer-summary` (`span.ld-footer-label`, `span.ld-footer-tax.ld-num-val`) + `button.ld-btn-primary`.

## States (`data-state`)
- *(default)*: partially filled, teal progress/slider (`--ld-teal-bright`), teal remaining pill (`เหลือ ฿X`).
- `empty`: `claimed === 0`; neutral remaining pill (`--ld-surface-muted`), bar meta `ยังไม่ได้ใช้สิทธิ`; dims `.ld-fixed-val` on family items.
- `maxed`: `claimed === cap`; emerald bar/slider (`--ld-success-bar`), badge `เต็มสิทธิ`.
- `capped`: `input > cap`; amber bar/slider (`--ld-warn-bar`), badge `เกินเพดาน`, tinted `.ld-num-wrap`, visible `.ld-alert--warn`.
- `error`: invalid/negative input; red `.ld-num-wrap` (`--ld-error-border`) + `.ld-alert--error` (`จำนวนเงินต้องไม่ติดลบ`).

## Thai Copy Strings
- **Hero**: `ลดหย่อน`, `2569 · 40(1)`, `เหลือ {N} วันถึง 31 ธ.ค.`, `ภาษีที่ต้องจ่าย (ประมาณการ)`, `อัตราภาษีเฉลี่ย`, `ฐานภาษีสูงสุด`, `เงินได้สุทธิ`, `วันตัดรอบซื้อกองทุนแต่ละ บลจ. อาจเร็วกว่า 31 ธ.ค.`, `ตัวเลขเป็นการประมาณการเบื้องต้น ไม่ใช่คำแนะนำทางภาษี · อ้างอิงเกณฑ์จาก กรมสรรพากร (rd.go.th)`
- **Suggestions**: `ซื้ออะไรคุ้มสุด`, `เรียงตามภาษีที่ประหยัดได้ และสภาพคล่อง`, `ประหยัดสูงสุด`, `กองทุน · เงินยังเป็นของเรา`, `ประกัน · ค่าใช้จ่ายบางส่วน`, `ถือถึงอายุ 55 ปี`, `ถือครอง 5 ปี`, `รับเงินอายุ 55 ปี`, `กรมธรรม์ ≥ 10 ปี`
- **Bracket**: `ลดอีก ฿{X} ตกขั้นภาษี`, `จากขั้น {A}% เหลือ {B}% · หลังจุดนี้ทุกบาทประหยัดน้อยลง`
- **Deductions**: `ปรับแผนค่าลดหย่อน`, `เลื่อนแถบหรือกรอกตัวเลขเพื่อลองจำลอง`, `กลุ่มเกษียณ`, `ประกันชีวิต + สุขภาพ`, `รวมไม่เกิน ฿{X}`, `ใช้แล้ว ฿{X} / ฿{Y}`, `เหลือในกลุ่ม ฿{X}`, `เหลือ ฿{X}`, `ใช้สิทธิได้ ฿{X} / ฿{Y}`, `ยังไม่ได้ใช้สิทธิ`, `เต็มสิทธิ`, `เกินเพดาน`, `กรอก ฿{X} แต่เพดาน ฿{Y} (คิดลดหย่อนให้ตามเพดาน)`, `จำนวนเงินต้องไม่ติดลบ`
- **Item labels & hints**: `PVD / กบข.` (`กองทุนสำรองเลี้ยงชีพ (เพดาน 15% ของเงินได้)`), `RMF` (`กองทุนรวมเพื่อการเลี้ยงชีพ (ไม่เกิน 30% ของเงินได้)`), `ประกันชีวิตแบบบำนาญ` (`ไม่เกิน 15% ของเงินได้ สูงสุด ฿200,000`), `ThaiESG` (`กองทุนรวมไทยเพื่อความยั่งยืน · แยกวงเงินจากกลุ่มเกษียณ`), `ประกันชีวิตทั่วไป` (`กรมธรรม์คุ้มครองตั้งแต่ 10 ปีขึ้นไป`), `ประกันสุขภาพตนเอง` (`เพดานเฉพาะรายการ ฿25,000`), `ดอกเบี้ยสินเชื่อที่อยู่อาศัย` (`ตามที่จ่ายจริง สูงสุด ฿100,000`)
- **Fixed family**: `ส่วนตัวและครอบครัว`, `รวม ฿{X}`, `ส่วนตัว`, `คู่สมรส`, `บุตร`, `บิดามารดา`, `ประกันสังคม`
- **Bracket chart**: `ยังไม่ถึงขั้นที่ต้องเสียภาษี`, `เงินได้สุทธิ ฿{X} อยู่ในขั้น 0%`, `ขั้นบันไดภาษีของเงินได้สุทธิ`, `ขั้น {r}% (฿{lo}–฿{hi}): ใช้ไป ฿{X}`, `· ขั้นปัจจุบัน`
- **Other deductions**: `ลดหย่อนอื่นๆ`, `ใช้แล้ว ฿{X}`, `{N} รายการ · บริจาค ศิลปะ โซลาร์ ฯลฯ`
- **File drop**: `โยนไฟล์ให้ AI ช่วยกรอก`, `ไฟล์ไม่ถูกอัปโหลดไปที่ไหน จนกว่าจะกดส่ง`, `ลากไฟล์มาวาง หรือ เลือกไฟล์`, `สลิปเงินเดือน (Payslip) · หนังสือรับรอง 50 ทวิ / ภ.ง.ด. · ใบเสร็จลดหย่อนอื่นๆ`, `PDF, รูปภาพ, CSV, TXT`, `ส่งไฟล์ให้ AI ช่วยกรอก`, `แนบ สลิปเงินเดือน / 50 ทวิ / ภ.ง.ด. ในแชทได้โดยตรงเช่นกัน`, `เอาไฟล์ {name} ออก`, `ส่ง {N} ไฟล์ให้ AI แล้ว`, `กำลังส่ง…`
- **Footer & ARIA**: `ภาษีที่ต้องจ่ายหลังปรับแผน`, `ส่งแผนนี้ให้ AI`, `แผนการลดหย่อนภาษี`, `จุดตกขั้นภาษี`, `ปรับยอด {name} (บาท)` (mockup toggle: `สลับธีมมืด` / `สลับธีมสว่าง`)

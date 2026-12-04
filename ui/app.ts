import {
  App,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import { compute, type DeductionLine, type TaxInput, type TaxResult } from "../src/engine.js";
import { DEFAULT_YEAR, RULES } from "../src/rules/index.js";
import type { DeductionRule, MoneyKind } from "../src/rules/types.js";
import { baht, summarize } from "../src/summary.js";
import "./theme.css";

// ponytail: one tax year in v1; pick rules by result.year when a second year lands.
const rules = RULES[DEFAULT_YEAR];

/** Household facts: set by the AI from the conversation, shown read-only. */
const FIXED = new Set(["spouse", "children", "parents", "disabled_dependant", "pregnancy", "social_security"]);
/** Less common deductions: collapsed under "ลดหย่อนอื่นๆ" to keep 360px calm. */
const MORE = new Set(["parents_health_insurance", "political_party", "art", "solar_rooftop", "donation_double", "donation_general"]);

const MONEY_PILL: Record<MoneyKind, [string, string] | null> = {
  fund: ["ld-pill--asset", "กองทุน · เงินยังเป็นของเรา"],
  insurance: ["ld-pill--expense", "ประกัน · ค่าใช้จ่ายบางส่วน"],
  spend: ["ld-pill--expense", "ค่าใช้จ่าย"],
  none: null,
};

const pct = (n: number) => `${+(n * 100).toFixed(2)}%`;
const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let input: TaxInput = { salary: 0, bonus: 0, deductions: {} };
let last: TaxResult | undefined;

function rowHtml(d: DeductionRule): string {
  return `<div class="ld-row" data-id="${d.id}">
  <div class="ld-row-head">
    <label class="ld-row-label" for="num-${d.id}">${d.label}${d.note ? `<span class="ld-row-hint">${d.note}</span>` : ""}</label>
    <span class="ld-row-remaining ld-num-val"></span>
  </div>
  <div class="ld-bar" aria-hidden="true"><div class="ld-bar-fill"></div></div>
  <div class="ld-bar-meta ld-num-val"><span></span><span></span></div>
  <div class="ld-controls">
    <input type="range" class="ld-slider" min="0" step="500" aria-label="ปรับยอด ${d.label} (บาท)">
    <div class="ld-num-wrap">
      <span class="ld-num-prefix" aria-hidden="true">฿</span>
      <input id="num-${d.id}" type="number" class="ld-num" min="0" step="500" inputmode="numeric" aria-describedby="alert-${d.id}">
    </div>
  </div>
  <p id="alert-${d.id}" class="ld-alert ld-alert--warn ld-num-val" role="status" hidden></p>
</div>`;
}

function onRowInput(e: Event): void {
  const t = e.target as HTMLInputElement;
  const id = t.closest<HTMLElement>(".ld-row")?.dataset.id;
  if (!id) return;
  input = { ...input, deductions: { ...input.deductions, [id]: Math.max(0, Number(t.value) || 0) } };
  render();
}

function build(): void {
  const adjustable = rules.deductions.filter((d) => !FIXED.has(d.id));
  const groups = rules.groups.map(
    (g) => `<div class="ld-card ld-group" data-group="${g.id}">
  <div class="ld-group-head">
    <div class="ld-group-title-row"><h3 class="ld-group-title">${g.label}</h3><span class="ld-group-cap ld-num-val">รวมไม่เกิน ${baht(g.max)}</span></div>
    <div class="ld-bar" aria-hidden="true"><div class="ld-bar-fill"></div></div>
    <div class="ld-bar-meta ld-num-val"><span></span><span></span></div>
  </div>
  <div class="ld-group-rows">${adjustable.filter((d) => d.group === g.id).map(rowHtml).join("")}</div>
</div>`,
  );
  const standalone = adjustable.filter((d) => !d.group && !MORE.has(d.id)).map((d) => `<div class="ld-card">${rowHtml(d)}</div>`);
  byId("rows").innerHTML = [...groups, ...standalone].join("");
  byId("more-rows").innerHTML = adjustable.filter((d) => MORE.has(d.id)).map(rowHtml).join("");
  byId("rows").addEventListener("input", onRowInput);
  byId("more-rows").addEventListener("input", onRowInput);
}

const line = (r: TaxResult, id: string) => r.deductions.find((d) => d.id === id)!;

function renderSuggestions(r: TaxResult): void {
  const items = r.suggestions.slice(0, 4).map((id, i) => {
    const d = line(r, id);
    const pill = MONEY_PILL[d.money];
    return `<li class="ld-suggestion">
  <div class="ld-suggestion-head">
    <div class="ld-suggestion-id"><span class="ld-rank ld-num-val">${i + 1}</span><h3 class="ld-suggestion-name">${d.label}</h3></div>
    <div class="ld-suggestion-save"><span class="ld-suggestion-save-label">ประหยัดสูงสุด</span><span class="ld-suggestion-save-val ld-num-val">${baht(d.taxSavedIfMaxed)}</span></div>
  </div>
  <div class="ld-suggestion-tags">
    ${pill ? `<span class="ld-pill ${pill[0]}">${pill[1]}</span>` : ""}
    <span class="ld-pill ld-pill--lock">เพิ่มได้ ${baht(d.remaining ?? 0)}</span>
    ${d.lockupYears ? `<span class="ld-pill ld-pill--lock">ถือครอง ${d.lockupYears} ปี</span>` : ""}
  </div>
</li>`;
  });
  byId("suggestions").innerHTML = items.length
    ? items.join("")
    : `<li class="ld-suggestion"><p class="ld-section-sub">ไม่มีภาษีต้องจ่าย หรือใช้สิทธิครบแล้ว</p></li>`;
}

/** Bracket marker + segmented step chart: brackets up to the active one, plus one above for context. */
function renderBracket(r: TaxResult): void {
  const el = byId("bracket");
  el.hidden = r.grossIncome === 0;
  if (el.hidden) return;
  const active = rules.brackets.findIndex((b) => r.netIncome <= (b.upTo ?? Infinity));
  const lower = rules.brackets[Math.max(0, active - 1)].rate;

  if (r.nextBracketDrop === null) {
    byId("bracket-main").textContent = "ยังไม่ถึงขั้นที่ต้องเสียภาษี";
    byId("bracket-sub").textContent = `เงินได้สุทธิ ${baht(r.netIncome)} อยู่ในขั้น 0%`;
  } else {
    byId("bracket-main").innerHTML = `ลดอีก <span class="ld-bracket-amount ld-num-val">${baht(r.nextBracketDrop)}</span> ตกขั้นภาษี`;
    byId("bracket-sub").textContent = `จากขั้น ${pct(r.marginalRate)} เหลือ ${pct(lower)} · หลังจุดนี้ทุกบาทประหยัดน้อยลง`;
  }

  let lo = 0;
  byId("steps").innerHTML = rules.brackets
    .slice(0, Math.min(rules.brackets.length, active + 2))
    .map((b, i) => {
      const hi = b.upTo ?? Infinity;
      const used = Math.max(0, Math.min(r.netIncome, hi) - lo);
      const fill = hi === Infinity ? (used ? 100 : 0) : (used / (hi - lo)) * 100;
      const range = hi === Infinity ? `เกิน ${baht(lo)}` : `${baht(lo)}–${baht(hi)}`;
      const state = i === active ? ' data-state="active"' : "";
      const sr = `ขั้น ${pct(b.rate)} (${range}): ใช้ไป ${baht(used)}${i === active ? " · ขั้นปัจจุบัน" : ""}`;
      lo = hi;
      return `<li class="ld-step"${state}><span class="ld-step-bar" aria-hidden="true"><span class="ld-step-fill" style="--pct:${fill.toFixed(1)}%"></span></span><span class="ld-step-rate ld-num-val" aria-hidden="true">${pct(b.rate)}</span><span class="ld-sr-only">${sr}</span></li>`;
    })
    .join("");
}

function setBar(scope: Element, p: number): void {
  scope.querySelector<HTMLElement>(".ld-bar-fill")!.style.setProperty("--pct", `${p}%`);
}

function renderGroups(r: TaxResult): void {
  for (const g of r.groups) {
    const card = document.querySelector(`.ld-group[data-group="${g.id}"] .ld-group-head`)!;
    setBar(card, (g.claimed / g.max) * 100);
    const [used, left] = card.querySelectorAll(".ld-bar-meta span");
    used.textContent = `ใช้แล้ว ${baht(g.claimed)} / ${baht(g.max)}`;
    left.textContent = `เหลือในกลุ่ม ${baht(g.remaining)}`;
  }
}

function renderRow(d: DeductionLine): void {
  const row = document.querySelector<HTMLElement>(`.ld-row[data-id="${d.id}"]`)!;
  const cap = d.cap ?? 0;
  const p = cap ? Math.min(100, (d.claimed / cap) * 100) : 0;
  const state = d.capped ? "capped" : d.claimed === 0 ? "empty" : d.remaining === 0 ? "maxed" : "";
  if (state) row.dataset.state = state;
  else delete row.dataset.state;

  row.querySelector(".ld-row-remaining")!.textContent =
    state === "capped" ? "เกินเพดาน" : state === "maxed" ? "เต็มสิทธิ" : `เหลือ ${baht(d.remaining ?? 0)}`;
  setBar(row, p);
  const [amount, status] = row.querySelectorAll(".ld-bar-meta span");
  amount.textContent = `${state === "capped" ? "ใช้สิทธิได้ " : ""}${baht(d.claimed)} / ${baht(cap)}`;
  status.textContent = d.claimed === 0 ? "ยังไม่ได้ใช้สิทธิ" : `${Math.round(p)}%`;

  const slider = row.querySelector<HTMLInputElement>(".ld-slider")!;
  const num = row.querySelector<HTMLInputElement>(".ld-num")!;
  const top = Math.max(cap, d.input);
  slider.max = String(top);
  slider.style.setProperty("--pct", `${top ? (d.input / top) * 100 : 0}%`);
  if (document.activeElement !== slider) slider.value = String(d.input);
  if (document.activeElement !== num) num.value = String(d.input);

  const alert = row.querySelector<HTMLElement>(".ld-alert")!;
  alert.hidden = !d.capped;
  alert.textContent = d.capped ? `กรอก ${baht(d.input)} แต่เพดาน ${baht(d.claimed)} (คิดลดหย่อนให้ตามเพดาน)` : "";
}

function renderMoreSummary(r: TaxResult): void {
  const more = r.deductions.filter((d) => MORE.has(d.id));
  const used = more.reduce((s, d) => s + d.claimed, 0);
  byId("more-sub").textContent = used ? `ใช้แล้ว ${baht(used)}` : `${more.length} รายการ · บริจาค ศิลปะ โซลาร์ ฯลฯ`;
}

/* ---------- Step 2: editable personal & family allowances ---------- */

type FamilyField = { id: string; kind: "check" | "count" | "baht"; unit?: number; label: string; hint: string; max?: number };

const FAMILY: FamilyField[] = [
  { id: "spouse", kind: "check", unit: 60_000, label: "คู่สมรสไม่มีเงินได้", hint: "ลดหย่อน ฿60,000" },
  { id: "children", kind: "baht", label: "บุตร", hint: "คนละ ฿30,000 · คนที่ 2 ขึ้นไปที่เกิดปี 2561+ คนละ ฿60,000" },
  { id: "parents", kind: "count", unit: 30_000, max: 4, label: "บิดามารดา (ของเราและคู่สมรส)", hint: "คนละ ฿30,000 · อายุ 60+ เงินได้ไม่เกิน ฿30,000/ปี" },
  { id: "disabled_dependant", kind: "count", unit: 60_000, max: 9, label: "อุปการะผู้พิการ / ทุพพลภาพ", hint: "คนละ ฿60,000" },
  { id: "pregnancy", kind: "baht", label: "ฝากครรภ์และคลอดบุตร", hint: "ตามจ่ายจริง สูงสุด ฿60,000" },
  { id: "social_security", kind: "baht", label: "ประกันสังคม", hint: "5% ของค่าจ้างสูงสุด ฿17,500/เดือน · ไม่เกิน ฿10,500" },
];

/** Social security from monthly salary: 5% of wage capped at 17,500 (2569). */
const ssFromSalary = () => Math.round(Math.min(input.salary / 12, 17_500) * 0.05 * 12);

function familyHtml(f: FamilyField): string {
  const hint = `<span class="ld-row-hint">${f.hint}</span>`;
  if (f.kind === "check")
    return `<div class="ld-field" data-id="${f.id}"><label class="ld-check"><input type="checkbox" class="ld-check-input"><span>${f.label}${hint}</span></label></div>`;
  if (f.kind === "count")
    return `<div class="ld-field" data-id="${f.id}"><span class="ld-field-label" id="lbl-${f.id}">${f.label}${hint}</span>
  <div class="ld-count" role="group" aria-labelledby="lbl-${f.id}">
    <button type="button" class="ld-count-btn" data-delta="-1" aria-label="ลด ${f.label}">−</button>
    <output class="ld-count-val ld-num-val" aria-live="polite"></output>
    <button type="button" class="ld-count-btn" data-delta="1" aria-label="เพิ่ม ${f.label}">+</button>
  </div></div>`;
  return `<div class="ld-field" data-id="${f.id}"><label class="ld-field-label" for="fam-${f.id}">${f.label}${hint}</label>
  <div class="ld-field-ctl">
    <div class="ld-num-wrap"><span class="ld-num-prefix" aria-hidden="true">฿</span><input id="fam-${f.id}" type="number" class="ld-num" min="0" step="500" inputmode="numeric"></div>
    ${f.id === "social_security" ? `<button type="button" class="ld-link-btn ld-num-val" id="ss-fill" hidden></button>` : ""}
  </div></div>`;
}

function setDeduction(id: string, value: number): void {
  input = { ...input, deductions: { ...input.deductions, [id]: Math.max(0, value) } };
  render();
}

function buildFamily(): void {
  const el = byId("family");
  el.innerHTML =
    `<div class="ld-field"><span class="ld-field-label">ส่วนตัว<span class="ld-row-hint">ได้ทุกคนอัตโนมัติ</span></span><span class="ld-field-fixed ld-num-val">${baht(rules.personal)}</span></div>` +
    FAMILY.map(familyHtml).join("");
  el.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    const id = t.closest<HTMLElement>(".ld-field")?.dataset.id;
    if (!id) return;
    const f = FAMILY.find((x) => x.id === id)!;
    setDeduction(id, f.kind === "check" ? (t.checked ? f.unit! : 0) : Number(t.value) || 0);
  });
  el.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!btn) return;
    if (btn.id === "ss-fill") return setDeduction("social_security", ssFromSalary());
    const id = btn.closest<HTMLElement>(".ld-field")?.dataset.id;
    const f = FAMILY.find((x) => x.id === id);
    if (!f?.unit || !btn.dataset.delta) return;
    const n = Math.round((input.deductions?.[f.id] ?? 0) / f.unit) + Number(btn.dataset.delta);
    setDeduction(f.id, Math.min(f.max ?? 9, Math.max(0, n)) * f.unit);
  });
}

function renderFamily(r: TaxResult): void {
  for (const f of FAMILY) {
    const field = document.querySelector<HTMLElement>(`#family .ld-field[data-id="${f.id}"]`)!;
    const v = input.deductions?.[f.id] ?? 0;
    if (f.kind === "check") field.querySelector<HTMLInputElement>("input")!.checked = v > 0;
    else if (f.kind === "count") {
      const n = Math.round(v / f.unit!);
      field.querySelector("output")!.textContent = `${n} คน`;
      field.querySelector<HTMLButtonElement>('[data-delta="-1"]')!.disabled = n <= 0;
      field.querySelector<HTMLButtonElement>('[data-delta="1"]')!.disabled = n >= (f.max ?? 9);
    } else {
      const num = field.querySelector<HTMLInputElement>("input")!;
      if (document.activeElement !== num) num.value = v ? String(v) : "";
    }
  }
  const ss = byId<HTMLButtonElement>("ss-fill");
  const want = ssFromSalary();
  ss.hidden = !want || want === (input.deductions?.social_security ?? 0);
  ss.textContent = `ใช้ ${baht(want)} ตามเงินเดือน`;
  const total = r.personalAllowance + r.deductions.filter((d) => FIXED.has(d.id)).reduce((s, d) => s + d.claimed, 0);
  byId("fixed-total").textContent = `รวม ${baht(total)}`;
}

/* ---------- Step 1: income ---------- */

function wireIncome(): void {
  const salary = byId<HTMLInputElement>("in-salary");
  const bonus = byId<HTMLInputElement>("in-bonus");
  salary.addEventListener("input", () => {
    input = { ...input, salary: Math.max(0, Number(salary.value) || 0) * 12 };
    render();
  });
  bonus.addEventListener("input", () => {
    input = { ...input, bonus: Math.max(0, Number(bonus.value) || 0) };
    render();
  });
}

function renderIncome(r: TaxResult): void {
  const salary = byId<HTMLInputElement>("in-salary");
  const bonus = byId<HTMLInputElement>("in-bonus");
  const monthly = Math.round((input.salary / 12) * 100) / 100;
  if (document.activeElement !== salary) salary.value = monthly ? String(monthly) : "";
  if (document.activeElement !== bonus) bonus.value = input.bonus ? String(input.bonus) : "";
  byId("bonus-hint").textContent = input.bonus && monthly ? `≈ ${+(input.bonus / monthly).toFixed(1)} เดือน` : "รวมเงินได้อื่นตามสัญญาจ้าง";
  byId("income-total").textContent = `รวม ${baht(r.grossIncome)}`;
}

/* ---------- Stepper ---------- */

const STEP_NEXT = ["", "ถัดไป: ครอบครัว", "ถัดไป: วางแผนซื้อเพิ่ม"];
let step = 1;

function goTo(n: number, focus = true): void {
  step = n;
  document.querySelectorAll<HTMLElement>(".ld-panel").forEach((p) => (p.hidden = p.dataset.panel !== String(n)));
  document.querySelectorAll<HTMLButtonElement>(".ld-stepper-btn").forEach((b) => {
    const s = Number(b.dataset.step);
    if (s === n) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
    b.dataset.state = s < n ? "done" : s === n ? "current" : "";
  });
  byId("next").hidden = n === 3;
  byId("next").textContent = STEP_NEXT[n] ?? "";
  byId("send").hidden = n !== 3;
  if (focus) {
    document.querySelector<HTMLElement>(`.ld-panel[data-panel="${n}"] h2[tabindex]`)?.focus();
    window.scrollTo({ top: 0 });
  }
}

function wireStepper(): void {
  document.querySelectorAll<HTMLButtonElement>(".ld-stepper-btn").forEach((b) => b.addEventListener("click", () => goTo(Number(b.dataset.step))));
  byId("next").addEventListener("click", () => goTo(Math.min(3, step + 1)));
}

function render(): void {
  const r = compute(input, rules);
  last = r;
  byId("brand-year").textContent = `${r.year} · 40(1)`;
  byId("deadline").textContent = `เหลือ ${r.deadline.daysLeft} วันถึง 31 ธ.ค.`;
  byId("tax").textContent = byId("footer-tax").textContent = baht(r.tax);
  byId("eff").textContent = pct(r.effectiveRate);
  byId("marg").textContent = pct(r.marginalRate);
  byId("net").textContent = baht(r.netIncome);
  renderSuggestions(r);
  renderBracket(r);
  renderGroups(r);
  r.deductions.filter((d) => !FIXED.has(d.id)).forEach(renderRow);
  renderMoreSummary(r);
  renderFamily(r);
  renderIncome(r);
  document.querySelector(".ld-app")!.setAttribute("data-state", "ready");
}

/* ---------- File drop: payslip / 50 ทวิ / receipts, handed to the host AI ---------- */

type Block =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string }
  | { type: "resource"; resource: { uri: string; mimeType: string; blob: string } };

const MAX_TEXT_CHARS = 20_000;
const MAX_BINARY_BYTES = 5 * 1024 * 1024;
let files: File[] = [];

const isText = (f: File) => f.type.startsWith("text/") || /\.(csv|txt)$/i.test(f.name);
const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

function addFiles(list: FileList | null): void {
  if (!list) return;
  const seen = new Set(files.map((f) => `${f.name}:${f.size}`));
  files = [...files, ...[...list].filter((f) => !seen.has(`${f.name}:${f.size}`))];
  renderFiles();
}

function renderFiles(): void {
  const ul = byId("files");
  ul.hidden = files.length === 0;
  ul.replaceChildren(
    ...files.map((f, i) => {
      const li = document.createElement("li");
      li.className = "ld-file-chip";
      const name = document.createElement("span");
      name.className = "ld-file-name";
      name.textContent = name.title = f.name;
      const meta = document.createElement("span");
      meta.className = "ld-file-meta ld-num-val";
      meta.textContent = kb(f.size);
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "ld-file-remove";
      rm.textContent = "×";
      rm.setAttribute("aria-label", `เอาไฟล์ ${f.name} ออก`);
      rm.addEventListener("click", () => {
        files = files.filter((_, j) => j !== i);
        renderFiles();
        byId("file-input").focus();
      });
      li.append(name, meta, rm);
      return li;
    }),
  );
  byId<HTMLButtonElement>("send-files").disabled = files.length === 0;
  byId("files-status").textContent = "";
}

function base64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Text/CSV is read locally; images/PDFs go as binary blocks only if the host says it accepts them. */
async function fileBlocks(): Promise<Block[]> {
  const caps = app.getHostCapabilities()?.updateModelContext;
  const blocks: Block[] = [];
  const pending: string[] = [];
  for (const f of files) {
    const head = `ไฟล์ "${f.name}" (${f.type || "ไม่ทราบชนิด"}, ${kb(f.size)})`;
    if (isText(f)) {
      const text = await f.text();
      const cut = text.length > MAX_TEXT_CHARS ? `${text.slice(0, MAX_TEXT_CHARS)}\n…(ตัดเหลือ ${MAX_TEXT_CHARS} ตัวอักษร)` : text;
      blocks.push({ type: "text", text: `${head}:\n${cut}` });
    } else if (f.size <= MAX_BINARY_BYTES && f.type.startsWith("image/") && caps?.image) {
      blocks.push({ type: "text", text: `${head}: แนบเป็นรูปถัดไป` }, { type: "image", data: base64(await f.arrayBuffer()), mimeType: f.type });
    } else if (f.size <= MAX_BINARY_BYTES && isPdf(f) && caps?.resource) {
      blocks.push(
        { type: "text", text: `${head}: แนบเป็น PDF ถัดไป` },
        { type: "resource", resource: { uri: `file:///${encodeURIComponent(f.name)}`, mimeType: "application/pdf", blob: base64(await f.arrayBuffer()) } },
      );
    } else {
      pending.push(head);
    }
  }
  if (pending.length) {
    blocks.push({
      type: "text",
      text:
        `ไฟล์ต่อไปนี้หน้าจอ lodyhon อ่านเองไม่ได้ (PDF/รูปภาพ ต้อง OCR): ${pending.join(", ")}. ` +
        "ขอให้ผู้ใช้แนบไฟล์เดียวกันนี้ในแชทโดยตรง แล้วอ่านยอดเงินเดือน โบนัส ภาษีหัก ณ ที่จ่าย ประกันสังคม กองทุนสำรองเลี้ยงชีพ และค่าลดหย่อนอื่นๆ",
    });
  }
  return blocks;
}

async function sendToAI(trigger: string, btn: HTMLButtonElement, label: string): Promise<void> {
  if (!last) return;
  btn.disabled = true;
  btn.textContent = "กำลังส่ง…";
  try {
    const content: Block[] = [
      { type: "text", text: `แผนที่ผู้ใช้ปรับในหน้าจอ lodyhon:\n${summarize(last)}\nรายได้ (บาท): ${JSON.stringify({ salary: input.salary, bonus: input.bonus })}\nยอดที่กรอก (บาท): ${JSON.stringify(input.deductions)}` },
      ...(files.length
        ? [
            { type: "text" as const, text: "ผู้ใช้โยนเอกสารภาษีมา (สลิปเงินเดือน / 50 ทวิ / ภ.ง.ด. / ใบเสร็จลดหย่อน). อ่านยอดจากเอกสาร แล้วเรียก thai_tax_overview ใหม่ด้วยตัวเลขที่ได้" },
            ...(await fileBlocks()),
          ]
        : []),
    ];
    // Only the last updateModelContext is kept by the host, so plan + files go in one call.
    await app.updateModelContext({ content });
    const res = await app.sendMessage({ role: "user", content: [{ type: "text", text: trigger }] });
    if (res.isError) throw new Error("host rejected message");
    btn.textContent = label;
    if (files.length) byId("files-status").textContent = `ส่ง ${files.length} ไฟล์ให้ AI แล้ว`;
  } catch (e) {
    console.error(e);
    btn.textContent = "ส่งไม่สำเร็จ ลองอีกครั้ง";
  } finally {
    btn.disabled = btn.id === "send-files" && files.length === 0;
  }
}

function wireFiles(): void {
  const drop = byId("drop");
  const picker = byId<HTMLInputElement>("file-input");
  picker.addEventListener("change", () => {
    addFiles(picker.files);
    picker.value = "";
  });
  drop.addEventListener("dragover", (e) => {
    e.preventDefault();
    drop.dataset.state = "over";
  });
  drop.addEventListener("dragleave", () => delete drop.dataset.state);
  drop.addEventListener("drop", (e) => {
    e.preventDefault();
    delete drop.dataset.state;
    addFiles(e.dataTransfer?.files ?? null);
  });
  const sendFiles = byId<HTMLButtonElement>("send-files");
  sendFiles.addEventListener("click", () =>
    sendToAI("ช่วยอ่านไฟล์ที่ฉันโยนไว้ในหน้าจอ lodyhon แล้วกรอกค่าลดหย่อนให้หน่อย", sendFiles, "ส่งไฟล์ให้ AI ช่วยกรอก"),
  );
}

/* ---------- Host wiring ---------- */

function applyContext(ctx: McpUiHostContext): void {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
}

const app = new App({ name: "lodyhon", version: "0.1.0" });

app.ontoolresult = (res) => {
  const sc = res.structuredContent as { input?: TaxInput } | undefined;
  if (!sc?.input) return;
  input = { bonus: 0, deductions: {}, ...sc.input };
  goTo(input.salary > 0 ? 3 : 1, false);
  if ([...MORE].some((id) => (input.deductions?.[id] ?? 0) > 0)) byId<HTMLDetailsElement>("more").open = true;
  render();
};
app.onhostcontextchanged = applyContext;
app.onerror = console.error;

const sendPlan = byId<HTMLButtonElement>("send");
sendPlan.addEventListener("click", () => sendToAI("ช่วยดูแผนลดหย่อนที่ฉันปรับในหน้าจอหน่อย", sendPlan, "ส่งแผนนี้ให้ AI"));

build();
buildFamily();
wireIncome();
wireStepper();
wireFiles();
goTo(1, false);
render();
app.connect().then(() => {
  const ctx = app.getHostContext();
  if (ctx) applyContext(ctx);
});

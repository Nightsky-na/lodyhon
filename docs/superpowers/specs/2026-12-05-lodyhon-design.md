# lodyhon — Thai Tax Deduction Planner (MCP App)

Date: 2026-12-05 · Status: design approved in brainstorm, pending spec review

## Goal

An MCP server that helps a Thai salaried person see **how much room is left in every tax
deduction** and what to do about it, through an interactive UI rendered inside the chat
(MCP Apps). The AI explains; the UI shows and lets the user drag numbers; both use the same
engine so the numbers always agree.

## Why it's ours (prior art checked 2026-12-05)

Existing work: mythaitaxes-mcp (one-tool calculator), inventivaglobal/thai-tax-mcp-server
(brackets only), thailand-data-mcp (VAT/WHT reference), satasuk03/thai-personal-finance-planner
(Claude skill, chat interview), Tax-Planner / howtotax (standalone websites). None offers:

1. **In-chat interactive UI** — cap bars + sliders, recomputed live.
2. **Gap view with an honest ranking** — not just a final tax number.
3. **Our visual identity** — Kanit font, navy/blue-green palette, Thai-first copy.
4. **Year-end deadline awareness** — days left until 31 Dec.

## Scope

**v1:** income type 40(1) only (salary + bonus), tax year **2569**, stateless, stdio transport.

**Out of v1 (later patches):** 40(2)–40(8) and ภ.ง.ด.94 comparison; receipt/50 ทวิ reading;
SME filing calendar; other tax years; HTTP transport.

## Naming & discoverability

| Where | Value |
|---|---|
| Repo | `lodyhon` |
| npm | `lodyhon-mcp` (run: `npx lodyhon-mcp`) |
| Server title | `Lodyhon: Thai Tax Deduction Planner` |
| Tools | `thai_tax_overview`, `thai_tax_deduction_rules` |
| UI resource | `ui://lodyhon/planner` |
| Keywords/topics | thai-tax, thailand, ลดหย่อนภาษี, personal-income-tax, mcp, mcp-apps |

Tool names carry `thai_tax` because the model picks tools by name/description, not repo name.

## Architecture

TypeScript, one calculation engine shared by server and UI.

```
lodyhon/
├─ src/rules/2569.ts   brackets + deduction caps (typed data); every entry has a `source` URL
├─ src/engine.ts       pure: compute(input, rules, today) → Result. No I/O.
├─ src/server.ts       MCP server (stdio), registers 2 tools + 1 UI resource
├─ ui/app.html         MCP App, built to a single inlined file with Vite; imports engine.ts
└─ test/               vitest
```

Dependencies: `@modelcontextprotocol/sdk`, `@modelcontextprotocol/ext-apps`, `zod`; dev: `vite`,
`vite-plugin-singlefile`, `vitest`, `typescript`.

### Engine

`compute(input, rules, today)` returns:

- `grossIncome` (salary + bonus) → `expenseDeduction` (50%, cap per rules) → each deduction →
  `netIncome` → `tax` (progressive brackets) → `effectiveRate`, `marginalRate`
- `deductions[]`: `{ id, label, claimed, cap, remaining, capped: boolean, taxSavedIfMaxed }`
- `nextBracketDrop`: baht of extra deduction needed to fall into the next-lower bracket
  (beyond it, each baht saves less)
- `suggestions[]`: unfilled deductions ranked by (1) tax saved, then (2) money stays yours
  (fund vs. premium vs. donation), then (3) shorter lock-up. Rationale: almost every deduction
  saves the same marginal rate per baht, so tax saved alone would be a meaningless ranking.
- `deadline`: `{ daysLeft }` to 31 Dec of the tax year, plus a fixed note that fund cut-offs
  are earlier and set by each AMC (no hardcoded AMC dates).

Shared caps are modelled explicitly in rules (e.g. retirement group RMF/PVD/pension
insurance combined cap; life + health insurance combined cap). Caps that depend on income
(e.g. "30% of income") are expressed as `{ pct, max }`. Donations are capped at a percentage of
net income after other deductions, with education/hospital donations counted double.

### Rules data (src/rules/2569.ts)

Deductions in v1 (researched 2026-12-05): personal 60,000 (automatic), spouse, children,
parents, disabled dependant, pregnancy/birth, social security (max 10,500 in 2569), life
insurance, health insurance, parents' health insurance, ThaiESG (30%, max 300,000, includes
ThaiESGX new money, outside the retirement cap, 5-year lock), pension insurance, PVD/กบข.,
RMF, home loan interest, political party, art purchases, solar rooftop, donations (general /
education ×2, e-Donation required).

Not in 2569: SSF (ended after 2567), Easy E-Receipt (not renewed). Flood-repair deductions
are Cabinet-approved but not yet law: excluded until published.

Every cap value is taken from rd.go.th (or the Royal Gazette for new measures) during
implementation, with the URL stored in the entry's `source`. Nothing is filled from memory.

### MCP tools

- `thai_tax_overview(input)` — input: `salary`, `bonus`, `deductions: Record<id, number>`,
  optional `year` (default 2569). Returns `structuredContent` = engine Result, a short text
  summary for the model, and `_meta.ui.resourceUri = "ui://lodyhon/planner"`.
- `thai_tax_deduction_rules(year)` — the full deduction list with caps, conditions, lock-up and
  sources, so the model answers "can I claim X?" without guessing.

### UI (ui://lodyhon/planner)

- Header: tax owed, effective rate, days left in the year.
- Body: one bar per deduction (claimed / cap), gaps highlighted, sorted by suggestion order;
  "฿X more drops you a bracket" marker.
- Slider/number input per deduction → `engine.compute()` locally, no server round-trip.
- Button "ส่งแผนนี้ให้ AI" → `updateModelContext` / `sendMessage` with the adjusted plan.
- Style: Kanit, navy/blue-green, Thai copy; respects host light/dark theme.

## Data flow

```
user describes income/deductions in chat
 → model calls thai_tax_overview
 → server: engine.compute → structuredContent + summary
 → host renders ui://lodyhon/planner with that result
 → user adjusts sliders → UI recomputes locally
 → user sends plan back → model continues advising
```

Stateless: nothing is stored; state lives in tool arguments and the UI session.

## Error handling

- zod validation on tool input: negative amounts or unknown deduction ids → clear error the
  model can correct.
- Amount above a cap → not an error: capped, flagged `capped: true`, shown as a warning.
- Unsupported year → error listing supported years.

## Testing

- Engine: table-driven vitest cases cross-checked against the Revenue Department's calculator or
  published worked examples — shared caps, bracket crossing, zero-tax incomes, donation cap.
- Server: one smoke test calling `thai_tax_overview` over the SDK in-memory transport and
  checking `structuredContent`.
- UI: manual check in Claude Desktop (MCP App rendering has no reliable automated harness yet).

## Disclaimer

Output is an estimate, not tax advice; UI and tool text say so and link to rd.go.th.

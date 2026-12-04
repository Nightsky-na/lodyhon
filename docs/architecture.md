# Architecture

`lodyhon` (`lodyhon-mcp`) is a TypeScript MCP server and MCP App built around a single pure calculation engine shared between the Node.js server and the in-chat browser UI.

## Design Principles

1. **One engine, zero drift:** Both the MCP server (`src/server.ts`) and the interactive planner (`ui/app.ts`) import `compute()` from [`src/engine.ts`](../src/engine.ts) and the exact same rules data from [`src/rules/2569.ts`](../src/rules/2569.ts). When the user drags a slider in chat, the UI recomputes locally with identical arithmetic, rounding, and cap logic.
2. **Stateless by design:** The server keeps no database, no filesystem state, and no in-memory user sessions. Every `thai_tax_overview` call is a pure function of its arguments and the current date; interactive state lives in the UI iframe session until the user explicitly sends it back to the conversation.
3. **Thai-first, host-adaptive UI:** The planner (`ui://lodyhon/planner`) is compiled into a single self-contained HTML bundle (`dist/ui/app.html`) designed for narrow sandboxed iframes (360–720 px), adopting the host's theme (`light`/`dark`), CSS variables, and fonts via `@modelcontextprotocol/ext-apps`.

---

## System Overview

```mermaid
flowchart LR
    Chat["AI Host / Chat"] -->|1. thai_tax_overview| Server["MCP Server (stdio)\nsrc/server.ts"]
    Server -->|2. compute(input, rules)| Engine["Pure Tax Engine\nsrc/engine.ts + src/rules/2569.ts"]
    Engine -->|3. TaxResult| Server
    Server -->|4. structuredContent + Thai summary\n+ resourceUri ui://lodyhon/planner| Chat
    Chat -->|5. renders sandboxed iframe| UI["Planner UI\nui/app.html + ui/app.ts"]
    UI <-->|6. live local recompute\non slider/number change| Engine
    UI -->|7. updateModelContext + sendMessage\n(plan + optional files)| Chat
```

---

## Components

### 1. Rules Layer (`src/rules/`)

| File | Responsibility |
|---|---|
| `src/rules/types.ts` | Strongly typed interfaces (`TaxRules`, `DeductionRule`, `GroupRule`, `Bracket`, `MoneyKind`). |
| `src/rules/2569.ts` | Authoritative tax year 2569 (2026 CE) brackets, 40(1) expense cap, personal allowance, shared-cap groups, donation cap, and 19 deduction entries with official `source` URLs. |
| `src/rules/index.ts` | Exports `DEFAULT_YEAR = 2569` and the `RULES` registry keyed by Buddhist Era year. |

Keeping rules as pure typed data decoupled from engine logic allows adding future tax years without rewriting calculation code.

### 2. Calculation Engine (`src/engine.ts`)

`compute(input: TaxInput, rules: TaxRules, today?: Date): TaxResult` performs all tax math with no I/O and rounds currency values to satang (`Math.round(n * 100) / 100`) to prevent floating-point drift.

#### Calculation Pipeline

1. **Gross income & 40(1) expense deduction:**
   - `grossIncome = salary + (bonus ?? 0)`
   - `expenseDeduction = min(grossIncome × 0.5, 100,000)`
2. **Personal allowance & non-donation deductions:**
   - Starts with `personalAllowance` (`฿60,000`).
   - Evaluates each non-donation deduction in rule definition order:
     - Computes the individual item cap: `max` if fixed, or `min(max, grossIncome × pctOfIncome)` when percentage-capped (e.g. ThaiESG 30% up to ฿300,000; RMF 30% up to ฿500,000; PVD 15% up to ฿500,000; pension insurance 15% up to ฿200,000), or `null` for fact-dependent items (`children`, `disabled_dependant`).
     - Clamps the requested amount to the individual cap.
     - If the deduction belongs to a **shared-cap group** (`life_health` at ฿100,000 or `retirement` at ฿500,000), clamps it further to the remaining group headroom (`groupMax - groupClaimed`).
3. **Donation ordering & 10% cap:**
   - Computed strictly **after** expense deduction, personal allowance, and all non-donation deductions:
     ```
     donationCap = max(0, grossIncome - expenseDeduction - nonDonationDeductions) × 10%
     ```
   - `donation_double` (×2 multiplier, e-Donation for education/public hospitals) is evaluated **before** `donation_general` (×1). Each baht of `donation_double` consumes 2 baht of `donationCap`, leaving any remaining headroom for `donation_general`.
   - Total deductions add `claimed × multiplier` for donations.
4. **Net income & progressive brackets:**
   - `netIncome = max(0, grossIncome - expenseDeduction - totalDeductions)`
   - Applies progressive marginal rates across `rules.brackets` (0% through 35%).
   - Computes `effectiveRate = tax / grossIncome`, `marginalRate`, and `nextBracketDrop` (baht of additional deduction required to drop into the next lower tax bracket, or `null` if already in the 0% band).
5. **Remaining room & counterfactual tax savings (`taxSavedIfMaxed`):**
   - For each non-donation deduction, remaining room is `min(itemCap - claimed, groupRemaining)`.
   - For each donation deduction, remaining cash room is `(donationCap - donationCounted) / multiplier`.
   - When `remaining > 0`, the engine runs a counterfactual `core()` pass with that deduction topped up to `claimed + remaining` and records `c.tax - counterfactualTax`. This accounts for crossing one or more bracket boundaries (and any donation-cap interaction) rather than multiplying naively by the current marginal rate.
6. **Suggestion ranking (`suggestions[]`):**
   - Includes only deductions where `purchasable === true` and `taxSavedIfMaxed > 0`.
   - Ranked by:
     1. `taxSavedIfMaxed` descending (highest baht saved first)
     2. `MoneyKind` ascending: `fund` (money stays yours) → `insurance` (partial expense) → `spend` (pure outflow) → `none`
     3. `lockupYears` ascending (shorter holding period preferred)
     4. Original rule definition order (deterministic tie-breaker)
7. **Year-end deadline:**
   - Computes calendar days remaining until `31 Dec` of `year - 543` in UTC, paired with `DEADLINE_NOTE` reminding users that individual AMC fund cut-offs for RMF/ThaiESG may occur before 31 Dec.

### 3. Model Summary (`src/summary.ts`)

`summarize(result: TaxResult): string` formats a concise Thai plain-text summary for the LLM context alongside `structuredContent`, covering gross/net income, tax owed, effective/marginal rates, distance to the next bracket drop, top 3 suggestions, any over-cap warnings, days left until 31 Dec, and the `rd.go.th` disclaimer.

### 4. MCP Server (`src/server.ts` & `src/main.ts`)

- Transport: `StdioServerTransport` (`src/main.ts`), invoked via `lodyhon-mcp` bin.
- Server metadata: `name: "lodyhon"`, `title: "Lodyhon: Thai Tax Deduction Planner"`.
- Registered capabilities:
  - **App tool `thai_tax_overview`:** Validated with Zod (`overviewInput`), rejects negative numbers or unknown deduction IDs with actionable validation errors, rejects unsupported tax years with `isError: true` listing supported years, caps over-limit inputs gracefully (`capped: true`) rather than erroring, and attaches `_meta.ui.resourceUri = "ui://lodyhon/planner"`.
  - **Tool `thai_tax_deduction_rules`:** Returns both a readable Thai list and the full typed `TaxRules` object in `structuredContent` so the AI can answer eligibility questions directly from verified data.
  - **App resource `ui://lodyhon/planner`:** Reads and serves the single-file HTML bundle `dist/ui/app.html` using `RESOURCE_MIME_TYPE` from `@modelcontextprotocol/ext-apps/server`.

### 5. Planner UI (`ui/`)

| File | Responsibility |
|---|---|
| `ui/app.html` | Semantic Thai HTML shell (hero slip, suggestions list, bracket marker + step chart, deduction groups/rows, collapsible `ลดหย่อนอื่นๆ`, file drop card, read-only family/personal summary, sticky footer CTA). |
| `ui/app.ts` | Connects via `App` from `@modelcontextprotocol/ext-apps`, receives initial input in `ontoolresult`, runs `compute()` locally on every slider/number edit, renders states (`empty`, `maxed`, `capped`), handles local file drop, and posts adjusted plans back to the host. |
| `ui/theme.css` | Navy + teal design tokens (`--ld-*`), light/dark support (`[data-theme="dark"]` and `prefers-color-scheme`), WCAG AA contrast, responsive 360–720 px layout, pure CSS bracket micro-chart. |
| `ui/DESIGN.md` | Design token reference, DOM/class contract, and Thai copy strings. |

#### UI-to-Host Communication

Because MCP hosts only retain the latest `updateModelContext` payload, `sendToAI()` bundles both the adjusted tax plan summary/JSON and any selected file blocks into **one** `app.updateModelContext({ content })` call before triggering `app.sendMessage(...)`:

- **Text / CSV files:** Read locally in the iframe (capped at 20,000 characters per file) and sent as text blocks.
- **Images / PDFs (≤ 5 MB):** Base64-encoded and attached as `image` / `resource` blocks only when `app.getHostCapabilities()?.updateModelContext` advertises support. Otherwise, the UI sends a text instruction naming the files so the AI can ask the user to attach them directly in chat.

---

## Build & Testing

- **UI build (`npm run build:ui`):** Vite (`vite.config.ts`) with `vite-plugin-singlefile` inlines `ui/app.ts`, `src/engine.ts`, `src/rules/2569.ts`, `src/summary.ts`, and `ui/theme.css` into `dist/ui/app.html`.
- **Server build (`npm run build:server`):** `tsc -p tsconfig.server.json` compiles `src/` into `dist/src/`.
- **Test suite (`npm test`):** Vitest runs 21 tests across three suites:
  - `test/engine.test.ts` (14 tests): brackets, expense/personal defaults, individual & percentage caps, shared caps (`life_health`, `retirement`), donation ordering & 10% cap, bracket drop distance, suggestion ranking, deadline calculation.
  - `test/summary.test.ts` (2 tests): Thai summary formatting, warnings, and disclaimer output.
  - `test/server.test.ts` (5 tests): End-to-end MCP tool and resource checks over an in-memory client/server transport.

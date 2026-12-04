# Contributing to lodyhon

Thank you for your interest in contributing to **lodyhon** (`lodyhon-mcp`). Whether you are fixing an edge case in the tax engine, updating a deduction rule for a new Revenue Department announcement, or improving the planner UI, this guide explains how to get started.

## Prerequisites

- **Node.js** `>= 20`
- **npm** (bundled with Node.js)

## Local Setup

```sh
npm install
npm run typecheck
npm test
npm run build
```

Build outputs:
- `dist/ui/app.html` — single-file inlined MCP App UI (built by Vite + `vite-plugin-singlefile`)
- `dist/src/main.js` — stdio MCP server entry point (compiled by `tsc -p tsconfig.server.json`)

You can run the compiled server directly over stdio with `npm start`, or test it via an MCP host such as Claude Desktop or Claude Code.

## Adding or Updating a Tax Rule

Tax accuracy is the core of `lodyhon`. **Never fill in caps, percentages, or conditions from memory.**

1. **Locate the rules file:**
   - Current year rules live in [`src/rules/2569.ts`](src/rules/2569.ts).
   - Shared TypeScript interfaces live in [`src/rules/types.ts`](src/rules/types.ts).
   - Supported years are registered in [`src/rules/index.ts`](src/rules/index.ts).

2. **Cite an official source URL:**
   - Every deduction, shared-cap group, expense rule, and donation rule **must** include a `source` URL pointing to an authoritative primary source — preferably the Revenue Department (`rd.go.th`), the Royal Gazette, or the relevant statutory body (e.g. Social Security Office).
   - Do **not** add deductions that are only Cabinet proposals and not yet enacted into law.

3. **Fill every `DeductionRule` field accurately:**
   - `id`: stable `snake_case` identifier (also used as tool input keys in `thai_tax_overview`).
   - `label`: clear Thai label shown in the planner and tool output.
   - `max`: fixed baht cap, or `null` if fact-dependent / dynamic (e.g. `children`, `disabled_dependant`, donations).
   - `pctOfIncome`: optional gross-income percentage cap (e.g. `0.3` for 30%).
   - `group`: shared-cap group ID (`"life_health"` or `"retirement"`), if applicable.
   - `donation`: `1` or `2` for donations capped after other deductions. Note that `donation_double` must stay ordered before `donation_general` so 2× donations consume the 10% cap first.
   - `purchasable`: `true` only if the taxpayer can still buy/pay it before 31 Dec to generate suggestions.
   - `money`: `"fund"` | `"insurance"` | `"spend"` | `"none"` (controls suggestion tie-breaking).
   - `lockupYears`: optional holding period in years (e.g. `5` for ThaiESG / RMF).
   - `note`: concise Thai eligibility note shown in the UI and rules tool.
   - `source`: official reference URL.

4. **Cross-check and test:**
   - Add or update table-driven tests in [`test/engine.test.ts`](test/engine.test.ts) verifying caps, shared groups, bracket crossings, and donation ordering against the Revenue Department's calculator or published worked examples.
   - If you add a new deduction ID, confirm [`test/server.test.ts`](test/server.test.ts) passes (tool input Zod schema is derived from `RULES[DEFAULT_YEAR].deductions`).

5. **Keep docs in sync:**
   - Update [`docs/tax-rules-2569.md`](docs/tax-rules-2569.md) and the deductions table in [`README.md`](README.md) whenever rules change.

## Commit Style

Follow the conventional commit prefix style used in this repository's history:

- `feat:` — new feature, tax rule, tool capability, or UI addition
- `fix:` — bug fix in engine, server, or UI
- `docs:` — README, architecture docs, tax rule reference, comments
- `test:` — adding or updating Vitest cases
- `chore:` — tooling, build config, dependency updates

Keep commit subjects concise and imperative (e.g. `feat: add 2570 tax rules table`, `fix: cap retirement group before donation calculation`).

## Pull Request Checklist

Before opening a pull request, verify:

- [ ] `npm run typecheck` passes with zero errors
- [ ] `npm test` passes (all existing and new Vitest tests green)
- [ ] `npm run build` succeeds cleanly
- [ ] Any new or modified tax rule includes an official `source` URL and matching unit tests
- [ ] Documentation (`README.md`, `docs/tax-rules-2569.md`, `docs/architecture.md`) is updated if behavior or rules changed
- [ ] No personal financial data, real payslips, or credentials are included in tests or commits

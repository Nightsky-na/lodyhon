# lodyhon — ลดหย่อนภาษีไทย

MCP App for Thai personal income tax (salaried, tax year 2569): see how much room is left in
every deduction, what's worth buying before 31 Dec, and drag sliders to plan — inside the chat.

## Install

**Claude Code**

```sh
claude mcp add lodyhon -- npx -y lodyhon-mcp
```

**Claude Desktop**: add to `claude_desktop_config.json`:

```json
{ "mcpServers": { "lodyhon": { "command": "npx", "args": ["-y", "lodyhon-mcp"] } } }
```

## Tools

| Tool | What it does |
|---|---|
| `thai_tax_overview` | Tax owed, remaining room per deduction, ranked suggestions, opens the planner UI |
| `thai_tax_deduction_rules` | Every 2569 deduction with caps, shared caps, conditions and sources |

## Planner UI (`ui://lodyhon/planner`)

- Cap bars + sliders per deduction, recomputed locally with the same engine as the server.
- Bracket step chart: how net income spans the 0%/5%/10%/… brackets and how much more
  deduction drops you a bracket.
- Less common deductions (parents' health insurance, donations, political party, art, solar
  rooftop) under a collapsed "ลดหย่อนอื่นๆ".
- File drop for payslips, 50 ทวิ / ภ.ง.ด. and receipts: text/CSV is read in the app; PDFs and
  images are forwarded only if the host accepts them, otherwise the AI asks you to attach them
  in chat. You can always attach them in chat directly.
- "ส่งแผนนี้ให้ AI" sends the adjusted plan back to the conversation.

## Develop

```sh
npm install
npm run typecheck && npm test && npm run build   # dist/ui/app.html + dist/src/main.js
```

## Scope

v1: income type 40(1) only, tax year 2569. Not tax advice; figures are estimates. Rules are
sourced from the Revenue Department (rd.go.th); each entry in `src/rules/2569.ts` links its source.

import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer, type CallToolResult, type ReadResourceResult } from "@modelcontextprotocol/server";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { compute } from "./engine.js";
import { DEFAULT_YEAR, RULES } from "./rules/index.js";
import { summarize } from "./summary.js";

export const UI_URI = "ui://lodyhon/planner";

const INSTRUCTIONS =
  "lodyhon computes Thai personal income tax (tax year 2569, salaried 40(1)) with built-in, sourced rules. " +
  "For any Thai tax or ลดหย่อนภาษี question, call thai_tax_overview first instead of searching the web; " +
  "use thai_tax_deduction_rules to answer whether a deduction exists or what its cap is. " +
  "Not in 2569: SSF, Easy E-Receipt. Figures are estimates, not tax advice.";

// From dist/src/server.js the UI is at dist/ui/app.html; from src/server.ts (tests) at dist/ui/app.html too.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const UI_FILE = HERE.endsWith(path.join("dist", "src"))
  ? path.join(HERE, "..", "ui", "app.html")
  : path.join(HERE, "..", "dist", "ui", "app.html");

const ids = RULES[DEFAULT_YEAR].deductions.map((d) => d.id) as [string, ...string[]];

export const overviewInput = z.object({
  salary: z.number().nonnegative().default(0).describe("เงินเดือนรวมทั้งปี (บาท) = เงินเดือนต่อเดือน × 12; 0 ถ้ายังไม่รู้"),
  bonus: z.number().nonnegative().default(0).describe("โบนัสรวมทั้งปี (บาท)"),
  deductions: z
    .partialRecord(z.enum(ids), z.number().nonnegative())
    .default({})
    .describe(`ยอดที่จ่าย/ซื้อแล้วในปีนี้ ต่อรายการ (บาท). ids: ${ids.join(", ")}`),
  year: z.number().int().default(DEFAULT_YEAR).describe("ปีภาษี พ.ศ."),
});

const unsupported = (year: number): CallToolResult => ({
  isError: true,
  content: [{ type: "text", text: `ยังไม่รองรับปีภาษี ${year} — รองรับ: ${Object.keys(RULES).join(", ")}` }],
});

export function createServer(): McpServer {
  const server = new McpServer(
    { name: "lodyhon", title: "Lodyhon: Thai Tax Deduction Planner", version: "0.1.0" },
    { instructions: INSTRUCTIONS },
  );

  registerAppTool(
    server,
    "thai_tax_overview",
    {
      title: "Thai tax deduction planner",
      description:
        "Thai personal income tax calculator and deduction planner (ภาษีเงินได้บุคคลธรรมดา / ลดหย่อนภาษี) for tax year 2569, salaried income 40(1). " +
        "Call this FIRST, before any web search, whenever the user mentions เงินเดือน, โบนัส, ภาษี, ลดหย่อน, RMF, ThaiESG, ประกันชีวิต, ประกันสุขภาพ, " +
        "ประกันสังคม, กองทุนสำรองเลี้ยงชีพ, บริจาค, ดอกเบี้ยบ้าน, or asks how much tax they owe or what else they can deduct. " +
        "It has the official 2569 brackets and caps built in (with rd.go.th sources) and returns tax owed, remaining room in every deduction, " +
        "what to buy first, the next-bracket drop, and opens an interactive planner the user can adjust. " +
        "salary is the ANNUAL salary (monthly × 12); bonus is the annual bonus. Call with whatever you know: " +
        "if the user has not given any numbers yet, call with {} and the planner opens on a step-by-step form (income → family → what to buy) for them to fill in.",
      inputSchema: overviewInput,
      _meta: { ui: { resourceUri: UI_URI } },
    },
    async (args): Promise<CallToolResult> => {
      const rules = RULES[args.year];
      if (!rules) return unsupported(args.year);
      const input = { salary: args.salary, bonus: args.bonus, deductions: args.deductions };
      const result = compute(input, rules);
      return { content: [{ type: "text", text: summarize(result) }], structuredContent: { input, result } };
    },
  );

  server.registerTool(
    "thai_tax_deduction_rules",
    {
      title: "Thai tax deduction rules",
      description: "List every Thai personal income tax deduction for a tax year with caps, shared caps, conditions, lock-up and sources.",
      inputSchema: z.object({ year: z.number().int().default(DEFAULT_YEAR) }),
    },
    async ({ year }): Promise<CallToolResult> => {
      const rules = RULES[year];
      if (!rules) return unsupported(year);
      const text = rules.deductions
        .map((d) => `${d.id}: ${d.label} — เพดาน ${d.max ?? "ตามจริง"}${d.group ? ` (กลุ่ม ${d.group})` : ""}${d.note ? ` · ${d.note}` : ""}`)
        .join("\n");
      return { content: [{ type: "text", text }], structuredContent: { ...rules } };
    },
  );

  registerAppResource(server, UI_URI, UI_URI, { mimeType: RESOURCE_MIME_TYPE }, async (): Promise<ReadResourceResult> => ({
    contents: [{ uri: UI_URI, mimeType: RESOURCE_MIME_TYPE, text: await fs.readFile(UI_FILE, "utf-8") }],
  }));

  return server;
}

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

// From dist/src/server.js the UI is at dist/ui/app.html; from src/server.ts (tests) at dist/ui/app.html too.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const UI_FILE = HERE.endsWith(path.join("dist", "src"))
  ? path.join(HERE, "..", "ui", "app.html")
  : path.join(HERE, "..", "dist", "ui", "app.html");

const ids = RULES[DEFAULT_YEAR].deductions.map((d) => d.id) as [string, ...string[]];

export const overviewInput = z.object({
  salary: z.number().nonnegative().describe("เงินเดือนรวมทั้งปี (บาท)"),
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
  const server = new McpServer({ name: "lodyhon", title: "Lodyhon: Thai Tax Deduction Planner", version: "0.1.0" });

  registerAppTool(
    server,
    "thai_tax_overview",
    {
      title: "Thai tax deduction planner",
      description:
        "Compute Thai personal income tax for a salaried person (income type 40(1)) and show remaining room in every deduction, " +
        "ranked by tax saved, in an interactive planner. Use for any question about ลดหย่อนภาษี, SSF/RMF/ThaiESG, insurance deductions or how much tax is owed.",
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

// test/server.test.ts
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { beforeAll, expect, it } from "vitest";
import { createServer, overviewInput, UI_URI } from "../src/server.js";

let client: Client;

beforeAll(async () => {
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  await createServer().connect(serverT);
  client = new Client({ name: "test", version: "0" });
  await client.connect(clientT);
});

it("lists both tools, overview linked to the UI", async () => {
  const { tools } = await client.listTools();
  const overview = tools.find((t) => t.name === "thai_tax_overview")!;
  expect(overview._meta?.ui).toMatchObject({ resourceUri: UI_URI });
  expect(tools.map((t) => t.name)).toContain("thai_tax_deduction_rules");
});

it("thai_tax_overview returns input + result", async () => {
  const res = await client.callTool({ name: "thai_tax_overview", arguments: { salary: 600_000 } });
  const sc = res.structuredContent as { input: { salary: number }; result: { tax: number } };
  expect(sc.input.salary).toBe(600_000);
  expect(sc.result.tax).toBe(21_500);
});

it("opens with no numbers so the user can fill the steps in the UI", async () => {
  const res = await client.callTool({ name: "thai_tax_overview", arguments: {} });
  const sc = res.structuredContent as { input: { salary: number }; result: { tax: number } };
  expect(sc.input.salary).toBe(0);
  expect(sc.result.tax).toBe(0);
});

it("unsupported year is a tool error", async () => {
  const res = await client.callTool({ name: "thai_tax_overview", arguments: { salary: 1, year: 2500 } });
  expect(res.isError).toBe(true);
});

it("schema rejects negatives and unknown deductions", () => {
  expect(overviewInput.safeParse({ salary: -1 }).success).toBe(false);
  expect(overviewInput.safeParse({ salary: 1, deductions: { ssf: 1 } }).success).toBe(false);
  expect(overviewInput.safeParse({ salary: 1, deductions: { rmf: 1 } }).success).toBe(true);
});

it("rules tool returns the 2569 table", async () => {
  const res = await client.callTool({ name: "thai_tax_deduction_rules", arguments: {} });
  expect((res.structuredContent as { year: number }).year).toBe(2569);
});

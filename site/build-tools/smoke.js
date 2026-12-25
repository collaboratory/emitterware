/**
 * Opens the built site in Chrome, and fails if a page logs an error or an example in the REPL
 * doesn't run. The other tests run the same code in Node, so this is only about the browser.
 *
 *   pnpm build && pnpm smoke
 *
 * Set CHROME_PATH if Chrome isn't where Playwright looks for it.
 */
import { chromium } from "playwright-core";
import { preview } from "vite";
import { examples } from "../src/lib/repl/examples.js";

const server = await preview({ preview: { port: 0 }, logLevel: "warn" });
const { port } = server.httpServer.address();
const base = `http://localhost:${port}${process.env.BASE_PATH ?? ""}`;
const executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });

/** Runs `check` on a page of its own, and returns what went wrong. */
async function visit(path, check, name = path) {
  const page = await browser.newPage();
  page.setDefaultTimeout(15_000);
  const problems = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(String(error)));
  try {
    await page.goto(base + path);
    await check(page);
  } catch (error) {
    problems.push(error.message);
  }
  await page.close();
  console.log(`${problems.length ? "FAIL" : "ok  "} ${name}`);
  for (const problem of problems) console.log(`     ${problem}`);
  return problems.length;
}

const checks = [
  visit("/", (page) => page.getByText('"via":"websocket"').waitFor()),
  visit(
    "/",
    async (page) => {
      await page.getByText("Waiting for the reply").waitFor();
      await page.getByRole("link", { name: "Docs", exact: true }).click();
      await page.getByRole("heading", { level: 1, name: "Get started" }).waitFor();
      await page.waitForTimeout(1_000); // The next step of the demo would have come by now.
    },
    "/ when left during its demo"
  ),
  visit("/docs/get-started/", async (page) => {
    await page.getByRole("link", { name: "Open in the REPL" }).first().click();
    await page.getByText("Code from a link doesn't start by itself").waitFor();
    await page.locator(".monaco-editor .view-line").first().waitFor();
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await page.getByRole("log").getByText('"via": "websocket"').waitFor();
  }),
  ...examples.map(({ id, requests }) =>
    visit(`/repl/#example=${id}`, async (page) => {
      await page.locator(".monaco-editor .view-line").first().waitFor();
      const log = page.getByRole("log");
      await log.locator("pre").nth(Math.max(requests.length, 1) - 1).waitFor();
      const failures = await log.locator("pre.failure button").allInnerTexts();
      if (failures.length) throw new Error(`The example failed on ${failures[0]}`);
    })
  ),
];
const problems = (await Promise.all(checks)).reduce((sum, count) => sum + count, 0);

await browser.close();
await server.close();
process.exitCode = problems ? 1 : 0;

/**
 * Opens the built site in Chrome, and fails if a page logs an error, an example in the REPL
 * doesn't run, or a link to a page wouldn't get a preview. The other tests run the same code in
 * Node, so this is only about the browser.
 *
 *   pnpm build && pnpm smoke
 *
 * Set CHROME_PATH if Chrome isn't where Playwright looks for it.
 */
import { chromium } from "playwright-core";
import { preview } from "vite";
import { pages } from "../src/lib/docs/pages.js";
import { examples } from "../src/lib/repl/examples.js";

const server = await preview({ preview: { port: 0 }, logLevel: "warn" });
const { port } = server.httpServer.address();
const { BASE_PATH = "", ORIGIN = "http://sveltekit-prerender" } = process.env; // As in the build.
const base = `http://localhost:${port}${BASE_PATH}`;
const executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });

/** Runs `check` on a page of its own, and returns what went wrong. */
async function visit(path, check, name = path, options = {}) {
  const page = await browser.newPage(options);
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

/** Checks the tags that make a link's preview, which social sites read without running scripts. */
const visitPreview = (path) =>
  visit(
    path,
    async (page) => {
      const tags = await page.locator("head").evaluate((head) => ({
        title: head.querySelector("title")?.textContent,
        canonical: head.querySelector("link[rel=canonical]")?.href,
        ...Object.fromEntries(
          Array.from(head.querySelectorAll("meta[content]"), (meta) => [meta.getAttribute("property") ?? meta.name, meta.content])
        ),
      }));
      const url = ORIGIN + BASE_PATH + path;
      const expect = (name, value) => {
        if (!value || tags[name] !== value) throw new Error(`${name} is ${tags[name]}, not ${value}`);
      };
      expect("canonical", url);
      expect("og:url", url);
      expect("og:title", tags.title);
      expect("og:description", tags.description);
      expect("twitter:card", "summary_large_image");
      const text = `${tags.title} ${tags.description}`;
      if (/&#?\w+;/.test(text)) throw new Error(`This is escaped twice: ${text}`);

      const image = tags["og:image"] ?? "";
      if (!image.startsWith(`${ORIGIN}${BASE_PATH}/`)) throw new Error(`og:image is ${image}`);
      const file = Buffer.from(await (await fetch(base + image.slice((ORIGIN + BASE_PATH).length))).arrayBuffer());
      if (file.toString("latin1", 1, 4) !== "PNG") throw new Error(`${image} isn't a PNG`);
      expect("og:image:width", String(file.readUInt32BE(16)));
      expect("og:image:height", String(file.readUInt32BE(20)));
    },
    `${path} as a preview`,
    { javaScriptEnabled: false }
  );

// These come first, because some of the others depend on time, and so on how busy Chrome is.
const previews = await Promise.all(
  ["/", "/repl/", ...pages.map(({ slug }) => `/docs/${slug}/`)].map(visitPreview)
);
const checks = await Promise.all([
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
]);
const problems = [...previews, ...checks].reduce((sum, count) => sum + count, 0);

await browser.close();
await server.close();
process.exitCode = problems ? 1 : 0;

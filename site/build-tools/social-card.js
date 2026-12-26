/**
 * Draws static/social-card.png, the image in previews of links to the site. Run it again after
 * a change to the logo, the colours, the fonts or the demo's handler, and look at the result.
 *
 *   pnpm social-card
 *
 * Set CHROME_PATH if Chrome isn't where Playwright looks for it.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { highlight } from "../src/lib/docs/highlight.js";
import card from "../src/lib/social-card.js";

const root = new URL("../", import.meta.url);
const read = (path, encoding = "utf8") => readFile(new URL(path, root), encoding);

const font = async (family, name) => {
  const data = await read(`node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`, "base64");
  return `@font-face { font-family: "${family}"; font-weight: 100 900; src: url(data:font/woff2;base64,${data}); }`;
};
const fonts = await Promise.all([
  font("Schibsted Grotesk Variable", "schibsted-grotesk"),
  font("JetBrains Mono Variable", "jetbrains-mono"),
]);
const logo = (await read("src/lib/components/Logo.svelte")).trim();
const demo = await read("src/lib/demo/app.js");
const handler = highlight(demo.slice(demo.indexOf("app.on")).trim(), "javascript");

// People mostly see this at a third of its size, so nothing in it is small. X writes the page's
// title over the bottom left, so there is nothing there.
const html = `<!doctype html>
<style>
  ${fonts.join("\n")}
  ${await read("src/app.css")}
  body { position: relative; width: ${card.width}px; height: ${card.height}px; overflow: hidden; }
  body > * { position: absolute; }
  .name { left: 64px; top: 44px; display: flex; align-items: center; gap: 14px; font-size: 38px; font-weight: 700; line-height: 1; letter-spacing: -0.01em; }
  .name svg { width: 52px; height: 52px; }
  h1 { left: 60px; top: 116px; font-size: 100px; line-height: 1; letter-spacing: -0.04em; font-weight: 700; }
  .cables { inset: 0; fill: none; stroke-width: 9; }
  section { border: 3px solid var(--transport, var(--ink)); border-radius: 16px; background: var(--background); }
  .source { left: 64px; width: 372px; height: 94px; padding: 0 24px; display: grid; align-content: center; gap: 2px; }
  .source b { color: var(--transport); font-size: 27px; line-height: 1.2; }
  .source code { font-size: 23px; line-height: 1.3; }
  .handler { left: 576px; top: 342px; width: 560px; height: 202px; display: grid; align-content: center; padding: 0 32px; }
  .handler pre { margin: 0; background: none !important; font-size: 25px; line-height: 1.5; }
  .handler pre code { font-size: inherit; }
</style>
<div class="name">${logo} Emitterware</div>
<h1>One handler,<br />any input source</h1>
<svg class="cables" viewBox="0 0 ${card.width} ${card.height}">
  <path d="M436 389C516 389 496 426 576 426" stroke="var(--http)" />
  <path d="M436 497C516 497 496 460 576 460" stroke="var(--websocket)" />
</svg>
<section class="source" data-transport="http" style="top: 342px"><b>HTTP</b><code>GET /books</code></section>
<section class="source" data-transport="websocket" style="top: 450px"><b>WebSocket</b><code>{"path":"books"}</code></section>
<section class="handler">${handler}</section>`;

const executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
const page = await browser.newPage({ viewport: { width: card.width, height: card.height }, colorScheme: "light" });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
const overflow = await page.locator("section, pre").evaluateAll((boxes) =>
  boxes
    .filter((box) => box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight)
    .map((box) => box.textContent)
);
if (overflow.length) throw new Error(`This doesn't fit in its box: ${overflow[0]}`);
await page.screenshot({ path: fileURLToPath(new URL(`static/${card.file}`, root)) });
await browser.close();

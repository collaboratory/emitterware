import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { WebsocketClient } from "@emitterware/websocket";
import { Marked } from "marked";
import { startProcess, startWorker } from "../../test/platforms/start.js";
import { findExamples, requestsIn } from "../src/lib/docs/examples.js";
import { pages } from "../src/lib/docs/pages.js";
import { renderMarkdown, resolveLink } from "../src/lib/docs/render.js";
import { sourceURL } from "../src/lib/docs/repository.js";
import { parseRequest } from "../src/lib/repl/requests.js";
import { compact, runInRepl, summarize } from "./run-in-repl.js";

const root = join(import.meta.dirname, "../..");
const read = (source) => readFileSync(join(root, source), "utf8");

const examples = pages.flatMap(({ slug, source }) =>
  findExamples(read(source)).map((example, index) => ({ name: `${slug} ${index + 1}`, ...example }))
);

describe("examples in the docs", () => {
  it.each(examples)("$name prints the output below it", async ({ code, output }) => {
    const lines = summarize(await runInRepl(code, requestsIn(output)));
    expect(lines.filter((line) => !line.startsWith("listening on")).join("\n")).toBe(output);
  });
});

describe("the pages for each platform", () => {
  const starts = {
    node: (script) => startProcess("node", script),
    bun: (script) => startProcess("bun", script),
    worker: (script) => startWorker(script, { GREETING: "Hello" }),
  };
  const programs = pages.flatMap(({ slug, source }) =>
    Object.entries(starts).flatMap(([runtime, start]) =>
      findExamples(read(source), runtime).map((example, i) => ({ name: `${slug} ${i + 1}`, start, ...example }))
    )
  );

  async function findFreePort() {
    const server = createServer();
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    await new Promise((resolve) => server.close(resolve));
    return port;
  }

  async function send(url, request) {
    const { transport, method, path, body } = parseRequest(request);
    if (transport === "http") {
      const response = await fetch(url + path, { method, body: body || undefined });
      return `${request} -> ${response.status} ${compact(await response.text())}`;
    }
    const client = new WebsocketClient({ url: url.replace("http", "ws") });
    await client.app.promise("connect");
    const response = await client.fetch(path, body ? JSON.parse(body) : undefined);
    client.close();
    return `${request} -> ${response.status} ${JSON.stringify(response.body)}`;
  }

  it.each(programs)("$name answers as it says there", async ({ start, code, output }) => {
    // It has to be inside the repository, for the platforms to find the packages.
    const directory = await mkdtemp(join(root, "node_modules/docs-"));
    let server;
    try {
      const port = await findFreePort();
      const script = join(directory, "program.js");
      const url = `console.log("http://localhost:${port}");`;
      await writeFile(script, `${code.replace("3000", port)}\n${url}\n`);
      server = await start(pathToFileURL(script));
      const lines = [];
      for (const request of requestsIn(output)) lines.push(await send(server.url, request));
      expect(lines.join("\n")).toBe(output);
      expect(lines).not.toEqual([]);
    } finally {
      await server?.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("have no other code than the example's, which has tests of its own", () => {
    const files = ["node.js", "bun.js", "worker.js", "wrangler.jsonc"].map((name) =>
      read(`example/${name}`).trim()
    );
    const shown = pages
      .filter(({ source }) => source.startsWith("site/src/content/platforms"))
      .flatMap(({ source }) => new Marked().lexer(read(source)))
      .filter(({ type, lang }) => type === "code" && ["js", "json"].includes(lang))
      .map(({ text }) => text);
    expect(shown).toEqual(files);
  });
});

describe("links in the docs", () => {
  it.each(pages)("$slug links to files that exist", async ({ source }) => {
    const { html } = await renderMarkdown(read(source), { source, base: "" });
    const prefix = sourceURL("");
    const files = [...html.matchAll(/href="([^"]+)"/g)]
      .map(([, href]) => href.split("#")[0])
      .filter((href) => href.startsWith(prefix))
      .map((href) => href.slice(prefix.length));
    expect(files.filter((path) => !existsSync(join(root, path)))).toEqual([]);
  });

  it("lead to a page here if the file has one", () => {
    const resolve = (href, source = "SPEC.md") => resolveLink(href, { source, base: "/base" });
    expect(resolve("ROADMAP.md")).toBe("/base/docs/roadmap/");
    expect(resolve("packages/http")).toBe("/base/docs/http/");
    expect(resolve("../../SPEC.md#events", "packages/core/README.md")).toBe(
      "/base/docs/specification/#events"
    );
    expect(resolve(sourceURL("SPEC.md"))).toBe("/base/docs/specification/");
    expect(resolve("scripts/mutants.js")).toBe(sourceURL("scripts/mutants.js"));
    expect(resolve("/docs/handlers")).toBe("/base/docs/handlers/");
    expect(resolve("/docs/specification#events")).toBe("/base/docs/specification/#events");
    expect(resolve("https://example.com/a")).toBe("https://example.com/a");
  });
});

describe("rendering", () => {
  it("numbers headings with the same name", async () => {
    const { title, headings } = await renderMarkdown("# A\n\n## B `c`\n\n## B c\n", {
      source: "SPEC.md",
      base: "",
    });
    expect(title).toBe("A");
    expect(headings.map(({ id }) => id)).toEqual(["b-c", "b-c-1"]);
  });

  it("describes a page with the plain text of its first paragraph", async () => {
    const markdown = "# A\n\nIt doesn't `use <b>` & [\"that\"](SPEC.md), or `&lt;`.\n\nB\n";
    const { description } = await renderMarkdown(markdown, { source: "SPEC.md", base: "" });
    expect(description).toBe('It doesn\'t use <b> & "that", or &lt;.');
  });

  // It is what search results and previews of links show, without what comes after it.
  it.each(pages)("$slug has a description that ends", async ({ source }) => {
    const { description } = await renderMarkdown(read(source), { source, base: "" });
    expect(description).toMatch(/^[^\n]+\.$/);
  });
});

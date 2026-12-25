import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findExamples, requestsIn } from "../src/lib/docs/examples.js";
import { pages } from "../src/lib/docs/pages.js";
import { renderMarkdown, resolveLink } from "../src/lib/docs/render.js";
import { sourceURL } from "../src/lib/docs/repository.js";
import { runInRepl, summarize } from "./run-in-repl.js";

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

describe("the platforms page", () => {
  it.each(["node", "bun", "worker"])("shows example/%s.js, which has a test", (name) => {
    expect(read("site/src/content/platforms.md")).toContain(read(`example/${name}.js`));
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
});

import { posix } from "node:path";
import { Marked } from "marked";
import { encodeProgram } from "../repl/share.js";
import { findExamples, requestsIn } from "./examples.js";
import { highlight } from "./highlight.js";
import { findPageBySource } from "./pages.js";
import { repositoryPath, sourceURL } from "./repository.js";

const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

/** Undoes what Marked escapes in text. */
const unescape = (html) =>
  html.replace(/&(lt|gt|quot|#39|amp);/g, (_, name) => ({ lt: "<", gt: ">", quot: '"', "#39": "'", amp: "&" })[name]);

/**
 * Renders a Markdown file from the repository. Its first heading is the title, and links to
 * other files lead to their pages here, or to GitHub if they have none.
 *
 * @param source the file's path in the repository
 * @param base the path that the site is served under
 */
export async function renderMarkdown(markdown, { source, base }) {
  const headings = [];
  let title;
  const examples = findExamples(markdown);
  const links = await Promise.all(
    examples.map(({ code, output }) => encodeProgram({ code: `${code}\n`, requests: requestsIn(output) }))
  );

  const marked = new Marked({
    renderer: {
      heading({ tokens, depth, text }) {
        const content = this.parser.parseInline(tokens);
        if (depth === 1) {
          title = text;
          return "";
        }
        const id = createId(text, headings);
        headings.push({ id, depth, html: content.replace(/<\/?a[^>]*>/g, "") });
        return `<h${depth} id="${id}"><a class="anchor" href="#${id}">${content}</a></h${depth}>\n`;
      },
      link({ href, tokens }) {
        const url = resolveLink(href, { source, base });
        return `<a href="${escape(url)}">${this.parser.parseInline(tokens)}</a>`;
      },
      table(token) {
        const cell = (tag) => (item) => `<${tag}>${this.parser.parseInline(item.tokens)}</${tag}>`;
        const head = token.header.map(cell("th")).join("");
        const rows = token.rows.map((row) => `<tr>${row.map(cell("td")).join("")}</tr>`).join("");
        return `<div class="scroll"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
      },
      code({ text, lang = "" }) {
        if (lang === "output") return renderOutput(text);
        const link =
          lang === "js repl"
            ? `<a href="${base}/repl/#code=${links[examples.findIndex(({ code }) => code === text)]}">Open in the REPL</a>`
            : "";
        const [language] = lang.split(" ");
        return `<div class="code">${highlight(text, language)}<div class="code-actions">${link}<button type="button" data-copy>Copy</button></div></div>\n`;
      },
    },
  });

  const html = await marked.parse(markdown, { async: true });
  const [paragraph = ""] = html.match(/<p>.*?<\/p>/s) ?? [];
  const description = unescape(paragraph.replace(/<[^>]*>/g, ""));
  return { title, description, html, headings };
}

/** As on GitHub, so that a link works both here and there. A repeated name gets a number. */
function createId(text, headings) {
  const name = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s/g, "-");
  let id = name;
  for (let i = 1; headings.some((heading) => heading.id === id); i += 1) id = `${name}-${i}`;
  return id;
}

export function resolveLink(href, { source, base }) {
  if (href.startsWith("#")) return href;
  if (href.startsWith("/")) return base + href.replace(/([^/])(#|$)/, "$1/$2");
  const isRelative = !/^[a-z]+:/.test(href);
  // A guide's links to source files are written from the root of the repository.
  const directory = source.startsWith("site/") ? "." : posix.dirname(source);
  const path = isRelative ? posix.join(directory, href.split("#")[0]) : repositoryPath(href);
  if (path === undefined) return href;
  const [, hash] = href.split("#");
  const page = findPageBySource(path);
  return (page ? `${base}/docs/${page.slug}/` : sourceURL(path)) + (hash ? `#${hash}` : "");
}

/** Shows an example's output, with each request apart from its response. */
function renderOutput(text) {
  const lines = text.split("\n").map((line) => {
    const [request] = requestsIn(line);
    if (!request) return `<div class="output-log">${escape(line)}</div>`;
    const [status, ...body] = line.slice(request.length + " -> ".length).split(" ");
    const transport = request.startsWith("WS ") ? "websocket" : "http";
    return `<div class="output-request" data-transport="${transport}"><span>${escape(request)}</span><span><b>${status}</b> ${escape(body.join(" "))}</span></div>`;
  });
  return `<div class="output" role="group" aria-label="Output">${lines.join("")}</div>\n`;
}

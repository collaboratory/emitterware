const guide = (slug, title) => ({ slug, title, source: `site/src/content/${slug}.md` });
const platform = (slug, title) => ({ slug, title, source: `site/src/content/platforms/${slug}.md` });

/** The docs in reading order. Each page is one of the repository's own Markdown files. */
export const groups = [
  {
    title: "Guide",
    pages: [
      guide("get-started", "Get started"),
      guide("handlers", "Handlers and order"),
      guide("errors", "Answers and errors"),
      guide("input-sources", "Add an input source"),
      guide("verification", "How it is checked"),
    ],
  },
  {
    title: "Platforms",
    pages: [
      guide("platforms", "Overview"),
      platform("node", "Node"),
      platform("bun", "Bun"),
      platform("cloudflare-workers", "Cloudflare Workers"),
      platform("other-platforms", "Any other platform"),
    ],
  },
  {
    title: "Packages",
    pages: [
      { slug: "core", title: "core", source: "packages/core/README.md" },
      { slug: "http", title: "http", source: "packages/http/README.md" },
      { slug: "websocket", title: "websocket", source: "packages/websocket/README.md" },
    ],
  },
  {
    title: "Project",
    pages: [
      { slug: "specification", title: "Specification", source: "SPEC.md" },
      { slug: "roadmap", title: "Roadmap", source: "ROADMAP.md" },
      { slug: "changelog", title: "Changelog", source: "CHANGELOG.md" },
    ],
  },
];

export const pages = groups.flatMap((group) => group.pages);

/** A link to `packages/http` leads to its README. */
export const findPageBySource = (path) =>
  pages.find(({ source }) => source === path || source === `${path.replace(/\/$/, "")}/README.md`);

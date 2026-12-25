const files = import.meta.glob(
  ["../../../../*.md", "../../../../packages/*/README.md", "../../../../site/src/content/**/*.md"],
  { query: "?raw", import: "default", exhaustive: true }
);
// Vite shortens the path of a file that is inside the site.
const byName = new Map(
  Object.entries(files).map(([path, load]) => [
    path.startsWith("../../../../") ? path.slice(12) : `site/src/${path.slice(6)}`,
    load,
  ])
);

/** Reads one of the repository's Markdown files, by its path in the repository. */
export const readMarkdown = (source) => byName.get(source)();

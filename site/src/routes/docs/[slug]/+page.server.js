import { error } from "@sveltejs/kit";
import { readMarkdown } from "#lib/docs/files.js";
import { pages } from "#lib/docs/pages.js";
import { renderMarkdown } from "#lib/docs/render.js";
import { sourceURL } from "#lib/docs/repository.js";

export const entries = () => pages.map(({ slug }) => ({ slug }));

export async function load({ params }) {
  const index = pages.findIndex(({ slug }) => slug === params.slug);
  if (index === -1) error(404);
  const { source } = pages[index];
  const base = process.env.BASE_PATH ?? "";
  return {
    ...(await renderMarkdown(await readMarkdown(source), { source, base })),
    sourceURL: sourceURL(source),
    previous: pages[index - 1],
    next: pages[index + 1],
  };
}

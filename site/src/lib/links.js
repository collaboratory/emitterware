import { resolve } from "$app/paths";

/** Pages are folders with an index.html, so their links end in a slash. */
export const docs = (slug) => resolve(`/docs/${slug}/`);
export const repl = () => resolve("/repl/");

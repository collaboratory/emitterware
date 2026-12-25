import { Marked } from "marked";

const REQUEST = /^((?:[A-Z]+) \S+(?: .+)?) -> /;

/** The requests in an output block, which are the part of each line before its arrow. */
export const requestsIn = (output) =>
  output.split("\n").flatMap((line) => line.match(REQUEST)?.[1] ?? []);

/** The blocks marked `js repl`, each with the text of the `output` block after it. */
export function findExamples(markdown) {
  const blocks = new Marked().lexer(markdown).filter(({ type }) => type !== "space");
  return blocks.flatMap((block, index) => {
    if (block.lang !== "js repl") return [];
    const next = blocks[index + 1];
    return { code: block.text, output: next?.lang === "output" ? next.text : "" };
  });
}

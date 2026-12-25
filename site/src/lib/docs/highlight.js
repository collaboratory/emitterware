import { createCssVariablesTheme, createHighlighter } from "shiki";

/** Colours come from the `--code-*` variables in app.css, which the editor uses too. */
const theme = createCssVariablesTheme({ name: "site", variablePrefix: "--code-" });
const highlighter = await createHighlighter({
  themes: [theme],
  langs: ["javascript", "json", "shellscript"],
});

export const highlight = (code, lang) =>
  highlighter.codeToHtml(code, {
    lang: highlighter.getLoadedLanguages().includes(lang) ? lang : "text",
    theme: "site",
  });

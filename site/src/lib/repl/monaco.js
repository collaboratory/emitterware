import "monaco-editor/features/register.all";
import * as monaco from "monaco-editor/editor/editor.api";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import {
  ModuleKind,
  ModuleResolutionKind,
  ScriptTarget,
  typescriptDefaults,
} from "monaco-editor/language/typescript/monaco.contribution";
import TypeScriptWorker from "monaco-editor/language/typescript/ts.worker?worker";
import "monaco-editor/languages/definitions/typescript/register";
import { files } from "./types.js";

self.MonacoEnvironment = {
  getWorker: (id, label) => (label === "typescript" ? new TypeScriptWorker() : new EditorWorker()),
};

typescriptDefaults.setCompilerOptions({
  target: ScriptTarget.ESNext,
  module: ModuleKind.ESNext,
  moduleResolution: ModuleResolutionKind.NodeJs,
  allowNonTsExtensions: true,
  lib: ["esnext", "dom", "dom.iterable"],
  types: [],
});
typescriptDefaults.setDiagnosticsOptions({ noSuggestionDiagnostics: true });
for (const { path, content } of files) typescriptDefaults.addExtraLib(content, path);

/** Tokens and the `--code-token-*` variables in app.css that colour them. */
const TOKENS = {
  "": "--code-foreground",
  keyword: "--code-token-keyword",
  string: "--code-token-string",
  number: "--code-token-constant",
  regexp: "--code-token-string",
  comment: "--code-token-comment",
  delimiter: "--code-token-punctuation",
  type: "--code-token-function",
};

const isDark = matchMedia("(prefers-color-scheme: dark)");

/** Monaco takes only hex colours, so this reads what the variables stand for now. */
function applyTheme() {
  // Brackets look like other punctuation, whatever their depth.
  const brackets = [1, 2, 3, 4, 5, 6].map((depth) => `editorBracketHighlight.foreground${depth}`);
  const probe = document.body.appendChild(document.createElement("i"));
  const color = (variable) => {
    probe.style.color = `var(${variable})`;
    const channels = getComputedStyle(probe).color.match(/\d+/g).slice(0, 3);
    return channels.map((channel) => Number(channel).toString(16).padStart(2, "0")).join("");
  };
  monaco.editor.defineTheme("site", {
    base: isDark.matches ? "vs-dark" : "vs",
    inherit: true,
    rules: Object.entries(TOKENS).map(([token, variable]) => ({ token, foreground: color(variable) })),
    colors: {
      "editor.background": `#${color("--background")}`,
      "editor.foreground": `#${color("--ink")}`,
      "editorLineNumber.foreground": `#${color("--muted")}`,
      "editorLineNumber.activeForeground": `#${color("--ink")}`,
      "editor.lineHighlightBorder": "#00000000",
      "editor.lineHighlightBackground": `#${color("--surface")}`,
      "editorWidget.background": `#${color("--background")}`,
      "editorWidget.border": `#${color("--line")}`,
      ...Object.fromEntries(
        brackets.map((name) => [name, `#${color("--code-token-punctuation")}`])
      ),
      focusBorder: `#${color("--http")}`,
    },
  });
  probe.remove();
  monaco.editor.setTheme("site");
}

/**
 * Creates the editor in `element`. `onRun` is called for Ctrl+Enter, or Command+Enter.
 */
export async function createEditor(element, { code, onRun, onChange }) {
  await document.fonts.load("14px 'JetBrains Mono Variable'").catch(() => {});
  applyTheme();
  isDark.addEventListener("change", applyTheme);

  const model = monaco.editor.createModel(code, "typescript", monaco.Uri.parse("file:///repl.ts"));
  const editor = monaco.editor.create(element, {
    model,
    ariaLabel: "Code",
    automaticLayout: true,
    fixedOverflowWidgets: true,
    folding: false,
    fontFamily: "'JetBrains Mono Variable', monospace",
    fontLigatures: false,
    fontSize: 14,
    lineHeight: 23,
    lineNumbersMinChars: 3,
    minimap: { enabled: false },
    overviewRulerLanes: 0,
    padding: { top: 16, bottom: 16 },
    renderFinalNewline: "on",
    renderLineHighlight: "line",
    renderLineHighlightOnlyWhenFocus: true,
    scrollBeyondLastLine: false,
    stickyScroll: { enabled: false },
    tabSize: 2,
  });
  editor.addAction({
    id: "run",
    label: "Run",
    keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
    run: onRun,
  });

  const mark = (markers) => monaco.editor.setModelMarkers(model, "run", markers);
  model.onDidChangeContent(() => {
    mark([]);
    onChange(model.getValue());
  });

  return {
    /** Replaces the code. Undo brings back what was there. */
    setCode(next) {
      if (next === model.getValue()) return;
      model.pushStackElement();
      model.pushEditOperations([], [{ range: model.getFullModelRange(), text: next }], () => null);
      model.pushStackElement();
      editor.setScrollTop(0);
    },
    showError(line, message) {
      mark([
        {
          severity: monaco.MarkerSeverity.Error,
          message,
          startLineNumber: line,
          endLineNumber: line,
          startColumn: model.getLineFirstNonWhitespaceColumn(line),
          endColumn: model.getLineMaxColumn(line),
        },
      ]);
    },
    goToLine(line) {
      editor.revealLineInCenter(line);
      editor.setPosition({ lineNumber: line, column: 1 });
      editor.focus();
    },
    dispose() {
      isDark.removeEventListener("change", applyTheme);
      editor.dispose();
      model.dispose();
    },
  };
}

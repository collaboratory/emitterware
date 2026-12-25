const INLINE_WIDTH = 72;
const MAX_DEPTH = 4;

/** Formats logged values as Node does, closely enough to read. */
export const formatLog = (values) =>
  values.map((value) => (typeof value === "string" ? value : inspect(value))).join(" ");

export function inspect(value, depth = 0, seen = []) {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "function") return `[Function: ${value.name || "(anonymous)"}]`;
  if (value === null || typeof value !== "object") return String(value);
  if (value instanceof Error) return formatError(value);
  if (value instanceof Date) return value.toISOString();
  if (seen.includes(value)) return "[Circular]";

  const inner = (item) => inspect(item, depth + 1, [...seen, value]);
  const name = value.constructor?.name;
  if (Array.isArray(value)) return group("[", "]", value, inner, depth);
  if (value instanceof Uint8Array) {
    return `${name}(${value.length}) ${group("[", "]", [...value.slice(0, 16)], inner, depth)}`;
  }
  if (value instanceof Map) {
    const pair = ([key, item]) => `${inner(key)} => ${inner(item)}`;
    return `Map(${value.size}) ${group("{", "}", [...value], pair, depth)}`;
  }
  if (value instanceof Set) return `Set(${value.size}) ${group("{", "}", [...value], inner, depth)}`;

  const prefix = name && name !== "Object" ? `${name} ` : "";
  const field = ([key, item]) =>
    `${/^[\w$]+$/.test(key) ? key : JSON.stringify(key)}: ${inner(item)}`;
  return prefix + group("{", "}", Object.entries(value), field, depth);
}

function group(open, close, items, format, depth) {
  if (!items.length) return open + close;
  if (depth >= MAX_DEPTH) return `${open}…${close}`;
  const parts = items.map(format);
  const inline = `${open} ${parts.join(", ")} ${close}`;
  if (inline.length <= INLINE_WIDTH && !inline.includes("\n")) return inline;
  const indent = "  ".repeat(depth + 1);
  return `${open}\n${indent}${parts.join(`,\n${indent}`)}\n${"  ".repeat(depth)}${close}`;
}

/** Leaves out the stack, whose lines are in this site's own files. */
export function formatError(error) {
  const cause = error.cause instanceof Error ? ` (${error.cause.message})` : "";
  return `${error.name}: ${error.message}${cause}`;
}

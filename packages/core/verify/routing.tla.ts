/**
 * Checks Emitterware's on, off and emit: after any sequence of registrations and removals,
 * an event runs exactly the handlers registered for it, in priority and then insertion order.
 */
import Emitterware from "../src/emitterware.js";

type Pattern = "*" | "admin/*" | "admin/users";
type Priority = -1 | 0;
type Registration = { pattern: Pattern; priority: Priority; order: number };

const LIMIT = 3;
const EVENTS = ["admin/users", "admin/other", "home"] as const;

/** Written out by hand, so that the model doesn't share the matching rule it checks. */
const COVERS: Record<Pattern, readonly string[]> = {
  "*": ["admin/users", "admin/other", "home"],
  "admin/*": ["admin/users", "admin/other"],
  "admin/users": ["admin/users"],
};

const app = new Emitterware();
let registered: Registration[] = [];

/** One handler per pattern and priority, so that `off` has something to find. */
const createHandler = (key: string) => (ctx: any, next: any) => {
  ctx.ran.push(key);
  return next();
};
const handlers: Record<string, (ctx: any, next: any) => unknown> = {
  "*-1": createHandler("*-1"),
  "*0": createHandler("*0"),
  "admin/*-1": createHandler("admin/*-1"),
  "admin/*0": createHandler("admin/*0"),
  "admin/users-1": createHandler("admin/users-1"),
  "admin/users0": createHandler("admin/users0"),
};

export const on = (pattern: Pattern, priority: Priority) => {
  if (registered.length === LIMIT) return;
  if (registered.some((r) => r.pattern === pattern && r.priority === priority)) return;
  registered = [...registered, { pattern, priority, order: registered.length }];
  app.on(pattern, handlers[pattern + priority], priority);
};

export const off = (pattern: Pattern, priority: Priority) => {
  if (!registered.some((r) => r.pattern === pattern && r.priority === priority)) return;
  registered = registered
    .filter((r) => r.pattern !== pattern || r.priority !== priority)
    .map((r, order) => ({ ...r, order }));
  app.off(pattern, handlers[pattern + priority]);
};

const run = (event: string): Registration[] => {
  const ctx = { ran: [] as string[] };
  app.emit(event, ctx);
  return ctx.ran.map((key) => registered.find((r) => r.pattern + r.priority === key)!);
};

const precedes = (a: Registration, b: Registration) =>
  a.priority < b.priority || (a.priority === b.priority && a.order < b.order);

export const runsWhatIsRegisteredInOrder = (): boolean =>
  EVENTS.every((event) => {
    const ran = run(event);
    const expected = registered.filter((r) => COVERS[r.pattern].includes(event));
    return (
      ran.length === expected.length &&
      expected.every((r) => ran.includes(r)) &&
      ran.every((r, i) => i === 0 || precedes(ran[i - 1], r))
    );
  });

export const countsEveryHandler = (): boolean => app.size() === registered.length;

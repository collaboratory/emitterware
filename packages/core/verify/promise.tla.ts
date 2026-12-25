/**
 * Checks Emitterware.promise when emissions, timeouts and a failing filter race. Timers are
 * stood in for, so that one can fire between any two other steps.
 */
import Emitterware from "../src/emitterware.js";

type Waiter = "any" | "wanted" | "faulty";
type Status = "idle" | "waiting" | "resolved" | "timed out" | "failed";

const app = new Emitterware();
let status: Record<Waiter, Status> = { any: "idle", wanted: "idle", faulty: "idle" };
let settlements: Record<Waiter, number> = { any: 0, wanted: 0, faulty: 0 };
let timers: Record<Waiter, (() => void) | null> = { any: null, wanted: null, faulty: null };
let starting: Waiter = "any";
let handled = 0;
let emitted = 0;

globalThis.setTimeout = ((fire: () => void) => {
  timers[starting] = fire;
  return starting;
}) as any;
globalThis.clearTimeout = ((waiter: Waiter) => {
  timers[waiter] = null;
}) as any;

app.on("event", () => {
  handled += 1;
});

const filters: Record<Waiter, any> = {
  any: false,
  wanted: (ctx: { wanted: boolean }) => ctx.wanted,
  faulty: () => {
    throw new Error("bad filter");
  },
};

const settle = (waiter: Waiter, next: Status) => {
  status[waiter] = next;
  settlements[waiter] += 1;
};

export const wait = async (waiter: Waiter) => {
  if (status[waiter] !== "idle") return;
  status[waiter] = "waiting";
  starting = waiter;
  app.promise("event", filters[waiter], 1).then(
    () => settle(waiter, "resolved"),
    (err: Error) => settle(waiter, err.message === "bad filter" ? "failed" : "timed out")
  );
};

export const emit = async (wanted: boolean) => {
  if (emitted === 2) return;
  emitted += 1;
  await app.emit("event", { wanted });
};

export const timeOut = async (waiter: Waiter) => {
  const fire = timers[waiter];
  if (fire === null) return;
  timers[waiter] = null;
  fire();
};

const WAITERS = ["any", "wanted", "faulty"] as const;

export const settlesOnce = (): boolean =>
  WAITERS.every(
    (waiter) =>
      settlements[waiter] === (status[waiter] === "idle" || status[waiter] === "waiting" ? 0 : 1)
  );

export const listensOnlyWhileWaiting = (): boolean =>
  app.size() === 1 + WAITERS.filter((waiter) => status[waiter] === "waiting").length;

export const cleansUpItsTimer = (): boolean =>
  WAITERS.every((waiter) => (timers[waiter] !== null) === (status[waiter] === "waiting"));

export const onlyObserves = (): boolean => handled === emitted;

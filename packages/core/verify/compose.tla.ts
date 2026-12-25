/**
 * Checks Middleware.compose on every chain of up to three handlers of the kinds below,
 * against a definition of what each kind does to the rest of the chain.
 */
import Middleware from "../src/middleware.js";

type Kind = "returns" | "awaits" | "passes" | "throws" | "twice" | "recovers";
type Outcome = { ran: number; value: string; failed: boolean };

let chain: Kind[] = [];
let outcome: Outcome | null = null;

const behaviours: Record<Kind, (ctx: any, next: any, at: number) => unknown> = {
  returns: (_ctx, _next, at) => "value " + at,
  awaits: async (_ctx, next) => {
    await next();
  },
  passes: (_ctx, next) => next(),
  throws: () => {
    throw new Error("failed");
  },
  twice: async (_ctx, next) => {
    await next();
    await next();
  },
  recovers: async (_ctx, next) => {
    try {
      await next();
    } catch {}
  },
};

export const add = (kind: Kind) => {
  if (outcome === null && chain.length < 3) chain = [...chain, kind];
};

export const run = async () => {
  if (outcome !== null) return;
  let ran = 0;
  const stack = chain.map((kind, at) => (ctx: any, next: any) => {
    ran += 1;
    return behaviours[kind](ctx, next, at);
  });
  try {
    const value = (await Middleware.compose(stack)({}, undefined)) as string | undefined;
    outcome = { ran, value: value ?? "none", failed: false };
  } catch {
    outcome = { ran, value: "none", failed: true };
  }
};

const expected = (at: number): Outcome => {
  if (at === chain.length) return { ran: 0, value: "none", failed: false };
  const kind = chain[at];
  if (kind === "returns") return { ran: 1, value: "value " + at, failed: false };
  if (kind === "throws") return { ran: 1, value: "none", failed: true };
  const rest = expected(at + 1);
  const ran = rest.ran + 1;
  if (kind === "twice") return { ran, value: "none", failed: true };
  if (kind === "recovers") return { ran, value: rest.value, failed: false };
  return { ran, value: rest.value, failed: rest.failed };
};

export const behavesAsDefined = (): boolean => {
  if (outcome === null) return true;
  const { ran, value, failed } = expected(0);
  return outcome.ran === ran && outcome.value === value && outcome.failed === failed;
};

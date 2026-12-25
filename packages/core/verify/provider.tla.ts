/**
 * Checks Provider.handle for every combination of handler, error handler, transport and
 * kind of request: a request is answered exactly once if it can be, and nothing escapes.
 */
import { createContext } from "../src/context.js";
import Provider from "../src/provider.js";

type HandlerKind =
  | "missing"
  | "returns"
  | "sets"
  | "responds"
  | "responds and returns"
  | "responds and throws"
  | "returns nothing"
  | "unsendable"
  | "throws";
type ErrorKind = "logs" | "answers" | "unsendable" | "throws";

let finished = false;
let escaped = false;
let answers: number[] = [];
let expected: number[] = [];
let reports = 0;
let failed = false;

(globalThis as any).console = { error: () => {} };

const handlers: Record<Exclude<HandlerKind, "missing">, (ctx: any) => unknown> = {
  returns: () => "body",
  sets: (ctx) => {
    ctx.response = { status: 201 };
  },
  responds: async (ctx) => {
    await ctx.respond({ status: 202 });
  },
  "responds and returns": async (ctx) => {
    await ctx.respond({ status: 202 });
    return "ignored";
  },
  "responds and throws": async (ctx) => {
    await ctx.respond({ status: 202 });
    throw new Error("failed");
  },
  "returns nothing": () => undefined,
  unsendable: () => ({ status: 299 }),
  throws: () => {
    throw new Error("failed");
  },
};

const errorHandlers: Record<ErrorKind, () => unknown> = {
  logs: () => undefined,
  answers: () => ({ status: 503 }),
  unsendable: () => ({ status: 299 }),
  throws: () => {
    throw new Error("failed again");
  },
};

const statusFor = (kind: HandlerKind, onError: ErrorKind, expectsResponse: boolean): number[] => {
  const failure = !expectsResponse ? [] : onError === "answers" ? [503] : [500];
  if (kind === "returns") return [200];
  if (kind === "sets") return [201];
  if (kind.startsWith("responds")) return [202];
  if (kind === "unsendable" || kind === "throws") return failure;
  return expectsResponse ? [404] : [];
};

export const handle = async (kind: HandlerKind, onError: ErrorKind, expectsResponse: boolean) => {
  if (finished) return;
  finished = true;
  expected = statusFor(kind, onError, expectsResponse);
  failed = kind === "unsendable" || kind.endsWith("throws");

  const provider = new Provider({
    id: "model",
    onError: () => {
      reports += 1;
      return errorHandlers[onError]();
    },
  } as any);
  if (kind !== "missing") provider.on("event", handlers[kind], 0);

  const ctx = createContext(
    { provider: "model", path: "event", expectsResponse },
    {
      send: ({ status }: { status: number }) => {
        if (status === 299) throw new Error("can't be encoded");
        answers = [...answers, status];
      },
    }
  );
  try {
    await provider.handle(ctx);
  } catch {
    escaped = true;
  }
};

export const neverRejects = (): boolean => !escaped;
export const answersAsDefined = (): boolean =>
  answers.length === expected.length && answers.every((status, i) => status === expected[i]);
export const reportsEveryFailureOnce = (): boolean => reports === (failed ? 1 : 0);

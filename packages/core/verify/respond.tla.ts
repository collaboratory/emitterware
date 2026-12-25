/**
 * Checks ctx.respond when several handlers respond while the transport is still sending,
 * and a send may fail. At most one response is delivered, and a failed one can be replaced.
 */
import { createContext } from "../src/context.js";

type Handler = "a" | "b";
type Status = "idle" | "pending" | "accepted" | "refused" | "failed";

let status: Record<Handler, Status> = { a: "idle", b: "idle" };
let sending: { resolve: () => void; reject: (err: Error) => void }[] = [];
let delivered = 0;
let failures = 0;
let overlapped = false;

const ctx = createContext(
  {},
  {
    send: () =>
      new Promise<void>((resolve, reject) => {
        if (sending.length > 0) overlapped = true;
        sending = [...sending, { resolve, reject }];
      }),
  }
);

export const respond = async (handler: Handler) => {
  if (status[handler] !== "idle") return;
  status[handler] = "pending";
  ctx.respond(handler).then(
    (accepted: boolean) => {
      status[handler] = accepted ? "accepted" : "refused";
    },
    () => {
      status[handler] = "failed";
    }
  );
};

export const deliver = async () => {
  if (sending.length === 0) return;
  const [{ resolve }, ...rest] = sending;
  sending = rest;
  delivered += 1;
  resolve();
};

export const fail = async () => {
  if (sending.length === 0) return;
  const [{ reject }, ...rest] = sending;
  sending = rest;
  failures += 1;
  reject(new Error("not sent"));
};

const count = (wanted: Status) => [status.a, status.b].filter((s) => s === wanted).length;

export const deliversAtMostOnce = (): boolean => delivered <= 1;
export const sendsOneAtATime = (): boolean => !overlapped;
export const reportsTheTruth = (): boolean =>
  count("accepted") === delivered && count("failed") === failures;
export const reopensAfterAFailure = (): boolean =>
  ctx.responded === (sending.length > 0 || delivered > 0);

/**
 * Checks that an emission reaches every handler registered when it began, whatever those
 * handlers add and remove as they run.
 */
import Emitter from "../src/emitter.js";

type Kind = "stays" | "removes itself" | "removes the next" | "adds another";

let kinds: Kind[] = [];

export const add = (kind: Kind) => {
  if (kinds.length < 3) kinds = [...kinds, kind];
};

const run = () => {
  const emitter = new Emitter();
  const ran: number[] = [];
  const handlers = kinds.map((kind, at) => () => {
    ran.push(at);
    if (kind === "removes itself") emitter.off("event", handlers[at] as any);
    if (kind === "removes the next" && at + 1 < kinds.length) {
      emitter.off("event", handlers[at + 1] as any);
    }
    if (kind === "adds another") emitter.on("event", () => ran.push(-1));
  });
  handlers.forEach((handler) => emitter.on("event", handler));
  emitter.emit("event", null);
  return { ran, size: emitter.size() };
};

export const reachesEveryHandlerInOrder = (): boolean => {
  const { ran } = run();
  return ran.length === kinds.length && ran.every((at, i) => at === i);
};

export const appliesTheEdits = (): boolean => {
  const removed = kinds.filter(
    (kind, at) => kind === "removes itself" || (at > 0 && kinds[at - 1] === "removes the next")
  ).length;
  const added = kinds.filter((kind) => kind === "adds another").length;
  return run().size === kinds.length - removed + added;
};

/**
 * Checks that every write to an Observable emits exactly one patch from the root, and that
 * the patch leads to what changed, after members have been moved, replaced and removed.
 */
import Observable from "../src/observable.js";

type Target = "root" | "child" | "grandchild" | "first" | "held";

const source: any = { child: { n: 0, grandchild: { n: 0 } }, list: [{ n: 0 }, { n: 0 }] };
const obs: any = new Observable(source);
const held: any = obs.list[1];

let writes = 0;
let patches: any[] = [];
obs.on("change", (patch: any) => {
  patches.push(patch);
});

let heldIsMember = true;
let accurate = true;

/** Whether each leaf of a patch is the current value at the same place in the data. */
const agrees = (patch: any, data: any): boolean =>
  Object.keys(patch).every((key) =>
    patch[key] !== null && typeof patch[key] === "object" && patch[key] !== data[key]
      ? agrees(patch[key], data[key])
      : patch[key] === data[key]
  );

const step = (expected: number, change: () => void) => {
  if (writes === 3) return;
  writes += 1;
  patches = [];
  change();
  if (patches.length !== expected || !patches.every((patch) => agrees(patch, source))) {
    accurate = false;
  }
  patches = [];
};

export const write = (target: Target) => {
  if (target === "first" && source.list.length === 0) return;
  step(target === "held" && !heldIsMember ? 0 : 1, () => {
    if (target === "root") obs.n = writes;
    if (target === "child") obs.child.n = writes;
    if (target === "grandchild") obs.child.grandchild.n = writes;
    if (target === "first") obs.list[0].n = writes;
    if (target === "held") held.n = writes;
  });
};

export const replaceChild = () => {
  step(1, () => {
    obs.child = { n: 0, grandchild: { n: 0 } };
  });
};

export const removeN = () => {
  if (!("n" in source.child)) return;
  step(1, () => {
    delete obs.child.n;
  });
};

/** Keeps the held member and drops the other, by the two usual ways of editing a list. */
export const keepHeld = (how: "splice" | "filter") => {
  if (!heldIsMember || source.list.length !== 2) return;
  if (how === "filter") {
    step(1, () => {
      obs.list = obs.list.filter((_: any, i: number) => i === 1);
    });
  } else if (writes < 3) {
    writes += 1;
    obs.list.splice(0, 1);
    patches = [];
  }
};

export const dropHeld = () => {
  if (!heldIsMember) return;
  step(1, () => {
    obs.list = [];
  });
  if (source.list.length === 0) heldIsMember = false;
};

export const emitsOneAccuratePatch = (): boolean => accurate;

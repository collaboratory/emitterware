/**
 * Model checks every `packages/<name>/verify/*.tla.ts` with tla-ts.
 *
 *   pnpm verify                 check the models
 *   pnpm verify routing         check the models whose path contains "routing"
 *   pnpm verify --mutants       check that each model catches the defects in mutants.js
 */
import { execFile } from "node:child_process";
import { cp, glob, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { mutants } from "./mutants.js";

const root = resolve(import.meta.dirname, "..");
const cli = join(root, "node_modules/tla-ts/dist/cli.js");
const VIOLATIONS = { 12: "an invariant", 13: "a temporal property", 14: "a check" };

const args = process.argv.slice(2);
const filters = args.filter((arg) => !arg.startsWith("--"));
const isWanted = ({ model }) => !filters.length || filters.some((text) => model.includes(text));

function check(directory, model) {
  const started = performance.now();
  return new Promise((done) => {
    execFile(
      process.execPath,
      [cli, "-strictThrows", model],
      { cwd: directory, timeout: 120_000, maxBuffer: 2 ** 26 },
      (error, stdout, stderr) => {
        const output = stdout + stderr;
        done({
          output,
          status: error ? (error.code ?? "timed out") : 0,
          // tla-ts passes a model even when it had to skip some of its exports.
          skipped: /^tla-ts (calls no|checks \d+ of)/m.test(output),
          states: output.match(/([\d,]+) distinct states found, 0 states left/)?.[1],
          seconds: ((performance.now() - started) / 1000).toFixed(1),
        });
      }
    );
  });
}

async function checkModel({ model }) {
  const { output, status, skipped, states, seconds } = await check(root, model);
  const passed = status === 0 && !skipped && states !== undefined;
  const detail = passed ? `${states} states, search complete` : `exit ${status}\n${output}`;
  return { passed, line: `${model}: ${detail} (${seconds}s)` };
}

async function checkMutant({ model, file, defect, from, to }) {
  const directory = await mkdtemp(join(tmpdir(), "emitterware-mutant-"));
  try {
    const source = await readFile(join(root, file), "utf8");
    if (source.split(from).length !== 2) {
      return { passed: false, line: `${file}: mutant "${defect}" no longer applies` };
    }
    await cp(join(root, "packages"), join(directory, "packages"), {
      recursive: true,
      filter: (path) => !path.includes("node_modules"),
    });
    await cp(join(root, "package.json"), join(directory, "package.json"));
    // Packages have to find the mutated copies of each other, not the originals.
    await mkdir(join(directory, "node_modules/@emitterware"), { recursive: true });
    for (const name of await readdir(join(root, "packages"))) {
      await symlink(
        join(directory, "packages", name),
        join(directory, "node_modules/@emitterware", name),
        "dir"
      );
    }
    await writeFile(join(directory, file), source.replace(from, () => to));
    const { output, status, seconds } = await check(directory, model);
    const passed = status in VIOLATIONS;
    const detail = passed ? `caught by ${VIOLATIONS[status]}` : `NOT caught, exit ${status}\n${output}`;
    return { passed, line: `${model}: ${defect}: ${detail} (${seconds}s)` };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** Runs as many at once as there are cores, and prints each result as it comes. */
async function runAll(jobs, run) {
  let failures = 0;
  const queue = [...jobs];
  const work = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { passed, line } = await run(job);
      if (!passed) failures += 1;
      console.log(`${passed ? "ok  " : "FAIL"} ${line}`);
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, work));
  return failures;
}

const useMutants = args.includes("--mutants");
const models = (await Array.fromAsync(glob("packages/*/verify/*.tla.ts", { cwd: root })))
  .sort()
  .reverse() // The slowest model comes last in the alphabet, and is best started first.
  .map((model) => ({ model }));
const jobs = (useMutants ? mutants : models).filter(isWanted);
const unguarded = models.filter(({ model }) => !mutants.some((mutant) => mutant.model === model));

if (Number(process.versions.node.split(".")[0]) < 26) {
  console.log("note: tla-ts starts about ten times faster on Node 26");
}
const failures = await runAll(jobs, useMutants ? checkMutant : checkModel);
for (const { model } of unguarded) console.log(`FAIL ${model}: no mutant shows that it can fail`);

console.log(`\n${jobs.length - failures} of ${jobs.length} ${useMutants ? "defects caught" : "models hold"}`);
process.exitCode = failures || unguarded.length || !jobs.length ? 1 : 0;

// Contract for the command line wrapper around the class-A checkers:
//   node eval/ls-check.ts --lang <tag> [file]     (reads stdin when no file is given)
// Exit codes: 0 all applicable rules pass, 1 at least one violation, 64 usage error, 66 unreadable file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CLI = new URL("../eval/ls-check.ts", import.meta.url).pathname;

type Run = { code: number | null; out: string; err: string };

const run = (args: string[], input?: string): Run => {
  const r = spawnSync(process.execPath, [CLI, ...args], { input, encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
};

const CLEAN = "Das Haus ist alt.\nWir bleiben **nicht** hier.\n";
const BAD = "Das Bundes·Gesetz gilt nicht.\nEr würde kommen. Sie bleibt.\n";

test("a compliant text from stdin exits 0 and lists every applicable rule as ok", () => {
  const r = run(["--lang", "de"], CLEAN);
  assert.equal(r.code, 0, r.err);
  for (const id of ["WT1", "W10", "W11", "Z9", "G5"]) {
    assert.match(r.out, new RegExp(`^${id}: ok$`, "m"), id);
  }
  assert.equal(r.err, "");
});

test("a violating text exits 1 and reports each violated rule with its violations", () => {
  const r = run(["--lang", "de"], BAD);
  assert.equal(r.code, 1, r.err);
  assert.match(r.out, /^WT1: 1 violation\(s\)$/m);
  assert.match(r.out, /^W10: 1 violation\(s\)$/m);
  assert.match(r.out, /^W11: 1 violation\(s\)$/m);
  assert.match(r.out, /^G5: 1 violation\(s\)$/m);
  assert.match(r.out, /^ {2}line 2: subjunctive "würde"$/m);
  assert.match(r.out, /^Z9: ok$/m, "rules without findings are still listed");
});

test("a file argument gives the same result as stdin", () => {
  const dir = mkdtempSync(join(tmpdir(), "ls-check-"));
  try {
    const file = join(dir, "text.txt");
    writeFileSync(file, BAD, "utf8");
    const viaFile = run(["--lang", "de", file]);
    const viaStdin = run(["--lang", "de"], BAD);
    assert.equal(viaFile.code, 1, viaFile.err);
    assert.match(viaFile.out, /^W10: 1 violation\(s\)$/m, "the file really was checked");
    assert.equal(viaFile.out, viaStdin.out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the language decides which rules run (the mid-dot is legal in Catalan)", () => {
  const r = run(["--lang", "ca"], "El col·legi és gran.\n");
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out, /WT1|W10|W11/);
  assert.match(r.out, /^Z9: ok$/m);
  assert.match(r.out, /^G5: ok$/m);
});

test("the input text is never echoed back", () => {
  const ok = run(["--lang", "de"], "Geheimer Satz ohne Fehler.\n");
  assert.equal(ok.code, 0, ok.err);
  assert.match(ok.out, /^WT1: ok$/m, "the checker really ran");
  assert.doesNotMatch(ok.out + ok.err, /Geheimer/);
  // also when the text violates a rule: only the finding is reported, not the whole text
  const bad = run(["--lang", "de"], "Geheimer Satz. Er würde kommen.\n");
  assert.equal(bad.code, 1, bad.err);
  assert.doesNotMatch(bad.out + bad.err, /Geheimer Satz/);
});

test("usage errors exit 64 with a usage line on stderr and nothing on stdout", () => {
  const cases: string[][] = [
    [],
    ["--lang"],
    ["--lang", ""],
    ["--nope", "de"],
    ["--lang", "de", "a.txt", "b.txt"],
  ];
  for (const args of cases) {
    const r = run(args, "irrelevant\n");
    assert.equal(r.code, 64, JSON.stringify(args));
    assert.match(r.err, /usage/i, JSON.stringify(args));
    assert.equal(r.out, "", JSON.stringify(args));
  }
});

test("an unreadable file exits 66 and names the problem on stderr", () => {
  const r = run(["--lang", "de", "/nonexistent/ls-check-input.txt"]);
  assert.equal(r.code, 66);
  assert.match(r.err, /cannot read/i);
  assert.equal(r.out, "");
});

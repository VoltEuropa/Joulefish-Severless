// CLI wrapper for the class-A Leichte-Sprache checkers (eval/ls-rules.ts).
// Usage: node eval/ls-check.ts --lang <tag> [file]   (reads stdin when no file is given)
// Exit codes: 0 all applicable rules pass, 1 at least one violation,
//             64 usage error, 66 file cannot be read.
import { readFileSync } from "node:fs";
import { checkAll } from "./ls-rules.ts";

type Parsed = { lang: string; file?: string };

const USAGE = "usage: ls-check --lang <tag> [file]   # reads stdin when no file is given";

const fail: (message: string, code: number) => never = (message, code) => {
  process.stderr.write(`${message}\n`);
  process.exit(code);
};

// Returns undefined on any usage error: unknown flag, missing/empty --lang
// value, or more than one positional argument.
const parseArgs = (argv: string[]): Parsed | undefined => {
  let lang: string | undefined;
  let file: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === undefined) return undefined;
    if (arg === "--lang") {
      const value = argv[i + 1];
      if (value === undefined || value === "") return undefined;
      lang = value;
      i += 1;
    } else if (arg.startsWith("-")) {
      return undefined; // any other flag is a usage error
    } else if (file === undefined) {
      file = arg; // at most one positional argument
    } else {
      return undefined;
    }
  }
  if (lang === undefined) return undefined;
  return file === undefined ? { lang } : { lang, file };
};

const readInput = (file: string | undefined): string => {
  if (file === undefined) return readFileSync(0, "utf8");
  try {
    return readFileSync(file, "utf8");
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    return fail(`cannot read ${file}: ${reason}`, 66);
  }
};

const parsed = parseArgs(process.argv.slice(2));
if (parsed === undefined) {
  fail(USAGE, 64);
}

const results = checkAll(readInput(parsed.file), { lang: parsed.lang });
const lines: string[] = [];
let clean = true;
for (const r of results) {
  if (r.pass) {
    lines.push(`${r.rule}: ok`);
    continue;
  }
  clean = false;
  lines.push(`${r.rule}: ${r.violations.length} violation(s)`);
  for (const v of r.violations) lines.push(`  ${v}`);
}
process.stdout.write(lines.length > 0 ? `${lines.join("\n")}\n` : "");
process.exitCode = clean ? 0 : 1;

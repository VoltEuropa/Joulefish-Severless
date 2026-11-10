// Class-A checkers for the Leichte Sprache rule catalogue
// (docs/specs/leichte-sprache-rules.md, rows WT1, W10, W11, Z9, G5).

export type RuleId = "WT1" | "W10" | "W11" | "Z9" | "G5";
export type RuleResult = {
  rule: RuleId;
  applicable: boolean;
  pass: boolean;
  violations: string[];
};
export type Rule = {
  source: string;
  langs: string[] | "*";
  detect: (text: string) => string[];
};

const IDS: RuleId[] = ["WT1", "W10", "W11", "Z9", "G5"];
// A hyphenated compound ("Nein-Stimmen") is one word: WT1/W5 split long words
// with a hyphen, which must not turn a compound part into a rule hit.
const WORD = /[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*/g;

const lineOf = (text: string, index: number): number =>
  text.slice(0, index).split("\n").length;

type Token = { word: string; start: number };
const tokens = (text: string): Token[] => {
  const out: Token[] = [];
  for (const m of text.matchAll(WORD)) {
    if (m.index !== undefined) out.push({ word: m[0], start: m.index });
  }
  return out;
};

// WT1: no Medio-Punkt (U+00B7); split long words with a hyphen instead.
const detectWT1 = (text: string): string[] => {
  const out: string[] = [];
  let line = 1;
  for (const ch of text) {
    if (ch === "\n") line++;
    else if (ch === "·") out.push(`line ${line}: Medio-Punkt "·" - use a hyphen`);
  }
  return out;
};

// W10: avoid the subjunctive; a capitalized hit counts only sentence-initial.
const SUBJUNCTIVES = new Set(["hätte", "könnte", "müsste", "sollte", "wäre", "würde"]);

const startsSentence = (text: string, start: number): boolean => {
  let i = start - 1;
  while (i >= 0 && " \t\r".includes(text.charAt(i))) i--;
  return i < 0 || ".!?:\n".includes(text.charAt(i));
};

const detectW10 = (text: string): string[] => {
  const out: string[] = [];
  for (const { word, start } of tokens(text)) {
    if (!SUBJUNCTIVES.has(word.toLowerCase())) continue;
    const first = word.charAt(0);
    if (first !== first.toLowerCase() && !startsSentence(text, start)) continue;
    out.push(`line ${lineOf(text, start)}: subjunctive "${word}"`);
  }
  return out;
};

// W11: negations must sit inside a Markdown bold span **...**.
const NEGATIONS = new Set(["nein", "nicht", "nichts", "nie", "kein", "keine", "keiner"]);

const detectW11 = (text: string): string[] => {
  const bold: Array<[number, number]> = [];
  for (const m of text.matchAll(/\*\*[^*]*\*\*/g)) {
    if (m.index !== undefined) bold.push([m.index, m.index + m[0].length]);
  }
  const out: string[] = [];
  for (const { word, start } of tokens(text)) {
    if (!NEGATIONS.has(word.toLowerCase())) continue;
    const inside = bold.some(([s, e]) => start >= s && start < e);
    if (!inside) out.push(`line ${lineOf(text, start)}: negation "${word}" is not in bold`);
  }
  return out;
};

// Z9: forbidden special characters; an ellipsis is one violation.
const Z9_CHARS = "„“”\"«»%&;()§";

const detectZ9 = (text: string): string[] => {
  const out: string[] = [];
  let line = 1;
  let i = 0;
  while (i < text.length) {
    const ch = text.charAt(i);
    if (ch === "\n") {
      line++;
    } else if (ch === "…") {
      out.push(`line ${line}: ellipsis`);
    } else if (ch === "." && text.charAt(i + 1) === ".") {
      while (text.charAt(i) === ".") i++;
      out.push(`line ${line}: ellipsis`);
      continue;
    } else if (Z9_CHARS.includes(ch)) {
      out.push(`line ${line}: forbidden character "${ch}"`);
    }
    i++;
  }
  return out;
};

// G5: one sentence per line.
const UPPERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ";

/** A "." at i ends a sentence unless it belongs to an ordinal (3.) or Dr./Prof. */
const realDot = (line: string, i: number): boolean => {
  const prev = line.charAt(i - 1);
  if (prev >= "0" && prev <= "9") return false;
  const head = line.slice(0, i).toLowerCase();
  return !head.endsWith("dr") && !head.endsWith("prof");
};

const detectG5 = (text: string): string[] => {
  const out: string[] = [];
  const lines = text.split("\n");
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n];
    if (line === undefined || line.trim() === "") continue;
    for (let i = 0; i < line.length; i++) {
      const ch = line.charAt(i);
      if (ch !== "." && ch !== "!" && ch !== "?") continue;
      if (ch === "." && !realDot(line, i)) continue;
      let j = i + 1;
      while (j < line.length && " \t\r".includes(line.charAt(j))) j++;
      if (j < line.length && UPPERS.includes(line.charAt(j))) {
        out.push(`line ${n + 1}: more than one sentence in this line`);
        break;
      }
    }
  }
  return out;
};

export const RULES: Record<RuleId, Rule> = {
  WT1: { source: "NLS Regelwerk W5 S.14; WT S.1-3", langs: ["de"], detect: detectWT1 },
  W10: { source: "NLS Regelwerk W10 S.17", langs: ["de"], detect: detectW10 },
  W11: { source: "NLS Regelwerk W11 S.18-19", langs: ["de"], detect: detectW11 },
  Z9: { source: "NLS Regelwerk Z9 S.28", langs: "*", detect: detectZ9 },
  G5: { source: "NLS Regelwerk G5 S.52", langs: "*", detect: detectG5 },
};

export function checkRule(id: RuleId, text: string, opts: { lang: string }): RuleResult {
  // own keys only: RULES["constructor"] would resolve a prototype member
  const rule: Rule | undefined = Object.hasOwn(RULES, id) ? RULES[id] : undefined;
  if (rule === undefined) throw new Error(`unknown rule: ${id}`);
  const o: { lang?: string } | undefined | null = opts;
  if (o === undefined || o === null || typeof o.lang !== "string" || o.lang === "") {
    throw new TypeError("checkRule requires opts.lang to be a non-empty language tag");
  }
  const dash = o.lang.indexOf("-");
  const primary = (dash === -1 ? o.lang : o.lang.slice(0, dash)).toLowerCase();
  const applicable = rule.langs === "*" || rule.langs.includes(primary);
  if (!applicable) return { rule: id, applicable: false, pass: true, violations: [] };
  const violations = rule.detect(text);
  return { rule: id, applicable: true, pass: violations.length === 0, violations };
}

export function checkAll(text: string, opts: { lang: string }): RuleResult[] {
  return IDS.map((id) => checkRule(id, text, opts)).filter((r) => r.applicable);
}

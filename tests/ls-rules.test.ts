// Contract for the class-A checkers of the Leichte Sprache rule catalogue
// (docs/specs/leichte-sprache-rules.md). Every rule ships a positive case
// (compliant text passes) and a negative case (violating text fails), so a
// checker that always passes or always fails is caught.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RULES, checkRule, checkAll, type RuleId } from "../eval/ls-rules.ts";

const DE = { lang: "de" };
const IDS = Object.keys(RULES) as RuleId[];

const expectPass = (id: RuleId, text: string, opts: { lang: string } = DE): void => {
  const r = checkRule(id, text, opts);
  assert.equal(r.applicable, true, `${id} should apply for ${opts.lang}`);
  assert.equal(
    r.pass,
    true,
    `${id} should pass for ${JSON.stringify(text)}, got ${JSON.stringify(r.violations)}`,
  );
  assert.deepEqual(r.violations, []);
};

/** `count` pins the exact number of violations when given. */
const expectFail = (
  id: RuleId,
  text: string,
  opts: { lang: string } = DE,
  count?: number,
): void => {
  const r = checkRule(id, text, opts);
  assert.equal(r.applicable, true, `${id} should apply for ${opts.lang}`);
  assert.equal(r.pass, false, `${id} should fail for ${JSON.stringify(text)}`);
  assert.ok(r.violations.length >= 1);
  if (count !== undefined) assert.equal(r.violations.length, count);
};

// ---------------------------------------------------------------- contract

test("RULES registers the five class-A rules with source and language scope", () => {
  assert.deepEqual(Object.keys(RULES).sort(), ["G5", "W10", "W11", "WT1", "Z9"]);
  for (const [id, rule] of Object.entries(RULES)) {
    assert.equal(typeof rule.source, "string", `${id}.source`);
    assert.ok(rule.source.length > 0, `${id}.source is not empty`);
    assert.ok(
      rule.langs === "*" || (Array.isArray(rule.langs) && rule.langs.length > 0),
      `${id}.langs`,
    );
  }
});

test("checkRule returns the documented result shape", () => {
  const r = checkRule("WT1", "Das ist gut.", DE);
  assert.equal(r.rule, "WT1");
  assert.equal(typeof r.applicable, "boolean");
  assert.equal(typeof r.pass, "boolean");
  assert.ok(Array.isArray(r.violations));
});

// The compiler rejects these calls (`@ts-expect-error` itself fails `tsc` if a
// line ever stops being an error); the runtime guards cover untyped callers.
test("checkRule rejects an unknown rule id", () => {
  // @ts-expect-error "NOPE" is not a RuleId
  assert.throws(() => checkRule("NOPE", "text", DE), /unknown rule/i);
});

test("checkRule treats prototype keys as unknown rules, not as rules", () => {
  for (const id of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
    // @ts-expect-error not a RuleId
    assert.throws(() => checkRule(id, "text", DE), /unknown rule/i, id);
  }
});

test("checkRule requires a language instead of guessing one", () => {
  // @ts-expect-error the options argument is required
  assert.throws(() => checkRule("WT1", "text"), TypeError);
  // @ts-expect-error `lang` is required
  assert.throws(() => checkRule("WT1", "text", {}), TypeError);
  assert.throws(() => checkRule("WT1", "text", { lang: "" }), TypeError);
});

test("the empty text complies with every rule", () => {
  for (const id of IDS) expectPass(id, "");
});

test("checkAll runs only the rules that apply to the language", () => {
  const de = checkAll("Das ist gut.", DE).map((r) => r.rule).sort();
  assert.deepEqual(de, ["G5", "W10", "W11", "WT1", "Z9"]);
  const ca = checkAll("Das ist gut.", { lang: "ca" }).map((r) => r.rule).sort();
  assert.deepEqual(ca, ["G5", "Z9"]);
});

// --------------------------------------------------------------------- WT1

test("WT1 passes a long word split with a hyphen", () => {
  expectPass("WT1", "Das Bundes-Gleichstellungs-Gesetz gilt.");
});

test("WT1 fails a word split with a mid-dot, one violation per mid-dot", () => {
  expectFail("WT1", "Das Bundes·Gleichstellungs·Gesetz gilt.", DE, 2);
});

test("WT1 does not apply to other languages (Catalan uses the mid-dot)", () => {
  for (const lang of ["ca", "en", "nl"]) {
    const r = checkRule("WT1", "col·legi", { lang });
    assert.equal(r.applicable, false, lang);
    assert.deepEqual(r.violations, [], lang);
  }
});

test("WT1 applies to regional German variants", () => {
  expectFail("WT1", "Nord·Deutschland", { lang: "de-AT" });
});

// --------------------------------------------------------------------- W10

test("W10 passes text without the listed subjunctive words", () => {
  expectPass("W10", "Morgen regnet es vielleicht.");
  expectPass("W10", "Wir sollen früh kommen.");
  expectPass("W10", "Das kann man machen.");
});

test("W10 flags each listed subjunctive word", () => {
  for (const w of ["hätte", "könnte", "müsste", "sollte", "wäre", "würde"]) {
    expectFail("W10", `Er ${w} kommen.`, DE, 1);
  }
});

test("W10 flags a sentence-initial subjunctive, also after a line break", () => {
  expectFail("W10", "Könnte es regnen?", DE, 1);
  expectFail("W10", "Das ist gut.\nHätte er Zeit?", DE, 1);
});

test("W10 counts every occurrence", () => {
  expectFail("W10", "Er könnte kommen. Sie würde gehen.", DE, 2);
});

test("W10 matches whole words only and spares the noun Würde", () => {
  expectPass("W10", "Die Wärme ist schön.");
  expectPass("W10", "Die Würde des Menschen ist wichtig.");
});

// --------------------------------------------------------------------- W11

test("W11 passes a negation word written in bold", () => {
  expectPass("W11", "Heute regnet es **nicht**.");
  expectPass("W11", "Es gibt **keine** Regeln.");
  expectPass("W11", "Das ist **gar nicht gut**.");
});

test("W11 passes text without negation and words that merely contain one", () => {
  expectPass("W11", "Heute scheint die Sonne.");
  expectPass("W11", "Nichtraucher bleiben draußen.");
  expectPass("W11", "Nichtsdestotrotz kommen wir.");
});

test("W11 fails a negation word that is not bold", () => {
  expectFail("W11", "Heute regnet es nicht.", DE, 1);
  expectFail("W11", "Er kommt nie.", DE, 1);
  expectFail("W11", "Es gibt kein Brot.", DE, 1);
  expectFail("W11", "Es geht nichts.", DE, 1);
});

test("W11 is case-insensitive and counts each unbolded occurrence", () => {
  expectFail("W11", "Nein, das geht.", DE, 1);
  expectFail("W11", "Es gibt keine Regeln und keiner kommt.", DE, 2);
  expectFail("W11", "**nicht** und nie", DE, 1);
});

test("W11 and W10 read a hyphenated compound as one word", () => {
  // Binde-Strich splitting (W5/WT1) must not turn a compound part into a hit.
  expectPass("W11", "Die Nein-Stimmen zählen. Nicht-Raucher bleiben draußen.");
  expectPass("W10", "Das Könnte-Wort steht hier.");
  // the same word standing alone is still a violation
  expectFail("W11", "Die Nein-Stimmen und nicht alle zählen.", DE, 1);
});

// ---------------------------------------------------------------------- Z9

test("Z9 passes plain text, colon, question mark, hyphen and bold markers", () => {
  expectPass("Z9", "Das Haus ist groß. Es kostet 5 Euro.");
  expectPass("Z9", "Wer kommt?\nDas Fest ist morgen: Kommt alle.");
  expectPass("Z9", "Das ist ein Bundes-Gesetz und **wichtig**.");
});

test("Z9 flags each forbidden special character", () => {
  const forbidden: Record<string, string> = {
    "low-9 quote": "„",
    "left double quote": "“",
    "right double quote": "”",
    "ascii double quote": '"',
    "left guillemet": "«",
    "right guillemet": "»",
    percent: "%",
    ampersand: "&",
    semicolon: ";",
    "left parenthesis": "(",
    "right parenthesis": ")",
    "section sign": "§",
  };
  for (const [name, ch] of Object.entries(forbidden)) {
    const r = checkRule("Z9", `Das ist ${ch} wichtig.`, DE);
    assert.equal(r.pass, false, name);
    assert.ok(r.violations.length >= 1, name);
  }
});

test("Z9 counts an ellipsis once, whether three dots or one character", () => {
  expectFail("Z9", "Warte...", DE, 1);
  expectFail("Z9", "Warte…", DE, 1);
});

test("Z9 counts both parentheses of a pair", () => {
  expectFail("Z9", "Das Haus (alt) ist schön.", DE, 2);
});

test("Z9 applies to non-German languages as well", () => {
  expectFail("Z9", "This costs 5 %.", { lang: "en" });
  expectPass("Z9", "This costs 5 euros.", { lang: "en" });
});

// ---------------------------------------------------------------------- G5

test("G5 passes one sentence per line, including times and blank lines", () => {
  expectPass(
    "G5",
    "Die Halle öffnet um 16.00 Uhr.\nDas Spiel ist ab 18.00 Uhr.\nEs geht bis 22.00 Uhr.",
  );
  expectPass("G5", "# Winter\n\nIm Winter fällt Schnee.\nUnd es ist kalt.");
  expectPass("G5", "Kommt ihr morgen?");
});

test("G5 does not mistake an ordinal date or a title abbreviation for a sentence end", () => {
  expectPass("G5", "Am 3. März 2012 ist die Wahl.");
  expectPass("G5", "Das ist Dr. Müller.");
});

test("G5 fails two sentences on one line", () => {
  expectFail("G5", "Die Halle öffnet um 16.00 Uhr. Das Spiel ist ab 18.00 Uhr.", DE, 1);
  expectFail("G5", "Wo ist es dunkel? Wie kommt man hin?", DE, 1);
  expectFail("G5", "Wow! Das ist gut.", DE, 1);
  expectFail("G5", "Es kostet 3,50 Euro. Das ist wenig.", DE, 1);
});

test("G5 counts each offending line once", () => {
  expectFail("G5", "Eins ist gut. Zwei ist besser.\nDrei ist da.\nVier ist hier. Fünf ist dort.", DE, 2);
});

test("G5 applies to other languages as well", () => {
  expectFail("G5", "It is raining. We stay home.", { lang: "en" });
  expectPass("G5", "It is raining.\nWe stay home.", { lang: "en" });
});

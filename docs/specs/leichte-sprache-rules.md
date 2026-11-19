# Regelkatalog Leichte Sprache (Entwurf, abgeleitet am 2026-11-09)

Status: ENTWURF zur Durchsicht. Eigene Paraphrasen, keine Textkopie. Die PDFs selbst
werden nicht ins Repo uebernommen (Lizenz nicht geklaert).

Herkunft: Netzwerk Leichte Sprache e.V., Seite "Regeln"
<https://www.netzwerk-leichte-sprache.de/ls/das-netzwerk-und-die-leichte-sprache/regeln>
(abgerufen 2026-11-09). Die Seite enthaelt die Regeln nicht selbst, sondern verlinkt die
drei PDFs unten (`/fileadmin/content/documents/regeln/<Dateiname>`). Sie nennt weder
Auflage noch Datum noch Lizenz- oder Nutzungsbedingungen (auch das Impressum nicht).
Verifiziert: das heruntergeladene `Regelwerk_NLS_web.pdf` ist byte-identisch zur lokal
gelesenen Kopie (6660959 Bytes, gleicher SHA-256). Die beiden anderen PDFs wurden nicht
erneut geladen; Dateinamen und Groessen (78 kB, 516 kB) passen zu den Seiten-Links.
Zusaetzlich nennt die Seite zur Pruefung: 2 oder mehr Menschen mit Lernschwierigkeiten
pruefen alle Texte (ergaenzt P1).

Quellen (gelesen):
- **NLS-Regelwerk**: "Die Regeln fuer Leichte Sprache", Netzwerk Leichte Sprache e.V.,
  Neuauflage 2022 (Datei `Regelwerk_NLS_web.pdf`, 72 S.; PDF-Erstellungsdatum 2025 ist
  nur der Export). Seitenzahlen unten = Seitenzahlen im Heft.
- **WT**: "Binde-Strich und Medio-Punkt", Netzwerk Leichte Sprache, 26./28.01.2022 (3 S.).
- **TG**: "Regeln fuer Treffen und Tagungen", Netzwerk Leichte Sprache, 2013 (27 S., vollstaendig
  gelesen). Kern = Organisation von Veranstaltungen (Barrierefreiheit, Einladung, Programm,
  Folien, rote Karten): fuer den Endpoint NICHT relevant. Nur das Kapitel "Sprechen in Leichter
  Sprache" (S.20-22) liefert 3 ergaenzende Textregeln (Zeilen TG1-TG3) und verweist auf die
  NLS-Regeln als massgebliche Textregeln (S.5, S.23).

NICHT in diesen Quellen: DIN SPEC 33429:2025-03, DIN 8581-1, DIN ISO 24495-1
(vom Handler zitiert). Fuer **Einfache Sprache** (Modus `plain`) gibt es aus den drei
PDFs keine Regeln. Der NLS-Text nennt keine Zahlenwerte fuer Satz- oder Wortlaenge.

## Testklassen
- **A** mechanisch: Zeichen-/Regex-Pruefung, harte Assertion (Pass-Quote ueber N Laeufe).
- **B** heuristisch: Wortlisten/NLP/Kennzahl mit Schwellwert. Schwellwerte sind
  Projektparameter und nicht aus den Quellen abgeleitet.
- **C** Urteil: nur per Rubrik-Judge plus menschliche Stichprobe.
- **E** Entscheidung noetig: Quelle verweist auf die Pruefer-Gruppe, Produkt muss festlegen.

Geltung: **EP** = Endpoint-Ausgabe (`simplifiedText`), **UI** = Plugin-Darstellung,
**PR** = Prozess/Anspruch, **--** = ausserhalb (Papier, Bilder).

| ID | Quelle | Regel (Paraphrase) | Kl. | Geltung | Pruefidee |
|----|--------|--------------------|-----|---------|-----------|
| WT1 | WT S.1-3; W5 S.14 | Lange Woerter mit Binde-Strich trennen, nicht mit Medio-Punkt | A | EP | Ausgabe enthaelt kein U+00B7 |
| W1 | S.12 | Einfache Woerter | C | EP | Judge |
| W2 | S.12 | Woerter, die genau beschreiben | C | EP | Judge |
| W3 | S.13 | Bekannte Woerter, keine Fach-/Fremdwoerter; schwere Woerter erklaeren | C | EP | Judge; Fremdwortliste als B-Signal |
| W4 | S.14 | Gleiche Dinge immer gleich benennen | C | EP | Judge |
| W5 | S.14 | Kurze Woerter; sonst mit Binde-Strich trennen | B | EP | Token laenger als N Zeichen ohne "-" (N Projektparameter) |
| W6 | S.15 | Keine Abkuerzungen (bekannte wie WC, LKW, Dr., ICE nach Pruefung ok) | B | EP | Regex "z. B.", "d. h.", "usw.", "bzw." mit Allowlist |
| W7 | S.16 | Verben statt Hauptwort-Stil | C | EP | Judge |
| W8 | S.16 | Aktiv statt Passiv | B | EP | NLP: werden + Partizip II |
| W9 | S.17 | Genitiv vermeiden (Signal "des"), "von dem"/"vom" | B | EP | Wortliste des/eines (hohe Praezision, geringer Recall) |
| W10 | S.17 | Konjunktiv vermeiden: haette, koennte, muesste, sollte, waere, wuerde | A | EP | Wortliste aus der Quelle |
| W11 | S.18-19 | Positiv formulieren; wenn Verneinung noetig: nein, nicht, nichts, nie, kein/keine/keiner, dann **fett** | A | EP | Jedes dieser Woerter steht in `**...**` |
| W12 | S.20 | Keine Redewendungen/Bildsprache | C | EP | Judge |
| Z1 | S.22 | Arabische statt roemische Zahlen | A | EP | Regex isolierte roemische Zahlen |
| Z2 | S.22 | Alte Jahreszahlen vermeiden/einordnen (ausser wichtig) | C | EP | Judge |
| Z3 | S.23 | Hohe Zahlen und Prozent vermeiden, Vergleiche nutzen | E | EP | KONFLIKT mit T5/Sinntreue bei Antraegen (Betraege, Quoren) |
| Z4 | S.24 | Ziffern meist leichter als Zahlwoerter | B | EP | Zahlwort-Liste eins..zwoelf |
| Z5 | S.25 | Datumsformat: Pruefer fragen | E | EP | Format festlegen, dann A |
| Z6 | S.26 | Uhrzeitformat: Pruefer fragen | E | EP | Format festlegen, dann A |
| Z7 | S.27 | Zeitangaben: Pruefer fragen | E | EP | offen |
| Z8 | S.27 | Telefonnummern mit Leerzeichen | A | EP | Regex Telefonmuster |
| Z9 | S.28 | Sonderzeichen vermeiden (Anfuehrungszeichen, %, ..., ;, &, Klammern, Paragraf-Zeichen); sonst erklaeren | A | EP | Zeichen-Verbotsliste, 0 Treffer |
| S1 | S.30 | Kurze Saetze, eine Aussage pro Satz | B | EP | Woerter/Satz; Schwellwert Projektparameter (Prompt nutzt 8-12, NICHT aus NLS) |
| S2 | S.31 | Einfacher Satzbau: erst wer, dann was | C | EP | Judge |
| S3 | S.32-33 | Verkuerzte Saetze erlaubt, Satzanfang mit Und/Oder/Aber ok | A | EP | NEGATIV-Test: darf nicht als Fehler zaehlen |
| S4 | S.34-40 | Lange Saetze trennen, Nebensaetze vermeiden (Komma; damit, obwohl, weil, dass, ob, wenn, falls, als, waehrend, bevor, nachdem, sobald, solange, so dass) | B | EP | Konjunktionsliste + Kommadichte |
| T1 | S.42 | Leser persoenlich mit "Sie" ansprechen | B | EP | kein "du" ausser Eingabe duzt |
| T2 | S.43-44 | Geschlechtergerechte Sprache; Form festlegen und im Text erklaeren | E | EP | Produkt legt Form fest (Sternchen/Doppelpunkt/eine Form + Hinweis) |
| T3 | S.45 | Keine Fragen im Text; Fragen als Ueberschrift ok | B | EP | Zeilen mit "?" nur als Ueberschrift (Konvention noetig) |
| T4 | S.45 | Zusammengehoeriges zusammen, keine Quer-Verweise | B | EP | Regex "siehe", "oben", "unten", "s. o." |
| T5 | S.46 | Text darf veraendert werden, aber Inhalt und Sinn muessen stimmen | C+B | EP | Zahlen, Namen, Verneinungen der Eingabe erhalten (B); Judge fuer Sinn (C) |
| TG1 | TG S.21 | Keine Ironie, kein Sarkasmus: immer das sagen, was man meint (ergaenzt W12) | C | EP | Judge; Eingabetext mit Ironie als Testfall |
| TG2 | TG S.21 | So konkret wie moeglich, nicht abstrakt; Beispiele verwenden (ergaenzt W2, T5) | C | EP | Judge |
| TG3 | TG S.20 | Erklaerungen schwerer Woerter kurz halten (ergaenzt W3) | B | EP | Laenge des Erklaer-Satzes; sonst Judge |
| G5 | S.52 | Jeder Satz in eine neue Zeile | A | EP/UI | max. ein Satzende pro Zeile; UI darf Zeilen nicht zusammenziehen (Markdown) |
| G9 | S.54 | Viele Absaetze und Ueberschriften | B | EP | Ueberschrift-/Leerzeilendichte |
| G11 | S.56 | Hervorheben mit fett/Aufzaehlung, nicht GROSSBUCHSTABEN/kursiv | B | EP/UI | Regex Versalien-Woerter, `*...*` |
| G1-G4 | S.48-51 | Einfache Schrift, Groesse >= 14, Zeilenabstand 1,5, linksbuendig | A | UI | statische Pruefung der Plugin-View/CSS |
| G6-G8, G10, G12-G17 | S.52-62 | Papier, Bilder, Seitenumbruch, Adressen | -- | -- | ausserhalb |
| P1 | S.64; Webseite "Regeln" | Text immer von Pruefern (Menschen mit Lernschwierigkeiten) pruefen lassen; laut Webseite mindestens 2 Pruefer | PR | PR | Anspruch: UI/`styleApplied` darf Konformitaet nicht zusichern |

## Sprachgeltung (Uebertragbarkeit auf andere Sprachen)
Alle Quellen sind deutsch und beschreiben deutsche Leichte Sprache. Der Handler und das
Plugin bedienen mehr Sprachen (Plugin-Texte: ca, de, en, es, fr, nl, sv; Handler erkennt nur
de/en/nl, sonst "Other languages").

- **Sprachunabhaengig (Prinzip uebertragbar, Pruefung muss aber je Sprache implementiert werden):**
  W1-W4, W6, W7, W8 (Aktiv), W11 (Prinzip), W12, TG1-TG3, Z1-Z4, Z9, S1-S3, T1 (Prinzip),
  T3-T5, G5, G9, G11, P1.
- **Deutsch-spezifisch (nicht uebertragbar, nur fuer `de` testen):**
  WT1/W5 (Komposita-Trennung mit Binde-Strich), W9 (Genitiv), W10 (Konjunktiv-Wortliste),
  S4 (Konjunktionsliste), W11 (Wortliste fett: nein, nicht, nichts, nie, kein...),
  T1 (Sie-Anrede), T2 (Gender-Formen), Z5-Z8 (Datum, Uhrzeit, Telefon: de-Formate).
- **Offen / ohne Quelle:** Fuer `en`, `nl` und die uebrigen Sprachen liegt keine Spezifikation
  in den drei PDFs. TG S.23-24 verweist auf Inclusion Europe, "Information fuer alle"
  (europaeische, mehrsprachige Regeln). Das ist ein Kandidat, ich habe sie NICHT gelesen
  (needs-verification; URL stammt von 2013).

## Checker (Klasse A, umgesetzt)
`eval/ls-rules.ts` prueft WT1, W10, W11, Z9 und G5 auf einem Text. Strenges TypeScript
(`tsconfig.eval.json`: strict, noUncheckedIndexedAccess, erasableSyntaxOnly), Node 24 fuehrt es ohne
Build aus:

    npm test
    npm run lint:eval

Einen Text pruefen (Datei oder stdin; `--lang` ist Pflicht):

    node eval/ls-check.ts --lang de text.txt
    node eval/ls-check.ts --lang de < text.txt

Ausgabe: je anwendbarer Regel `RULE: ok` oder `RULE: N violation(s)` mit eingerueckten Funden, der Text selbst wird
nie ausgegeben. Exit-Codes: 0 alles ok, 1 mindestens ein Fund, 64 Aufruffehler, 66 Datei nicht lesbar.

`checkRule(id, text, { lang })` liefert `{ rule, applicable, pass, violations }`. Die Sprache ist
Pflicht: WT1, W10 und W11 gelten nur fuer `de` (anderswo `applicable: false`, z. B. nutzt Katalanisch
den Mittelpunkt in "col·legi"), Z9 und G5 fuer alle Sprachen (Prinzip, ausserhalb `de` ohne Quelle).
Jeder Fehler der Checker ist per Mutationsprobe (17 Mutanten) von den Tests erkannt worden; fuer das CLI
sind noch keine Mutationsproben gelaufen.

Bekannte Grenzen (bewusst, nicht aus der Quelle gelockert):
- **W10**: nur die sechs Woerter der Quelle, geringer Recall (Formen wie "wuerden" fehlen).
  Satzanfang "Wuerde ..." (Hauptwort) wird als Konjunktiv gemeldet.
- **W11**: nur die sieben Woerter der Quelle (nicht "keinen", "keinem" usw.).
- **Z9**: streng. Ein erklaertes Sonderzeichen (z. B. "Das Zeichen fuer Paragraf ist: §") wird trotzdem gemeldet.
- **G5**: erkennt Satzende nur vor Grossbuchstabe; Ordnungszahl ("3.") und "Dr."/"Prof." sind
  ausgenommen, andere Abkuerzungen (z. B. "Nr. Mueller") nicht.
- Pass-Quote ueber N Laeufe und der Live-Lauf gegen das Deployment sind noch nicht gebaut.

## Offene Produktentscheidungen (blockieren nur die E-Zeilen)
1. Z3 vs. Sinntreue: exakte Betraege/Quoren in Antraegen beibehalten?
2. T2: welche Gender-Form?
3. Z5/Z6/Z7: Datum-/Zeit-Format.
4. Heading-Konvention im Ausgabe-Markdown (fuer T3, G9).
5. Wortlaengen-Schwellwert N fuer W5 und Satzlaengen-Schwellwert fuer S1.

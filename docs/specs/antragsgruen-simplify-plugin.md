# Spec: `joulefish_simplify` plugin v2 (stored, editable, multilingual, accessible)

Status: DRAFT for review by JD and niStee. Not implemented. 2026-11-19: JD answered D1
(reader widget) and D9 (standards, see section 11). Derived 2026-11-18 from JD's
upgrade brief (verbatim brief is the "Traceability" source, section 12), the endpoint code in
`functions/simplify.js` (this repo), the Antragsgruen code at `upstream/main` c3765244 (2026-11-16) and the
draft PR <https://github.com/CatoTH/antragsgruen/pull/1364>: its review comments and the
plugin source at the PR head (all 11 PHP files read in full, fetched 2026-11-18 via
`git fetch refs/pull/1364/head`; the plugin is not in any local checkout).

Companion: `docs/specs/leichte-sprache-rules.md` (rule catalogue, IDs `W*`, `S*`, `G*`, `P1`).
This spec reuses its test classes **A** mechanical, **B** heuristic, **C** judged, **E** needs
a product decision.

Language of this file: English, because the consumers are the Antragsgruen maintainers and JD.
The catalogue is German; rule IDs are quoted, not translated.

## 0. How to read this spec

- Requirement IDs are stable: `SIM-<area>-<n>`. Keywords MUST / SHOULD / MAY as in RFC 2119.
- Every requirement has a **Verify** class (A/B/C/E above, or `M` = manual review) so the spec
  can be turned into tests one-to-one. A requirement without a verify line is not done.
- `needs-verification` marks a claim that was not checked against a primary source. It blocks
  only the requirement that depends on it (see section 11).
- Areas: `STO` storage, `EDT` editing and permissions, `LNG` languages, `API` endpoint
  contract, `SEC` security, `A11Y` UI accessibility, `TYP` typography, `AI` disclosure and
  disclaimers, `STD` standards links, `UX` behaviour.

## 1. Scope and non-goals

In scope: the plugin at `plugins/joulefish_simplify/` in Antragsgruen (reader-side panel on the
motion page) and the contract between plugin and the Joulefish endpoint
(`functions/simplify.js` in this repo, language param and mode names).

Out of scope for this spec:
- Moving to the 4.18 section-autofill hook with a submitter review step (D1, decided by JD on
  2026-11-19: stay with the reader-side widget; the storage model below keeps a later move
  possible).
- Amendments (`Amendment` objects). Motions only.
- Translation between languages (open decision D3). Default: simplify in the motion's own
  language.
- Making any claim that output conforms to a standard (see `SIM-AI-6`).
- Quality of the LLM output itself. That is the rule catalogue's job, not the plugin's.

## 2. Current state (facts, as of 2026-11-18)

| Fact | Source |
|---|---|
| Plugin has 12 files: `Module.php`, `LayoutHooks.php`, `controllers/SimplifyController.php`, `views/motion_hook.php`, `README.md`, messages for ca, de, en, es, fr, nl, sv | PR #1364 file list |
| Result is cached in the motion's `extraData` under a key `joulefish_<lang>_<mode>` (text, rendered HTML, `styleApplied`, `modeUsed`, SHA-1 of the motion text); a changed motion text silently triggers regeneration, so it is a cache, not a record | `SimplifyController.php` (cache block) |
| `<lang>` in that key is the **visitor's UI language** (`Yii::$app->language`), which the action overwrites from the request parameter `lang`; the endpoint is never sent a language | `SimplifyController.php` (`$lang` handling), `motion_hook.php` (`currentLang`) |
| Controller extends `yii\web\Controller`, uses `Motion::findOne()` with no consultation or readability check, `$enableCsrfValidation = false` (the JS already sends `X-CSRF-Token`, so re-enabling needs no JS change) | `SimplifyController.php`, `motion_hook.php` |
| `views/motion_hook.php` writes `styleApplied`, upstream error text and `err.message` through `innerHTML` unescaped; panel is an `h4` with inline `<style>`/`<script>`; no `aria-*`, no live region, spinner only; markdown goes through `Markdown::process` + `correctHtmlErrors`, which is not a sanitiser | `views/motion_hook.php`, `SimplifyController.php` |
| Upstream error bodies and exception messages are returned to the browser verbatim | `SimplifyController.php` (error branch) |
| German labels today: `mode_plain` = "Stark vereinfachte Sprache", `mode_easy` = "Leichte Sprache". The brief assigns them the other way (`plain` = Einfache Sprache, `easy` = Stark vereinfachte Sprache) | `messages/de/joulefish_simplify.php`, brief |
| Panel is injected by the layout hook `beforeMotionView`; route `joulefish_simplify/simplify/process` | `LayoutHooks.php`, `Module.php` |
| Default endpoint is hard-coded to a third-party host; env `JOULEFISH_API_URL` overrides | PR README, review thread |
| The endpoint reads `{text, model, mode}` only. It has **no `lang` parameter**: it detects de/en/nl itself (anything else: "Other languages") and locks the output to the detected language | `functions/simplify.js` on `serverless-prd` 2a1741f (`detectLanguage`, `buildSystemPrompt`, request destructuring) |
| Mode `easy` in the endpoint prompt claims "Leichte Sprache ... DIN SPEC 33429:2025-03"; `styleApplied` can echo that text back | `functions/simplify.js` (`buildSystemPrompt`, `targetStandard`) |
| Endpoint response: `{simplifiedText, language, styleApplied, modelUsed, modeUsed}`. No `max_tokens` on the OpenAI-compatible path | `functions/simplify.js` (response block), review thread |
| Rate limiting in the endpoint: in-memory per client IP, sliding 1-minute window; the 10th request inside a minute bans that IP for 3600 s (429 with `Retry-After`). The IP is the first `X-Forwarded-For` value, so it is client-supplied unless a trusted proxy sets it. State is per process, so on a serverless deployment it is per instance. A plain `GET` returns a stub 200 and counts too | `functions/simplify.js` (`checkRateLimit`, `getClientIp`) |
| The plugin calls from one server, so all readers and editors share one IP: nine calls a minute in total, then everyone is locked out for an hour | derived from the row above |
| `ALLOWED_MODES` accepts `plain`, `easy`, `A2 / Simple`, `a2`, `B1 / Plain`, although the 400 message says only `plain` or `easy`; `ALLOWED_MODELS` is a fixed list and an optional `model` outside it gets 400; default model `gemma-4-26b-a4b-it` unless `LLM_MODEL_NAME_OVERRIDE` is set | `functions/simplify.js` |
| `serverless-prd` already has a test harness (`npm test` = `node --test "tests/*.test.ts"`, `npm run lint:eval`) and class-A rule checkers (`eval/ls-rules.ts`, `eval/ls-check.ts`: WT1, W10, W11, Z9, G5) | `package.json`, `eval/` on `serverless-prd` |
| Antragsgruen `upstream/main` c3765244 pins: Yii 2.0.55, Guzzle 7.16.1, HTML Purifier 4.19.1, cebe/markdown 1.2.1 (dated 2018), yii2-redis 2.1.2; PHP 8.3 or newer; tests run in the Docker development image, there is no PHP on the development host and none in the agent-delegate cage | `composer.lock`, `composer.json`, `docker/php/Dockerfile` at c3765244 |
| Antragsgruen stores per-motion JSON in `IMotion::extraData` via `getExtraDataKey()` / `setExtraDataKey()` (whole-blob read-modify-write, no row lock) | `models/db/IMotion.php:828-847` |
| Motion text permission is `Motion::canEditText()`; privilege constant `PRIVILEGE_MOTION_TEXT_EDIT`; initiator test `Motion::iAmInitiator()` | `models/db/Motion.php:545-562`, `models/settings/Privileges.php:31` |
| Plugin controllers should use `app\controllers\Base::getMotionWithCheck()` | `controllers/Base.php:584` |
| The host motion page renders section titles as `<h2>` | `views/motion/show.php:126` |

## 3. Architecture overview

```
 Visitor / editor browser
        |  (1) GET motion page: LayoutHooks renders panel server-side with stored text
        |  (2) POST plugin actions (CSRF token, consultation-scoped)
        v
 SimplifyController (extends Base)         <-- permission + access checks live here only
        |                  \
        |                   v
        |            SimplificationStore  (reads/writes extraData['joulefish_simplify'])
        v
 EndpointClient  --HTTPS-->  Joulefish endpoint (configured by admin, no default)
        ^
        |  response is sanitised by Sanitizer before it is stored or rendered
```

New or changed units inside `plugins/joulefish_simplify/` (names are proposals, not contracts):

| Unit | Responsibility | Requirement areas |
|---|---|---|
| `SimplificationStore` | Pure PHP: read, write, staleness, normalise keys. No Yii controller code, unit-testable with a fake `Motion` | STO, LNG |
| `Sanitizer` | Markdown subset to safe HTML, allowlist. Pure function | SEC, TYP |
| `EndpointClient` | Builds the request, enforces timeout and size limits, maps errors | API, SEC |
| `StandardsLinks` | Language code to link list, config-driven, fallback chain | STD, LNG |
| `SimplifyController` | Actions `get`, `generate`, `save`, `review`. Auth, CSRF, validation | EDT, SEC |
| `views/panel.php` (replaces `motion_hook.php`) | Server-rendered semantic panel; JS only enhances | A11Y, AI, UX |
| `web/` JS and CSS | Mode toggle, edit form, live region updates, focus handling | A11Y, TYP |
| `messages/<lang>/joulefish_simplify.php` | All UI strings | LNG |

Design choice: **server-render the stored text** into the page. This makes the content available
without JS, to screen readers and to print, and removes most `innerHTML` use (`SIM-SEC-4`).

## 4. Data model

One extraData key, versioned, replacing the per-lang-per-mode keys (`SIM-STO-1`):

```json
{
  "joulefish_simplify": {
    "v": 1,
    "items": {
      "de": {
        "plain": {
          "text": "...sanitised markdown subset...",
          "origin": "ai",
          "sourceHash": "sha1 of the motion text this was made from",
          "styleApplied": "string returned by endpoint, display only",
          "modelUsed": "string returned by endpoint",
          "generatedAt": "2026-11-18T10:00:00Z",
          "editedAt": null,
          "editedBy": null,
          "targetGroupReview": { "done": false, "at": null, "by": null, "note": null }
        },
        "easy": { "...": "same shape" }
      }
    }
  }
}
```

- `origin` is `ai` or `ai_human_edited`. There is no `human` value: the text always started as
  AI output (`SIM-AI-2`). A text typed from scratch by an editor is `ai_human_edited` with an
  empty `generatedAt` only if D5 decides to allow that; default: not allowed.
- `editedBy` stores the Antragsgruen user id, nothing else (no name, no email).
- `targetGroupReview` is an assertion by an editor, not a certification (`SIM-AI-6`).
- Language key = see `SIM-LNG-1`. Mode key = `plain` or `easy` only (allowlist).

## 5. Requirements

### 5.1 Storage (`STO`)

| ID | Requirement | Verify |
|---|---|---|
| SIM-STO-1 | Stored simplifications live in one extraData key `joulefish_simplify` shaped as section 4, one entry per normalised language and per mode. Both modes are stored independently. | A (unit, store) |
| SIM-STO-2 | A stored entry is served to every visitor who may read the motion, without any call to the endpoint. | A (acceptance, endpoint stubbed to fail) |
| SIM-STO-3 | A stored entry is replaced only by (a) an explicit authorised `generate` with `regenerate=1`, or (b) an authorised `save`. A visitor view, a page reload or a changed motion text never overwrites it. | A (unit + acceptance) |
| SIM-STO-4 | `sourceHash` records the motion text at generation time. When the current motion text hash differs, the panel still serves the stored text and shows an "outdated, motion changed after this version was made" notice. The text is never silently regenerated. | A |
| SIM-STO-5 | Write is read-modify-write on the motion's extraData. Two concurrent saves for different language or mode keys MUST not lose each other. Minimum: re-read inside the save and merge only the touched key; document the residual race for the same key (last write wins, `editedAt` shown). | A (concurrency test with two stores) |
| SIM-STO-6 | One-time migration: legacy keys `joulefish_<lang>_<mode>` are read as `origin: ai` entries on first access and are not deleted by the plugin. | A |
| SIM-STO-7 | Stored text length is capped (config, default 50,000 characters per entry); over-limit save is rejected with a translated error, nothing is stored. | A |

### 5.2 Editing and permissions (`EDT`)

| ID | Requirement | Verify |
|---|---|---|
| SIM-EDT-1 | Who may edit, regenerate, mark reviewed: a user with `PRIVILEGE_MOTION_TEXT_EDIT` for this motion (`PrivilegeQueryContext::motion($motion)`), or the motion's initiator (`iAmInitiator()`) while `Motion::canEditText()` is true. Everyone else gets 403 on every write action. See D4 for the initiator rule. | A (permission matrix test: admin, moderator, initiator editable, initiator locked, other user, guest) |
| SIM-EDT-2 | The edit control is rendered only for authorised users, but the server check in the action is the actual gate. A hidden button without the server check fails the verify. | A |
| SIM-EDT-3 | `save` stores the edited text, sets `origin: ai_human_edited`, `editedAt`, `editedBy`, and **resets `targetGroupReview.done` to false** (the reviewed text no longer exists). | A |
| SIM-EDT-4 | `generate` with `regenerate=1` on an entry that is `ai_human_edited` requires an explicit confirmation step in the UI and a `confirmOverwrite=1` parameter; without it the server returns 409 and keeps the text. | A |
| SIM-EDT-5 | `review` sets or clears `targetGroupReview.done` with timestamp, user id and an optional note (max 500 chars). It does not change `text` or `origin`. | A |
| SIM-EDT-6 | The edit form works with keyboard only, has a visible label per field, a save and a cancel button, and returns focus to the edit button after save or cancel. | M + A11Y checks |
| SIM-EDT-7 | An unsaved edit shows a "you have unsaved changes" warning on leaving the page (beforeunload) or switching mode. | M |

### 5.3 Languages (`LNG`)

| ID | Requirement | Verify |
|---|---|---|
| SIM-LNG-1 | Storage key: lowercase primary language subtag of the motion text language (`de-AT`, `de-CH`, `de_DE` all map to `de`). The language comes from the consultation or motion language setting, **never from a request parameter** the visitor controls. Region is kept only for UI strings and standards-link lookup. | A (table test of 12 inputs) |
| SIM-LNG-2 | Accepted language values are validated against an allowlist pattern `^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$` and against the set of languages the plugin has messages or an endpoint profile for; anything else is rejected, not stored (this removes the cache-key flooding named in the PR review). | A (positive + hostile: `../`, 5 KB string, `de;DROP`) |
| SIM-LNG-3 | UI strings fall back by chain: exact locale (`de-AT`) then primary (`de`) then `en`. A missing key in a present language falls back per key, never shows the key name. | A |
| SIM-LNG-4 | Message files exist for de and en, complete (a test compares key sets against `en`). The five existing others (ca, es, fr, nl, sv) are kept and must contain every key, or fall back per `SIM-LNG-3`. Adding a language = adding one messages file plus optionally one standards-links entry, nothing else. | A |
| SIM-LNG-5 | German is the reference language: terms are fixed as `mode_plain` = "Einfache Sprache", `mode_easy` = "Stark vereinfachte Sprache". This **changes** the current de file, where `mode_easy` reads "Leichte Sprache"; the other six message files must be re-checked for the same label. The label "Leichte Sprache" is not used for any AI output label (see `SIM-AI-6`). | A (string test over all message files) |
| SIM-LNG-6 | The plugin sends the explicit language code to the endpoint (`SIM-API-2`). The endpoint's behaviour for an unsupported language is defined in `SIM-API-3`. | A |
| SIM-LNG-7 | Rule applicability by language follows the catalogue section "Sprachgeltung": German-only rules (WT1, W5, W9, W10, S4, T1, T2, Z5-Z8) are checked for `de` only. For `en`, `nl` and others no rule source exists in the three NLS PDFs (Inclusion Europe "Information for all" exists as a multilingual source and was read 2026-11-19, see `SIM-STD-4`; its rules were not mapped to the catalogue). | M |

### 5.4 Endpoint contract (`API`) - changes land in this repo

| ID | Requirement | Verify |
|---|---|---|
| SIM-API-1 | Endpoint URL and key come only from admin configuration, following the `translation_claude` precedent: a gitignored `credentials.json` plus a committed `credentials.example.json`, read by a small `Credentials` value object with `load(?string $path)` (so tests can point it at a fixture), environment variables overriding the file, and `null` (plugin inactive) when the key or URL is missing. The PR's `config.json` is replaced by that file. **No built-in default URL.** If unset, the plugin renders nothing and sends nothing. The README documents that the motion text is sent to the configured host. | A |
| SIM-API-2 | Request body gains `lang` (BCP 47 primary subtag, e.g. `de`) next to `text`, `mode`, `model`. `functions/simplify.js` (the deployed function the plugin calls; implemented in MR !11) accepts it. `server.ts` is the separate Docker and web-UI backend with its own prompts, validation and Gemini SDK, and nothing exports it for testing; parity needs a refactor to one shared handler and is out of scope here (assessed 2026-11-19); if absent, behaviour stays as today (backward compatible). | A (endpoint test, both with and without `lang`) |
| SIM-API-3 | If `lang` is given, the endpoint uses it instead of its own detector and keeps "never translate: output language = `lang`". If the input text is clearly not in `lang`, the endpoint returns 422 `language_mismatch` rather than translating. (D3 may change this.) | A + C |
| SIM-API-4 | Mode names are exactly `plain` and `easy`. The endpoint stops accepting the aliases `"A2 / Simple"`, `"a2"` and `"B1 / Plain"` on the new contract path (kept for old callers behind the absent-`lang` branch) and its 400 message names exactly the accepted values. An optional `model` sent by the plugin must be one of the endpoint's allowed models; the plugin sends none unless configured. | A |
| SIM-API-5 | Response gains `standardLabel`: a neutral label of the guidance used (for example `"Plain language (ISO 24495-1)"`). The plugin displays its own translated label and shows `styleApplied` only inside a "technical details" disclosure, never as a headline claim. | A |
| SIM-API-6 | The endpoint sets `max_tokens` (config, default derived from input length) on the OpenAI-compatible path, and returns input and output character counts (`inputChars`, `outputChars`) so partial input can be seen. | A |
| SIM-API-7 | The endpoint prompt for mode `easy` no longer states that it produces "Leichte Sprache ... per DIN SPEC 33429". It says it applies the NLS-derived rules of the catalogue as far as automatable. Prompt text is a separate change reviewed against the catalogue. | M |
| SIM-API-8 | Timeout 60 s, one retry on 5xx only, no retry on 4xx. A 429 is never retried: the plugin reads `Retry-After`, opens a circuit breaker for that long (stored in the plugin's own cache, shared across requests) and shows editors a translated "try again in N minutes"; while the breaker is open no endpoint call is made. Error responses are mapped to translated user messages; the raw upstream body is never shown. | A |

### 5.5 Security (`SEC`)

| ID | Requirement | Verify |
|---|---|---|
| SIM-SEC-1 | `SimplifyController` extends `app\controllers\Base` and loads the motion through `getMotionWithCheck($motionSlug)` (the slug-based signature the `discourse` plugin controllers use, not the numeric id the PR posts) and reports failures through `showErrorpage()` or the plugin's JSON equivalent, so consultation scope and readability (unpublished, withdrawn, private) are enforced exactly as for the motion page. A motion the visitor cannot read gives the same answer through the plugin. | A (acceptance: unpublished motion by id as guest and as other user) |
| SIM-SEC-2 | CSRF validation is on for all POST actions. The token is sent in a header or form field by the JS. `enableCsrfValidation = false` appears nowhere in the plugin. Checked in the installed Yii 2.0.55 source: validation is on by default for `Controller` and `Request`, the token is accepted from the `_csrf` field or the `X-CSRF-Token` header, and GET, HEAD and OPTIONS are exempt; `Base` does not override it. | A (grep guard test) |
| SIM-SEC-3 | Write actions accept POST only. `get` is GET and has no side effects. | A |
| SIM-SEC-4 | No `innerHTML` with unsanitised strings. Server-rendered HTML is escaped with `Html::encode` except the sanitised body (`SIM-SEC-5`). JS inserts status, error and `styleApplied` through `textContent` (OWASP XSS Prevention Cheat Sheet: use `textContent` for text sinks; HTML encoding alone is "not perfect", so sanitising is a separate step). | A (static guard on the JS + view) |
| SIM-SEC-5 | Stored and rendered text passes `Sanitizer`: input is the markdown subset in `SIM-TYP-5`, output HTML allows only `p, ul, ol, li, strong, h3, h4, h5, br` with no attributes. Raw HTML, links, images, `javascript:` and event handlers are dropped. Implementation: a thin configuration over `HTMLTools::purify()` using the split directives `HTML.AllowedElements` = `p,ul,ol,li,strong,h3,h4,h5,br` and `HTML.AllowedAttributes` empty, as `HTMLTools` already does (`HTML.Allowed` has no effect when the split directives are set). Markdown is rendered first with `yii\helpers\Markdown` (cebe/markdown 1.2.1, which by its own README does not sanitise) and purified last (OWASP: sanitise last). HTML Purifier 4.19.1 defines no `on*` event attributes (checked in the installed source) and hides `script` and `style` by default. Sanitising runs at save and again at render. | A (positive fixtures + 15 hostile fixtures, incl. nested and malformed) |
| SIM-SEC-6 | `generate` is rate-limited per user or IP and per motion (config, default 5 generations per motion per hour, 30 per IP per hour) because each call costs LLM money. Over-limit gives 429. The plugin's own global limit stays **below the endpoint's ban threshold** (at most 8 endpoint calls per minute from the whole installation, shared across all users; queue or refuse beyond that), because one ban locks out everyone for an hour (see section 2). Yii's `RateLimiter` skips guests (checked in the installed 2.0.55 source: "user not logged in"), so the counter is the plugin's own, kept in `Yii::$app->cache` (Redis if configured, otherwise `FileCache`, `config/common.php`). The counter is approximate because read-then-set is not atomic; that is acceptable for a cost guard, and the circuit breaker of `SIM-API-8` is the hard stop. | A |
| SIM-SEC-7 | Who may trigger `generate`: editors (`SIM-EDT-1`). Visitor-triggered generation is off by default (config `allowVisitorGeneration`, D2). | A |
| SIM-SEC-8 | The API key is never rendered, logged or returned to the browser. Logs contain motion id, language, mode, status, duration, char counts, never the motion text. The `translation_claude` logger (`runtime/logs/claude.log`) is the pattern to follow (own log file, status and timing per call), but its entries carry request and response content; this plugin's must not. | A + M |
| SIM-SEC-9 | Endpoint URL must be `https` (or `http` to `localhost`, config flag for dev only). The client sets `allow_redirects => false` (Guzzle has no same-host-only option, so every redirect is refused) and explicit `timeout` and `connect_timeout` (Guzzle 7.16.1 on Antragsgruen main; the docs state a timeout of 0 means wait indefinitely). | A |

### 5.6 UI accessibility (`A11Y`)

Target: WCAG 2.2 AA as the working reading of "WCAG 2.1/2.2 AA / EN 301 549" in the brief.
Standards basis (read 2026-11-19): EN 301 549 v3.2.1 references WCAG 2.1 AA and is the standard
currently cited; v4.1.1, based on WCAG 2.2 AA, was published in September 2026 and is expected to be
cited in the Official Journal around 16 December 2026 (single secondary source, nda.ie), so a WCAG 2.2 AA
target covers both. European Accessibility Act scope: it covers listed consumer products and services
and exempts microenterprises that provide services; both points were verified only through the German
BFSG (sections 1 and 3), not the directive text. Public bodies fall under BITV 2.0 and BGG (BGG section 12
and BITV section 1 read); Landesrecht was not read. Whether a given deployer is in scope is not decided
here. The requirements below are testable on their own.

| ID | Requirement | Verify |
|---|---|---|
| SIM-A11Y-1 | The panel is a `<section aria-labelledby="jfs-heading">` with a `<h2 id="jfs-heading">`, matching the host page where section titles are `<h2>`. Inside, each mode is an `<article>` with an `<h3>`. Generated headings are shifted so the deepest level fits (no skipped level, no `h1`). This is a project rule, not a conformance claim: WCAG treats properly nested headings as advisory (technique G141), not as a failure. The heading level base is configurable for other layouts. | A (axe `heading-order`, page-level test) |
| SIM-A11Y-2 | Mode switch is two real `<button type="button">` elements in a `role="group"` with a group label. Each has `aria-pressed` (true or false). If implemented instead as tabs, use full tabs pattern (`role=tablist`, arrow keys); do not mix. Default: toggle buttons with `aria-pressed` and the article shown/hidden with `hidden`. | A + M |
| SIM-A11Y-3 | Any control that discloses a region (edit form, technical details) uses `aria-expanded` and `aria-controls`. | A |
| SIM-A11Y-4 | One persistent `aria-live="polite"` status region receives generation, saving, error and review messages. The region exists in the initial HTML (not created on demand). The result container carries `aria-busy="true"` during generation and `false` after, as a hint only: MDN describes the intent and real assistive-technology support was not verified, so no announcement may depend on it. Messages go to the live region (`role="status"` implies `aria-live="polite"`). | A (DOM test) + M with NVDA or Orca (record which) |
| SIM-A11Y-5 | Every control has an accessible name that includes the mode where ambiguous, for example "Edit Einfache Sprache" (not "Edit"). Icons carry no meaning alone. | A (axe `button-name`) |
| SIM-A11Y-6 | Visible focus (WCAG 2.4.7, level AA) that is not obscured by sticky content (2.4.11, level AA): `:focus-visible` outline, never `outline: none` without a replacement. As a stricter project target the indicator is at least 2 px thick, offset 2 px, with 3:1 contrast against adjacent colours; that matches Focus Appearance (2.4.13), which is level AAA and not required for AA. | A (CSS guard) + M |
| SIM-A11Y-7 | Contrast: normal text at least 4.5:1, large text and UI component borders at least 3:1, in light theme and in the host's dark/high-contrast variants if any. Notices (AI badge, warning) use a solid background and a text colour pair listed in the CSS with its computed ratio in a comment. | A (axe `color-contrast`, pa11y) |
| SIM-A11Y-8 | Information is never colour-only: each status (AI, edited, reviewed, outdated, error) has a text label. | M |
| SIM-A11Y-9 | Works with keyboard only, no keyboard trap, tab order follows visual order, edit form reachable and submittable. | M |
| SIM-A11Y-10 | Respects `prefers-reduced-motion` (no animation on panel changes) and 200 percent zoom and 320 px width without horizontal scroll or loss of function. | M |
| SIM-A11Y-11 | The panel has `lang` set to the text language on the text container (`lang="de"`), so screen readers pronounce a German simplification on an English page correctly. | A |
| SIM-A11Y-12 | The repo's pa11y workflow (branch `ci/add-pa11y-accessibility-workflow` in the Antragsgruen fork, status needs-verification) covers a motion page that has stored simplifications in both modes. | A |

### 5.7 Typography and output rendering (`TYP`)

Aligned with catalogue rows G1-G4, G5, G9, G11 (source: NLS rulebook S.48-56).

| ID | Requirement | Verify |
|---|---|---|
| SIM-TYP-1 | Text container: `line-height: 1.7` (brief range 1.6-1.8; catalogue G3 says 1.5 minimum), `font-size` in `rem` and not smaller than the host body size and not below 14 pt equivalent (about 1.17 rem; unit of the NLS "14" needs verification, also answers the "text too small" report), `text-align: left` (G4), no justified text. | A (CSS guard) |
| SIM-TYP-2 | Line length `max-width: 70ch` (brief range 65-75ch). | A |
| SIM-TYP-3 | Spacing: paragraphs `margin-block: 1em`, list items `margin-block: 0.5em`, headings with more space above than below. | M |
| SIM-TYP-4 | One sentence per line is preserved in rendering (catalogue G5): a single newline inside a paragraph renders as a visible line break in the panel. | A (fixture: 3 sentences in, 3 lines out) |
| SIM-TYP-5 | Accepted Markdown subset from the endpoint: paragraphs, `#`-`###` headings, `-`/`*` bullet lists, numbered lists, `**bold**`. Italic and ALL CAPS emphasis are not rendered as emphasis (catalogue G11); `*italic*` is shown as plain text. Anything else is escaped text. | A (fixtures) |
| SIM-TYP-6 | Bold survives the sanitiser (needed for W11, negation words in bold) and is rendered as `<strong>`. | A |
| SIM-TYP-7 | Print stylesheet: panel prints on its own page region with the AI notice and mode label included; copy-to-clipboard copies plain text with line breaks, including the one-line AI notice as last line. | M |
| SIM-TYP-8 | Read-aloud friendly: no decorative characters in the DOM text, abbreviation expansions are the text itself, list semantics real `<ul>/<ol>`. Optional `<button>` "Read aloud" using the browser's `speechSynthesis` only if D6 approves (privacy of the voice engine not assessed). | M |

### 5.8 AI disclosure and disclaimers (`AI`)

| ID | Requirement | Verify |
|---|---|---|
| SIM-AI-1 | Every rendered simplification shows, directly above the text and inside the same `<article>`, a notice that it is a **draft generated by AI**. It is part of the content, not a tooltip, and is also part of the copy and print output (`SIM-TYP-7`). Text in de: "Entwurf, mit KI erstellt." | A |
| SIM-AI-2 | If `origin` is `ai_human_edited`, the notice changes to say it was **created with AI and edited by a person** ("Entwurf, mit KI erstellt und von einer Person bearbeitet."). The AI origin is still stated. There is never a state that says only "edited by a person". This deliberately differs from the section-autofill convention (`IMotionSection::markAsAutofilled()`), where the auto-generated marker disappears as soon as a human edits; here the AI origin must persist (brief section 4). | A (state table: ai, ai_human_edited, reviewed) |
| SIM-AI-3 | In mode `easy` an additional distinct, prominent block (role `note`, own heading-less landmark label) states that the text is a **draft for review** and two further things: (1) the text is AI-generated, (2) it must be reviewed and validated by representatives of the target audience (Pruefgruppe) before it may officially be labelled or published as Leichte Sprache or Einfache Sprache, and the applicable guidelines must be followed in full. | A (string + DOM test per language that has a message) |
| SIM-AI-3a | Wording in de for the `easy` block: "Entwurf zur Pruefung: Dieser Text wurde mit KI erstellt und ist noch nicht von der Zielgruppe geprueft." Once a review is recorded (`SIM-AI-5`) the first part changes to "Entwurf; Pruefung durch die Zielgruppe wurde von einer Person vermerkt", the AI statement stays. The `plain` panel carries the same draft word in its own `SIM-AI-1` notice ("Entwurf, mit KI erstellt"). Banned-phrase test (`SIM-AI-6`) extends to "fertig", "final", "geprueft" without the qualifier. Raised by JD on MR !10 (note 43649, 2026-11-19). | A (string test per language that has a message) |
| SIM-AI-4 | The `easy` notice is shown when the mode is displayed, when it is generated, when it is edited and in print. It cannot be dismissed. It is shown even when `targetGroupReview.done` is true (the claim of review is displayed in addition, `SIM-AI-5`). | A |
| SIM-AI-5 | When `targetGroupReview.done` is true the panel shows "Review by target group recorded on <date> by an editor; the plugin cannot verify this" next to, not instead of, the AI notice. | A |
| SIM-AI-6 | The plugin never states or implies that a text conforms to Leichte Sprache, Einfache Sprache or any standard. Banned phrases in UI strings, in `styleApplied` headline display and in README: "complies with", "conforms to", "entspricht der Norm", "zertifiziert", and bare use of "Leichte Sprache" as a label of output. The reasoning is NLS rule P1 (checked by 2 or more people with learning difficulties) and the project's earlier commit "einfache sprache is not allowed to claim". Plain-language "Einfache Sprache" appears only as the *name of the mode* (`mode_plain`). | A (banned-phrase test over all messages and views) + M |
| SIM-AI-7 | For languages without a translated `easy` disclaimer, the English text is shown, never nothing. A test fails if any message file lacks the disclaimer keys. | A |
| SIM-AI-8 | Legal basis for the AI notice. Article 50(4) of the AI Act (Commission AI Act Service Desk, consolidated text as at 27 July 2026, read in a browser 2026-11-19): deployers of an AI system that generates text published to inform the public on matters of public interest must disclose that the text was artificially generated, unless it has undergone human review or editorial control and a natural or legal person holds editorial responsibility. The application date 2 August 2026 has passed; the Digital Omnibus delays only the providers' marking duty (Article 50(2)) for systems placed on the market before that date, to 2 December 2026 (Council signing text PE-CONS 30/1/26, read in part; the act number and Official Journal date were not verified). The plugin's always-visible AI notice (`SIM-AI-1` to `SIM-AI-5`) satisfies the disclosure whichever way the exception applies. Whether the operator is a deployer and whether its review counts as editorial control is a legal question this spec does not decide (owner: the operator and JD). Not legal advice. | E |
| SIM-AI-9 | Article 50(5) requires the disclosure to be clear and to conform to the applicable accessibility requirements, so the AI notice and the `easy` block are held to every `SIM-A11Y` and `SIM-TYP` requirement: text contrast, a programmatic label, readable in the live region and in print. | A (axe on a page with each state) |

### 5.9 Standards links (`STD`)

The brief names guidelines per language. Not all names or URLs are confirmed; **no URL below is
final until checked**. The mapping is data, not code.

| ID | Requirement | Verify |
|---|---|---|
| SIM-STD-1 | A config file `standards.php` in the plugin maps language code to a list of `{labelKey, url, kind}`. Lookup chain: exact locale, primary subtag, `en`. Admins can override or extend it in plugin config. | A |
| SIM-STD-2 | The links render inside the output panel for **both** modes as a list under an `<h3>` "Guidelines and standards", opening in the same tab, link text states what it is (not "click here"), external links marked for screen readers. | A |
| SIM-STD-3 | A link whose host is not on a config allowlist is not rendered. A dead-link check job (not part of the page load) reports 4xx and 5xx. | A |
| SIM-STD-4 | Initial mapping content, with status: | |

| Lang, mode | Entry and URL | Status (read 2026-11-19 unless noted) |
|---|---|---|
| de, both | Netzwerk Leichte Sprache e.V., "Regeln" page `https://www.netzwerk-leichte-sprache.de/ls/das-netzwerk-und-die-leichte-sprache/regeln` | **verified**: HTTP 200, publisher's own page, links the rulebook PDF and two more. States no edition or date, and does not claim the rules are current (also read 2026-11-09) |
| de, `easy` | DIN SPEC 33429:2025-03 "Empfehlungen fuer Deutsche Leichte Sprache" `https://www.dinmedia.de/de/technische-regel/din-spec-33429/387728031` | **verified**: DIN Media page, badge "AKTUELL", 60 pages, free PDF, DOI 10.31030/3594547, procedure PAS (a DIN SPEC, not a DIN standard) |
| de, `plain` | DIN ISO 24495-1:2024-03 "Einfache Sprache - Teil 1" `https://www.dinmedia.de/de/norm/din-iso-24495-1/375008622` | **verified**: DIN Media page, "AKTUELL", German edition of ISO 24495-1:2023, DOI 10.31030/3508251, paid PDF (from 90.50 EUR). Covers Einfache Sprache, not Leichte Sprache |
| de, `plain` | DIN 8581-1:2024-05 "Einfache Sprache - Anwendung fuer das Deutsche, Teil 1" `https://www.dinmedia.de/de/norm/din-8581-1/377238273` | **verified**: DIN Media page, "AKTUELL", DOI 10.31030/3523268, paid PDF (97.40 EUR). The page states that Leichte Sprache rules are not part of this standard, so it must not be linked as a Leichte Sprache source |
| de, both (optional) | BITV 2.0 `https://www.gesetze-im-internet.de/bitv_2_0/` | **verified** (official portal, HTTP 200): section 4 and Anlage 2 Teil 2 (13 rules for Leichte Sprache on websites) mention Leichte Sprache. Footer read in Chrome: "Zuletzt geaendert durch Art. 1 V v. 24.10.2023 I Nr. 286" (state of the portal on 2026-11-19, not necessarily final). Scope: public bodies. Link only if the deployer is a public body; ask JD |
| en and other, `plain` | ISO 24495-1:2023 `https://www.iso.org/standard/78907.html` | **verified** in Chrome (the plain fetch got 403): ISO page "Published (Edition 1, 2023)", 2023-06, stage 60.60, 14 pages, CHF 135, ISO/TC 37. Automated link checks (`SIM-STD-3`) must expect 403 from this host and treat it as unknown, not dead |
| en and other, `easy` | Inclusion Europe "Information for all" `https://www.inclusion-europe.eu/easy-to-read-standards-guidelines/` | **verified**: publisher page, HTTP 200, about 18 language versions, origin 2010 per page. English PDF `.../wp-content/uploads/2017/06/EN_Information_for_all.pdf` read (cover, ISBN 2-87460-110-1; no year on the pages read) |
| none | "DIN-Fachbericht" | JD's answer (2026-11-19) names DIN ISO 24495-1 and DIN 8581-1 and no Fachbericht; treated as meaning those two. No separate entry |

Mode split above is the proposal. JD answered for `plain` (D9) and, on 2026-11-19 via Signal, "Indeed Network Leichte Sprache" for `easy`: read as confirming the NLS page as the `easy` link. He did not mention DIN SPEC 33429 or Inclusion Europe, so those two stay proposals and are not rendered until he confirms. Because the rule
catalogue and DIN SPEC 33429 concern Leichte Sprache, the `easy` list may cite them as
guidance but the panel never says the text conforms (`SIM-AI-6`).

### 5.10 UX behaviour (`UX`)

| ID | Requirement | Verify |
|---|---|---|
| SIM-UX-1 | On load each mode toggle shows whether a stored version exists, as text ("saved" / "not yet available"), and whether it is edited, reviewed or outdated. | A |
| SIM-UX-2 | A mode without a stored version: editors see a "Generate" button; visitors see "not available yet" (default, `SIM-SEC-7`). | A |
| SIM-UX-3 | While generating: button disabled, `aria-busy`, status message in live region, a cancel path, and a timeout message after 60 s. No spinner-only feedback. | A + M |
| SIM-UX-4 | Errors are shown as plain translated text in the live region plus inline near the control. No raw HTTP codes or upstream bodies. | A |
| SIM-UX-5 | A copy button copies plain text and announces "Copied" in the live region; failure announces the failure. | M |
| SIM-UX-6 | The panel is collapsed or compact by default only if D7 says so; default: expanded section above the motion text as today. | E |
| SIM-UX-7 | Plugin stays inactive (renders nothing, registers no routes that do work) when not configured (`SIM-API-1`). | A |

## 6. Acceptance scenarios (Given / When / Then)

1. **Visitor reads stored text.** Given motion M with stored `de/plain` and the endpoint
   unreachable, when a guest opens M, then the panel shows the text with the AI notice, no
   endpoint call happened, and the page has one `h2` for the panel with no skipped heading.
2. **Editor edits and the review flag resets.** Given a stored `de/easy` with
   `targetGroupReview.done = true`, when an editor saves changed text, then `origin` is
   `ai_human_edited`, review is `false`, the notice says AI plus edited, and the `easy` block is
   still visible.
3. **Reload does not overwrite.** Given an edited text, when 10 guests reload and the motion
   text is unchanged, then the stored text is byte-identical.
4. **Changed motion shows outdated.** Given a stored text with an old `sourceHash`, when the
   motion text is changed, then the page shows the outdated notice, keeps the text, and offers
   regenerate to editors only.
5. **Regenerate asks first.** Given an edited text, when an editor posts `regenerate=1`
   without `confirmOverwrite=1`, then 409 and unchanged text.
6. **No access, no content.** Given an unpublished motion, when a guest posts `get` or
   `generate` with its id, then the response is the same as the motion page gives (not found
   or forbidden), no text, no endpoint call.
7. **Hostile content.** Given endpoint output containing `<img onerror=...>`, a `javascript:`
   link and a 2 MB string, when it is generated, then nothing executable is stored, nothing is
   rendered unescaped, and the oversize entry is rejected.
8. **Regional locale.** Given a consultation language `de-AT`, then the key is `de`, the UI
   uses the `de` strings, and standards links use the `de` entry; for `pt-BR` with no pt
   messages the UI shows English and the key is `pt`.
9. **Not configured.** Given no endpoint configured, then the page has no panel, no JS file is
   loaded, no request leaves the server.
10. **Easy-mode disclaimer in print.** Given mode `easy` displayed, when the page is printed,
    then the AI notice and the target-group-review notice are on the printout.

## 7. Conflicts between the brief, the PR review and the code

| Topic | Brief (JD) | PR review / code | Spec resolution |
|---|---|---|---|
| Language key | "stored under normalised language keys" | Review: do not put `lang` into the cache key (user-controlled). Code today keys on the visitor's UI language | Key comes from the motion's language, normalised, validated (`SIM-LNG-1/2`). Both satisfied; a German visitor on an English UI now sees the same stored text as everyone else |
| Endpoint default | Names `simplify-joulefish.fn.deploybase.eu` | Review: no default host, plugin inactive until configured | No default (`SIM-API-1`); the host may appear as an example in the README. JD to confirm (D8) |
| Language to API | "Pass the explicit target language code" | Endpoint ignores any `lang`; detects and locks output | Endpoint change in this repo (`SIM-API-2/3`) |
| Visitor generation | "served to visitors without being overwritten" | Today any visitor triggers LLM calls | Visitors read; editors generate by default (`SIM-SEC-7`, D2) |
| Mode label | `plain` = "Einfache Sprache", `easy` = "Stark vereinfachte Sprache" | PR de file today: `plain` = "Stark vereinfachte Sprache", `easy` = "Leichte Sprache"; handler prompt and `styleApplied` also say "Leichte Sprache ... DIN SPEC 33429" | `SIM-API-5/7`, `SIM-AI-6` |
| Reader widget vs. admin section | Brief keeps the reader widget | Review proposes 4.18 autofill hook plus submitter review | D1 decided by JD 2026-11-19: reader widget. The review suggestion stays a possible later spec |
| Initiator editing | "motion authors" | `canEditText()` depends on the motion phase | Open D4 |

## 8. Test plan

Use the Antragsgruen test stack (Codeception; unit tests for pure classes, acceptance for
controller actions with a stubbed endpoint). File layout follows the existing plugin tests:
unit tests in `tests/Unit/JoulefishSimplify<Unit>Test.php` (not inside the plugin directory),
`#[Group('database')]` where a DB is needed, test doubles in `tests/Support/Helper/` (for
example a `RecordingEndpointClient` modelled on `RecordingClaudeClient`), acceptance in
`tests/Acceptance/plugins/`. Every guard ships as a **positive/negative pair
with a sensitivity probe** (inject the bad state, watch it fail, revert, watch it pass), per
project policy.

| Layer | Covers | Probe |
|---|---|---|
| Unit: `SimplificationStore`, `Sanitizer`, `StandardsLinks`, language normaliser | STO, LNG, SEC-5, STD | Remove allowlist entry, expect a hostile fixture to fail |
| Unit: message key parity and banned phrases | LNG-4, AI-6, AI-7 | Add "entspricht der Norm" to one file, expect red |
| Static guards (grep tests) | SEC-2, SEC-4, A11Y-6 | Add `enableCsrfValidation = false`, expect red |
| Acceptance (stubbed endpoint) | EDT permission matrix, SEC-1, STO-2/3, scenarios 1-10 | Remove the server-side permission check but keep the hidden button, expect `EDT-2` red |
| Accessibility (axe or pa11y on a seeded motion page) | A11Y-1..5, 7, 11, 12 | Skip a heading level, expect red |
| Manual checklist with screen reader and keyboard | A11Y-4, 6, 8-10, TYP-7 | Record tool and version in the PR |
| Endpoint tests in this repo (`npm test`, `node --test`, files `tests/*.test.ts`, handler called with a fake `Request` and a stubbed LLM `fetch`) | API-2..6, API-8 (429 shape) | Send `lang` with mismatching text, expect 422 |
| LLM output rubric (separate effort) | catalogue classes A/B/C; class A is already implemented in `eval/ls-rules.ts` and can be run over a sample of endpoint outputs | Out of scope here |

## 8a. Precedents in neighbouring plugins (verified 2026-11-19 against `upstream/main` c3765244 of 2026-11-16, version 4.17.1)

| Topic | Precedent | Used by |
|---|---|---|
| External AI API plugin, inactive without credentials, optional | `plugins/translation_claude/` (`Credentials`, `ClaudeClient`, `ClaudeLogger`, README with "How it works / Setup") | `SIM-API-1`, `SIM-SEC-8`, README layout |
| Credentials file | `credentials.json` gitignored + `credentials.example.json`; env overrides; `load(?path)` testable | `SIM-API-1` |
| Per-plugin extraData key holding an array | `discourse` (`getExtraDataKey('discourse')`) | `SIM-STO-1` |
| Plugin controller access | `discourse/controllers/MotionController.php`: extends `Base`, `getMotionWithCheck($motionSlug)` | `SIM-SEC-1` |
| Generated-content marker | `IMotionSection::markAsAutofilled($pluginId)`, `HTMLTools::getSectionAutofillHint()`, cleared on human edit | contrast in `SIM-AI-2` |
| Unit tests with a recording double | `tests/Unit/TranslationClaudeSectionTranslatorTest.php`, `TranslationClaudeClientTest.php`, `TranslationClaudeCredentialsTest.php` (template for a `Credentials` test), helpers `RecordingClaudeClient` and `TranslationClaudeModuleWithoutCredentials` (template for an inactive-without-config test) | section 8 |
| Plugins with controllers | antragsgruen_sites, discourse, egp_usersync, generic_sso, green_manager, swagger_ui, gruene_ch_saml, gruene_de_saml, multisite_admin, openslides | pattern check only; only `discourse` was read in full |

Note for D1: `translation_claude` is the upstream-blessed pattern for AI-filled content and it
uses the autofill hook, which is what CatoTH's review pointed at. JD chose the reader widget;
expect the maintainer to raise the hook again in the upstream PR.

## 8b. Research record (2026-11-19, research protocol ADR-034)

Four read-only research briefs plus local spot checks against the installed source. Page fetches by
the research tool return a model-written summary of the page, so quotes were re-checked where a
requirement depends on them; undated pages are cited as undated.

| Topic | Read | Verdict | Not read or open |
|---|---|---|---|
| Yii CSRF, VerbFilter, RateLimiter, cache, Guzzle options | Yii 2.0 guide and class reference (undated), Guzzle 7 request options (undated); installed Yii 2.0.55 source | confirmed; RateLimiter skips guests (source) | cache increment semantics; Guzzle 7 `timeout` default only from docs |
| Sanitising | HTML Purifier schema files at master (undated), cebe/markdown README, OWASP XSS Prevention Cheat Sheet (undated), installed HTML Purifier 4.19.1 source | confirmed for allowlist, script, URI schemes; event handlers confirmed from source only | htmlpurifier.org (certificate rejected); OWASP does not say "blocklists" |
| Accessibility | W3C APG button pattern (undated), MDN live regions (modified 2026-09-11), aria-busy and status role (2025), WCAG 2.2 Understanding pages (updated 2025-10 to 2026-10) | confirmed; 2.4.13 is AAA; heading order advisory | WCAG Recommendation text and ARIA spec not read; real assistive-technology support unverified |
| EU law | AI Act Service Desk Article 50 (consolidated as at 27 July 2026; paragraphs 4 and 5 re-read in a browser), Council signing text PE-CONS 30/1/26 (partial), BFSG, BGG section 12, BITV section 1, nda.ie on EN 301 549 | Article 50(4) confirmed; application date passed | EUR-Lex pages returned empty; omnibus act number and OJ date unverified; EAA directive text, Landesrecht and ETSI v4.1.1 not read |

## 9. Implementation order (red-green slices)

1. `Sanitizer` + `SimplificationStore` + language normaliser (pure, fully unit-tested).
2. Controller hardening: Base controller, access check, CSRF, POST-only, allowlists (closes the
   four blocking review points). Ships as its own PR to unblock the draft.
3. Endpoint: `lang`, `max_tokens`, char counts, mode contract (this repo).
4. Persistent storage + editor actions + permission matrix.
5. Server-rendered accessible panel, JS enhancement, live region.
6. Disclosure and disclaimers, messages de/en, banned-phrase guard.
7. Typography/print CSS, standards links with verified URLs.
8. Remaining languages, pa11y coverage.

## 10. Documentation (definition of done)

README of the plugin: configuration (no default endpoint, data-flow statement: the motion text
leaves the server to the configured host), permissions table, storage format and migration,
how to add a language, how to override standards links, and the statement that outputs are
AI-generated drafts and not Leichte Sprache.

## 11. Open decisions (block only the requirement named)

| # | Decision | Recommendation | Blocks |
|---|---|---|---|
| D1 | ~~Keep the reader-side widget, or move to the 4.18 autofill hook (issue #913)?~~ **Decided 2026-11-19 (JD): reader-side widget**, as "the most user-friendly option". niStee's review suggestion for the hook is not adopted for v2; CatoTH may still raise it in the upstream PR | Widget; store stays hook-agnostic | Nothing |
| D2 | May anonymous visitors trigger generation? | No by default (cost, abuse); config flag | `SIM-SEC-7`, `SIM-UX-2` |
| D3 | Is "target language" the language of the motion text (simplify only) or may the plugin translate while simplifying? | Simplify only; translation is a second feature with its own rules and risk | `SIM-API-3`, `SIM-LNG-1` |
| D4 | May an initiator edit the simplification after submission, when `canEditText()` is false? | Only while `canEditText()`; admins/moderators always | `SIM-EDT-1` |
| D5 | May an editor create a simplification from scratch (no AI origin)? | No in v1 | data model `origin` |
| D6 | Read-aloud button via browser speech synthesis? | Defer | `SIM-TYP-8` |
| D7 | Panel collapsed or expanded by default? | Expanded | `SIM-UX-6` |
| D8 | Is the deploybase host allowed as documented example, and who operates it (data-processing terms)? | README example only, JD answers who processes the data | `SIM-API-1` docs |
| D9 | Which document is the "DIN-Fachbericht" in the brief? **Answered 2026-11-19 (JD):** DIN ISO 24495-1 and DIN 8581-1 (plain language, B1, general public). Both pages were read 2026-11-19 and are current; both cover Einfache Sprache only. `easy` mode: JD answered 2026-11-19 (Signal): "Indeed Network Leichte Sprache", read as the NLS page. Remaining: DIN SPEC 33429 and Inclusion Europe not confirmed | `easy` renders the NLS link only; DIN SPEC 33429 and Inclusion Europe stay optional until JD says yes | `SIM-STD-4` rows for DIN SPEC 33429, Inclusion Europe and BITV (only if JD wants them). All listed URLs are verified |
| D10 | Does editing reset the review flag? | Yes (`SIM-EDT-3`), confirm with JD | `SIM-EDT-3` |
| D11 | Catalogue E-rows (Z3, T2, Z5-Z7, heading convention, thresholds) | Unchanged, they affect the endpoint prompt not the plugin | none here |

## 12. Traceability (brief section to requirements)

| Brief section | Requirements |
|---|---|
| 1 Storage and editing | STO-1..7, EDT-1..7, SIM-AI-2, AI-5 |
| 2 Multilingual | LNG-1..7, API-2, API-3, STD-1 |
| 3 EAA / WCAG UI | A11Y-1..12 |
| 3 Typography | TYP-1..8 |
| 4 AI transparency and `easy` disclaimer | AI-1..8 |
| 4 Standards links | STD-1..4 |
| 5 CSRF, permissions | SEC-1..3, SEC-6, SEC-7, EDT-2 |
| 5 XSS | SEC-4, SEC-5 |
| 5 UX (tab states, copy, print, errors) | UX-1..7, TYP-7 |

The brief itself is in the session transcript of 2026-11-18 and is not committed. Add it to
`docs/specs/` as a quoted appendix only if JD agrees (it was given to niStee as a prompt).

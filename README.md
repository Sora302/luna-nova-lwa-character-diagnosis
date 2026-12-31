# Luna Nova Character Diagnosis

**Version 2.0.3** · A responsive, fan-made *Little Witch Academia* character quiz.

This is a static website: no backend, account, build step, analytics, or third-party runtime dependency is required.

## What is included

- Three entry modes: personality similarity, friendship/teamwork compatibility, or both.
- 13 character profiles, including Ursula/Shiny Chariot as one character entry.
- 16 personality questions and 8 separate friendship-compatibility questions.
- Eight interface languages: Japanese, English, Korean, Simplified Chinese, Traditional Chinese, Spanish, Brazilian Portuguese, and French.
- Browser-language detection and a manual language selector. Changing language does not discard answers during a quiz.
- Result explanations, evidence coverage, evidence-confidence notes, a character archive, top-candidate comparison tables, share/copy actions, and a downloadable result card.
- Radio-style answer controls with arrow-key, Home/End, and 1–4 keyboard selection; focus is moved to the next question or result heading after navigation.
- Responsive layout, visible focus indicators, and reduced-motion support.
- Answer processing stays in the browser. The only value stored in local storage is the chosen language.

## Run locally (no server required)

1. Extract the ZIP file.
2. Double-click **`index.html`**.
3. The diagnosis opens in your browser. No Python, terminal, internet connection, or local server is needed.

`index.html` is a self-contained offline version: it includes the CSS, JavaScript, and `data.json` contents. The other project files remain available for editing and future development.

### Developer mode (optional)

To work on the project as separate files, open `index.dev.html` through a local static server. For example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/index.dev.html`. This step is only for developers editing the source files; ordinary visitors should use `index.html`.

## Run the checks

```bash
python validate_project.py
node --check app.js
node smoke_test_runtime.cjs
```

`smoke_test_runtime.cjs` uses a lightweight DOM stub to cover application state and navigation. It is not a substitute for a real browser, screen-reader, or visual-layout test.

## Publish

### GitHub Pages

1. Create a repository.
2. Upload the contents of this folder to the repository root.
3. Open **Settings → Pages** and choose the branch and root folder.
4. Save and open the published URL on a phone and desktop browser.

### Netlify / Cloudflare Pages

Deploy this folder as a static site. No build command is needed; use the project root as the publish directory.

## Project files

- `index.html` – complete standalone version; double-click to run offline.
- `index.dev.html` – editable multi-file document shell for development.
- `styles.css` – responsive visual design and interaction refinements.
- `app.js` – source JavaScript for navigation, quiz state, scoring, results, sharing, and result-card rendering. It reads embedded data in the standalone release and falls back to `data.json` in developer mode.
- `data.json` – editable source for localized interface copy, question bank, character profiles, and scoring evidence metadata. The standalone `index.html` contains an identical embedded copy.
- `GEMINI_HANDOFF_JA.md` – implementation brief and project constraints for a later refinement pass.
- `validate_project.py` – structural and translation-integrity checks.
- `smoke_test_runtime.cjs` – a lightweight runtime-flow test.
- `VERSION.txt` – release metadata.

## Scoring notes

The scores are interpretive fan analysis of on-screen behavior, not official character statistics, psychological measurements, or scientific compatibility predictions.

Personality similarity uses 12 traits. Friendship compatibility uses a separate set of 8 interaction preferences. They are calculated independently. For both modes, each character is compared only on dimensions with supporting information. Missing information is not replaced with an average or guessed value.

Evidence grades are translated into comparison weights: A = 1.00, B = 0.72, C = 0.42. The result displays evidence coverage and confidence separately from the match index. Characters with too few comparable dimensions remain in the character archive but are not assigned a misleading rank. Annabel remains unranked in both result systems because the current profile has too little evidence.

The comparison table shows the user's response profile beside up to three eligible character profiles. A dash means a trait was not scored due to insufficient on-screen evidence.

Compatibility profiles are editorial interpretations of friendship/teamwork style. They do not represent romantic compatibility.

## Language and translation policy

All question prompts, choices, core UI strings, and character summaries are included separately for all eight locales. There is no machine translation at runtime. Spanish is written in broadly understandable neutral Spanish; Portuguese is Brazilian Portuguese; Simplified and Traditional Chinese are provided separately. Character names use localized/common forms where practical and international spellings where clearer.

Native-speaker review is still recommended before a public international launch. Automated checks can confirm completeness, but they cannot guarantee cultural nuance or translation naturalness.

## Art and copyright

This package intentionally does not bundle official anime screenshots, key art, logos, or character illustrations. Result cards use original CSS/canvas decorations and character initials. Replace these with artwork only when you have permission or an appropriate license. The site is an unofficial fan project and is not affiliated with or endorsed by the rights holders.

## Privacy

There are no analytics scripts, tracking pixels, remote font requests, or API calls. The standalone `index.html` makes no network requests to load the app or its quiz data; quiz answers remain in JavaScript memory. Developer mode reads only its own local `data.json`. The language choice is saved locally in the browser. Sharing is initiated only when the visitor presses the share/copy control.

## Version 2.0.3 changes

- Clarified the small percentage in the candidate ranking as an explicitly labelled evidence-coverage value, and labelled the confidence value as well.
- Removed the language-count and total-question-count figures from the home-page information strip; retained a compact character-archive count.

## Version 2.0.0 changes

- Improved screen-reader semantics for answer choices and progress/navigation labels.
- Added arrow-key, Home/End, and 1–4 keyboard selection for answer choices.
- Preserved focus after answer selection and moved focus to the next question/result title after navigation.
- Removed the page-wide live region to avoid repeatedly announcing the entire interface.
- Added localized labels for progress, overview, question navigation, and the load-error state; replaced several English-only Japanese labels with natural Japanese.
- Added a collapsible comparison table for the user's profile and the top three eligible candidates.
- Prevented a trait from appearing in both the “similarities” and “differences” lists.
- Made ranking ties deterministic using coverage, evidence confidence, and stable roster order.
- Improved text wrapping and layout of downloadable result cards for CJK and long localized names.
- Removed the native restart confirmation dialog; restart is available as an explicit action on the results page.
- Expanded structural checks and runtime flow coverage across all eight locales.
- Kept the original question wording, character profile scores, evidence grades, scoring weights, and null-evidence policy unchanged.

## Known limitations before public release

- The eight translations have not yet received independent native-speaker review.
- The character scores are fan interpretations. This release preserves the original 13 character records, scores, confidence grades, episode anchors, and source URLs without changing them; it does not independently re-investigate every score or verify that every external source URL is still live. Review them against the selected canon scope (the 2017 TV anime) before treating the scoring as final.
- Automated DOM-stub tests do not verify visual rendering, all current browsers, real assistive-technology behavior, or actual image export on every device. Perform those checks after deployment.
- Set a canonical URL and social-preview image after choosing a public domain.

## Version 2.0.3 changes

- Added a fully self-contained `index.html` that opens with a double-click and works offline.
- Embedded the same CSS, JavaScript, and quiz data into the standalone HTML; no local server or Python setup is needed for ordinary use.
- Kept `index.dev.html`, `styles.css`, `app.js`, and `data.json` as editable development sources.
- Added embedded-data-first loading with a `data.json` fallback for developer mode.
- Kept the 2.0.0 diagnosis data, character records, questions, scoring formulas, confidence weights, and missing-data handling unchanged.


## v2.0.3
総合診断では、性格の近さと相性の2つのトップ結果を結果ページ上部に横並びで表示します。スマートフォンではコンパクトな2列カード、詳細な比較情報は従来どおり下部に表示します。

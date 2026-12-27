# Study

An installable web app (PWA) for iPhone and Android. The bottom bar has Feed, Desk, Papers and More; Study, Plan, Drill and Settings open from More.

- **Feed:** swipeable cards with spaced repetition (Again / Got it), plus Ask Claude.
- **Study:** read a topic in order, sit timed mini exams, see saved cards.
- **Desk:** exercise sessions with a 25-minute struggle timer, Socratic hints, a photo of your handwritten page, and Claude marking on a 0–3 rubric with disputes and follow-up questions.
- **Papers:** one paper a week, with reading questions, a guide and an explain-it-back check.
- **Plan:** the curriculum as dated weeks, with ticks and *Delay a day / a week* buttons, plus a shareable **Progress** view (bars, checklist, checkpoint scores; image or text).
- **Drill:** timed practice drills with spaced re-tests (done on a laptop with a companion CLI that lives in the private repo), plus a course's units, ticks and mock scores.
- **Notes:** a few living pages from the private repo (`app-data/content/notes.json`), read only.
- **Walk:** five cards by voice, screen on: hear a question, answer out loud, hear what you missed, say "got it" or "again". Also five Japanese phrases at a time by voice (phrases and recordings load from the private repo); progress stays on the device. Recordings: VOICEVOX:玄野武宏 and VOICEVOX:四国めたん. "How did I sound?" (`pron-core.js`) draws your melody next to the model, on the device; it only judges whether a voice is too flat, because tests showed right/wrong on melody is not reliable.
- **Settings:** keys and sync.

**Board** (`board/`) is a second installable app on the same site: tasks, routines and a notice board shared with coding agents. It reads `board/` in the private repo and reuses the Study token. Agents use `board/board.mjs` there.

**Gym** (`gym/`) is a third installable app: a workout logger with a plan maker, a weekly review and recovery estimates. It is built and tested in the private repo `gym-app`; change it there and copy all files here. It does not use the private repo or the token; its data stays on the device. See `gym/README.md`.

**Ankles** (`ankle/`) is a fourth installable app: a knee-to-wall test with an honest verdict and a short training log. No token, no network, data stays on the device. It is built in the private repo `motion-trainer` (`app/ankle`); change it there and copy it here.

Tests: `npm install --include=dev && npm test` (fake GitHub, voice and microphone; layout is not tested).

This repo holds only the app code. **Learning content never goes in here,** not even phrases written for the app: books and courses have their own licences. The cards, problems and every attempt live in a separate **private** GitHub repo, read and written with a fine-grained token stored on the device. Claude calls go straight from the device to the Anthropic API with your own key.

## Install

- **iPhone / iPad:** open the site in Safari → Share → *Add to Home Screen*.
- **Android:** open it in Chrome → menu → *Install app*.

Then open Settings and add:

1. **A GitHub fine-grained token:** only your study repo, permission *Contents: Read and write*.
2. **An Anthropic API key** (optional, for hints, marking and Ask), from console.anthropic.com. Set a spend limit there.

## Data layout (in the private repo)

```
app-data/content/lemma-deck.txt       cards
app-data/content/japanese.json        Japanese phrases and beat times (Walk)
app-data/audio/ja/*.mp3               Japanese recordings
app-data/content/desk-mfml.json       problems + "What you need" panels
app-data/attempts/<book>-<id>.json    written by the app
app-data/lemma-progress.json          written by the app
app-data/content/schedule.json        the week-by-week plan (built by scripts/build_schedule.py)
app-data/plan.json                    ticks and delays, written by the app
app-data/content/drills.json          drill catalog and units (optional; enables Drill)
app-data/drills/attempts.json         drill attempts, written by the laptop CLI (read-only here)
app-data/drills/app.json              unit ticks, mock scores, hand-logged attempts, written by the app
```

Changes are batched into one commit on `main` about 20 seconds after you stop, or when the app goes to the background. Offline changes wait on the device and sync later.

## Files

`index.html` (shell, tabs, settings) · `hub.js` (GitHub sync, Claude API, settings) · `bridge.js` (connects each screen to the hub) · `feed.html` (Feed and Study) · `desk.html` (Desk) · `papers.html` (Papers) · `plan.html` (Plan) · `drill.html` (Drill) · `sw.js` (offline) · `vendor/mathjax` (MathJax 3.2.2, Apache-2.0, bundled so no third-party script runs next to your keys).

# Krikbuzz Live UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the whole look and navigation of the web app with the approved Almond & Oxblood design, without losing a feature and without touching the server.

**Architecture:** The live engine (connection, stores, over arithmetic, headlines) stays as it is. New screens are built on top of it, in ten steps that each leave the app working and every test green. The look moves over from the approved preview as one stylesheet, so it is the look that was approved. The 3D ball comes last, in code that is only loaded when the page is idle.

**Tech Stack:** React 19, Vite 8, Tailwind 4, React Router 8, TanStack Query 5, Zustand 5, Vitest 5. New: `three@0.188.0` (MIT), `@fontsource-variable/anek-latin@5.3.1` (OFL-1.1). Leaving: `@fontsource/dm-sans`, `@fontsource/fraunces`.

**Design:** [specification](../../KRIKBUZZ-UI-UX-DESIGN-SPECIFICATION.md), [colours](../../KRIKBUZZ-COLOR-PALETTES.md), [clickable preview](../../ui-prototype/index.html).

## Global Constraints

- Only `web/` and `docs/` change. No change to `api/`, the database, `render.yaml` or the WebSocket messages.
- Runs, wickets, overs, run rate, required rate, target, result, points and ranks come from the server. The browser never calculates a rate.
- Over numbers are 0-based in the API and in code, 1-based on screen and in `?over=`.
- Prediction ranges are `0-5`, `6-10`, `11+` in the API and `0–5`, `6–10`, `11+` on screen.
- Every colour is a token from section 7 of the specification. No hex value outside `styles/index.css`, `public/theme.js`, `index.html` and the leather of the ball.
- Smallest target 44 × 44 px, segments 40. Smallest text 13 px, the chat count 12.
- Sentence case. No capitals for labels, no arrows after words, no middle dots between facts. No betting words, no real team names.
- First JavaScript at most 130 kB compressed, styles at most 15 kB, the 3D ball at most 145 kB and never part of the first download.
- The Content-Security-Policy in `web/vercel.json` does not change. No inline script.
- The refusal of Ask stays word for word: "I don't have that in this match's data."
- Commit messages end with the attribution lines the session gives.

---

## How this plan works

**The code is already written.** While planning, every step was built and tested in a copy of the repository outside your project. What each step changes is stored as a patch in [2026-12-25-ui-redesign/](2026-12-25-ui-redesign/), so nobody has to guess and nothing has to be typed twice. Your app has not been changed.

Each step was replayed on a clean copy of commit `e95d00f`, in this order. After every single step the type check, the linter and the complete test suite passed.

| Task | Patch | Files | Lines | Tests that pass after it |
|---|---|---|---|---|
| 1. Colours, lettering, light and dark | [01-colours-and-lettering](2026-12-25-ui-redesign/01-colours-and-lettering.patch) | 11 | +425 −210 | 427 |
| 2. The words, worked out from the balls | [02-words-from-the-balls](2026-12-25-ui-redesign/02-words-from-the-balls.patch) | 10 | +317 −12 | 452 |
| 3. Shared parts | [03-shared-parts](2026-12-25-ui-redesign/03-shared-parts.patch) | 10 | +198 −29 | 452 |
| 4. Predict, three seconds to undo | [04-predict](2026-12-25-ui-redesign/04-predict.patch) | 7 | +431 −162 | 461 |
| 5. Chat and Ask | [05-chat-and-ask](2026-12-25-ui-redesign/05-chat-and-ask.patch) | 7 | +180 −219 | 461 |
| 6. The match page | [06-match-page](2026-12-25-ui-redesign/06-match-page.patch) | 44 | +1505 −1196 | 462 |
| 7. Landing, log in, your page, match control | [07-other-pages](2026-12-25-ui-redesign/07-other-pages.patch) | 23 | +569 −376 | 464 |
| 8. Clear out the old design | [08-clear-out](2026-12-25-ui-redesign/08-clear-out.patch) | 3 | +0 −298 | 464 |
| 9. The ball rolls | [09-the-ball](2026-12-25-ui-redesign/09-the-ball.patch) | 5 | +250 −2 | 465 |
| 10. The landing story | [10-landing-story](2026-12-25-ui-redesign/10-landing-story.patch) | 5 | +313 −6 | 467 |

**In every task the order is the same:** put the new tests in first and watch them fail, then the code, then watch everything pass, then look at it, then commit.

```powershell
# the tests of a step only, and then the rest of it (from the repository root)
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/NAME.patch
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/NAME.patch
```

If a patch does not apply, `main` has moved since `e95d00f`. Run it with `git apply --3way`, solve what is left by hand, and let the tests decide.

**To look at a step:** `docker compose up -d`, then `npm run dev --prefix api` and `npm run dev --prefix web` in two terminals, and open <http://localhost:5173>. The demo match bowls by itself.

---

## What planning corrected in the specification

Building it showed ten places where the specification was wrong, impossible or worse than something simpler. The plan follows the right column.

| Specification | What is true, and what the plan does |
|---|---|
| Scorecard lists "Yet to bat" (C12) | The API does not send the squads, so nobody knows who is left. Left out |
| Font at most 80 kB (16.4) | The Latin letters with both axes are 104 kB. The five files used today are 88 kB together. No extra tool for 24 kB, once, that is then stored on the device |
| Segments are tabs (19.4) | "Predict" would exist twice as a tab, in the bar and in the segment, and a screen reader could not tell them apart. They are toggle buttons in a named group |
| Leaderboard asks every 15 s (C16) | The server already pushes new standings after each scored over. The 60 s of today stay as a safety net |
| The three keys on the landing page save a prediction (S1) | Saving needs the live connection of a match. The keys lead to Predict in the match |
| A crash in "Since you left" shows a message (test of today) | C33 says it is hidden. Now it is, and nothing else on the page notices |
| Feed: "Some balls are missing here" (C9) | Cannot happen: after a gap the server replays every missed ball. Left out |
| News line "Hello, Priya" after log in (C21) | The name appears in the bar at the same moment. Left out |
| Skeleton turns into an error after 15 s (C28) | Requests already end in their own error state. After 5 s it says that the connection is slow |
| First JavaScript 125 kB today (16.4) | Measured: 126.9 kB. The plan ends at 129.7 kB |

---

## File structure

| Folder | New | Changed | Gone |
|---|---|---|---|
| `web/public` | `theme.js`, `ball.webp` | | |
| `web/src/styles` | `components.css` (what each part looks like), `landing.css` | `index.css` (tokens, base) | |
| `web/src/stores` | `settings.ts` | `live-match.ts` (spoken updates moved out) | |
| `web/src/lib` | `chase.ts`, `moments.ts`, `standing.ts`, `chat-lines.ts`, `spoken.ts`, `use-media.ts` | `api.ts` (`keepalive`), `offline-snapshot.ts` (`loadLastMatchId`) | |
| `web/src/components` | `Icon`, `BallMark`, `Segments`, `Sheet`, `Destinations`, `TopBar`, `Fineprint` | `Banner`, `EmptyState`, `Skeleton`, `Composer`, `ConnectionStatus`, `OfflineBanner`, `ErrorBoundary`, `AiMark`, `Wordmark`, `Page` | `Tabs`, `InningsChoice`, `Delivery`, `Stadium` |
| `features/live` | `ScorePanel`, `Crease`, `CompactBar`, `RunsEachOver`, `use-panel-turn.ts` | `LiveView`, `LiveSection`, `OverChart`, `Feed`, `InningsReport`, `SinceYouLeft`, `CopyScore`, `WicketAlerts`, `OfflineScorecard`, `use-over-history.ts` | `ScoreHero`, `ChaseStrip`, `AtTheCrease`, `OverByOver` |
| `features/predict` | `use-prediction.ts`, `PredictKeys`, `PredictCard`, `Results` | `PredictPanel` | |
| `features/scorecard`, `board` | `Compare`, `Leaderboard` | `Scorecard` | `Comparison`, `BoardPanel` |
| `features/matches`, `landing`, `ball` | `MatchList`, `MatchesSheet`; `Hero`, `LiveCard`, `Sections`, `use-innings.ts`, `star.ts`, `story-stage.ts`; `RestingBall`, `load.ts`, `ball-worker.js`, `ball-scene.js`, `seam.ts` | | `LeadMatch`, `MatchRow` |
| `web/src/pages` | `LandingPage`, `MePage` | `AuthPage`, `AdminPage`, `MatchCentrePage`, `NotFoundPage` | `MatchesPage` |

**Not touched, on purpose:** `live-client.ts`, `use-live-feed.ts`, `use-current.ts`, `use-snapshot-saver.ts`, `innings.ts`, `ball.ts`, `story.ts`, `situation.ts`, `predict.ts`, `over-ref.ts`, `queries.ts`, `chat.ts`, `ask.ts`, `auth.ts`, `sw/sw.js`. If one of their tests fails, behaviour is broken: stop and find out why.

---

### Task 0: A branch, and the starting point

**Files:** none

- [x] **Step 1: Start a branch**

```powershell
git switch -c feat/ui-redesign main
```

If something else works in this folder too, give the branch a folder of its own instead: `git worktree add -b feat/ui-redesign .claude/worktrees/ui-redesign main`.

- [x] **Step 2: Know that it was green before you touched it**

```powershell
npm test --prefix web
```

Expected: `Tests  424 passed (424)`. If something fails here, it is not the redesign. If the first test of `a11y` and of `auth` fail with a time limit, the computer is busy: with sixteen test files at once the first test of a large file can miss its limit. Run `npm test --prefix web -- --maxWorkers=4`. It takes as long and passed three times out of three where the plain command failed three times. This is true for every step below.

- [x] **Step 3: Commit the design and this plan**

```powershell
git add docs/KRIKBUZZ-UI-UX-DESIGN-SPECIFICATION.md docs/KRIKBUZZ-COLOR-PALETTES.md docs/ui-prototype docs/ui-spec-assets docs/superpowers
git commit -m "docs: redesign specification, colours, preview and implementation plan"
```

---

### Task 1: Colours, lettering, light and dark

**Files:**
- Patch: `01-colours-and-lettering.patch`
- Create: `web/public/theme.js`, `web/public/ball.webp`, `web/src/stores/settings.ts`, `web/src/styles/components.css`, `web/src/styles/landing.css`
- Modify: `web/src/styles/index.css`, `web/src/main.tsx`, `web/index.html`, `web/vite.config.ts`, `web/vercel.json`, `web/package.json`
- Test: `web/test/settings.test.ts`

**Interfaces:**
- Produces: `useSettings` with `{ theme: 'device' | 'light' | 'dark'; motion: 'normal' | 'less'; celebrations: boolean; spoken: 'key' | 'overs' | 'off'; set(change) }`, and `lessMovement(): boolean`. On `<html>`: `data-theme="light|dark"` and `data-motion="normal|less"`.
- Produces: the utilities `bg-page`, `bg-card`, `text-soft`, `border-line`, `text-err` … and the classes of `components.css` (`card`, `btn solid`, `segs`, `ball b4`, `panel`, `keys`, `h1` …).

**Why it is built like this:** `theme.js` is a file of its own, loaded before the first paint, because the site allows no inline script. The old colour names (`paper`, `quiet`, `red` …) still exist for now and point to the new colours. So every old screen goes on working, already in the new palette, until it is replaced. Task 8 removes them.

- [x] **Step 1: The new font, and the old ones out**

```powershell
npm install @fontsource-variable/anek-latin@5.3.1 --prefix web
npm uninstall @fontsource/dm-sans @fontsource/fraunces --prefix web
```

- [x] **Step 2: The failing test**

```powershell
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/01-colours-and-lettering.patch
npm test --prefix web -- settings
```

Expected: FAIL, `Failed to resolve import "../src/stores/settings"`.

- [x] **Step 3: The code**

```powershell
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/01-colours-and-lettering.patch
```

- [x] **Step 4: Everything passes**

```powershell
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web; npm run build --prefix web
```

Expected: no type or lint output, `Tests  427 passed`, a build.

- [x] **Step 5: Look at it.** Open the app. The old layout stands there in almond and oxblood, in the new lettering. Change your device to dark: the page follows at once, and a reload does not flash white.

- [x] **Step 6: Commit**

```powershell
git add -A web; git commit -m "feat(web): Almond and Oxblood colours, Anek lettering, light and dark"
```

---

### Task 2: The words, worked out from the balls

**Files:**
- Patch: `02-words-from-the-balls.patch`
- Create: `web/src/lib/chase.ts`, `moments.ts`, `standing.ts`, `chat-lines.ts`, `spoken.ts`
- Modify: `web/src/stores/live-match.ts`
- Test: `web/test/panel-words.test.ts`, `moments.test.ts`, `standing.test.ts`, `spoken.test.ts`

**Interfaces:**
- Consumes: `Situation` from `lib/situation.ts`, `Over`, `cardOf`, `oversOf`, `runsAfter` from `lib/innings.ts`, `useSettings` from Task 1.
- Produces:
  - `equation(s: Situation): string`, for example "Need 73 from 52 balls"
  - `outWords(innings: Ball[], oversPerInnings): string | null`, "Out: V. Naik, 38 from 30 balls" until the next ball
  - `progress(s, theirs: number | null): { share; marker; label }`
  - `atThisStage(first: Ball[] | null, legal): number | null`, `verdict(mine, theirs, other): string`, `paceLines(s, first, theirs): string[]`
  - `moments(mine: Ball[], oversPerInnings, first?, team?): Moment[]`, newest first; `BIG_OVER = 15`
  - `standing(response, myId?): { title; hint }`, `movedPlaces(before, now): Map<string, number>`
  - `withMatch(messages, balls, oversPerInnings): ChatLine[]`
  - `spoken(prev, ball, level): string | null`

**Why it is built like this:** these are plain functions without a screen, so every rule can be tested with a short line of balls such as `bowl('4 4 0 1 1 0')`. The rates in `paceLines` are the server's own numbers, only formatted.

- [x] **Step 1: The failing tests**

```powershell
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/02-words-from-the-balls.patch
npm test --prefix web -- panel-words moments standing spoken
```

Expected: FAIL, four files cannot resolve their import.

- [x] **Step 2: The code, and everything passes**

```powershell
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/02-words-from-the-balls.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web
```

Expected: `Tests  452 passed`.

- [x] **Step 3: Commit**

```powershell
git add -A web; git commit -m "feat(web): key moments, chase words, standings and spoken updates"
```

---

### Task 3: Shared parts

**Files:**
- Patch: `03-shared-parts.patch`
- Create: `web/src/components/Icon.tsx`, `BallMark.tsx`, `Segments.tsx`, `Sheet.tsx`, `web/src/lib/use-media.ts`
- Modify: `web/src/components/Skeleton.tsx`, `Banner.tsx`, `EmptyState.tsx`, `web/src/lib/api.ts`, `web/test/setup.ts`

**Interfaces:**
- Produces: `<Icon name size?>`; `<BallMark ball fresh?>`, `<OverMarks balls toCome? fresh?>`; `<Segments label options value onChange>` (toggle buttons), `<Choice …>` (radio buttons, for settings), `<Panel id>`, `moveFocus(event, choose)`; `<Sheet title onClose>`; `<Skeleton lines? label? className?>`; `<RetryButton onClick label?>`; `useMedia(query): boolean`; `apiPost(path, body, keepalive?)`.

**Why it is built like this:** `Sheet` is the browser's own `<dialog>`. It keeps the focus inside, closes with Escape and gives the focus back, without a library. jsdom has no `showModal`, so `test/setup.ts` adds a small one. A skeleton waits 200 ms before it shows, so fast answers never flash grey.

- [x] **Step 1: The patch, and everything still passes.** These parts have no screen of their own yet; the tests of the next tasks use them.

```powershell
git apply docs/superpowers/plans/2026-12-25-ui-redesign/03-shared-parts.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web
```

Expected: `Tests  452 passed`.

- [x] **Step 2: Commit**

```powershell
git add -A web; git commit -m "feat(web): icons, ball marks, segments, sheets and loading bars"
```

---

### Task 4: Predict, with three seconds to undo

**Files:**
- Patch: `04-predict.patch`
- Create: `web/src/features/predict/use-prediction.ts`, `PredictKeys.tsx`, `PredictCard.tsx`, `Results.tsx`
- Modify: `web/src/features/predict/PredictPanel.tsx`
- Test: `web/test/prediction-undo.test.tsx` (new), `predict-panel.test.tsx`

**Interfaces:**
- Consumes: `apiPost(…, keepalive)`, `moveFocus`, `Sheet`, `Skeleton`, `Icon`.
- Produces: `usePrediction(match, current): NextOver` with `{ over, ballsLeft, seen, countOf, locked, held, saving, problem, choose, undo, guest }`, `HOLD_MS = 3000`; `<PredictCard match current>` for Task 6; `<Results matchId>` for Task 7.

**This is the most delicate new behaviour.** A choice waits in the browser for three seconds and is then sent. It is sent **at once** when one ball or less is left, when the last ball of the over lands, when the fan opens another section, when the page is closed or put in the background. Each of these has its own test. In review, look first at the two effects in `use-prediction.ts`.

- [x] **Step 1: The failing tests**

```powershell
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/04-predict.patch
npm test --prefix web -- predict
```

Expected: FAIL, among others `Unable to find role "radio"`.

- [x] **Step 2: The code, and everything passes**

```powershell
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/04-predict.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web
```

Expected: `Tests  461 passed`.

- [x] **Step 3: Look at it.** Log in and open Predict. Press a range: it goes down, "Locking in", a line runs out. Undo it. Press again and change to Chat at once: back in Predict it says "Locked in".

- [x] **Step 4: Commit**

```powershell
git add -A web; git commit -m "feat(web): prediction keys, with three seconds to undo"
```

---

### Task 5: Chat and Ask

**Files:**
- Patch: `05-chat-and-ask.patch`
- Modify: `web/src/components/Composer.tsx`, `web/src/features/chat/ChatPanel.tsx`, `web/src/features/ask/AskPanel.tsx`
- Test: `web/test/chat-panel.test.tsx`, `ask-panel.test.tsx`, `voice.test.tsx`, `over-history.test.tsx` (two lines)

**Interfaces:**
- Consumes: `withMatch` (Task 2), `OverMarks`, `Segments`, `Skeleton` (Task 3).
- Produces: `<ChatPanel match>` and `<AskPanel match>` as before. Same requests, limits and messages.

**In review:** user text is still rendered as plain text only. The ball marks beside a shared over come from the recorded balls on this device, never from the message, so nobody can post a made-up score that looks official. A test covers both.

- [x] **Step 1: The failing tests**

```powershell
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/05-chat-and-ask.patch
npm test --prefix web -- chat-panel ask-panel over-history
```

Expected: FAIL.

- [x] **Step 2: The code, and everything passes**

```powershell
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/05-chat-and-ask.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web
```

Expected: `Tests  461 passed`.

- [x] **Step 3: Commit**

```powershell
git add -A web; git commit -m "feat(web): chat bubbles with match dividers, answers with their facts"
```

---

### Task 6: The match page

The largest step, because the frame and what stands in it only make sense together. **Review it in this order:** `LiveView.tsx` (the frame), `ScorePanel.tsx`, `OverChart.tsx` and `RunsEachOver.tsx`, `Feed.tsx`, `Scorecard.tsx` and `Compare.tsx`, `Leaderboard.tsx`, then the small ones.

**Files:**
- Patch: `06-match-page.patch`
- Create: `components/Destinations.tsx`, `TopBar.tsx`, `Fineprint.tsx`; `features/live/ScorePanel.tsx`, `Crease.tsx`, `CompactBar.tsx`, `RunsEachOver.tsx`, `use-panel-turn.ts`; `features/scorecard/Compare.tsx`; `features/board/Leaderboard.tsx`; `features/matches/MatchList.tsx`, `MatchesSheet.tsx`; `features/ball/RestingBall.tsx` (a still picture for now)
- Modify: everything else in `features/live` that the table above names, `Scorecard.tsx`, `ConnectionStatus.tsx`, `OfflineBanner.tsx`, `AiMark.tsx`, `Wordmark.tsx`
- Delete: `Tabs.tsx`, `InningsChoice.tsx`, `ScoreHero.tsx`, `ChaseStrip.tsx`, `AtTheCrease.tsx`, `OverByOver.tsx`, `Comparison.tsx`, `BoardPanel.tsx`
- Test: `match-centre`, `over-history`, `tabs`, `board-panel`, `section-crash`, `summary-card`, `offline-ui`, `a11y`

**Interfaces:**
- Consumes: everything from Tasks 1 to 5.
- Produces: `<ScorePanel match current onTeam?>`, `<ThisOver current>`, `<Crease current>`; `<OverChart overs other? total top selected team following onSelect>`, used again by Task 7; `turn(element, change)`; `<TopBar actions? className?>`, `<Fineprint>`; `<MatchList matches current?>`.
- Addresses: `?tab=` is `live` (left out), `scorecard`, `compare`, `predict`, `board`, `chat`, `ask`. **`?tab=board` keeps working** and opens the leaderboard inside Predict. `?over=` is unchanged. `?sheet=matches` is new.

**Things that must stay true, each with a test:**
- An open over never changes the score, the chase, the prediction or the copied text.
- A crash in one section leaves the score and the other sections working.
- When the network goes, the notice says when the numbers were saved; when it returns, it says so once.
- The chart is one stop for the Tab key. A finger that scrolls the page opens nothing.

- [x] **Step 1: The failing tests**

```powershell
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/06-match-page.patch
npm test --prefix web -- match-centre over-history tabs board-panel
```

Expected: FAIL in all four files.

- [x] **Step 2: The code, and everything passes**

```powershell
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/06-match-page.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web
```

Expected: `Tests  462 passed`.

- [x] **Step 3: Look at it, beside the [preview](../../ui-prototype/index.html).** At 390 × 844: everything from the status to the bars is visible without scrolling. At 1440 × 900: the score panel stands at the left and stays there in all five destinations. Slide along the chart. Wait for a wicket: the panel turns over, names the batter, and turns back.

Between this step and the next, the name in the top bar leads to a page that does not exist yet. That is expected on the branch.

- [x] **Step 4: Commit**

```powershell
git add -A web; git commit -m "feat(web): the match page: score panel, runs each over, five destinations"
```

---

### Task 7: Landing page, log in, your page, match control

**Files:**
- Patch: `07-other-pages.patch`
- Create: `pages/LandingPage.tsx`, `pages/MePage.tsx`, `features/landing/Hero.tsx`, `LiveCard.tsx`, `Sections.tsx`, `use-innings.ts`
- Modify: `App.tsx`, `main.tsx`, `components/Page.tsx`, `ErrorBoundary.tsx`, `lib/offline-snapshot.ts`, `AuthPage.tsx`, `AdminPage.tsx`, `MatchCentrePage.tsx`, `NotFoundPage.tsx`
- Delete: `MatchesPage.tsx`, `LeadMatch.tsx`, `MatchRow.tsx`
- Test: `landing.test.tsx` (new), `matches-page`, `auth`, `a11y`, `offline-ui`

**Interfaces:**
- Consumes: `OverChart`, `OverMarks`, `MatchList`, `turn`, `Results`, `WicketAlerts`, `useSettings`.
- Produces: `<Page wide?>`, which now renders `<main>` itself; `loadLastMatchId(): string | null`; `useInningsSoFar(match): Ball[]`; `<Hero actions card>`. New address `/me`.

**In review:** the landing page still lists every match the old first page listed, in the same groups, with the same offline behaviour. Log out moved from the header to `/me`. An app opened from the Home Screen goes to the match watched last; the wordmark leads back here.

- [x] **Step 1: The failing tests**

```powershell
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/07-other-pages.patch
npm test --prefix web -- landing matches-page auth
```

Expected: FAIL.

- [x] **Step 2: The code, and everything passes**

```powershell
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/07-other-pages.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web
```

Expected: `Tests  464 passed`.

- [x] **Step 3: Look at it.** `/`, `/login`, `/signup`, `/me` as a fan and as a guest, `/admin`, and an address that does not exist, each in light and dark.

- [x] **Step 4: Commit**

```powershell
git add -A web; git commit -m "feat(web): landing page, log in, your page and settings, match control"
```

---

### Task 8: Clear out, and the first possible release

**Files:**
- Patch: `08-clear-out.patch`
- Delete: `web/src/components/Delivery.tsx`, `Stadium.tsx`, and the old names in `web/src/styles/index.css`
- Modify: `docs/03-ui-ux-design.md`, `docs/16-ui-build-spec.md`, `README.md`

- [x] **Step 1: The patch, and everything still passes**

```powershell
git apply docs/superpowers/plans/2026-12-25-ui-redesign/08-clear-out.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web; npm run build --prefix web
```

Expected: `Tests  464 passed`.

- [x] **Step 2: Nothing uses an old name.** Expected: no output.

```powershell
git grep -nE "(text|bg|border)-(paper|leaf|quiet|rule|sage|butter|mist)|font-display|btn-line|max-tab:" -- web/src
```

- [x] **Step 3: The two old design documents.** Put this line under the title of [03-ui-ux-design.md](../../03-ui-ux-design.md) and [16-ui-build-spec.md](../../16-ui-build-spec.md), and change nothing else in them: they are history now.

```markdown
> **Replaced on 25 December 2026** by the [design specification](KRIKBUZZ-UI-UX-DESIGN-SPECIFICATION.md). Kept to show how the first design was thought out.
```

In `README.md`, change the description of document 03 in the table (line 39: "The scorebook design as built …") to `The first design, replaced on 25 December`, and add a row for the specification. In `docs/04-tech-stack.md`, line 43, change the fonts to `Anek Latin` and add a row for `three`: "the 3D ball, loaded on demand; plain CSS cannot bend a row of stitches off a ball". `docs/08-project-structure-coding-standards.md`, line 69: add `components.css` and `landing.css`. The entry in the README's log about the scorebook stays: it is history, and it says who built what.

- [x] **Step 4: Commit**

```powershell
git add -A web docs README.md; git commit -m "chore(web): remove the old design"
```

- [x] **Step 5: A decision for the owner.** The owner chose to add Tasks 9 and 10 first. From here on the redesign is complete without 3D: every feature is there and the ball is a still picture. It can go live now, with Tasks 9 and 10 as a second release, or wait for them. Do the checks of Task 11 before either release.

---

### Task 9: The ball rolls

**Files:**
- Patch: `09-the-ball.patch`
- Create: `web/src/features/ball/ball-scene.js` and `ball-scene.d.ts`, `load.ts`
- Modify: `web/src/features/ball/RestingBall.tsx`, `web/package.json`
- Test: `web/test/ball-roll.test.tsx`

**Interfaces:**
- Produces: `loadBall(): Promise<module | null>`, `null` when the device should not get 3D; `rollOf(ball, celebrate): { turns; ms; jump }`; `LEATHER`.

**Why it is built like this:** `ball-scene.js` is the file from the approved preview, moved. It is plain JavaScript with a small type file, because it was tuned by eye and a rewrite would only add risk. `load.ts` is the only door to it: the page must be idle, data saver off, the connection better than 2G, and the second frame drawn in under 50 ms. Otherwise the still picture stays, and nobody misses anything.

> **Built differently, see [What building it showed](#what-building-it-showed).** The patch draws the ball on the page itself, and that froze the page for a second. In the built code it is drawn in a worker: `ball-worker.js` and `seam.ts` are new, `ball-scene.d.ts` is gone, `loadBall()` gives `{ rest, mount } | null`, and `test/ball-load.test.tsx` covers slow, failing and refusing devices. Do not apply the patch to a fresh branch without that change.

- [x] **Step 1: The library**

```powershell
npm install three@0.188.0 --prefix web
```

- [x] **Step 2: The failing test**

```powershell
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/09-the-ball.patch
npm test --prefix web -- ball-roll
```

Expected: FAIL, `rollOf is not a function`.

- [x] **Step 3: The code, and everything passes**

```powershell
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/09-the-ball.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web; npm run build --prefix web
```

Expected: `Tests  465 passed`. In the build output `ball-scene-….js` is a file of its own, about 141 kB compressed, and the first `index-….js` has not grown by more than 2 kB.

- [x] **Step 4: Look at it.** The ball rolls a little with each delivery, longer on a four, and jumps on a six. In `/me` switch Celebrations off: it only rolls. Switch Movement to Less: it stands still and turns to its new place.

- [x] **Step 5: Commit**

```powershell
git add -A web; git commit -m "feat(web): the ball rolls with every delivery"
```

---

### Task 10: The landing story

**Files:**
- Patch: `10-landing-story.patch`
- Create: `web/src/features/landing/story-stage.ts`, `star.ts`
- Modify: `web/src/features/landing/Hero.tsx`, `web/src/pages/LandingPage.tsx`
- Test: `web/test/landing-story.test.ts`

**Interfaces:**
- Consumes: `loadBall()`, `mount()` and `uOf()` from `ball-scene`, `useInningsSoFar`.
- Produces: `class Story` with `set(balls)`, `dress()`, `size()`, `dispose()`; `marksOf(balls)`, `starOf(balls)`.

**Why it is built like this:** the first screen is ordinary HTML and is complete without 3D. The story switches on only when the 3D code has arrived and the fan has not started to scroll, so the page never jumps under a reading eye. `dispose()` gives the 3D context back, because browsers allow only a few.

> **Built differently.** The scene lives in the worker of Task 9, so `Story` receives a `Scene` that passes messages on. The plain screen and the story now share one layout, and the picture lies exactly where the 3D ball first appears. `test/landing-hero.test.tsx` covers starting, not starting and losing 3D.

- [x] **Step 1: The failing test**

```powershell
git apply --include="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/10-landing-story.patch
npm test --prefix web -- landing-story
```

Expected: FAIL, the import cannot be resolved.

- [x] **Step 2: The code, and everything passes**

```powershell
git apply --exclude="web/test/*" docs/superpowers/plans/2026-12-25-ui-redesign/10-landing-story.patch
npm run typecheck --prefix web; npm run lint --prefix web; npm test --prefix web; npm run build --prefix web
```

Expected: `Tests  467 passed`.

- [x] **Step 3: Look at it.** Scroll the landing page slowly down and back up, on a wide window and at 390 × 844, in light and dark. Turn the ball with the mouse and with the arrow keys. With Movement on Less only the first and the last picture are there.

- [x] **Step 4: Commit**

```powershell
git add -A web; git commit -m "feat(web): every stitch is one ball"
```

---

### Task 11: Proof

What a test in a terminal cannot show. **Files:** `docs/reports/ui-redesign-check.md`, with one line for each row below: what was checked, on what, the result.

- [ ] **Step 1: Sizes.** `npm run build --prefix web`. First JavaScript ≤ 130 kB, styles ≤ 15 kB, `ball-scene` ≤ 145 kB, all compressed.
- [ ] **Step 2: A preview link.** Push the branch. Vercel builds a preview of it, with the real security headers.

```powershell
git push -u origin feat/ui-redesign
```

**The preview cannot reach the server until the server knows its address.** The API answers only the origins in `CORS_ORIGINS`. On Render, add the address of the preview at the **end** of that list, after the live site: the first `https` address in it is also the contact for wicket alerts. The service restarts, and the demo match goes on. **Take the address out again after the release.** The preview works on the real database, so predictions and chat messages made there are real.

Then open the browser console on `/` and on a match: no red line.

- [ ] **Step 3: Lighthouse** on the preview link, mobile, `/` and a match: largest paint ≤ 2.0 s, layout shift ≤ 0.05, accessibility 100.
- [ ] **Step 4: Ten minutes with the demo match** open on Live, untouched. Nothing jumps, nothing tires the eye. In Match control press "Bowl six": the page stays readable and ends in the right state.
- [ ] **Step 5: A real, inexpensive Android phone.** All five destinations with one thumb. Type in Chat: the composer sits on the keyboard. Slide on the chart and scroll the page over it. Airplane mode for a minute, then back.
- [ ] **Step 6: An iPhone.** The same, in Safari and from the Home Screen. It should open in the match watched last.
- [ ] **Step 7: A screen reader**, TalkBack or NVDA: on opening, at a wicket and at the end of an over the score is spoken; the chart can be read over by over.
- [ ] **Step 8: Colour.** Chrome, Rendering, "Emulate vision deficiencies", each of the four: wicket, four, six, the open over and the status can still be told apart.
- [ ] **Step 9: Five people who follow cricket.** Criteria 1 to 4 in section 23 of the specification. Write down what they say, not what you expected.
- [ ] **Step 10: Commit the report.** Fix what was found, each fix with a test, before the release.

---

### Task 12: Release

- [ ] **Step 1:** Open a pull request from `feat/ui-redesign` to `main`. CI must be green.
- [ ] **Step 2:** The owner looks at the Vercel preview and says yes. **Only then** merge.
- [ ] **Step 3:** After the deploy, open the live site in a browser that has the old version stored: after one reload the new design is there, not a mixture. The service worker's version changes by itself with every build.
- [ ] **Step 4:** Log in, predict, chat, ask and switch wicket alerts on, once, on the live site. Then take the preview's address out of `CORS_ORIGINS`.

**If something is badly wrong:** choose "Instant Rollback" on the project page in Vercel, or run `vercel rollback`. On Vercel's free plan this reaches **only the deployment directly before**. So after the release do not deploy anything else until you are sure. The server and the database were never changed, so the old site works at once, and saved scorecards keep their format in both directions.

---

## What this plan leaves out, and why

| Left out | Why, and when it is worth doing |
|---|---|
| Automated browser tests with Playwright | The project does not have it, and it is a decision of its own. The scans of this plan were run by hand. Worth it before the next large change |
| Points across all matches on `/me` | Needs a new server endpoint |
| Settings stored with the account | Needs the server |
| A smaller font file | Needs a tool that the project does not have, for 24 kB once |
| Overs grouped in fives for long matches | All matches have twenty overs |

---

## What was checked while planning, and what was not

**Checked**, on 25 December 2026, in a fresh clone of the repository, with exactly the commands above:

- All ten patches apply in order. Type check and linter are silent and every test passes after each of them: 424 at the start, 467 at the end.
- The production build: first JavaScript 129.7 kB, styles 10.6 kB, 3D ball 141.0 kB, compressed. **The first is close to its limit of 130.** Anything added to the first download needs something taken out.
- axe, WCAG 2.2 A and AA, in Chrome: no findings on any page or section, light and dark, at 390 and 1440 px.
- No sideways scrolling at 320, 360, 390, 820, 1024 and 1920 px.
- At 390 × 844 the chart ends above the navigation bar, at 360 × 640 the bowler does.
- `10/0`, `99/9`, `100/0`, `199/9` and `200/10` fit at seven window sizes, never touch the ball, and never change the height of the panel.
- The 3D ball works under the site's real security headers, without a violation.
- A six, a wicket and the whole landing story, looked at in simulated play.

**Not checked while planning:** the real server (since then watched read only, see above; logging in, predicting, chat and Ask against it are still open), a real phone, Safari and Firefox, a screen reader, a slow network, a long match, and real people. That is what Task 11 is for. It is not a formality.

## What building it showed

Tasks 0 to 10 were built on 25 December 2026 on `feat/ui-redesign`. Every step passed as planned. Looking at each page, and watching the real live match through a read-only copy of the page, found faults that no test had caught. They are fixed in commits of their own, so the patches in the folder are the code **before** these fixes:

| Fault | Fix |
|---|---|
| The chat area was 78 px too tall, and the composer covered the newest message | Chat and Ask fill exactly the space between the two bars |
| The chat list lost the newest message when a phone keyboard opened or a wicket was put between the messages | It follows its own size, with a test |
| On the "not found" page words ran over the ball | The ball lies under the words |
| **With real data the page jumped.** An over with a wide has seven deliveries; they wrapped and pushed the page down by 38 px. Layout shift 1.6 in four minutes | An over always fits one line, lines keep their place when the strike changes, placeholders are as tall as what replaces them. Now 0.003 on a phone and 0.02 on a wide screen, as browsers count it |
| "Out: D. Chatterjee, 138 from 60 balls" wrapped on small phones and made the panel taller | One line at any width: a long sentence gets smaller letters |
| A box around "Connecting": the style name `ring` is also one of Tailwind's | Renamed. All 119 names were checked against Tailwind's |
| In the first innings of a new match the chart offered to show the **previous** match as the other side | Only the same match is offered |
| The landing page said "48 balls bowled" after eight overs, and an upcoming match cut off the second team | "Mumbai bat next", and short names |
| In Match control the text touched the edge of the card, and the header had two heights | The card stands around the table; one height everywhere |
| **Building the 3D ball froze the page for 1.2 s** on a fast laptop and 2.3 s on one slowed six times, just when a fan starts to tap. A third of it is the light in the leather, the rest is compiling | The ball is built and drawn in a worker. The page has no long task any more on the laptop. Slowed six times its longest is about 200 ms, the same with and without the ball: that is the app starting, not the ball. A browser that cannot draw in a worker keeps the picture |
| When the landing story began, the page shifted by 0.07 on a phone and 0.09 on a wide screen, and the ball changed its size and turn | The next section no longer reaches into the first screen; picture and 3D ball have one size, place and pose. Now 0.00 |
| The focus ring and the touch area of the ball were larger than the ball and lay over the score | They follow the ball as it is seen, under the card |
| With real data the score card on the landing page grew when it arrived, 0.045 | Its height is reserved while it loads: 0.02 on a phone, 0.00 on a wide screen |
| On a slow connection the short prediction card worked before the balls had arrived, and a press went to over 1 of the **next** innings. Found by an automatic review of the first pull request | Like the Predict section, it shows that it is loading until the balls say which over is next |
| A prediction made right after the last ball of an innings waited three seconds for Undo, but the next innings starts after 2 to 2.8. After "all out" the page even offered an over that is never bowled, and an over that began with a wide counted as closing | One function says how many balls are left, also across innings. With none left the choice is sent at once |

**Measured at the end of Task 10:** 484 tests. First JavaScript 129.9 kB, styles 10.9 kB, the 3D ball in its worker 140.3 kB, compressed. axe: 60 of 60 scans of the pages clean, and 16 of 16 along the landing story. Scrolling the story draws 85 to 122 pictures a second, also slowed four times. The first download then had 0.1 kB left of its 130, and merging the reconnect of a silent feed from `main` went over it. So the log-in and sign-up page now loads on demand, like `/me` and `/admin`: 129.2 kB. With the two faults of the prediction card fixed: 501 tests.

## Where each part of the specification is built

| Section | Task |
|---|---|
| 4 Information architecture, 6 Navigation | 6, 7 |
| 7 Colour, 8 Typography, 9 Grid | 1 |
| 10 Components: C0 | 6 (picture), 9 (rolls), 10 (story) |
| C1 to C12, C16, C19, C20, C32, C33 | 6, with the words from 2 and the parts from 3 |
| C13 to C15 | 4 |
| C17, C18 | 5 |
| C21 Notifications | 6 |
| C22 to C24, C34, C35 | 7, C35 also 10 |
| C25 to C31 | 3, 6 |
| 11 Screens S1, S9 to S11, S13 | 7 |
| S2 to S8, S12 | 4, 5, 6 |
| 13 Responsive, 14 Interaction | 1, 4, 6 |
| 15 Motion | 1, 6 (wicket, new innings), 9, 10 |
| 16 Loading, 17 Real-time, 18 States | 3, 6, 7, 9 |
| 19 Accessibility | every task; proof in 11 |
| 23 Acceptance criteria, 24 Checklist | 11 |


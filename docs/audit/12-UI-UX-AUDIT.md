# 12 · Interface and accessibility audit

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

## Verdict

The interface is a strength. It has its own character, works at phone, tablet and desktop size, and handles loading, empty, error and offline states with care. The issues are small.

**Checked:** the home page at 375 px and the match page at 375, 768 and 1280 px on the live link; the source of every screen; the automated accessibility tests.
**Not checked:** Predict and Chat while logged in on the live link, a real phone, a real screen reader, Safari and Firefox.

## Layout

| Width | Result (LIVE) |
|---|---|
| 375 px | Score, overs and last over fit the first screen. Six tabs in a bar at the bottom. No sideways scroll |
| 768 px | Tabs move to the top. The over chart is fully visible |
| 1280 px | Score and illustration side by side, good line lengths |

The order of information is right: the score is by far the largest thing on the page, followed by the last over, the batters, and history.

## States

| State | Present? | Notes |
|---|---|---|
| Loading | Yes | Placeholders in the shape of the content, so little jumps |
| Empty | Yes | Each panel says what will appear |
| Error | Yes | Message with a retry. Three levels of error boundary keep the rest alive |
| Offline | Yes | The last scorecard, marked with its time |
| Reconnecting | Yes | Visible status, then "Caught up N balls" |
| **Stalled** | **No** | The page can say "Live" with nothing arriving (KB-23) |

## Accessibility

| Area | Result |
|---|---|
| Keyboard | Tabs work with arrows, Home and End. Skip link. Focus moves on navigation |
| Screen reader | Only key moments are announced, not every ball. A good decision |
| Contrast | 4.8 to 10.9 to 1 by the project's own figures, above the 4.5 minimum |
| Reduced motion | Respected |
| Automated checks | No violations in the tests. One test fails because of its date, not because of the page (KB-04) |
| Touch targets | Bars in the over chart are 17 px wide at 375 px. The guideline is 24 px. The previous and next buttons do the same job, which the guideline allows (KB-39) |

## Performance

| Item | Measured |
|---|---|
| JavaScript | 403 kB, 126 kB compressed, in **one file** |
| CSS | 42 kB, 9 kB compressed |
| Fonts | Five files, 14 to 23 kB each |

This is acceptable on mobile data. The admin page and login forms are sent to everyone and could load on demand (KB-34).

**Rendering.** Replayed balls are applied together, not one by one. Lists are capped at 600 balls, 200 chat messages and 30 answers, so a long session does not grow without limit.

**KB-30 · Saving on every ball.** The offline copy, about 150 kB of text, is written again after each ball, and that work blocks the page. On a cheap phone it can cause a small stutter every 2.4 s. Saving every 10 s, and when the page is hidden, would be enough.

## Data use

**KB-14 · Polling next to a live connection.**

| Request | How often | Better |
|---|---|---|
| My predictions | Every 5 s on **every** tab, for every logged-in fan | Only after an over is scored |
| Leaderboard | Every 15 s, and again after each over | Use the list the server already pushes |
| Match list | Every 5 s | Fine on the home page, every 10 s would do |

The server pushes the new standings, but [use-live-feed.ts](../../web/src/features/live/use-live-feed.ts) ignores them and asks again. About 50 logged-in fans are enough to fill the database pool this way.

**Fixed on the P1 branch.** The page uses the pushed standings, and asks for "my points" only after an over it has a prediction in.

## Installable app

| Item | Result |
|---|---|
| Manifest and icons | Present |
| Offline scorecard | Works by code and by your own Chrome test |
| Service worker | The built-in browser I used refused to load it, although the file is served correctly (200, right type). I cannot tell whether that is the test browser's limit. **Check on a real phone** |
| Slow network | The page request has no time limit, so a very slow network waits instead of showing the saved copy (KB-37) |

## Product suggestions, by value

1. **Predict** should always show the next open over and a countdown to the lock.
2. **The Ask panel** could offer three example questions that work, which also guides graders.
3. **`final-2026`** should read "Not started" or "Paused", not "live" (KB-20).
4. **Voice Ask** (bonus) needs one button in the existing panel, using the browser's own speech recognition.

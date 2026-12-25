# 03 · UI/UX Design

> **Replaced on 25 December 2026** by the [design specification](KRIKBUZZ-UI-UX-DESIGN-SPECIFICATION.md). Kept to show how the first design was thought out.

Tags: **[PDF]** · **[REC]** · **[ASM]**. M7 requires: responsive mobile UI, loading/empty/error states, keyboard and screen-reader basics, skeleton loaders, error banners, focus states, labelled buttons, `aria-live` on the score [PDF]. Everything else here is [REC].

This file describes the interface **as built**. It replaced the first design, a dark dashboard called "Floodlights", on Dec 22.

---

## 1. Design idea: the scorebook

Cricket already has a beautiful way to record a match: the printed scorebook. The app is a **digital scorebook**: warm paper, dark green ink, thin rules, a serif for headlines, and one illustration.

| Principle | In practice |
|---|---|
| **The present first** | Team, score, overs and the equation of the chase are the first things on the page and the biggest. |
| **The past is one tap away** | Every over of the innings is a bar. The bar is also the button that opens the over. |
| **Reading back never changes the present** | Choosing an old over changes the story and the feed. The score, the chase, Predict and the copied score always show the match as it is now. |
| **Say only what the cells show** | Headlines such as "A wicket, then a six." are computed from the recorded balls. No invented shots, crowds or chances of winning. |
| **Honest about its age** | Connection state is always a dot and a word. Numbers that are not live say when they were saved. |
| **Colour is a mark, not a mood** | Red means a wicket or the thing you selected. Everything else is ink on paper. |

What the design avoids: cards inside cards, rounded boxes, shadows, gradients, and motion that nobody asked for.

---

## 2. Brand

- **Name:** Krikbuzz Live. **Wordmark:** "krikbuzz" in Fraunces bold italic beside a red cricket ball.
- **Illustration:** a ground at sunset, where the sun is a cricket ball. It is one inline SVG, drawn once, used on the match page and the matches page.
- **Voice:** short, factual, in a fan's words. "Chennai need 155 from 96 balls." "Not a run from the over." "I don't have that in this match's data."

---

## 3. Colour

### 3.1 Tokens

Defined once in [`web/src/styles/index.css`](../web/src/styles/index.css). Tailwind's default colours are switched off, so nothing outside this table can be used by accident.

| Token | HEX | Use |
|---|---|---|
| `paper` | **#FBF6E9** | The page |
| `leaf` | **#FDFAF2** | Delivery cells and inputs, a touch lighter than the page |
| `ink` | **#103F36** | Text, the score, chart bars, the chase strip, buttons |
| `ink-deep` | **#0B2E27** | Ink, hovered |
| `quiet` | **#4F665C** | Labels, times, secondary text |
| `rule` | **#BFCCBB** | Thin dividers (decorative) |
| `edge` | **#748A7C** | Borders of controls |
| `red` | **#C83A21** | Wickets, the current section, errors |
| `orange` | **#F85731** | The selected bar. A fill, never text |
| `sunset` | **#FF613B** | The sun in the illustration |
| `butter` | **#FFE08B** | The numbers that matter on the chase strip |
| `sage` | **#D4E8CE** | A confirmed choice, a success message |
| `mist` | **#C0D3C6** | Secondary text on ink |
| `focus` | **#305AD7** | The focus ring |

### 3.2 The 60-30-10 rule

| Share | Role | Tokens |
|---|---|---|
| **60% dominant** | The sheet | `paper`, `leaf` |
| **30% secondary** | Structure and content | `ink`, `quiet`, `rule`, and the greens of the ground |
| **10% accent** | The moments that matter | `red`, `orange`, `sunset`, `butter`, `sage` |

It is a balance, not a quota. Counting pixels, empty paper takes more than its share (79 to 92% of a page), ink and the greens 6 to 14%, warm colours 2 to 4%: warm is kept for what matters.

### 3.3 Contrast (WCAG 2.2, computed from the tokens)

| Pair | Ratio | Needs |
|---|---|---|
| `ink` on `paper` | 10.9 | 4.5 |
| `quiet` on `paper` | 5.7 | 4.5 |
| `red` on `paper` | 4.8 | 4.5 |
| `paper` on `ink` | 10.9 | 4.5 |
| `butter` on `ink` | 9.1 | 4.5 |
| `mist` on `ink` | 7.5 | 4.5 |
| `ink` on `sage` | 9.1 | 4.5 |
| `focus` on `paper` | 5.5 | 3 |
| `edge` on `paper` (borders) | 3.4 | 3 |
| `orange` on `paper` (bar) | 3.0 | 3 |

`red`, `quiet` and `focus` are not readable on `ink`: on the green strip, text is `paper`, `mist` or `butter`, and the focus ring turns `butter`.

### 3.4 Colour is never the only signal

A delivery always carries its text (`4`, `6`, `W`, `wd`, `nb`, `·`). A wicket is a dot, and a number when there is more than one. The selected over is also underlined. The state of the connection is a word. An over that is not bowled yet is hatched, not just paler.

---

## 4. Typography

Two families, both SIL OFL and self-hosted, so the page makes no request to a font server and works offline.

| Role | Font | Where |
|---|---|---|
| Display | **Fraunces** 400, 700, 700 italic | Page and section headlines, team names, the story of an over, the chase |
| Everything else | **DM Sans** 400, 700 | The score, figures, body text, labels, controls |

- Numbers use tabular figures, so a changing score does not shake.
- The score is `clamp`ed between phone and desktop sizes. Body text is 15 to 16 px. The smallest text is 11 px, above the bars of the chart on the narrowest phones. Inputs are 16 px, so iOS does not zoom.
- Headlines have tight tracking (-0.035em). Small capitals are used only for the line that says which match and innings this is.

---

## 5. Layout and shape

- **One left edge.** The masthead, score, chart and story share it. Maximum width 1120 px.
- **Rules, not boxes.** Sections are separated by a thin line. Corners are square. Circles are used only for the ball, wicket marks and the previous/next buttons.
- **One solid block per page:** the green chase strip.
- **Targets** are at least 44 px high.
- **Breakpoints:** `sm` 376, `tab` 721, `desk` 931. Styles start from the phone.

| Width | Layout |
|---|---|
| Below 721 | One column. The section bar sits at the bottom, within thumb reach. Every fifth over is numbered |
| 721 to 930 | The section line runs under the masthead. Story and delivery cells side by side |
| 931 and up | Two columns below the story: ball by ball, and how the chase compares |

---

## 6. Components

| Component | What it does |
|---|---|
| `ScoreHero`, `ChaseStrip` | Who is batting, the score, the equation or the state of a first innings |
| `AtTheCrease` | Batters, bowler and the over in progress |
| `OverChart` | Runs in every over. One bar is one button |
| `OverByOver` | The chosen over: headline, what it did to the match, its deliveries, previous/next, a table of the same figures |
| `Feed` | Ball by ball with commentary. Follows the chosen over |
| `Comparison` | Both innings as lines at the same stage |
| `Scorecard` | Batting, bowling, partnerships, fall of wickets, extras |
| `PredictPanel`, `BoardPanel`, `ChatPanel`, `AskPanel` | One section each |
| `SinceYouLeft` | One line for a returning fan |
| `CopyScore` | The match in one sentence, on the clipboard |
| `DeliveryStrip` | Joined delivery cells, used everywhere an over is shown |
| `Banner`, `EmptyState`, `Skeleton`, `OfflineBanner`, `ConnectionStatus`, `ErrorBoundary` | States (§13) |

No component library: the controls are native buttons, inputs, tables and `details`.

---

## 7. Information architecture

```mermaid
flowchart TD
  HOME["/ Matches"] --> MC["/match/:id"]
  MC --> T1[Live]
  MC --> T2[Scorecard]
  MC --> T3[Predict]
  MC --> T4[Chat]
  MC --> T5[Ask]
  MC --> T6[Board]
  T1 -- "Share in chat" --> T4
  T1 -- "Ask about this over" --> T5
  T4 -- "open a shared over" --> T1
  HOME --> LOGIN["/login, /signup"]
  HOME --> ADMIN["/admin (admin only)"]
  T3 -. needs login .-> LOGIN
  T4 -. needs login to send .-> LOGIN
  LOGIN -- "returns to where you were" --> MC
```

- The section and the chosen over are in the address: `/match/demo?tab=ask&over=36.18` is over 18 of innings 36. Any view can be linked to, and Back works.
- Reading needs no account. Predicting and sending chat ask for a login and return to the same place.

---

## 8. Journeys

**First visit to first points.** Open the link, see a live score. Predict, choose a bucket, log in, come back to the same place, choose. The ticket is stamped. When the over ends the points appear and the board moves.

**"What did I miss?"** A fan comes back after ten minutes. One line says where the match was and what has happened since, and one tap opens the over they left in.

**Talking about an over.** Choose a bar. "Share in chat" attaches it to a message. Readers see the over and its figures, looked up in the recorded balls, and can open it. Only the reference is sent, so nobody can post a made-up score that looks official.

**Asking about an over.** "Ask about this over" limits the question to that over. The answer comes with the facts it used.

**Losing the network.** "Reconnecting…", then "Catching up…", then live, with nothing skipped (§S9 for a page opened offline).

**Nobody is bowling.** A match other than the demo says "Paused" instead of "Live" once its last ball is 20 seconds old, and stands under "Paused" on the matches page.

---

## 9. Screens

### S1 · Matches `/`
The first live match leads the page with its score and equation. The others follow as a list with their status.

### S2 · Live
Masthead, sections, score, chase, at the crease, over by over, ball by ball, the comparison during a chase, and the innings report once an innings ends.

- **While you follow play**, the chart opens the latest completed over and moves on by itself.
- **When you choose an over**, the page stays there. "Back to latest" or stepping onto the latest over resumes following.
- In the demo, matches follow each other. The last result stays in view through the next first innings.

### S3 · Scorecard
Computed in the browser from the recorded balls, with the same rules as the API's fact sheet, so the scorecard and Ask cannot disagree. An innings whose first ball is missing is left out rather than added up wrongly.

### S4 · Predict
The next over as a paper ticket with three buckets, how this innings' overs have gone so far, and your last predictions. A tap saves at once and cannot be undone. It always follows play, whatever over is being read elsewhere.

### S5 · Chat
On the other sections, a small number on the Chat name says how many messages are new. Newest at the bottom. The list scrolls by itself only if you are at the bottom, otherwise "New messages ↓" appears. Too fast: the button counts down. Blocked: the text stays in the box to be edited.

### S6 · Ask
Suggestions, a question of up to 300 characters, answers with the facts used. An AI-phrased answer is marked. A refusal looks like an answer, not like an error.

### S7 · Login and signup
One column, labelled fields, show/hide password, errors beside the field that caused them.

### S8 · Match control `/admin`
Server health in a sentence, a table of matches with start, pause, bowl a ball and bowl six, and a log of what was done. The server checks the role on every command; hiding the page is only a courtesy.

### S9 · Offline
The app shell and fonts come from the service worker. The match page shows the **last saved scorecard**: up to 300 balls, which covers both innings, so the chart, the stories and the figures work with no network. Predict, chat and Ask need the server and are not shown.

One wording for every moment that is not live:

| State | Text |
|---|---|
| No network | "You're offline — showing scorecard saved at 20:14." |
| Server silent | "We can't reach the server — showing scorecard saved at 20:14." |
| Asking again | "Back online — catching up…" |

The page asks again when the browser says it is online, and every 10 seconds while the server is silent. A match the server says does not exist is never shown from a saved copy.

### S10 · Not found and crashes
"This page went for a duck." for an unknown address. If one section of a match crashes, "This section stopped working." appears there, and the score and the other sections carry on. If a whole page crashes, "This page stopped working." Both have a button to load it again, and there is never a blank screen.

---

## 10. Responsive behaviour

See §5. Checked in Chrome at 320, 360, 390, 768, 1024 and 1440 px, and at 200% zoom: no sideways scrolling on any page.

---

## 11. Accessibility

| Area | Implementation |
|---|---|
| Score | One polite live region. It speaks at a wicket, the end of an over and a new innings, not at every ball |
| Chart | One Tab stop. Left and right arrows, Home and End move between overs. Each bar says "Over 7, 12 runs, 1 wicket". The same figures are in a table |
| Sections | ARIA tabs with arrow keys, Home and End |
| Feed and chat | `role="log"` with announcements off: people read them when they choose |
| Focus | A 3 px ring, never removed. Skip link. Opening another page moves focus to its start |
| Errors | `role="alert"`, tied to the field with `aria-describedby` |
| Motion | `prefers-reduced-motion` removes it all |
| Automated check | axe on every screen, in the test suite and in Chrome on the production build with contrast on: no violations |

Not done: a test with a real screen reader.

---

## 12. Motion

Only `opacity` and `transform`, 150 to 200 ms, and each one answers something that happened.

| Moment | Motion |
|---|---|
| A ball arrives | Its cell lands |
| A new over | Its bar grows from the baseline |
| Another over is chosen | The story fades in |
| A prediction is saved | The ticket is stamped |
| Waiting for the connection or for data | The dot, or the hatching, pulses slowly |

---

## 13. States

| Screen | Loading | Empty | Error |
|---|---|---|---|
| Matches | Hatched blocks | "No matches yet." | "We couldn't load the matches." + retry, or the saved list |
| Live | Hatched blocks | "Waiting for the first ball." | "We couldn't load this match." + retry, or the saved scorecard |
| Commentary | The line waits; the ball is already shown | | A template line, never an error |
| Scorecard | | "No scorecard yet." | |
| Predict | Hatched ticket | "This match has finished." | "Over 9 has already started. The next over opens in a moment." |
| Chat | Hatched lines | "No one has said a word yet." | "You are sending messages too fast." with a countdown. "Your message was blocked by moderation. Edit it and try again." |
| Ask | "Checking the match data…" | Suggestions | What went wrong, with a countdown when the limit is reached |
| Board | Hatched rows | "No points yet." | "We couldn't load the leaderboard." + retry |

---

## 14. Words

- Overs `16.2`, score `143/4`, run rate `8.76`. Buckets have an en dash (`0–5`); the API value stays `0-5`.
- A time from another day carries its date: "21 Dec, 07:41".
- Errors say what happened and what to do next.
- AI refusals use one exact sentence: **"I don't have that in this match's data."**
- No false urgency, and no betting language.

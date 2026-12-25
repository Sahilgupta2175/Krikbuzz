# 16 · UI Build Spec: Krikbuzz Live

> **Replaced on 25 December 2026** by the [design specification](KRIKBUZZ-UI-UX-DESIGN-SPECIFICATION.md). Kept to show how the first design was thought out.

> **One document to understand, rebuild or extend the whole interface.** Product context, every screen, every state, every realtime message, exact sizes and colours, copy, accessibility and the demo checklist, matched to the code on `main` (Dec 22, 2026).
>
> Readers: designers, frontend developers, and AI UI tools. Appendix A has prompts you can paste straight into an AI tool.

**Everything in §1 to §13 is built.** What is not built is in one place, [§14](#14-what-is-left), so this document never promises a screen that does not exist.

[03 UI/UX Design](03-ui-ux-design.md) says **why** the interface looks and behaves this way. This file says **exactly what it does**. If either one disagrees with the code, the code is right and the document needs fixing. Deeper background: [01 PRD](01-prd.md), [06 API](06-api-design.md), [13 Cricket rules](13-cricket-domain-simulator.md).

> The first version of this spec described a dark dashboard called "Floodlights". The scorebook design replaced it on Dec 22. The ideas from that version that were not built are listed in [§14.2](#142-ideas-we-left-out).

---

## Contents

1. [The product in one page](#1-the-product-in-one-page)
2. [Who we design for](#2-who-we-design-for)
3. [Design principles](#3-design-principles)
4. [Information architecture](#4-information-architecture)
5. [Design system: the scorebook](#5-design-system-the-scorebook)
6. [Realtime behaviour](#6-realtime-behaviour)
7. [Screen specifications](#7-screen-specifications)
8. [Signature moments](#8-signature-moments)
9. [Responsive layouts](#9-responsive-layouts)
10. [Accessibility](#10-accessibility)
11. [States matrix](#11-states-matrix)
12. [Content and copy deck](#12-content-and-copy-deck)
13. [Data the UI uses](#13-data-the-ui-uses)
14. [What is left](#14-what-is-left)
15. [Demo-ready checklist](#15-demo-ready-checklist)
- [Appendix A: Prompts for AI UI tools](#appendix-a-prompts-for-ai-ui-tools)

---

## 1. The product in one page

**Krikbuzz Live** is a live cricket match centre that works on a phone first. Tagline: **"Every ball. Every fact. Proven."**

| | |
|---|---|
| **What it does** | Shows every ball within a second of it being bowled, replays missed balls after a reconnect, tells the story of every over, lets fans predict the next over for points, chat with moderation, and ask questions that are answered only from the recorded balls. |
| **What makes it different** | The past is as easy to reach as the present. Every over is a bar, every bar opens a story, and every sentence can be checked against the squares beside it. |
| **Stack** | React 19, Vite, Tailwind v4 (tokens in [`index.css`](../web/src/styles/index.css)), React Router, TanStack Query, Zustand. Controls are native HTML. **No component library**, and none should be added. |

**Facts that shape the design:**

| Fact | What the interface does about it |
|---|---|
| A ball lands every **2 to 2.8 s**, and the `demo` match never stops | Motion is over in 200 ms and never blocks. Screen readers hear key moments only. |
| An over takes **about 15 s** | Predict always offers the next over and moves on by itself. A tap saves at once, with no confirm step. |
| A prediction **cannot be changed** | "Your choice is final." is on the ticket before the tap. |
| AI commentary arrives **after** its ball | The feed shows a plain description first, then swaps in the commentary line. A row is never empty. |
| Innings numbers keep counting up in the demo (37, 38…) | People see "Match 19" and "1st innings". Only the address and shared overs carry the raw number, because it never repeats. |
| Teams and players are **fictional** | No team logos, colours or player photos. The footer says so on every page. |
| Points only, no money | **Never** use betting words: odds, stake, bet, wager, win cash. |

---

## 2. Who we design for

| Person | Situation | What they need | What serves them |
|---|---|---|---|
| **Rohan**, commuter, 24 | Phone on the metro, signal drops | The score at a glance, and trust that nothing was missed | Large score, connection word, "Caught up 12 balls", "When you left at 20:14…", offline scorecard |
| **Priya**, plays along, 29 | Watching with friends | Quick, fair predictions | The ticket, the stamp, points as soon as the over ends, the board |
| **Imran**, newcomer, 19 | Does not know cricket statistics | Plain answers | Over headlines in words, Ask with suggested questions and the facts used |
| **Meera**, screen-reader user, 34 | Uses TalkBack every day | What matters, not every ball | Spoken key moments, arrow keys in the chart, the same figures in a table |
| **Arjun**, league admin, 40 | Runs a local league | Start and step a match without code | Match control |
| **The judge** | Laptop, a few minutes | See live data, AI and fairness quickly | Everything on the Live page, one tap from the front page |

**Jobs, in order:** know the score now, know what just happened, understand how it got here, predict the next over before it locks, see my points, ask a question, talk to other fans.

---

## 3. Design principles

| # | Principle | In practice |
|---|---|---|
| 1 | **The present first** | Team, score, overs and what is needed are the first and biggest things on the page. |
| 2 | **The past is one tap away** | Every over is a bar, and the bar is the button that opens it. |
| 3 | **Reading back never changes the present** | Choosing an old over changes the story and the feed. The score, the chase, Predict and the copied score always show the match as it is now. |
| 4 | **Say only what the cells show** | Headlines are computed from the recorded balls. No invented shots, crowds or chances of winning. |
| 5 | **Honest about its age** | The connection is always a dot and a word. Saved numbers say when they were saved. |
| 6 | **Colour is a mark, not a mood** | Red marks a wicket or the section you are in. Orange marks the bar you chose. The rest is ink on paper. |
| 7 | **Within thumb reach** | On a phone the section bar is at the bottom of the screen. |
| 8 | **Degrade, never die** | A slow AI, a lost network or a server restart removes features. The score and the saved scorecard stay. |

---

## 4. Information architecture

### 4.1 Addresses

| Address | Screen |
|---|---|
| `/` | Matches |
| `/match/:id` | Match page, Live section |
| `/match/:id?tab=scorecard` | Also `predict`, `chat`, `ask`, `board`. An unknown value opens Live |
| `/match/:id?over=36.18` | Any section with over 18 of innings 36 chosen. An over that is no longer kept means "follow the latest" |
| `/login?next=…`, `/signup?next=…` | Return the fan to where they were. Only addresses inside this site are accepted |
| `/admin` | Match control |
| anything else | "This page went for a duck." |

The map of how screens lead to each other is in [03 §7](03-ui-ux-design.md#7-information-architecture).

### 4.2 What each role can do

| Action | Anyone | Fan | Admin |
|---|---|---|---|
| Scores, over chart, scorecard, commentary, chat, board, innings report | ✅ | ✅ | ✅ |
| Ask, about the match or one over | ✅ (5 a minute) | ✅ (10 a minute) | ✅ (10 a minute) |
| Predict an over | asks for a login | ✅ | ✅ |
| Send chat, share an over | asks for a login | ✅ | ✅ |
| Own predictions and rank | | ✅ | ✅ |
| Start, pause and step matches | | | ✅ |

**Reading never needs an account.** Hiding a control is a courtesy: the server checks the login and the role on every request.

### 4.3 Sections

Live, Scorecard, Predict, Chat, Ask, Board. Words only, no icons. The current one is red and bold with a red bar.

| Width | Where the sections are |
|---|---|
| Below 721 px | Fixed bar at the bottom, 56 px targets, above the phone's own home bar |
| 721 px and up | A line under the masthead |

---

## 5. Design system: the scorebook

A printed cricket scorebook on a screen: warm paper, dark green ink, thin rules, square corners, a serif for headlines and one illustration. There are no cards, shadows, gradients or rounded boxes.

### 5.1 Colour

Defined once in [`index.css`](../web/src/styles/index.css) as Tailwind v4 `@theme` variables, so the names below are the utility names (`bg-paper`, `text-quiet`, `border-rule`). Tailwind's own colours are switched off.

| Token | HEX | Use | Contrast |
|---|---|---|---|
| `paper` | `#FBF6E9` | The page | |
| `leaf` | `#FDFAF2` | Delivery squares, inputs, the ticket | |
| `ink` | `#103F36` | Text, score, bars, chase strip, buttons | 10.9 on paper |
| `ink-deep` | `#0B2E27` | Ink, hovered | |
| `quiet` | `#4F665C` | Labels, times, secondary text | 5.7 on paper |
| `rule` | `#BFCCBB` | Thin dividers | Decorative |
| `edge` | `#748A7C` | Borders of controls | 3.4 on paper |
| `red` | `#C83A21` | Wickets, the current section, errors | 4.8 on paper |
| `orange` | `#F85731` | The chosen bar. A fill, **never text** | 3.0 on paper |
| `sunset` | `#FF613B` | The sun in the illustration, nowhere else | |
| `butter` | `#FFE08B` | The numbers that matter on the green strip | 9.1 on ink |
| `sage` | `#D4E8CE` | Your row, a four, a shared over | Ink on it: 9.1 |
| `mist` | `#C0D3C6` | Secondary text on ink | 7.5 on ink |
| `focus` | `#305AD7` | Focus ring on paper (butter on ink) | 5.5 on paper |

Rules that keep it legible:

- On `ink`, text is `paper`, `mist` or `butter`. `red`, `quiet` and `focus` cannot be read there.
- Text on `red` is `paper`.
- Balance is about **60% paper, 30% ink and greens, 10% warm colours**. Warm is kept for what matters.
- A new colour needs a computed contrast ratio before it goes in.

### 5.2 Typography

Both families are open source (SIL OFL) and self-hosted, so there is no font request to another server and the fonts work offline.

| Role | Font | Weights |
|---|---|---|
| Headlines, team names, the story of an over, the chase | **Fraunces** (`font-display`) | 400, 700, 700 italic |
| The score, figures, body text, labels, controls | **DM Sans** (`font-sans`) | 400, 700 |

| Element | Phone | From 721 px |
|---|---|---|
| Score | `clamp(65px, 17vw, 88px)`, DM Sans 700, tracking -0.092em | `clamp(100px, 10vw, 141px)` |
| Batting team | `clamp(25px, 6.9vw, 37px)` | `clamp(30px, 3.2vw, 45px)` |
| Lead match on the front page | `clamp(31px, 8.6vw, 44px)` | `clamp(38px, 4.6vw, 60px)` |
| What is needed (Live) | `clamp(20px, 5.7vw, 27px)` | `clamp(23px, 2.42vw, 32px)` |
| Story of an over, italic | `clamp(22px, 5.6vw, 30px)` | `clamp(26px, 2.3vw, 33px)` |
| Section title (Predict, Chat, Ask, Board) | 26 px | 33 px |
| Smaller headings | 22 px, 25 px from 376 | 25 px |
| Body, inputs | 16 px (inputs never smaller, or iOS zooms in) | 16 px |
| Tables, rows | 15 px | 15 px |
| Secondary text | 13 px | 13 to 14 px |
| Kicker (small capitals, tracking 0.11em) | 12 px | 12 px |
| Runs above a bar, the narrowest phones | 11 px, the smallest text in the app | 14 px |
| Count of new chat messages | 11 px | 11 px |

- `headline` = Fraunces 700, line height 1.15, tracking -0.035em.
- Every number that can change uses `tabular-nums`, so it does not shake.
- Small capitals are only for the line that says which match, innings or over this is.

### 5.3 Shape and spacing

| Item | Value |
|---|---|
| Page column (`wrap`) | Full width minus 28 px, minus 36 px from 376, 91% from 721, never wider than 1120 px |
| Masthead | 62 px, 76 px from 721, with a 2 px ink rule under it |
| Corners | Square. Circles only for the ball, wicket marks, the connection dot, the previous and next buttons and the punched holes of the ticket |
| Dividers | 1 px `rule` between rows, 1.5 to 2 px `ink` above something new |
| Solid blocks | One per page: the green chase strip |
| Touch targets | At least 44 px tall (`btn`, `field`, `tap`). Predict buckets 96 px. Phone sections 56 px |
| Hatching | Pale diagonal lines mean **"nothing here yet"**: balls and overs to come, and content still loading |
| Layers | Chase strip and short news 10, section bar 20, copy fallback 30, skip link 50 |

### 5.4 Illustration and icons

- **One illustration**, an inline SVG called `Stadium`: a ground at sunset where the sun is a stitched ball. Behind the stands is a landmark of the first-named team's city: the Gateway of India, India Gate, a temple gopuram, Howrah Bridge, Vidhana Soudha or the Charminar. Any other city gets a clock pavilion. It is hidden from screen readers.
- `Skyline` prints the same landmark small, beside a match in the list.
- **Wordmark:** "krikbuzz" in Fraunces bold italic beside a red ball. It links to the front page.
- **No icon set.** There are four small line drawings: copy, tick, previous and next.

### 5.5 Motion

Only `opacity` and `transform` are animated, and each movement answers something that happened. With `prefers-reduced-motion` all of it is off.

| Utility | Time | Used when |
|---|---|---|
| `animate-land` | 180 ms | A ball arrives: its square lands |
| `animate-grow` | 200 ms | A new over: its bar grows from the baseline |
| `animate-fade` | 160 ms | Another over, section or row appears |
| `animate-stamp` | 200 ms | A prediction is saved: the ticket is stamped |
| `animate-wait` | 1.6 s, repeating | Waiting: the dot or the hatching pulses |
| Hover on buttons and bars | 150 ms | |

### 5.6 Components

| Component | What it is |
|---|---|
| `Page`, `Wordmark` | Masthead (match name on wide screens, copy score, Admin, Log in or Log out), the column, the footer |
| `TabList`, `TabPanel` | The sections, and the count of new messages on the Chat name |
| `ScoreHero` | Connection word, innings, batting team, score, overs, the other side |
| `ChaseStrip` | The one green block: what is needed, run rate, required rate. On the other sections it also carries the score and stays at the top |
| `AtTheCrease` | Batters, bowler, and the over in progress |
| `OverChart`, `OverByOver` | The bars, and the story of the chosen over |
| `Delivery`, `DeliveryStrip` | One square of the scorebook, and an over as joined squares |
| `Feed` | Ball by ball with commentary |
| `Comparison` | Both innings as lines, ball for ball |
| `InningsReport` | The recap of the last finished innings |
| `Scorecard` | Batting, bowling, partnerships, fall of wickets |
| `PredictPanel`, `BoardPanel`, `ChatPanel`, `AskPanel` | One section each |
| `SinceYouLeft`, `CopyScore` | One line for a returning fan; the match in one sentence on the clipboard |
| `WicketAlerts` | One line that switches the wicket alerts on and off (§14.3) |
| `Composer` | One line of text and a button, with a counter and the "Wait 6s" countdown. Chat and Ask share it. Ask adds a microphone button |
| `InningsChoice` | Switch between two innings |
| `LeadMatch`, `MatchRow` | The front page |
| `ConnectionStatus`, `OfflineBanner`, `Banner`, `EmptyState`, `Skeleton`, `ErrorBoundary`, `AiMark` | States and marks |

Shared classes: `btn` (solid ink), `btn btn-line` (outlined), `link` (bold, underlined), `tap` (a 44 px target that looks like text), `field`, `headline`, `kicker`, `hatch`.

### 5.7 What a delivery looks like

The text always says what happened. Colour only repeats it. The squares of an over always add up to its total.

| Delivery | Text | Square |
|---|---|---|
| Dot ball | `·` | Paper |
| 1, 2, 3 | The number | Paper |
| Four | `4` | Sage |
| Six | `6` | Ink, paper text |
| Wicket | `W`, or `W1` when runs were taken | Red, paper text |
| Wide, no-ball | `wd`, `wd5`, `nb`, `nb4` | Paper, quiet text |
| Byes, leg byes | `b2`, `lb1` | Paper, quiet text |
| Still to come | None | Hatched |

An over with more than eight deliveries wraps onto two lines.

---

## 6. Realtime behaviour

### 6.1 Loading and staying live

1. The page asks for the match, then for its last 300 balls over REST (two innings with extras).
2. The WebSocket opens from the last ball it already has. If the REST request fails or takes over 5 s, the socket replays the history instead.
3. If the socket drops, it reconnects from the last ball seen after 0.5, 1, 2, then 5 s. The missed balls are replayed in order and drawn in one go. When the browser says it is offline, the socket is given up at once, because Chrome can keep it open and never report a close.
4. Chat is not replayed by the server, so once the page is live again it reads the chat history. On Chat the missed messages join the list. On another section, those sent after the last ball before the outage join the count.
5. If a ball number is ever skipped, the hole is filled over REST before anything newer is shown.

The page keeps at most 600 balls, 200 chat messages and 30 answers, so it can stay open all day.

### 6.2 Server message to screen

| Message | What changes |
|---|---|
| `ball` | Score, chase, crease, chart, feed. The browser tab title is the live score |
| `commentary` | That ball's line swaps from the description to the commentary, with an "AI" mark if a model wrote it |
| `replay_complete` | Loading ends and the word becomes "Live". After a reconnect: "Caught up 12 balls" for 4 s |
| `leaderboard` | The board and your own predictions are read again. New points: "Over 17: 9 runs. You scored +10" for 6 s, on any section |
| `chat` | Added to the chat. On another section, the Chat name shows how many are new: 1 to 9, then "9+" |
| `innings_summary` | The match is read again and the innings report appears |
| `innings_start` | Nothing by itself: the first ball of a new innings makes the page read the match again |
| `error` | An unknown match: "This match does not exist." |
| Any other type | Ignored, so the server can add messages without breaking old pages |

Short news ("Caught up 12 balls", "You scored +10") hangs over the page as a small sage tag under the green strip, or at the top of the screen once the strip has scrolled away. It takes no room, so nothing moves, and taps go through it. Offline and error notes stay in the page: they last, so they must not cover anything.

### 6.3 Connection states

| State | Word | Dot | Extra |
|---|---|---|---|
| `connecting` | Connecting… | Hollow, pulsing | Hatched blocks |
| `live` | Live | Solid red (butter on ink) | The footer shows the time of the last ball and the round trip in ms |
| `catching_up` | Catching up… | Hollow, pulsing | |
| `reconnecting` | Reconnecting… | Hollow, pulsing | Everything stays on screen |
| `offline` | Offline | Hollow | "You're offline — showing scorecard saved at 20:14." |
| `failed` | Can't connect | Hollow, red | The reason, in an error banner |

```mermaid
stateDiagram-v2
  [*] --> connecting
  connecting --> live: history loaded
  live --> reconnecting: socket closed
  reconnecting --> catching_up: socket open again
  catching_up --> live: missed balls replayed
  live --> offline: browser offline
  offline --> reconnecting: browser online
  connecting --> failed: unknown match
```

### 6.4 The present and the past

- **Following play:** the chart opens the latest completed over and moves on by itself.
- **Reading back:** choose a bar and the page stays there. "Back to latest", or stepping onto the latest over, resumes following.
- The chosen over is in the address, so it can be linked to, and it is kept when you change section.
- In the demo, matches follow each other. While a new match has only one innings, the last innings of the match before can still be opened, marked "(last match)", and its result stays under the score.

---

## 7. Screen specifications

### 7.1 Every page

Skip link, masthead, page, footer. The masthead shows "Log in", or "Hi, Priya" with "Log out", plus "Admin" for admins. The login and signup pages hide "Log in". The footer says "Simulated league. The teams and players are fictional."

### 7.2 Matches `/`

**Purpose:** into the live match in one tap.

| Part | Content |
|---|---|
| Lead match | The first match from the server (live first, the demo on top). Kicker "● Live, Match 19 / 2nd innings". One sentence as the headline: "Chennai need 155 from 96 balls." or "Mumbai bat first against Delhi." The score, **Open match**, and the illustration |
| Four ways in | Under a live lead match: Predict, Ask, Chat and Board, each with one line |
| Other matches | "Also live", "Upcoming", "Finished". Each row: landmark, teams, one sentence, score. The whole row is the link |
| Refresh | Every 5 s |

### 7.3 Match page, Live section

**Phone**

```
┌──────────────────────────────┐
│ ● krikbuzz        ⧉   Log in │  masthead
├══════════════════════════════┤
│ ● LIVE │ T20 / 2ND INNINGS   │
│ Kolkata Comets               │
│ 50/0                    ☀    │  score, biggest thing
│ 3.5 OVERS             ▟▙ 🌴  │  illustration
│ Chennai Cyclones 196/5       │
│██████████████████████████████│
│█ Kolkata need 147 from      █│  the one green block
│█ 97 balls.                  █│
│█ Run rate 13.04 │ Req. 9.09 █│
│██████████████████████████████│
│ Batting          Bowling     │
│ A. Mukherjee 19  T. Chandran │
│ S. Banerjee 30   0/8 (0.5)   │
│ This over [2][1][·][4][1][/] │
├──────────────────────────────┤
│ Over by over                 │
│    ▇                         │
│    █ ▇                       │  one bar = one button
│ ▂  █ █ ▒ / / / / / / / / / / │
│ 1    3  5         10      20 │
├──────────────────────────────┤
│ OVER 3 — 18 RUNS             │
│ Two sixes in the over.       │
│ From 173 off 108 to 155 off  │
│ 102. Bowled by P. Ramesh.    │
│ [1][4][6][6][·][1]    (‹)(›) │
│ Ask about this over  Share   │
├──────────────────────────────┤
│ Ball by ball …               │
├══════════════════════════════┤
│ Live Scorecard Predict Chat… │  fixed
└──────────────────────────────┘
```

**From 931 px** the page is a 1120 px column. The score sits beside the illustration, the story sits beside its squares, and below them are two columns: ball by ball on the left; the comparison and the innings report on the right.

| Part | Rules |
|---|---|
| **Score** | From the server's score for the latest ball. The browser does no arithmetic on it |
| **Chase strip** | One sentence, the same one used on the front page, in the tab title and in the copied text. Variants in [§12.3](#123-what-the-match-says) |
| **At the crease** | Batters with runs (balls), bowler with wickets/runs (overs), and this over's squares with the balls to come hatched. After a wicket: "New batter next" |
| **Over chart** | Twenty bars, one scale for both innings. Runs above the bar, a red dot for a wicket (a number if more than one). An over in progress is striped. Overs to come are hatched. On a phone only 1, 5, 10, 15, 20 and the chosen over are numbered |
| **Story** | Runs and wickets, a headline, what the over did to the match, who bowled, its squares, previous and next. "Over by over as a table" has the same figures |
| **Two actions** | "Ask about this over" opens Ask on that over. "Share in chat" opens Chat with it attached |
| **Ball by ball** | Newest first, 12 at a time, "Show earlier balls" adds 24. While an over is being read, only that over: "Ball by ball, over 3" |
| **How the chase compares** | Only in a chase. Solid line for the chase, dashed for the first innings, red dots for wickets, and one sentence: "After 3.5 overs Kolkata are **15 runs ahead of Chennai** at the same stage." Moving a pointer over it reads any earlier over |
| **Innings report** | The latest finished innings: one paragraph, three highlights, an "AI" mark if a model wrote it |
| **When you left** | Shown after at least a minute away (and under six hours) if six or more balls have been bowled: "When you left at 20:14, Kolkata were 38/0. **12 runs since then.**" with "Pick up from over 3" and "Dismiss" |
| **Copy score** | In the masthead, for any section. Always copies the match as it is now. If the browser refuses, the text appears in a box, selected |

### 7.4 Scorecard

Batting (runs, balls, fours, sixes, and strike rate from 721 px), extras by type, total, bowling (overs, maidens, runs, wickets, economy), partnerships with a bar each, fall of wickets. Batters still in are bold. Switch innings at the top.

It is added up in the browser from the recorded balls, with the same rules as the server's facts for Ask. An innings whose first ball is missing is left out, because a partial sum would be wrong.

### 7.5 Predict

```
┌────────────────────────────────┐
│ How many runs in over 18?      │
│ The last 5 overs went for 4, 9,│
│ 12, 7, 6. Closes when over 18  │
│ starts, in 3 balls.            │
│ ┌────────┐┌────────┐┌────────┐ │
│ │  0–5   ││  6–10  ││  11+   │ │
│ │ 3 of 16││ 8 of 16││ 5 of 16│ │  how this innings' overs went
│ └────────┘└────────┘└────────┘ │
◖- - - - - - - - - - - - - - - - ◗  perforation
│ Your choice is final.          │
│ 10 points for the right range, │
│ 3 for the one next to it.      │
└────────────────────────────────┘
```

| State | The ticket |
|---|---|
| Not logged in | "Log in to predict." A tap on a bucket also leads to login and back |
| Saving | "Saving…", buttons off |
| Saved | The chosen bucket turns ink. Below the perforation, a red stamp: **LOCKED IN: 6–10**, "Scored as soon as over 18 ends." |
| Refused | The reason in a banner (§12.4) |
| Match over | "This match has finished." |

- The API counts overs from 0. **People always see +1.**
- The figures under the buckets are a count of this innings' overs. They are not a forecast.
- **Your predictions:** the last ten with their result (`6 runs +10`, "Waiting" or "Not bowled") and the total for this match.
- Scoring: right range 10, the one beside it 3, otherwise 0. An over that is never bowled does not count.

### 7.6 Chat

| Part | Rules |
|---|---|
| List | Oldest to newest, history of 50. A message is a name, a time and plain text, **never HTML**. Yours has a darker rule and "(you)" |
| Scrolling | Opens at the newest message. Follows new messages only if you are at the bottom, otherwise "New messages ↓". Your own message scrolls down once |
| New messages | On other sections a small ink number sits on the corner of the Chat name, and no name moves. Screen readers get "Chat 3 new". Your own messages do not count, and opening Chat clears it |
| Shared over | Shown as "Over 18: 9 runs, 1 wicket", a link that opens that over. Only the reference travels in the message. Each reader's page looks up the figures in the recorded balls, so nobody can post a made-up score that looks official |
| Box | 280 characters. Too fast: the button counts down "Wait 6s". Blocked by moderation: **the text stays in the box** to be edited |
| Not logged in | "Log in to chat" in place of the box |
| From 931 px | Ball by ball runs beside the chat |

### 7.7 Ask

| Part | Rules |
|---|---|
| Scope | The whole match, or the over chosen in the chart. With an over chosen, two buttons switch between them |
| Suggestions | Five for a match (Run rate? Top scorer? Best bowler? Last wicket? Extras?) and five for an over (What happened? Who scored? Any wickets? Boundaries? Who bowled it?) |
| Answer | The question, the answer, **Facts used** with their values, "As of ball 4821", and "See over 18" when it was about an over |
| Refusal | "Not in this match's data" and the exact sentence **"I don't have that in this match's data."** It looks like an answer, not like an error |
| Waiting | "Checking the match data…" |
| Limit | 300 characters, 5 questions a minute without an account, 10 with one. When it is reached the button counts down and the question stays in the box |
| From 931 px | The over at a glance beside the answers |

### 7.8 Board

Rank, fan, overs predicted (from 721 px), exact, points. Ties share a rank. Your row is sage with "You". If you are not in the top 20, a line under the table says "You are number 14". Beside it, the rules in two sentences and **Predict the next over**. It refreshes when an over is scored, and every 15 s.

### 7.9 Login and signup

One column with visible labels. Hints: "Shown on the leaderboard and in chat", "At least 8 characters". Show and hide the password. Errors sit under the field that caused them, with one line at the top for the rest. The page says what an account is for: "You only need an account to predict and to chat."

### 7.10 Match control `/admin`

| Part | Rules |
|---|---|
| Server line | "**All systems working**. Up for 3 hours, 12 fans connected, version a2e15e6." Refreshed every 5 s |
| Table | Match, score, simulation (running, paused or ended, and the age of the last ball), controls |
| Controls | **Start** or **Pause**, **Bowl a ball**, **Bowl six**. The demo cannot be paused and says "Always live" |
| Action log | What was done and when, and why something failed. Kept until you leave the page |
| Anyone else | "This page is for the scorer." The server refuses the commands whatever the page shows |

### 7.11 Offline

The app shell and fonts come from the service worker. The match page shows the **last saved scorecard**: up to 300 balls, so the chart, the stories, the crease and the comparison work with no network. The section bar is hidden, because Predict, Chat and Ask need the server.

It asks again when the browser says it is online, and every 10 s while the server is silent, then goes live by itself. A match the server says does not exist is never shown from a saved copy.

### 7.12 Not found and crashes

| Case | Screen |
|---|---|
| Unknown address | A large 0/1, "This page went for a duck.", **Back to matches** |
| Unknown match | "Match not found", "It may have been removed, or the link is wrong.", **All matches** |
| A bug in one section of a match | "This section stopped working.", "The score and the other sections still work.", **Load again**. The score, the section bar and the live connection carry on |
| A bug in a page | "This page stopped working.", "The match goes on, and nothing you saved is lost.", **Load again** |

---

## 8. Signature moments

The things to show in a demo. Each one is short, works without motion, and is backed by data on the same screen.

| # | Moment | How to show it |
|---|---|---|
| 1 | **A ball lands** | Watch the Live section for three seconds |
| 2 | **An over tells its story** | Tap a tall bar. Read the headline, then check it against the squares |
| 3 | **The past leaves the present alone** | With an old over open, the score above keeps moving |
| 4 | **Ahead or behind** | During a chase, scroll to "How the chase compares" |
| 5 | **Caught up** | Switch the network off for ten seconds, then on. "Caught up 5 balls", with none missing |
| 6 | **Still readable offline** | Stay offline and reload. The saved scorecard opens, chart included |
| 7 | **Locked in** | Predict the next over. The stamp lands. The points arrive when the over ends |
| 8 | **Facts, not guesses** | Ask "What happened in this over?", then "Who will win the IPL?" |
| 9 | **An over in the chat** | Share an over. Another fan taps it and lands on the same over |
| 10 | **When you left** | Leave the tab for a few minutes and come back |

**Never:** confetti, sound, shaking the screen, flashing, or animating a replay.

---

## 9. Responsive layouts

Styles start from the phone. Breakpoints: `sm` 376, `tab` 721, `desk` 931.

| Width | What changes |
|---|---|
| Below 376 | The copy button shows its icon only |
| Below 721 | One column. Sections in a fixed bar at the bottom. The illustration sits behind the score at the right. Every fifth over is numbered. Strike rate and "Overs" on the board are hidden |
| 721 to 930 | Sections under the masthead. Score beside the illustration. The story beside its squares |
| 931 and up | Match name in the masthead. Two columns below the story. Scorecard, Predict, Board, Chat and Ask use two columns |

- On every section except Live, the green strip carries the score and stays at the top while you scroll.
- The strip keeps one height while the connection word changes, so nothing below it moves.
- Nothing scrolls sideways at any width.

---

## 10. Accessibility

Target: the WCAG 2.2 AA basics.

| Area | How it works |
|---|---|
| Score | One polite live region. It speaks at a wicket, the end of an over and a new innings, and gives the score once on load |
| Chart | One Tab stop. Left and right arrows, Home and End move between overs. Each bar is named "Over 7, 12 runs, 1 wicket". The same figures are in a table |
| Choosing an over | Its headline and figures are spoken once |
| Delivery squares | Named in words: "Wicket! A. Rao is caught", "Wide, 1 run" |
| Sections | ARIA tabs in a labelled `nav`: arrow keys, Home, End |
| Feed, chat, answers | `role="log"`. The feed and the chat are not announced, so people read them when they choose |
| Buckets | A group of `aria-pressed` buttons, because a tap saves at once |
| Forms | Visible labels, `aria-invalid`, errors and hints tied to their field, `role="alert"` for errors |
| Countdowns | "Slow down. You can send again in 6 seconds." for screen readers |
| Focus | A 3 px ring, never removed. Skip link. A new page moves focus to its start |
| AI mark | The visible "AI" is hidden from screen readers, which hear "(AI-written)" |
| Loading | A labelled group marked busy. The hatching itself is hidden |
| Motion | `prefers-reduced-motion` removes it |
| Language | `en-IN` |

axe runs on every screen in the test suite ([`a11y.test.tsx`](../web/test/a11y.test.tsx)), and was run in Chrome with contrast on. **Not done:** a test with a real screen reader.

---

## 11. States matrix

| Screen | Loading | Empty | Error | Offline |
|---|---|---|---|---|
| Matches | Hatched blocks | "No matches yet." | "We couldn't load the matches." and Try again | Saved list with its time |
| Match page | Hatched blocks in the shape of the page | "Waiting for the first ball." | "We couldn't load this match." and Try again, or "Match not found" | Saved scorecard, or "this match isn't saved on this device yet" |
| Commentary | The ball's plain description | | A template line, never an error | Saved lines |
| Scorecard | Hatched block | "No scorecard yet." | | The chart and crease only |
| Predict | Hatched ticket | "This match has finished." | The reason, in a banner | Not shown |
| Chat | Hatched lines | "No one has said a word yet." | Countdown, blocked message, or "We couldn't load the chat." | Not shown |
| Ask | "Checking the match data…" | Suggestions | Countdown, or the reason | Not shown |
| Board | Hatched rows | "No points yet." | "We couldn't load the leaderboard." and Try again | Not shown |
| Login | "Please wait…" | | Under the field, or one line at the top | "Something went wrong. Please try again." |
| Match control | "Checking the server…" | "What you do on this page is listed here until you leave it." | "Failed: …" in the log | "The server is not answering." |

If the network drops while a page is open, everything already on screen stays. "Not shown" is about a match page **opened** with no network.

---

## 12. Content and copy deck

### 12.1 Voice

Short, factual, in a fan's words: over, wicket, boundary, run rate. Say what happened and what to do next. No false urgency, no exclamation marks on buttons, no betting language.

### 12.2 Formats

| Thing | Format | Example |
|---|---|---|
| Score | runs/wickets | `143/4` |
| Overs | legal balls only | `16.2` |
| Rates | two decimals | `8.76` |
| Buckets | en dash on screen, hyphen in the API | `0–5`, `0-5` |
| Over number | API value + 1 | `over: 17` is "Over 18" |
| Ball label in the feed | as the API counts it | `16.2` |
| Time | 24-hour, local; another day carries its date | `20:14`, `21 Dec, 07:41` |
| Team in a sentence | the city | "Mumbai" for Mumbai Monsoons |

### 12.3 What the match says

One function writes the sentence for the green strip, the front page, the tab title and the copied text ([`situation.ts`](../web/src/lib/situation.ts)):

| Situation | Sentence |
|---|---|
| Before the first ball | Waiting for the first ball. |
| First over | Mumbai are **8/0** after **4 balls**. |
| First innings | Mumbai added **9** and lost **1 wicket** in the last over. |
| Innings break | Delhi need **168** to win. |
| Chase | Delhi need **25** from **22 balls**. |
| Result | **Delhi Dynamos won by 4 wickets**. |

Another writes the headline of an over ([`story.ts`](../web/src/lib/story.ts)). Examples: "A wicket maiden." "A six, then a wicket." "Back-to-back fours." "Two sixes in the over." "A six off the first ball." "Nine runs without a dot." "Only three runs." "Not a run from the over." "The target is reached."

And what the over did to the match: "From 38 off 18 to 20 off 12." in a chase, "From 96/2 to 105/3." otherwise.

Copied text: "Kolkata Comets 50/0 (3.5 overs) vs Chennai Cyclones 196/5. Kolkata need 147 from 97 balls." and the link.

### 12.4 Error copy

| Code | Where | Copy |
|---|---|---|
| `EMAIL_TAKEN` | Signup | This email is already registered. Try logging in instead. |
| `INVALID_CREDENTIALS` | Login | Incorrect email or password. |
| `RATE_LIMITED` | Login, signup | Too many attempts. Wait a minute and try again. |
| `OVER_LOCKED` | Predict | Over 18 has already started. The next over opens in a moment. |
| `PREDICTION_EXISTS` | Predict | You already predicted over 18. |
| `MATCH_COMPLETED` | Predict | This match has finished. |
| `RATE_LIMITED` | Predict | Slow down. Try again in a minute. |
| `UNAUTHENTICATED` | Predict, Chat | Your session ended. Log in again to predict. (or "to chat.") |
| `MESSAGE_BLOCKED` | Chat | Your message was blocked by moderation. Edit it and try again. |
| `RATE_LIMITED` | Chat | You are sending messages too fast. |
| `RATE_LIMITED` | Ask | You are asking too fast. Log in for a higher limit, or wait a moment. |
| `OVER_NOT_FOUND` | Ask | That over is no longer kept. Ask about the whole match instead. |
| Any other | Ask | Ask is busy. Try again in a moment. |
| No network | Predict | Could not save your prediction. Check your connection and try again. |
| No network | Chat | Could not send your message. Check your connection and try again. |
| No network | Ask | Could not reach the server. Check your connection and try again. |
| Any | Match control | The server's own message, after "Failed:" |

---

## 13. Data the UI uses

Full contract: [06 API](06-api-design.md). Types: [`web/src/types/api.ts`](../web/src/types/api.ts).

### 13.1 Requests

| Call | Used by | Login |
|---|---|---|
| `GET /api/matches` | Matches, Match control | |
| `GET /api/matches/:id` | Match page (innings, results, reports) | |
| `GET /api/matches/:id/balls?since=` | History, and filling a gap | |
| `WS /ws?matchId=&since=` | Everything live | |
| `POST /api/auth/signup`, `POST /api/auth/login` | Login | |
| `POST /api/matches/:id/predictions` `{ innings, over, bucket }` | Predict | Fan |
| `GET /api/matches/:id/predictions/me` | Your predictions, new points | Fan |
| `GET /api/matches/:id/leaderboard?limit=20` | Board | Optional, adds `me` |
| `GET /api/matches/:id/chat?limit=50`, `POST …/chat` `{ text }` | Chat | To send |
| `POST /api/matches/:id/ask` `{ question, over? }` | Ask. `over` is `{ innings, over }` | Optional |
| `POST /api/matches/:id/simulate` `{ action, balls? }` | Match control | Admin |
| `GET /api/status` | Match control | |

### 13.2 Shapes (shortened)

```ts
Score  = { innings, runs, wickets, overs: "16.2", legal_balls, run_rate, target | null, required_run_rate | null }
Ball   = { seq, innings, over /* from 0 */, ball_in_over, legal, runs_bat, extras,
           extra_type: 'wide' | 'noball' | 'bye' | 'legbye' | null, wicket, dismissal | null,
           batter, non_striker, bowler, commentary | null, commentary_source | null, created_at, score: Score }
Match  = { id, title, status: 'scheduled' | 'live' | 'completed', is_demo, format, overs_per_innings,
           team_a, team_b, current_innings, last_seq, score: Score & { batting_team } | null }
Innings = Score & { number, batting_team, bowling_team, status, result | null,
                    summary?: { text, highlights: [3], source: 'llm' | 'template' } | null }
Prediction     = { id, innings, over, bucket: '0-5' | '6-10' | '11+', actual_runs | null, points | null, status: 'open' | 'scored' | 'void' }
LeaderboardRow = { rank, user_id, name, points, predictions, exact }
ChatMessage    = { id, user: { id, name }, text, created_at }
AskAnswer      = { answer, refused, facts_used: { key, label, value }[], as_of_seq }
```

### 13.3 What the browser works out for itself

Overs, player figures, partnerships, the comparison and the headlines are all computed from the recorded balls ([`innings.ts`](../web/src/lib/innings.ts), [`story.ts`](../web/src/lib/story.ts)). That is why they work offline, and why no extra API was needed for them. The score, run rates, target, results, points and ranks always come from the server.

---

## 14. What is left

### 14.1 Known gaps

| Gap | Effect | Fix |
|---|---|---|
| No test with a real screen reader | axe cannot judge how it sounds | Half an hour with TalkBack or NVDA |

### 14.2 Ideas we left out

These were in the first version of this spec. Each was weighed again for the scorebook design.

| Idea | Why not, or what does the job now |
|---|---|
| Prediction dock on the Live section | Predict is one tap away and keeps the score in view. A dock would cover the chart on a phone. Worth another look if fans miss overs |
| Three-column desktop layout | One reading column with two columns below it. Chat already shows ball by ball beside it on a wide screen |
| "Under the hood" panel | The footer shows the round trip and the time of the last ball, and Match control shows server health |
| Settings sheet (announcement level, motion) | The device's own motion setting is followed. Announcements are limited to key moments |
| Icons in the section bar | Six short words are clearer than six icons |
| Medals and rank arrows on the board | Decoration. The rank and the points already say it |
| Glows and badges for 4, 6 and W | The squares and the over headline say it without covering the score |
| Pop-up messages for everything | Only short news that goes away by itself lies over the page (§6.2) |

### 14.3 Optional bonuses

Wicket notifications (B1) are one line below the green strip on the Live section, only while a match is played and only where the browser can receive a push. The browser's question comes after the press, never by itself. The line says that it lasts one hour, that the first time can take half a minute, and until when it is on. A blocked permission gets a plain message. A visitor sees "Log in for wicket alerts". A new alert replaces the last one, and a press opens the match.

Voice for Ask (B3): the microphone button sits in `Composer`, appears only when the browser supports speech recognition, and fills the box **without sending**, so a misheard question can be corrected ([12 §8](12-ai-design-guardrails.md#8-voice-ask-the-match-b3-client-only)).

---

## 15. Demo-ready checklist

Run it before the submission and again before the walkthrough. "Live link" means https://krikbuzz-sg.vercel.app.

| Check | Expected | Last result (Dec 22) |
|---|---|---|
| 320, 360, 390, 768, 1024 and 1440 px | No sideways scrolling | Passed on the production build. 390 and 1440 also on the live link |
| 200% zoom | Still usable | Passed on the production build |
| axe with contrast | No violations | Passed on the live link |
| Keyboard only: sections, chart, match control | Everything reachable, focus always visible | Passed on the production build |
| Load, with a processor four times slower | Main content under 2.5 s, layout shift under 0.1, first JavaScript under 200 kB compressed | 272 ms or less, 0.008 or less, 125 kB. Local server, so without network time |
| Choose an old over while play goes on | Score and chase keep moving | Passed on the live link |
| Network off for 10 s, then on | "Back online — catching up…", then "Caught up 5 balls", nothing missing | Passed on the live link: live again about a second after the network returned |
| Short news arrives | Nothing on the page moves | Passed on the production build, on a phone, a tablet and a wide screen |
| Someone writes in chat while your network is off | In the list, or in the count on another section, as soon as you are live again | Passed on the production build with a second fan. On the live link with a pretend message only: **a real one needs a login** |
| Someone writes in chat while you are on another section | A number on the Chat name, gone once Chat is open | Passed on the production build at 320, 390, 768 and 1440 px |
| Chat, Board or Predict gets data it cannot read | Its own message, and the score keeps moving | Passed on the production build |
| Network off, reload | Saved scorecard with its time, live again by itself | Passed on the live link |
| Ask about the match and about one over | Facts match the squares | Passed on the live link |
| Copy score | The match as it is now, and the link | Passed on the live link |
| Predict, wait for the over to end | Stamp, then points and the board | Passed locally. **Live link: needs a login** |
| Chat: six quick messages, then a blocked word | Countdown, then the text kept in the box | Passed locally. **Live link: needs a login** |
| Share an over, open it as someone else | The same over opens | Passed locally. **Live link: needs a login** |
| Match control: bowl six on another match, then open `/admin` as a fan | Balls appear on its page. "This page is for the scorer." | Passed locally. **Live link: needs a login** |
| Reduced motion | No animation, every event still readable | Set in one global rule. Look at it once before the demo |
| TalkBack or NVDA | Score on load, wickets, ends of overs | **Not done** |
| Words | No betting terms, no real team names or logos | Read through once before submitting |

---

## Appendix A: Prompts for AI UI tools

Paste the **master prompt** first, then one screen prompt at a time. Check every result against §5 and §10: AI tools often drop focus rings, labels and contrast rules, and like to add cards and shadows.

### A.1 Master prompt

```
You are a senior product designer and React engineer. Design screens for "Krikbuzz Live", a live cricket
match centre that works on a phone first. Tagline: "Every ball. Every fact. Proven."

The look is a printed cricket scorebook: warm paper, dark green ink, thin rules, square corners, a serif for
headlines. No cards, no shadows, no gradients, no rounded boxes, no icon set, no dark mode.

Tech: React 19 + TypeScript + Tailwind CSS v4, native HTML controls, no component library.
Use ONLY these colours:
paper #FBF6E9 (page), leaf #FDFAF2 (cells, inputs), ink #103F36 (text, score, bars, buttons), ink-deep #0B2E27 (hover),
quiet #4F665C (secondary text), rule #BFCCBB (thin dividers), edge #748A7C (control borders),
red #C83A21 (wickets, current section, errors), orange #F85731 (the selected bar only, never text),
butter #FFE08B (key numbers on ink), sage #D4E8CE (your own row, a four), mist #C0D3C6 (secondary text on ink),
focus #305AD7 (3px focus ring; butter on ink).
Fonts: Fraunces 700 for headlines (tracking -0.035em, italic for the story of an over), DM Sans 400/700 for the
score, figures and everything else. All changing numbers use tabular-nums.
Content column 1120px at most. Breakpoints 376, 721, 931.

Rules: the score is always the largest thing. Exactly one solid ink block per page: the strip that says what is
needed. Colour is never the only signal: delivery squares show their text (· 1 2 3 4 6 W wd nb b lb). Diagonal
hatching means "not yet": balls to come, or loading. Touch targets at least 44px. Respect prefers-reduced-motion;
animate only opacity and transform, 150-200ms, and only when something happened.
Teams are fictional (Mumbai Monsoons, Delhi Dynamos, Chennai Cyclones, Kolkata Comets, Bengaluru Blazers,
Hyderabad Hawks): no logos and no team colours. Predictions are for points only: never use the words bet, odds,
stake or wager. Write short, factual sentences. Never invent shots, crowds or chances of winning.
```

### A.2 Screen prompts

**Matches**
```
Build the front page. The first live match is the cover: kicker "● LIVE | MATCH 19 / 2ND INNINGS", one sentence as
the headline ("Chennai need 155 from 96 balls."), a line with both teams and the score, a solid ink "Open match"
button, and a flat illustration of a ground at sunset where the sun is a stitched cricket ball. Below it, four
text links in a ruled row: Predict, Ask, Chat, Board, each with one line. Then "Upcoming" and "Finished" as ruled
rows: teams, one sentence, score at the right. Include loading (hatched blocks), "No matches yet." and an
offline note with a 4px left rule: "You're offline — showing scorecard saved at 20:14."
```

**Match page, Live**
```
Build the Live section at 390px, then 1440px. Kicker with the connection dot and word, "T20 / 2ND INNINGS". Team name
in Fraunces, score "50/0" in DM Sans 700 (about 66px on a phone, 141px on desktop) with a thin red slash, "3.5 OVERS".
Under it a full-width ink strip: "Kolkata need 147 from 97 balls." with the numbers in butter italic, run rate and
required rate. Then batting, bowling and this over as joined squares with hatched squares for balls to come.
Then "Over by over": 20 bars, each a button, runs above, a red dot for a wicket, the chosen bar orange with its
number underlined, overs to come hatched. Below: "OVER 3 — 18 RUNS", the headline "Two sixes in the over." in
Fraunces italic, "From 173 off 108 to 155 off 102. Bowled by P. Ramesh.", its squares, round previous and next
buttons, links "Ask about this over" and "Share in chat". Then ball by ball in ruled rows. On desktop, a second
column with a line chart comparing the two innings. Sections (Live, Scorecard, Predict, Chat, Ask, Board) are a
fixed bottom bar on the phone and a line under the masthead from 721px.
```

**Scorecard**
```
Build the Scorecard section as ruled tables without zebra stripes. Batting: name with "caught" or "not out" under it,
runs in bold, balls, fours, sixes, strike rate (hidden on phones). Extras by type, total. Bowling: overs, maidens,
runs, wickets, economy. Partnerships as rows with a thin ink bar scaled to the biggest one. Fall of wickets.
Two innings to switch between at the top. The ink score strip stays at the top while scrolling.
```

**Predict**
```
Build the Predict section as a paper ticket with an ink border. Title "How many runs in over 18?", helper "The last
5 overs went for 4, 9, 12, 7, 6. Closes when over 18 starts, in 3 balls." Three 96px buttons "0–5", "6–10", "11+"
(aria-pressed) with "3 of 16 overs so far" under each. A dashed perforation with half-circle punches at both ends.
Below it: "Your choice is final. 10 points for the right range, 3 for the one next to it." After the tap the chosen
button turns ink and a rotated red stamp reads "LOCKED IN: 6–10". Beside it, "Your predictions": "Over 16, you said
6–10, 6 runs, +10", "Waiting", "Not bowled". Warning variants: "You already predicted over 18.", "Over 18 has
already started. The next over opens in a moment."
```

**Chat**
```
Build the Chat section. A scrolling list with a thin rule at the left of each message (darker for your own), name in
bold, time, plain text. A message can carry a shared over: a link "Over 18: 9 runs, 1 wicket" above the text.
"New messages ↓" when scrolled up. A single-line box joined to an ink "Send" button, counter "12/280". Variants: the
button says "Wait 6s" with a note "You are sending messages too fast."; an error "Your message was blocked by
moderation. Edit it and try again." with the text kept; "Log in to chat" when logged out; a sage line "Sharing
Over 18: 9 runs, 1 wicket" with "Remove".
```

**Ask**
```
Build the Ask section. Title "Ask about this match" or "Ask about over 18", with two text buttons to switch between
the two. Entries in ruled rows: "You asked, about over 18", the question in Fraunces italic, the answer, "Facts used"
as label and bold value pairs, "As of ball 4821". A refusal is neutral, with a pale left rule: "Not in this match's
data" and exactly "I don't have that in this match's data." Outlined suggestion buttons. A box joined to an ink "Ask"
button, counter "0/300". Waiting: "Checking the match data…".
```

**Board**
```
Build the Board section as one ruled table: rank, fan, overs, exact, points. The user's own row is sage with "You" in
bold. If the user is outside the list, a sage line below: "You are number 14" and the points. Beside it on desktop,
two sentences of rules and an ink button "Predict the next over". Empty: "No points yet."
```

**Match control**
```
Build an admin page "Match control". One line of server health: "All systems working. Up for 3 hours, 12 fans
connected, version a2e15e6." A ruled table: match, score, simulation ("Running, ball 2s ago"), outlined buttons
Start or Pause, Bowl a ball, Bowl six. The demo row says "Always live" in place of Start. Under it an "Action log" with
times; failures in red starting with "Failed:". For anyone else: "This page is for the scorer."
```

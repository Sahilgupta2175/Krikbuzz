# 03 · UI/UX Design

Tags: **[PDF]** · **[REC]** · **[ASM]**. M7 requires: responsive mobile UI, loading/empty/error states, keyboard and screen-reader basics, skeleton loaders, error banners, focus states, labelled buttons, `aria-live` on the score [PDF]. Everything else here is [REC].

---

## 1. Design philosophy: "Floodlights"

A night match under stadium lights: a **deep navy field**, **bright, legible numbers**, and one **electric accent** that marks what is live and what you can act on.

| Principle | In practice |
|---|---|
| **Score first** | The score is the largest, highest-contrast element on every match screen. It stays sticky while scrolling. |
| **Glanceable in 2 seconds** | Runs/wkts, overs and run rate sit on one line. "This over" chips sit below. |
| **Calm, then loud** | Neutral by default. Colour and motion are reserved for events (4, 6, W, points scored). |
| **Thumb zone** | Primary actions (predict buckets, send, ask) live in the bottom 40% of the screen on mobile. |
| **Honest UI** | Connection state, latency and "AI facts used" are visible, never hidden. |
| **Accessible by default** | AA contrast, 44 px targets, focus rings, text alternatives for colour codes. |

Visual direction: dark-first, flat surfaces with 1 px hairline borders instead of heavy shadows, generous rounded corners (12–16 px), condensed bold numerals for scores, and a single lime accent. Dark is chosen because live sports are often watched at night and dark lets event colours pop. A light theme is specified (§3.4) but ships post-MVP.

---

## 2. Brand basics

- **Name:** Krikbuzz Live
- **Logo mark [REC]:** a lowercase **"k"** whose leg is a cricket-ball seam arc, in lime on navy. Wordmark "krikbuzz" in Geist SemiBold + a "LIVE" pill.
- **Voice:** short, energetic, factual. "Caught up 12 balls." "Locked in: 6–10." "I don't have that in this match's data."

---

## 3. Colour system

### 3.1 Palette (exact HEX) [REC]

| Token | HEX | Swatch use |
|---|---|---|
| `color.bg.canvas` | **#0A0F1C** | App background (Night) |
| `color.bg.surface-1` | **#121A2A** | Cards, panels, tab bar |
| `color.bg.surface-2` | **#1A2336** | Raised cards, inputs, chat bubbles (others) |
| `color.bg.surface-3` | **#232E45** | Hover/pressed, selected tab background |
| `color.border.subtle` | **#2A3650** | Decorative dividers (non-essential) |
| `color.border.control` | **#64748F** | Input/checkbox/button outlines (≥ 3:1 vs surfaces) |
| `color.text.primary` | **#EAF0F8** | Main text, score |
| `color.text.secondary` | **#A3B1C6** | Labels, meta, timestamps |
| `color.text.muted` | **#8593AB** | Placeholders, tertiary text (not on surface-3) |
| `color.accent` | **#B6F24A** | "Pitch Lime": primary CTA, focus ring, active tab, live progress |
| `color.accent.hover` | **#C8F76E** | CTA hover |
| `color.on-accent` | **#0A0F1C** | Text/icons on lime |
| `color.live` | **#FF5A5F** | LIVE pill bg (text #0A0F1C), wicket chip |
| `color.event.four` | **#3DB8F5** | Boundary 4 chip |
| `color.event.six` | **#A98BFF** | Six chip |
| `color.success` | **#3DDC84** | Points scored, connected dot |
| `color.warning` | **#FFB547** | Reconnecting, rate-limited cooldown |
| `color.error` | **#FF6B6B** | Error text/banners, blocked message |
| `color.info` | **#3DB8F5** | Info banners (same as four) |

### 3.2 The 60-30-10 rule applied

| Share | Role | Tokens | Where |
|---|---|---|---|
| **60% dominant** | Night field | `bg.canvas` #0A0F1C | Page background, gutters |
| **30% secondary** | Structure and content | `surface-1/2/3` #121A2A / #1A2336 / #232E45 + `text.primary/secondary` | Cards, scoreboard panel, feed rows, chat, tab bar |
| **10% accent** | Action and liveness | `accent` #B6F24A (≈ 6–8%) + event colours `live`/`four`/`six`/`success` (≈ 2–4%) | CTAs, active tab, focus, LIVE pill, 4/6/W chips, "+10" toasts |

Rule of thumb for reviews: if more than one lime element competes on a screen besides the active tab, demote one to an outline button.

### 3.3 Verified contrast (WCAG 2.2) [REC]

Computed with the WCAG relative-luminance formula (script in repo `scripts/contrast.py` to be added).

| Foreground | on canvas | on surface-1 | on surface-2 | on surface-3 | Verdict |
|---|---|---|---|---|---|
| text.primary #EAF0F8 | 16.68 | 15.18 | 13.69 | 11.83 | AAA everywhere |
| text.secondary #A3B1C6 | 8.80 | 8.01 | 7.22 | 6.24 | AAA |
| text.muted #8593AB | 6.16 | 5.60 | 5.05 | **4.37** | AA except surface-3 → **don't use muted on surface-3** |
| accent #B6F24A (as text) | 14.38 | 13.08 | 11.80 | 10.20 | AAA |
| live #FF5A5F (as text) | 6.27 | 5.70 | 5.14 | **4.44** | AA except surface-3 → **use only on canvas/surface-1/2** |
| four #3DB8F5 | 8.54 | 7.77 | 7.01 | 6.05 | AAA |
| six #A98BFF | 7.13 | 6.48 | 5.85 | 5.05 | AA |
| success #3DDC84 | 10.72 | 9.75 | 8.80 | 7.60 | AAA |
| warning #FFB547 | 10.89 | 9.90 | 8.94 | 7.72 | AAA |
| error #FF6B6B | 6.89 | 6.27 | 5.66 | 4.89 | AA |
| border.control #64748F (non-text) | 4.04 | 3.68 | 3.32 | — | ≥ 3:1 (1.4.11) ✔ |
| on-accent #0A0F1C on lime | 14.38 | | | | AAA |
| #0A0F1C on live #FF5A5F (LIVE pill) | 6.27 | | | | AA (white on red fails at 3.91, so we don't use it) |
| #0A0F1C on four / six chips | 8.54 / 7.13 | | | | AAA / AAA |

### 3.4 Light theme mapping (post-MVP) [REC]

| Token | Light HEX | Contrast note |
|---|---|---|
| bg.canvas | #F6F8FB | — |
| bg.surface-1 | #FFFFFF | — |
| text.primary | #0E1626 | 18.08 on white |
| text.secondary | #4A5872 | 7.17 on white |
| accent (text/links) | #3F6B00 | 6.34 on white. Lime #B6F24A stays as **fill** with dark text. |
| live | #C62828 | 5.62 |
| four / six | #0B6FA8 / #6B46E0 | 5.45 / 5.87 |
| border.control | #78859C | 3.73 |

### 3.5 Colour is never the only signal
Ball chips always carry text (`4`, `6`, `W`, `wd`, `nb`, `•` for dot). Status dots always pair with a word ("Live", "Reconnecting", "Offline").

---

## 4. Typography [REC]

All fonts are **SIL OFL**, self-hosted via `@fontsource` packages. No Google Fonts request (privacy, offline PWA, no layout shift).

| Role | Font | Weights | Why |
|---|---|---|---|
| Display / score numerals | **Barlow Condensed** | 600, 700 | Sporty, condensed, so big scores fit on 360 px. Scoreboard feel. |
| UI / body | **Geist Sans** | 400, 500, 600 | Modern, highly legible at small sizes, variable |
| Data / mono | **Geist Mono** | 500 | Seq numbers, over notation, latency ms |

All numeric UI uses `font-variant-numeric: tabular-nums` so changing digits don't jitter. **Verify tabular figures in Barlow Condensed at scaffold time.** If missing, wrap the score in a fixed-width `ch` container.

**Type scale (rem, base 16 px)**

| Token | Size / line height | Font | Use |
|---|---|---|---|
| `display-xl` | 3.5 / 1.0 (56 px) | Barlow Condensed 700 | Main score "187/4" (desktop 72 px) |
| `display-l` | 2.25 / 1.1 (36 px) | Barlow Condensed 700 | Compact sticky score |
| `title-l` | 1.5 / 1.25 (24 px) | Geist 600 | Page titles |
| `title-m` | 1.25 / 1.3 (20 px) | Geist 600 | Card titles |
| `body-l` | 1.0625 / 1.5 (17 px) | Geist 400 | Commentary text |
| `body-m` | 1.0 / 1.5 (16 px) | Geist 400 | Default, inputs (≥ 16 px prevents iOS zoom) |
| `body-s` | 0.875 / 1.45 (14 px) | Geist 400/500 | Meta, labels |
| `caption` | 0.75 / 1.35 (12 px) | Geist 500, +0.02em | Chips, timestamps (never smaller) |
| `mono-s` | 0.8125 / 1.4 (13 px) | Geist Mono 500 | `#4821`, `12.4`, `86 ms` |

---

## 5. Spacing, layout and shape

- **Base unit 4 px.** Tokens: `1=4, 2=8, 3=12, 4=16, 5=20, 6=24, 8=32, 10=40, 12=48, 16=64`.
- **Page padding:** 16 px mobile · 24 px tablet · 32 px desktop. **Card padding** 16 px (mobile), 20 px (≥ md).
- **Grid:** mobile 4 cols / 16 px gutter · tablet 8 cols / 20 px · desktop 12 cols / 24 px, max content width **1280 px**.
- **Breakpoints (Tailwind):** `sm 640`, `md 768`, `lg 1024`, `xl 1280`. Design starts at **360 px**.
- **Radius:** `sm 8` (chips, inputs) · `md 12` (cards) · `lg 16` (sheets, dialogs) · `full` (pills, avatars).
- **Elevation (dark):** step up surfaces instead of shadows. Only dialogs/toasts use `0 8px 24px rgba(0,0,0,.45)`.
- **Touch targets:** ≥ **44×44 px**. Bucket buttons are 64 px tall.
- **Z-layers:** base 0 · sticky header 10 · tab bar 20 · toast 40 · dialog 50.

---

## 6. Design system: tokens and components

### 6.1 Token delivery
CSS custom properties in `web/src/styles/tokens.css`, mapped into **Tailwind v4 `@theme`**, so `bg-surface-1`, `text-secondary` and `ring-accent` are available as utilities. Components come from **shadcn/ui** (Radix primitives, copied into `components/ui/`, themed with our tokens).

### 6.2 Component inventory

| Component | Variants / states | Notes |
|---|---|---|
| `Button` | primary (lime), secondary (surface-2 + control border), ghost, destructive. States: hover, focus, pressed, disabled, loading (spinner + `aria-busy`) | Min height 44 px. Icon-only needs `aria-label`. |
| `ScoreHeader` | full / compact (sticky) / offline | `aria-live="polite"` region (see §11) |
| `BallChip` | dot `•`, 1–3, `4`, `6`, `W`, `wd`, `nb`, `b`, `lb` | 32 px circle (28 compact). Text always present. |
| `ThisOverStrip` | 0–9 chips + over label | Scrolls horizontally if > 6 |
| `FeedItem` | ball + commentary (pending skeleton / llm / template) | `O.B` mono, chip, text. Tiny "AI" badge when `source=llm`. |
| `LiveBadge` | live / upcoming / completed | Pulsing dot (reduced-motion: static) |
| `ConnectionStatus` | connected · reconnecting · catching up N · offline | Latency in ms when connected |
| `PredictionCard` | open / submitting / locked-in (mine) / locked (started) / scored (+10/+3/0) / void | 3 bucket buttons as a group of toggle buttons (`aria-pressed`). A tap saves at once and cannot be undone, so arrow keys must not select one; radio-group semantics would imply they do |
| `LeaderboardRow` | default / me (highlight) / top-3 medals | Rank, name, points, exact count |
| `ChatMessage` | mine / others / system | Text only. Never rendered as HTML. |
| `ChatComposer` | idle / sending / cooldown (n s) / blocked feedback | Counter `0/280` |
| `AskAnswer` | answer + fact chips / refusal / error | "Facts used" chips list |
| `Skeleton` | line, chip, card | Shimmer disabled with reduced motion |
| `EmptyState` | icon + title + hint + optional action | |
| `Banner` | info / warning / error / offline | `role="status"` or `role="alert"` (errors) |
| `Toast` (sonner) | success / error / info | Auto-dismiss 4 s, pause on hover/focus |
| `Tabs` (Radix) | Live · Predict · Chat · Ask · Board | Roving tabindex, arrow keys |
| `Dialog` (Radix) | auth prompt | Focus trap, Esc closes, restores focus |

---

## 7. Information architecture and navigation

```mermaid
flowchart TD
  HOME["/ Matches"] --> MC["/match/:id Match centre"]
  MC --> T1[Live tab]
  MC --> T2[Predict tab]
  MC --> T3[Chat tab]
  MC --> T4[Ask tab]
  MC --> T5[Board tab]
  HOME --> LOGIN["/login"]
  HOME --> SIGNUP["/signup"]
  HOME --> ADMIN["/admin (admin only)"]
  T2 -. needs auth .-> LOGIN
  T3 -. needs auth to send .-> LOGIN
  LOGIN -->|returns to origin| MC
```

- The tab is reflected in the URL (`/match/demo?tab=predict`) so it's deep-linkable and the back button works.
- Unauthenticated users can **read** everything. Acting (predict, send chat) opens an auth dialog and returns to the same place afterwards.

---

## 8. User journeys

### 8.1 First-time fan → first prediction

```mermaid
journey
  title First visit to first points
  section Discover
    Open link, see LIVE demo card: 5: Fan
    Open match centre, score ticking: 5: Fan
  section Engage
    Tap Predict, see "Over 9 (next)": 4: Fan
    Tap 6-10, asked to sign up: 3: Fan
    Sign up in 20 seconds, returned to Predict: 4: Fan
    Choice saved, "Locked in": 5: Fan
  section Reward
    Over ends, "+10" toast: 5: Fan
    Board tab shows rank: 5: Fan
```

### 8.2 Reconnect journey
Live → network drops → header pill turns amber "Reconnecting…" → (0.5 s, 1 s, 2 s…) → "Catching up 12 balls" → feed fills in order → green "Live · 84 ms" → toast "Caught up 12 balls".

### 8.3 Ask journey
Ask tab → suggestion chips ("Run rate?", "Top scorer?", "Last over?", "Wickets?") → answer with fact chips → follow-up typed or spoken (mic) → refusal shown in a neutral style, not as an error.

---

## 9. Screen-by-screen specifications and wireframes

### S1 · Matches (home) `/`

| Element | Spec |
|---|---|
| Header | Logo · (Login | avatar menu: name, role, Admin link if admin, Logout) |
| Live section | Cards for live matches. **`demo` pinned first.** Card: teams, LIVE pill, score, overs, CRR, "Open". |
| Upcoming / completed | Compact cards |
| States | Loading: 2 card skeletons · Empty: "No matches yet" · Error: banner + Retry |

```
┌──────────────────────────────┐
│ k krikbuzz           [Log in]│
├──────────────────────────────┤
│ LIVE NOW                     │
│ ┌──────────────────────────┐ │
│ │ ● LIVE  Match #212 · T20 │ │
│ │ Mumbai Monsoons          │ │
│ │ 143/4   (16.2)  CRR 8.76 │ │
│ │ vs Delhi Dynamos         │ │
│ │            [ Open match ]│ │
│ └──────────────────────────┘ │
│ UPCOMING                     │
│ ┌──────────────────────────┐ │
│ │ Chennai Cyclones v Kolkata│ │
│ │ Comets · Not started     │ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```

### S2 · Match centre, Live tab `/match/:id`

| Zone | Spec |
|---|---|
| Sticky ScoreHeader | Batting team · **runs/wkts** (display-xl) · overs `(16.2)` · CRR · target/RRR (2nd inns) · LIVE + connection pill with ms. Compacts to 56 px on scroll. |
| This over | `Over 17:` chips for each delivery so far |
| At the crease | Striker\* + non-striker (runs/balls), bowler (overs-runs-wkts). Derived from server score snapshot. |
| Feed | Newest first. Each item: `16.2` · chip · bowler to batter · commentary line (skeleton until it arrives). Infinite list capped at 120 rendered rows. |
| Innings summary card (G2) | Appears at innings end: 3 highlights + "AI" badge |
| Bottom tab bar | Live · Predict · Chat · Ask · Board (icons + labels) |

```
┌──────────────────────────────┐
│ ← Mumbai Monsoons   ● Live 84ms│
│   143/4          (16.2)      │
│   CRR 8.76 · Match #212 · I1 │
├──────────────────────────────┤
│ Over 17:  1  •  4  wd  ·  ·  │
├──────────────────────────────┤
│ * A. Rao   52 (31)           │
│   S. Iyer  18 (12)           │
│ K. Mehta  3.2-0-27-1         │
├──────────────────────────────┤
│ 16.2  [4]  Mehta to Rao      │
│   Rao leans in and drives it │
│   through cover for four. AI │
│ 16.1  [1]  Mehta to Iyer     │
│   Pushed to long-on for one. │
│ 16.1  [wd] Mehta to Iyer     │
│   ░░░░░░░░░░░ (loading)      │
├──────────────────────────────┤
│ Live  Predict  Chat  Ask Board│
└──────────────────────────────┘
```

### S3 · Predict tab

| Element | Spec |
|---|---|
| Next-over card | "Predict **over 18** runs" · helper "Locks when the first ball of over 18 is bowled" · 3 large buttons `0–5`, `6–10`, `11+` as a radio group · status line |
| Status | Open → Submitting → **Locked in: 6–10** (lime outline) → **Locked** (over started) → **Scored +10** / **+3** / **+0** with actual runs |
| My history | Last 10 predictions: over, my bucket, actual, points |
| Rules link | "How scoring works": 10 exact, 3 adjacent |
| Auth | Logged-out tap → auth dialog |
| Errors | 409 exists → "You already predicted over 18". 409 locked → "Over 18 has started — predict over 19". |

```
┌──────────────────────────────┐
│ Predict over 18 runs         │
│ Locks at the first ball.     │
│ ┌────────┐┌────────┐┌───────┐│
│ │  0–5   ││  6–10  ││  11+  ││
│ └────────┘└────────┘└───────┘│
│ ✓ Locked in: 6–10            │
├──────────────────────────────┤
│ Your last overs              │
│ Ov 17  6–10  actual 9   +10  │
│ Ov 16  0–5   actual 7   +3   │
└──────────────────────────────┘
```

### S4 · Board (leaderboard) tab
Top 20 rows (rank, name, points, exact). **Your row is sticky at the bottom** if outside the top 20. Updates live after each over with a subtle row-move animation. Empty: "No points yet — predict the next over to get on the board."

### S5 · Chat tab
Message list (newest at bottom, auto-scroll only if the user is at the bottom; otherwise show a "New messages ↓" pill). Composer is pinned above the keyboard, with a 280 counter and Send button.

- 429 → composer shows "Slow down — you can send again in 6 s" with a countdown (warning colour). The Send button is disabled until then.
- 422 → inline error under the composer: "Message blocked by moderation." The text stays in the box so the user can edit it.
- Empty: "No chat yet — say hi 👋". Logged out: "Log in to chat" button replaces the composer.

### S6 · Ask tab
Suggestion chips · question input (300 chars) · mic button (B3, only shown if the browser supports SpeechRecognition) · answers as cards:

```
┌──────────────────────────────┐
│ Q: What's the run rate?      │
│ A: Mumbai are scoring at     │
│    8.76 an over.             │
│ Facts used: [Run rate 8.76]  │
│             [Overs 16.2]     │
├──────────────────────────────┤
│ Q: Who will win the IPL?     │
│ A: I don't have that in this │
│    match's data.             │
├──────────────────────────────┤
│ [Run rate?][Top scorer?][Wkts?]│
│ ┌──────────────────────┐ 🎤 ➤│
│ │ Ask about this match │     │
│ └──────────────────────┘     │
└──────────────────────────────┘
```

### S7 · Login / Signup
Single column, max-width 400 px. Labelled inputs, show/hide password toggle, inline validation on blur, a submit with loading state, server errors in `role="alert"`. Link to switch between the two forms. Signup password hint: "At least 8 characters".

### S8 · Admin `/admin`
Guarded route (redirects fans to `/` with toast "Admins only"; **the server enforces anyway**). Match selector · status · last seq · buttons **Start**, **Step 1**, **Step 6**, **Stop** (Stop disabled for `demo`, tooltip "Demo is always live"). Shows the last action result.

### S9 · Offline (B2)
The app shell loads from the service worker. The match page shows the **last saved scorecard + last 12 balls** from localStorage with banner "You're offline — showing scorecard saved at 20:14". When back online, the banner switches to "Back online — catching up…".

**As built.** One wording for every "not live" moment (`OfflineBanner`): *offline* ("You're offline — showing scorecard saved at 20:14."), *unreachable* (network up, server silent: "We can't reach the server — showing scorecard saved at 20:14."), *back* ("Back online — catching up…"). The saved page is read only (no tabs: predict, chat and ask need the server) and shows the header score, the over strip, the saved innings recap and the saved balls. The matches page falls back to the saved list the same way. The page asks again when the browser reports "online", and every 10 seconds while the server is silent, so it turns live on its own. A page that is already open when the connection drops keeps its data and shows the offline banner with the time of its last update.

### S10 · 404 / generic error
"This page went for a duck." + Home button. Error boundary per tab so one failing tab never blanks the screen.

---

## 10. Responsive behaviour

| Breakpoint | Layout |
|---|---|
| **< 768 (mobile)** | Single column. Sticky compact score. Bottom tab bar. Composer above keyboard (`env(safe-area-inset-bottom)`). |
| **768–1023 (tablet)** | Two columns: left = score + this over + feed (60%), right = tabbed panel Predict/Chat/Ask/Board (40%). Top tabs instead of bottom bar. |
| **≥ 1024 (desktop)** | Three columns inside 1280 max: left rail = match list (240 px), centre = score + feed, right = tabbed panel (360 px). |

```
Desktop
┌─────────┬──────────────────────┬──────────────┐
│ Matches │  SCORE 143/4 (16.2)  │ [Predict]Chat│
│ ● demo  │  this over chips     │  Ask  Board  │
│   final │  at the crease       │  ┌────────┐  │
│         │  feed …              │  │ panel  │  │
└─────────┴──────────────────────┴──────────────┘
```

Test widths: 360, 390, 768, 1024, 1440.

---

## 11. Accessibility (M7 + WCAG 2.2 AA basics)

| Area | Implementation |
|---|---|
| Score announcements | `<div role="status" aria-live="polite" aria-atomic="true">Mumbai Monsoons 143 for 4, 16.2 overs</div>`. Wickets and over-ends announce. A setting "Announce every ball / Key moments only" (default key moments) prevents a flood every 2.5 s. |
| Commentary feed | `role="log"` `aria-live="off"` (users navigate it). New items don't steal focus. |
| Keyboard | All tabs and controls are reachable. Skip link "Skip to score". Radix Tabs arrow keys. Bucket buttons are a group of toggle buttons (Tab, then Enter or Space). Enter sends chat. Esc closes dialogs. |
| Focus | 2 px **lime** ring + 2 px offset (`focus-visible`). Never removed. |
| Labels | Every icon button has `aria-label` (e.g., "Send message", "Ask by voice"). Inputs have `<label>`. Errors use `aria-describedby`. |
| Errors | Form errors `role="alert"`. Toasts are polite. |
| Contrast | See §3.3. All pairs used are AA or better. |
| Motion | `prefers-reduced-motion`: no pulse, no shimmer, no slide. Instant updates. |
| Targets | ≥ 44 px. Spacing ≥ 8 px between targets. |
| Language | `<html lang="en-IN">` |
| Zoom | Works at 200% zoom and 320 px reflow. No horizontal scroll except the "this over" strip. |

---

## 12. Motion and micro-interactions [REC]

Durations: `fast 120 ms`, `base 200 ms`, `slow 320 ms`. Easing `cubic-bezier(0.2, 0.8, 0.2, 1)`. Only `transform` and `opacity` are animated.

| Moment | Interaction |
|---|---|
| New ball | Chip slides in from the right (200 ms). Score digits cross-fade (120 ms). |
| Four / six | Chip ring glow in event colour, 600 ms, once |
| Wicket | Score header flashes a `live` red underline 400 ms + polite announcement |
| Commentary arrives | Skeleton → text fade (200 ms) |
| Prediction locked in | Button fills lime + check icon (120 ms) |
| Points scored | Toast "+10 · over 17 was 9 runs" + leaderboard row moves (320 ms) |
| Reconnecting | Amber pill with a gentle 1.2 s pulse |
| Caught up | Green toast "Caught up 12 balls" |
| Chat cooldown | Circular countdown on the Send button |

---

## 13. Loading, empty, success and error states (M7 matrix)

| Screen | Loading | Empty | Success | Error |
|---|---|---|---|---|
| Matches | 2 card skeletons | "No matches yet" | — | Banner "Couldn't load matches" + Retry |
| Live feed | Score + 5 row skeletons | "Waiting for the first ball…" | Live pill | Banner "Live updates paused — reconnecting" (WS) / "Couldn't load balls" + Retry (REST) |
| Commentary | Line skeleton per ball | — | Text appears | Template line (never an error) |
| Predict | Card skeleton | "Predictions open before each over" | "Locked in" / "+10" toast | Inline 409 copy. Toast for network error. |
| Board | 5 row skeletons | "No points yet…" | Live reorder | Banner + Retry |
| Chat | 6 bubble skeletons | "No chat yet — say hi" | Message appears | 429 cooldown · 422 blocked · network toast |
| Ask | Typing dots | Suggestion chips | Answer card | "Ask is busy, try again" (429/5xx) |
| Auth | Button spinner | — | Redirect + toast "Welcome, Priya" | Inline field errors · `role="alert"` summary |
| Admin | Spinner on button | "No other matches" | "Started · seq 4821" | 403 toast "Admins only" |
| Offline | — | — | — | Offline banner + saved scorecard |

---

## 14. Content and microcopy guidelines

- Numbers: overs `16.2`, score `143/4`, run rate 2 decimals `8.76`, buckets with an en dash `0–5`, `6–10`, `11+` (the API value stays `0-5`).
- Use cricket words fans use: "over", "wicket", "boundary", not "delivery event".
- Errors say what happened and what to do: "Over 18 has started — predict over 19."
- AI refusals use the exact sentence: **"I don't have that in this match's data."**
- No fake urgency. No betting language ("odds", "stake", "bet").

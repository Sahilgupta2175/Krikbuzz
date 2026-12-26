# Krikbuzz Live: UI/UX Design Specification

> **Status: version 2, 25 December 2026.** The palette is chosen: **Almond & Oxblood**. This version replaces the first one completely. No application code has been changed.
>
> **See it move:** open [ui-prototype/index.html](ui-prototype/index.html) in a browser. It runs a simulated match with every screen described here. **All colours in full:** [KRIKBUZZ-COLOR-PALETTES.md](KRIKBUZZ-COLOR-PALETTES.md).

![Landing page, light and dark: a cricket ball in oxblood and cream, a headline and the live score](ui-spec-assets/01-landing.png)

![Live, Predict, and Live in the dark, on a desktop](ui-spec-assets/05-desktop.png)

*The pictures are taken from the clickable preview, which runs on simulated balls. Where a picture and the text disagree, the text is right.*

> **The implementation plan is ready:** [2026-12-25-ui-redesign.md](superpowers/plans/2026-12-25-ui-redesign.md). Building it corrected ten details of this specification. They are listed there, and the plan is right where the two differ.

> **Changed on 26 December 2026, after the owner had used the live site.** The top bar has as few buttons as possible: light or dark, and "Log in" for a guest or one menu for everyone logged in. Wicket alerts, settings and match control are in that menu. "Share" replaces the copy icon and stands beside the score. Settings has its own page. The line about the fictional league and the device theme are gone. The browser tab shows the ball. C1, C21, C23, C24, C35 and section 4.4 below say it as it is now; the pictures and the preview still show the version before.

## How to read this document

| If you want to | Read |
|---|---|
| Decide whether this is the product you want | The preview, then sections 1 to 3 |
| Check that nothing was lost | [Section 4.4](#44-every-existing-feature-and-where-it-lives-now) |
| Build a screen | Sections 7 to 9 for the system, 10 for components, 11 and 12 for the screen |
| Plan the work | Sections 21 to 23 |

**Words used throughout**

| Word | Meaning |
|---|---|
| **Page** | The background, `page`. About 60% of every screen |
| **Card** | A rounded surface one step lighter than the page |
| **Panel** | A tan surface, `sec`. The score panel, the navigation bar, large landing sections. About 30% |
| **Accent** | Oxblood in light, coral in dark. At most 10% |
| **Score panel** | The panel that holds team, score, equation and progress. On a wide screen it fills the left side |
| **The ball** | The leather ball in 3D: one half oxblood, one half cream. It rests in the score panel |
| **Ball mark** | The 34 px circle that shows one delivery: 4, 6, W, wd |
| **Compact bar** | The 64 px version of the score panel that stays at the top of a phone |
| **Key** | A wide button with a visible lower edge, used only for predictions |

**Contents:** 1 [Vision](#1-product-design-vision-and-philosophy), 2 [Creative direction](#2-creative-direction-and-visual-identity), 3 [Principles](#3-design-principles), 4 [Information architecture](#4-information-architecture), 5 [Personas and journeys](#5-user-personas-and-user-journeys), 6 [Navigation](#6-complete-navigation-structure), 7 [Colour](#7-color-system-and-design-tokens), 8 [Typography](#8-typography-system), 9 [Grid and spacing](#9-grid-spacing-and-alignment-system), 10 [Components](#10-component-design-specifications), 11 [Screens](#11-screen-by-screen-design-specifications), 12 [Wireframes](#12-wireframes-and-layout-references), 13 [Responsive](#13-responsive-design-specifications), 14 [Interaction](#14-interaction-design), 15 [Motion and 3D](#15-animation-and-motion-guidelines), 16 [Loading strategy](#16-feature-visibility-and-loading-strategy), 17 [Realtime](#17-real-time-ui-behavior), 18 [States](#18-loading-empty-error-and-offline-states), 19 [Accessibility](#19-accessibility-guidelines), 20 [Consistency](#20-design-consistency-rules), 21 [Implementation](#21-recommended-implementation-approach), 22 [Roadmap](#22-phased-implementation-roadmap), 23 [Acceptance criteria](#23-uiux-acceptance-criteria), 24 [Checklist](#24-final-design-quality-checklist), [Appendix](#appendix-a-copy-deck)

---

## 1. Product design vision and philosophy

### 1.1 The vision

**A fan looks at Krikbuzz Live for two seconds and knows the score, who is batting, what is needed, and whether the chase is going well.** One tap later they know what happened in any over of the match.

It should feel like a well-made object: warm, quiet, and good to hold for three hours.

### 1.2 The philosophy

1. **Familiar first, surprising second.** Scores, tables and charts look the way cricket fans already know them. The surprise is in the material, the ball and the care, never in having to learn something.
2. **One loud thing.** The ball is the only object that celebrates. Everything else holds still.
3. **Words before labels.** "Need 73 from 52 balls" comes before any abbreviation.
4. **Nothing is invented.** No made-up shots, crowds, moods or chances of winning. Everything can be traced to a recorded ball.
5. **Colour points, it does not decorate.** Oxblood means: this is where to press, or where you are.

### 1.3 What version 1 taught us

The first version was built, shown and rejected. The review said three things, and this version answers each one.

| The review said | What version 1 did | What version 2 does |
|---|---|---|
| **The colours feel conventional** | Black and white with a large block in the batting side's colour, mostly dark green | One warm palette of its own: almond, tan and oxblood. No pure white or black background, no team-colour blocks |
| **Too plain** | Flat blocks, no depth, an abstract black and white ball | Soft surfaces in three steps, one gentle shadow, a real leather ball with stitching |
| **Too much going on** | Both innings drawn ball by ball on every screen, chat beside everything, movement in six places | One chart with one side in it, nothing beside Live except the prediction, movement in three places |
| **Hard to understand** | A new kind of chart to learn, prediction "shelves", a tab called Play | Runs each over as bars, a normal scorecard, "Predict" and "Leaderboard". The stitches are explained once, on the landing page |

### 1.4 What the research said

| Finding | Source | What we do about it |
|---|---|---|
| Reviews of five large cricket apps repeat the same complaints: adverts at the worst moment, scores that lag, too many notifications, and redesigns that hid features people used every day | unstar.app review analysis, June 2026 | Nothing ever covers the score. The age of the data is always stated. Alerts are one switch. Section 4.4 accounts for every existing feature |
| Redesign studies of Cricbuzz point at clutter, scrolling top tabs, reaching with one hand, and too much text where a picture would do | Two published case studies (see [Sources](#appendix-c-sources-and-limits)) | Five fixed destinations under the thumb. The innings is a chart you can touch |
| Splitting an innings into one mark per ball shows its rhythm | *Visualizing Cricket*, lascarides | Used once, on the landing page, where there is time to explain it |
| A good sports app puts the value on the first screen and uses the width of a variable font for its scores | Reviews of Apple Sports by Lickability and Daily Design Challenge | No onboarding. The score keeps its size from 99/3 to 174/10 (section 8.3) |
| The seam of a cricket ball is made of rows of stitching around the join of two leather halves | NASA technical paper; Hindustan Times | The 3D ball is built that way, and the brand mark is that ball |

---

## 2. Creative direction and visual identity

### 2.1 The idea

> **Leather and whites.** The page is the cream of cricket whites. The accent is the leather of the ball. The ball itself is the only decoration.

A cricket ball is one of the most beautiful objects in sport: polished leather, raised stitching, a maker's stamp in foil. Nobody has to be told what it is. So it does all the work that logos, illustrations, gradients and team colours usually do:

- It is **the brand mark**: a ball seen seam up, half oxblood, half tan.
- It is **the picture** on the landing page.
- It is **the pulse** of a live match: resting in the score panel, it rolls on a little with every delivery.
- It is **the explanation**: on the landing page its stitches turn into the innings, one stitch for one ball.

### 2.2 The story the landing page tells

![Three steps: every stitch is one ball, the ball opens, and unrolled it is the whole innings](ui-spec-assets/02-landing-story.png)

1. **A cricket ball.** Even stitching, a headline, the live score.
2. **"Every stitch is one ball."** The stitches of the main row grow to the length of the runs scored. One six is lit.
3. **The ball opens.** The two halves part and show cork and twine. The row of stitches stays.
4. **"Unrolled, it is the whole innings."** The row straightens into a line, with the marks named where they are: Six, Four, Wicket, Dot ball, Still to come.

It is shown once, to visitors who scroll. **Nobody needs to have seen it to use the app.**

### 2.3 Personality

**Warm, exact, unhurried.** A friend who keeps score properly and owns one good leather bag.

| It is | It is not |
|---|---|
| Almond, tan and oxblood | Stadium green, neon, night-mode black |
| Soft corners, one gentle shadow | Glass, glow, gradients, heavy cards |
| A real object, lit from the upper left | Abstract 3D shapes |
| Sentences: "Need 73 from 52 balls" | Labels: "RRR 8.42" alone |
| One ball that jumps when a six is hit | Confetti, sound, shaking, flashing |

### 2.4 Brand mark, icons and pictures

- **Mark:** a circle of 26 px, turned by 17 degrees, split by a seam with five stitches on each side. Left half `accent`, right half `sec2`.
- **Wordmark:** "krikbuzz", lower case, Anek Latin 700 at width 87, 22 px, tracking −0.01em, 9 px from the mark.
- **Icons:** one set on a 24 px grid, 1.8 px stroke, round caps, no fills. Fourteen: live (four bars), scorecard, predict (a target), chat, ask, previous, next, down, close, copy, tick, alert, microphone, up and down triangle. One inline SVG sprite of about 2 kB. No icon library.
- **Pictures:** none, except the ball. The stadium drawing and the city landmarks of the current app are removed.
- **Teams** are written in words. No crests, no colours, no flags.
- **Browser bar:** `theme-color` is `page` in the current theme.

---

## 3. Design principles

| # | Principle | What it means in practice | A test |
|---|---|---|---|
| 1 | **The present is one glance** | Team, status, score, equation and progress are one panel at the top | Show the screen for two seconds. Can someone tell you all of it? |
| 2 | **Any over is one tap away** | Every bar of the chart opens its over, right below it | From thought to detail: one tap, no page change |
| 3 | **Reading back never moves the present** | Opening an old over changes the chart card and the feed, never the score panel | Open over 3 and wait: the score still moves |
| 4 | **Use the shapes people know** | Bars for overs, two lines for a comparison, a table for a scorecard | Show it to a fan without a word. Do they start reading, or asking? |
| 5 | **One object celebrates** | The ball. Nothing else jumps, flashes or shines | Bowl six wickets from Match control. Is it still calm? |
| 6 | **Accent is a pointer** | One filled button in a view | Squint. Can you still see where to press? |
| 7 | **Honest about age** | Connection is a shape and a word. Old numbers carry their time | Switch the network off. Does the screen admit it? |
| 8 | **Nothing jumps** | New balls never push what is being read | Layout shift under 0.05 for a whole over |
| 9 | **Reach with one thumb** | On a phone every repeated action sits in the lower 60% | Use it standing on a train |
| 10 | **Take one thing away** | Before a screen is finished, remove its least useful element | Did anyone notice? |

---

## 4. Information architecture

### 4.1 Five destinations

| Destination | The question it answers | What is inside |
|---|---|---|
| **Live** | What is happening? | Score, this over, who is in, runs each over, one over in detail, the next prediction, every ball, key moments, innings report |
| **Scorecard** | How did it add up? | One segment for each innings, and **Compare** |
| **Predict** | Can I call the next over? | **Predict** and **Leaderboard** |
| **Chat** | What are other fans saying? | Messages, with wickets and big overs between them |
| **Ask** | What does the data say? | Questions answered from recorded balls |

The current app has six equal tabs. Board moves into Predict, because the leaderboard is the result of predicting. Alternatives considered: Ask inside Chat (rejected: people and a model in one list invites mistaking one for the other) and one long page (rejected: the feed is endless, so anything below it is lost).

### 4.2 Site map

```
/                            Landing: live match, how it works, more matches      new
├── /match/:id               Live
│   ├── ?tab=scorecard       Scorecard
│   ├── ?tab=compare         Scorecard, Compare                                   new
│   ├── ?tab=predict         Predict                          same address as today
│   ├── ?tab=board           Predict, Leaderboard             same address as today
│   ├── ?tab=chat            Chat
│   ├── ?tab=ask             Ask
│   └── ?over=36.18          any of the above with that over chosen
├── /login?next=…            Log in
├── /signup?next=…           Create an account
├── /me                      Your predictions                                     new
├── /settings                Settings                                             new
├── /admin                   Match control                    scorer only
└── anything else            "This page went for a duck."
```

**Every address that works today keeps working.** An unknown `tab` opens Live. `over` stays `innings.over` counted from 0, so links in old chat messages open the right over.

A returning fan with a match saved on the device is not made to scroll past a landing page: **Follow live** is the first button, and an installed app (`display-mode: standalone`) opens the last match directly.

### 4.3 What each person can do

| Action | Anyone | Fan | Scorer |
|---|---|---|---|
| Read everything: scores, chart, scorecard, feed, chat, leaderboard, reports | yes | yes | yes |
| Ask a question | yes, 5 a minute | yes, 10 a minute | yes, 10 a minute |
| Appearance and other settings | yes, on this device | yes, on this device | yes, on this device |
| Predict, send chat, share an over, wicket alerts | asked to log in, then returned | yes | yes |
| Own predictions, points and rank | | yes | yes |
| Start, pause and step matches | | | yes |

**Reading never needs an account.** Hiding a control is a courtesy. The server checks every request.

### 4.4 Every existing feature, and where it lives now

This table is the promise that a new look loses nothing.

| Today | New home | Change |
|---|---|---|
| Matches page: lead match, also live, upcoming, finished | Landing: live card, and **More matches**. Inside a match: the matches sheet | Same data, refreshed every 5 s |
| Score, team, overs, other side's score | Score panel. The other side in the line under the progress bar, and in Compare | |
| Chase strip: need, run rate, required rate | Score panel: equation, progress bar, one sentence | The bar also shows where the other side was at this stage |
| Connection word and dot | Top right of the score panel | Same states, plus "Paused" |
| Batters, bowler, this over | One card under the panel; in the side panel on a wide screen | |
| Over by over chart | **Runs each over** | Same data, now with the other innings on request |
| Over story, headline, movement, previous and next | Same card, directly under the chart | Same functions, `story.ts` |
| Over by over table | "As a table" at the foot of the chart card | Same figures |
| Reading back, "Back to latest", `?over=` | Same | Same rules |
| Ask about this over, Share in chat | In the chart card, once an over has been opened | |
| Ball by ball, 12 at a time | Live, "Every ball" | Starts with six, then 24 more |
| AI commentary with its mark | Inside the feed | Same |
| Innings comparison | Scorecard, Compare | Two running totals and a small table |
| Innings report | Live, for the first overs of the next innings, and at the foot of that innings in Scorecard | Same |
| Result of the last match, last match's overs | Scorecard segment "Kolkata, last match" while a new match has one innings | Same rules |
| Since you left | A tinted card under the score panel | Same thresholds |
| Copy score | "Share" in the score panel, beside the overs | Same text. A phone opens its share menu, a computer copies |
| Wicket alerts | A switch in the account menu, on every page | Same limits. They end when the fan logs out |
| Scorecard: batting, extras, bowling, partnerships, fall of wickets | Scorecard | Each wicket names the partnership it ended |
| Predict: question, counts, final choice | Predict, and a short version on Live | Adds three seconds to undo |
| Your predictions, points notice | Predict, "Your last overs", and the news line | Same |
| Board: top 20, own row, own rank outside the list | Predict, Leaderboard | Adds the gap to the next fan and rank movement |
| Chat: 50 history, 280 limit, cooldown, moderation, unread count, shared overs | Chat | Adds match dividers |
| Ask: scope, suggestions, facts used, refusal, limits, microphone | Ask | Facts shown as rows |
| Login, signup, show password, return to where you were | `/login`, `/signup` | Same |
| Offline scorecard, saved list, all error levels | Same places | Restyled |
| Match control, server line, action log | `/admin` | Restyled |
| Last ball time, round trip | Foot of Live | The line about the fictional league was removed on 26 December at the owner's wish. The README still says it |
| City illustration | **Removed** | Decoration. The ball replaces it |

---

## 5. User personas and user journeys

### 5.1 The people

| Person | Situation | Needs | Design decision made for them |
|---|---|---|---|
| **Rohan**, 24, commuter | Standing in the metro, one hand, signal drops | The score now, and trust that nothing was missed | One panel, thumb-height actions, "37 runs since you left" |
| **Priya**, 29, plays along | On the sofa with friends and the match on TV | Fast, fair predictions | The next over is on Live itself. One tap, three seconds to undo |
| **Imran**, 19, newcomer | Does not know what a strike rate is | Plain sentences | Familiar charts with a legend, headlines in words, ready-made questions |
| **Meera**, 34, uses TalkBack | Follows by ear | What matters, not every ball | Spoken key moments with a setting; the chart as one slider |
| **Arjun**, 40, scorer | Runs matches from a laptop | To start and step a match safely | Match control on one page |
| **The evaluator** | Three minutes on a laptop | Live data, AI and fairness, quickly | The landing page shows all three working, before any click |

**What they come to do, in order of frequency:** know the score; know what just happened; know whether the chase is on; call the next over; see their points; ask; talk.

### 5.2 Journeys

#### 1. Check the live score, fast

*Rohan, on the metro, five seconds.*

| Step | What happens |
|---|---|
| Enters | Opens the app from the Home Screen: his last match, with the saved score at once and the live one a moment later. Or opens `/`: the live card is on the first screen |
| Discovers | One panel: side, score, equation, a bar that says ahead or behind |
| Interacts | Nothing. He already has his answer. The browser tab title carries the score too |
| Moves between sections | **Follow live**, if he came through the landing page and has more time |
| Returns to the live match | He is there |
| Measure | Zero taps. Score readable in under 1 s on a repeat visit, 2.5 s on a first visit over 4G |

#### 2. Follow every delivery

*Priya, with the match open for an hour.*

| Step | What happens |
|---|---|
| Enters | Lands on Live from the landing page or a shared link |
| Discovers | A new ball mark every two to three seconds under the score panel; the ball in the panel rolls on |
| Interacts | Watches. On a six the ball jumps. On a wicket the panel turns over and says who. The feed below has the words |
| Moves between sections | The bar at the bottom. The compact bar goes with her, so she never loses the score |
| Returns to the live match | Tap the compact bar, or Live |
| Measure | Reading the state takes no scrolling. Nothing moves except what changed |

#### 3. Look at detailed statistics

*Arjun wants to know who is bowling well.*

| Step | What happens |
|---|---|
| Enters | Any screen of the match |
| Discovers | Taps **Scorecard**. The innings being played is open, in the table he knows |
| Interacts | Reads down to the bowlers. Changes to **Compare** for the two innings side by side |
| Moves between sections | A wicket opens its over on Live |
| Returns to the live match | Compact bar, or Live |
| Measure | Two taps from Live to any figure |

#### 4. Make a prediction

*Priya, between two balls.*

| Step | What happens |
|---|---|
| Enters | The card on Live: "How many runs in over 13? Closes in 4 balls" |
| Discovers | Three ranges, no reading needed. In **Predict** she also sees how often each one has come |
| Interacts | Taps 6–10. "Locking in 6–10, Undo". Three seconds later: "Locked in: 6–10" |
| Moves between sections | She stays where she is. When over 13 ends, on any destination: "Over 13: 9 runs. You scored +10" |
| Returns to the live match | She never left |
| Measure | One tap from Live. As a guest: log in, then back to the same place |

#### 5. Check the leaderboard

*Priya has just scored.*

| Step | What happens |
|---|---|
| Enters | **Predict**, then **Leaderboard** |
| Discovers | "10 points behind Kabir. One right answer puts you level." Her row is tinted |
| Interacts | Reads who is next, and by how much |
| Moves between sections | **Predict the next over** under the list closes the loop |
| Returns to the live match | Compact bar, or Live |
| Measure | Position and gap understood without reading a single row |

#### 6. Talk to other fans

*Imran, after a big over.*

| Step | What happens |
|---|---|
| Enters | Opens over 11 in the chart and taps **Share in chat**. Or **Chat** in the bar, with its count |
| Discovers | Bubbles, with wickets and big overs between them. His shared over sits above the box, ready to be sent |
| Interacts | Types, sends. Too fast: a countdown. Blocked: his text is still there |
| Moves between sections | Taps someone else's shared over |
| Returns to the live match | That tap opens the over on Live |
| Measure | Sharing an over: two taps and Send |

#### 7. Ask the AI

*Imran, "what does he mean, 18 off the over?".*

| Step | What happens |
|---|---|
| Enters | **Ask about this over** in the chart card, or **Ask** in the bar |
| Discovers | Suggested questions for that over; the over is already chosen |
| Interacts | Presses "What happened?". Gets one sentence, the balls and the facts behind it |
| Moves between sections | Changes the scope to "This match" for a wider question |
| Returns to the live match | Live in the bar |
| Measure | Every number in an answer can be seen on the same card |

#### 8. Return after several overs

*Rohan, out of the tunnel after twelve minutes.*

| Step | What happens |
|---|---|
| Enters | Opens the tab again. The connection returns by itself |
| Discovers | "37 runs since you left. You left at 20:31, when Mumbai were 62/3." |
| Interacts | **Catch up from over 9**, then next, next. Or reads **Key moments** |
| Moves between sections | Each step is one over: headline, balls, what it did to the score |
| Returns to the live match | At the last over the chart follows play again by itself |
| Measure | Caught up in under 20 s |

#### 9. The network drops

*Rohan, in the tunnel.*

| Step | What happens |
|---|---|
| Enters | In the middle of an over |
| Discovers | After one second the word becomes "Reconnecting" and the dot a ring. Nothing else changes |
| Interacts | He goes on reading: chart, overs and scorecard all work from what is on the phone. Sending is off and says why |
| Moves between sections | Predict, Chat and Ask keep what he typed |
| Returns to the live match | Connection back: "Caught up 12 balls". Without a network for longer: "You're offline. Showing the scorecard saved at 20:14." |
| Measure | No dialog, no reload, no lost draft |


---

## 6. Complete navigation structure

### 6.1 Three levels, no more

| Level | Phone and tablet, below 1024 | From 1024 |
|---|---|---|
| **1. Between matches** | Wordmark goes to the landing page. The team name opens the matches sheet | Same |
| **2. Inside a match** | Five destinations in a floating bar at the bottom | Five words at the top of the right side |
| **3. Inside a destination** | Segments at the top of the content: Predict and Leaderboard; the innings and Compare | Same |

There is no hamburger menu, no "More", no second bar and no floating button.

### 6.2 What the bar tells you

The five destinations never move, change their words or disappear. Only Chat carries a number: new messages, 1 to 9, then "9+". It counts messages from other people received while another destination was open, and is cleared on opening Chat.

### 6.3 Getting back to the score

| From | One action |
|---|---|
| Any destination on a phone | Tap the compact bar, or Live |
| Any destination on a wide screen | Nothing to do. The score panel never leaves |
| An old over | "Back to latest", or `Esc` |
| Any screen | The browser's back button, which undoes exactly one step |

### 6.4 History rules

- Changing destination or segment **pushes** one history entry.
- Choosing an over **replaces** the entry, so ten taps on the chart do not need ten presses of Back.
- Opening a sheet pushes an entry, so Back closes the sheet instead of leaving the match.
- Scroll position is kept for each destination while the match page is open.

---

## 7. Color system and design tokens

### 7.1 The palette: Almond & Oxblood

| Share | Role | Light | Dark |
|---|---|---|---|
| **60%** | `page` | `#F6EDDF` almond | `#281D21` plum-brown |
| | `card`, one step lighter | `#FDF8F0` | `#34272C` |
| **30%** | `sec`, panels | `#DBC1A9` tan | `#50353C` |
| **10%** | `accent` | `#8D253D` oxblood | `#FF9EA8` coral |

**Why these colours**

- **Almond page.** Cream is the colour of cricket whites and of paper. It glares less than pure white, and it lets cards be lighter than the page without needing borders.
- **Tan panels.** The same hue, one step deeper. A panel is felt as a different material, like leather lining, not as a coloured box.
- **Oxblood accent.** The one strong colour that already belongs to cricket: it is the ball. It is dark and slightly blue, so it reads as leather and not as an alarm. It carries cream text at 8.0 to 1.
- **Plum-brown at night.** Not black. The dark theme keeps the warmth, so both themes are clearly the same product.
- **Coral at night.** Oxblood would disappear on a dark page. Its light relative keeps the hue and reaches 7.3 to 1 on a card.

### 7.2 Every role

| Role | Token | Light | Dark | Use |
|---|---|---|---|---|
| Page | `page` | `#F6EDDF` | `#281D21` | Behind everything |
| Card | `card` | `#FDF8F0` | `#34272C` | Cards, inputs, sheets |
| Panel | `sec` | `#DBC1A9` | `#50353C` | Score panel, navigation bar, landing panels, segments |
| Panel edge | `sec2` | `#CEAF93` | `#61424A` | Lower edge of keys, right half of the mark, chosen segment in dark |
| Accent | `accent` | `#8D253D` | `#FF9EA8` | Filled button, open destination, chosen over, progress, text links |
| Text on accent | `on-accent` | `#FFF6EC` | `#35101A` |  |
| Accent, hovered | `accent-hover` | `#771C32` | `#FFB7BE` |  |
| Accent, pressed | `accent-press` | `#5F1427` | `#F28592` | Also the lower edge of a chosen key |
| Selected | `tint` | `#EED5CB` | `#5B3640` | Chosen over, own row, own message, hovered outline button |
| Text | `ink` | `#2A181C` | `#F9EEE5` | All primary text, the score |
| Second text | `soft` | `#5C413E` | `#D8C2BB` | Notes, times, legends |
| Control border | `edge` | `#8C6F62` | `#A38589` | Buttons, inputs, switches, the other side in Compare |
| Divider | `line` | `#E5D4C0` | `#46343A` | Between rows. Decorative |
| Live | `live` | `#8D253D` | `#FF9EA8` | The dot beside the status word |
| Four | `four` | `#F3DA96` | `#594910` | Ball mark |
| Text on four | `on-four` | `#2A181C` | `#FCEBBE` |  |
| Six | `six` | `#E0A32E` | `#F0B73F` | Ball mark |
| Text on six | `on-six` | `#2A181C` | `#281D21` |  |
| Wicket | `out` | `#D8361A` | `#D93A12` | Ball mark, dot above a bar |
| Text on wicket | `on-out` | `#FFFFFF` | `#FFFFFF` |  |
| Success | `ok` | `#2C6A47` | `#8FD4A6` | Points won |
| Warning | `warn` | `#7F5200` | `#F2C25A` | Offline, slow connection |
| Error | `err` | `#B4261A` | `#FF8D7E` | Message and field outline |
| Information | `info` | `#2F5C86` | `#A3C8EF` | Neutral notices |
| Boundary line | `rope` | `#A86A08` | `#F0B73F` | Fours and sixes as thin lines |

### 7.3 Cricket events

Events have their own colours, which are **never used for a button**.

| Event | Ball mark | On a chart or line | Always together with |
|---|---|---|---|
| **Four** | `four`, pale gold | `rope` | The number 4, and length |
| **Six** | `six`, strong gold | `rope` | The number 6, and length |
| **Wicket** | `out`, bright orange-red | A round dot above the bar, or a pin | The letter W |
| **Run** | Tan circle | `accent` at 48% | The number |
| **Dot ball** | Ring with a small dot | Shortest mark | |
| **Wide, no-ball, byes** | `edge` ring | | `wd`, `nb`, `lb1`, `b2` |
| **Still to come** | `line` ring | A small dash | |

- **Why gold for boundaries?** It is the warmest neighbour of oxblood, it stands apart from both accent and wicket, and it reads as "good" without explanation.
- **Why a second gold, `rope`?** Pale gold cannot be seen as a thin line on cream. `#A86A08` can, at more than 3 to 1.
- **Why is a wicket orange-red, next to an oxblood accent?** Fans expect red. This one is far brighter and warmer than the accent: 0.17 apart in OKLab, and 0.17 in simulated red-green colour blindness as well. It never appears without its letter or its round shape.

### 7.4 Live, status and messages

| State | Shape | Word |
|---|---|---|
| Live | Solid `live` dot | Live |
| Connecting, catching up, reconnecting | Ring, slowly pulsing | Connecting / Catching up / Reconnecting |
| Paused | Two short bars | Paused |
| Offline | Ring, still | Offline |
| Cannot connect | Ring with a line through it | Can't connect |

`ok`, `warn`, `err` and `info` colour an icon or a sentence. They never fill an area. Error is told apart from wicket and accent by its icon and its sentence, not by its red.

### 7.5 States of a control

| State | Filled button | Outline button | Key |
|---|---|---|---|
| Rest | `accent`, `onAccent` text | 1.5 px `edge` outline | `card` with a 6 px `sec2` lower edge |
| Hover, with a mouse | `accentHover` | `tint` fill | |
| Pressed | `accentPress`, 1 px down | 1 px down | 4 px down, lower edge 2 px |
| Chosen | | `accent` fill (questions) | `accent`, lower edge `accentPress`, tick |
| Focus | 3 px `accent` ring, 2 px away | same | same |
| Disabled | `line` fill, `soft` text, reason in words | same | 55% opacity once the prediction is locked |

### 7.6 The balance, measured

On Live at 1440 × 900, counting every pixel by its nearest group: **66% page and cards, 30% panels, 4% accent** in light; 68, 26 and 6 in dark. The accent stays below 10 on purpose. On a screen read for hours it should mark things, not fill them. The landing page spends more: the ball is mostly accent and carries the first impression.

### 7.7 Rules

| Do | Do not |
|---|---|
| One filled button in a view | Two oxblood areas competing |
| Put long text on a page or card | Put long text on a panel |
| Pair colour with a letter, shape or word | Rely on gold, red or oxblood alone |
| Use `accent` at 48% for bars at rest, 100% for the chosen one | Use `out` for anything but a wicket |
| Take a colour from the table | Mix a new one because a screen looks plain |

All 35 pairs that matter were calculated in both themes and pass: body text at least 7 to 1, second text, links and button labels at least 4.5, borders and marks at least 3.

### 7.8 Tokens, ready to paste

```css
/* web/src/styles/index.css. Tailwind v4: names become utilities (bg-page, text-soft, border-line). */
@import 'tailwindcss';

@theme inline {
  --color-*: initial;
  --color-page: var(--page);
  --color-card: var(--card);
  --color-sec: var(--sec);
  --color-sec2: var(--sec2);
  --color-accent: var(--accent);
  --color-on-accent: var(--on-accent);
  --color-accent-hover: var(--accent-hover);
  --color-accent-press: var(--accent-press);
  --color-tint: var(--tint);
  --color-ink: var(--ink);
  --color-soft: var(--soft);
  --color-edge: var(--edge);
  --color-line: var(--line);
  --color-live: var(--live);
  --color-four: var(--four);
  --color-on-four: var(--on-four);
  --color-six: var(--six);
  --color-on-six: var(--on-six);
  --color-out: var(--out);
  --color-on-out: var(--on-out);
  --color-ok: var(--ok);
  --color-warn: var(--warn);
  --color-err: var(--err);
  --color-info: var(--info);
  --color-rope: var(--rope);
}

@theme {
  --font-sans: 'Anek Latin', system-ui, sans-serif;

  --breakpoint-*: initial;
  --breakpoint-sm: 360px;  --breakpoint-md: 768px;
  --breakpoint-lg: 1024px; --breakpoint-xl: 1280px; --breakpoint-2xl: 1440px;

  --radius-*: initial;
  --radius-input: 14px; --radius-key: 18px; --radius-card: 20px; --radius-panel: 26px; --radius-sheet: 28px; --radius-pill: 999px;

  --shadow-*: initial;
  --shadow-lift: 0 1px 2px color-mix(in srgb, var(--shade) 8%, transparent), 0 10px 28px -14px color-mix(in srgb, var(--shade) 30%, transparent);

  --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
  --ease-in: cubic-bezier(0.5, 0, 0.9, 0.6);
}

:root {
  color-scheme: light;
  --page: #f6eddf;
  --card: #fdf8f0;
  --sec: #dbc1a9;
  --sec2: #ceaf93;
  --accent: #8d253d;
  --on-accent: #fff6ec;
  --accent-hover: #771c32;
  --accent-press: #5f1427;
  --tint: #eed5cb;
  --ink: #2a181c;
  --soft: #5c413e;
  --edge: #8c6f62;
  --line: #e5d4c0;
  --live: #8d253d;
  --four: #f3da96;
  --on-four: #2a181c;
  --six: #e0a32e;
  --on-six: #2a181c;
  --out: #d8361a;
  --on-out: #ffffff;
  --ok: #2c6a47;
  --warn: #7f5200;
  --err: #b4261a;
  --info: #2f5c86;
  --rope: #a86a08;
  --shade: #2a181c;    /* what shadows are made of */
  --night: #2a181c;    /* the score panel when a wicket falls */
  --on-night: #f6eddf;
}

:root[data-theme='dark'] {
  color-scheme: dark;
  --page: #281d21;
  --card: #34272c;
  --sec: #50353c;
  --sec2: #61424a;
  --accent: #ff9ea8;
  --on-accent: #35101a;
  --accent-hover: #ffb7be;
  --accent-press: #f28592;
  --tint: #5b3640;
  --ink: #f9eee5;
  --soft: #d8c2bb;
  --edge: #a38589;
  --line: #46343a;
  --live: #ff9ea8;
  --four: #594910;
  --on-four: #fcebbe;
  --six: #f0b73f;
  --on-six: #281d21;
  --out: #d93a12;
  --on-out: #ffffff;
  --ok: #8fd4a6;
  --warn: #f2c25a;
  --err: #ff8d7e;
  --info: #a3c8ef;
  --rope: #f0b73f;
  --shade: #000000;
  --night: #120d0f;
  --on-night: #f9eee5;
}
```

The theme is applied by a small script file loaded before the first paint, never inline, because the site's content security policy allows scripts from its own origin only. It reads the saved choice and sets `data-theme` on `<html>`. There are two themes, light and dark, and one button for them in the top bar. On a first visit, before anyone has chosen, the page starts as the device prefers.

---

## 8. Typography system

### 8.1 One family

**Anek Latin**, by Ek Type, Mumbai. Open source under the SIL Open Font License 1.1. Variable in weight, 100 to 800, and in **width, 75 to 125**.

- **It is Indian, and so is the league.** Anek exists in Devanagari, Bangla, Tamil, Telugu, Kannada, Gujarati, Gurmukhi, Malayalam and Odia with matching weights and widths. All six cities can be served in their own language later without a new identity.
- **Its width axis keeps the score still** (section 8.3).
- **Its digits line up.** With `tabular-nums` every digit has the same advance.

**The tone of the lettering:** large things are medium in weight and tightly set; small things are plain. Weight 600 is the heaviest used for text, 700 for the wordmark only. Version 1 used 800 for the score and it shouted.

### 8.2 The scale

| Token | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| `hero` | 44 / 44, 38 below 360, 60 / 58 from 768, 6% of the width (64 to 112) from 1024 | 600 | −0.035em | The landing headline |
| `section` | 36 / 38, 48 / 48 from 768, 64 / 62 from 1024 | 600 | −0.03em | Landing section headlines |
| `score` | see 8.3 | 600 | −0.035em | The score |
| `h1` | 30 / 34, 36 / 40 from 1024 | 600 | −0.02em | The one headline of a destination: "How many runs in over 13?" |
| `h2` | 22 / 28 | 600 | −0.01em | Equation, over headline, answers |
| `h3` | 17 / 24 | 600 | 0 | Card titles, team name |
| `body` | 16 / 24 | 400, facts 600 | 0 | Reading text, inputs, buttons (600) |
| `small` | 15 / 22 | 400 | 0 | Notes, second lines, legends |
| `label` | 13 / 18 | 400 to 600 | 0 | Bar numbers, navigation names, column heads |

- **Nothing is smaller than 13 px**, apart from the count on Chat, which is 12.
- Inputs are never below 16 px, or iOS zooms the page.
- Headlines use `text-wrap: balance`, so they never leave one word alone on a line.
- Reading text is at most 70 characters wide.

### 8.3 The score that keeps its size

A score grows from two digits to five. The height is fixed, and the letters get narrower as the number gets longer:

| Digits in runs plus wickets | Example | `font-stretch` |
|---|---|---|
| 2 or 3 | `7/0`, `96/3` | 112% |
| 4 | `143/4` | 94% |
| 5 | `174/10` | 80% |

| Screen | Size |
|---|---|
| Phone and tablet | 26.2% of the panel's inner width, between 70 and 120 px. That is 84 px at 390 and 77 px at 360 |
| From 1024 | The panel's inner width ÷ 2.75: 109, 128 and 156 px for the three panel widths |

Line height 0.9. The width **snaps** when a digit is added and is never animated, because animating a variable axis redraws the glyphs on every frame.

### 8.4 Numerals and alignment

- `tabular-nums` on every number that can change or sits in a column.
- Numbers in columns align right. Everything else aligns left. **Centred:** only text inside round or capsule controls, the prediction keys on Live, the navigation bar, match dividers in chat, and the news line.
- Ranges use an en dash: `0–5`. The API still receives `0-5`.
- Runs and balls: bold runs, `soft` balls in brackets: **38** (29). Bowling: **1** for 22 (2.2).
- Overs keep one decimal place, rates two.

### 8.5 Case and emphasis

Sentence case everywhere. No capitals for labels, no letter spacing for effect, no italics. Underlines only on text buttons and links, 1 px, 4 px below the text.

### 8.6 Optical correction and resizing

- Anek sits slightly high. Fixed-height controls get 2 px of extra top padding, ball marks 3 px.
- All sizes are in `rem`. At 200% zoom the layout falls back to the narrower breakpoint. The score is capped by its panel, so it never overflows.
- Fallback `system-ui`, with `size-adjust` tuned so that the swap moves no line.

---

## 9. Grid, spacing, and alignment system

### 9.1 The unit

Multiples of 4: 4, 8, 12, 16, 20, 24, 28, 36, 48, 64, 96, 120.

| Distance | Use |
|---|---|
| 4 | Between ball marks |
| 8 | Icon and word, between buttons, between the keys on Live |
| 12 | Between cards on a phone |
| 14 to 16 | Between keys in Predict, card padding on a phone |
| 16 | Between cards from 1024 |
| 20 | Card padding from 768 |
| 24 | Between columns |
| 64 / 96 / 120 | Above and below a landing section on a phone, a tablet, a wide screen |

### 9.2 Containers

| Width | Gutter | Layout | Score panel |
|---|---|---|---|
| 320 to 359 | 12 | One column | Full width |
| 360 to 767 | 16 | One column | Full width |
| 768 to 1023 | 28 | One column, at most 640, centred | Same column |
| 1024 to 1279 | 28 | Side panel + one column | Side panel 356 wide |
| 1280 to 1439 | 28 | Side panel + column + aside of 330 | 408 |
| 1440 to 1599 | 36 | Same | 408 |
| 1600 and up | 36 | Same, content at most 1,180, against the panel | 484 |

The side panel stands 16 px from the edges of the window, is as tall as the window minus 32, and does not scroll.

### 9.3 Live at 390 × 844, measured

| Block | From | Height |
|---|---|---|
| Top bar | 0 | 58 |
| **Score panel** | 58 | **286** |
| … team and status | 72 | 24 |
| … score | 106 | 76 |
| … overs, equation | 182 | 64 |
| … progress bar | 260 | 12 |
| … sentence, two lines | 282 | 44 |
| **This over**, batters, bowler | 356 | **183** |
| **Runs each over**: title, chart, legend, one over | 551 | **369** |
| Navigation bar, floating | 770 | 64 |
| **How many runs in over 13?** | 932 | 148 |
| Every ball | 1,092 | grows |

**Above the fold:** score, equation, progress, this over, who is in, and the bars of the chart. At 360 × 640 the fold ends after the bowler. The prediction is one short scroll away on Live and one tap away in the bar.

### 9.4 Fixed sizes

| Element | Size |
|---|---|
| Compact bar | 64 |
| Navigation bar | 64, 10 px from the edges, plus the phone's safe area. 520 wide from 768 |
| Buttons 46, inputs 50, composer 54, segments 48 (40 inside) | high |
| Prediction key in Predict / on Live | 78 / 58 |
| Ball mark | 34; 29 below 360 |
| Chart | 142 high on a phone, 180 from 1024 |
| Rows | Leaderboard 60, wickets 52, own results 46, batters 32 in the crease |
| Section head on a wide screen | 84 |
| Resting ball | 1.34 × the score's size on a phone (113 at 390); 86% of the panel width, at most 40% of the window's height, from 1024 |

**Smallest target: 44 × 44**, segments 40 inside a 48 px control. The only exception is a link inside a sentence.

### 9.5 Shape and depth

| Shape | Belongs to |
|---|---|
| **Circle** | Balls, status dots, and the two step buttons, because they step along overs |
| **Capsule** | Buttons, segments, the navigation bar, the composer, the news line |
| **14** | Inputs, small keys, tinted rows |
| **18 to 20** | Keys and cards |
| **26 to 32** | The score panel, sheets |
| **44** | Large panels on the landing page |

**One shadow**, `lift`: soft, short, made from the text colour, never grey. On cards, the navigation bar, the compact bar and the news line. Panels have none. In the dark theme it is almost invisible, and the lighter card does the work.

**No gradients**, with two exceptions that carry no colour: the page fades out behind the floating bar, and light falls on the leather ball.

### 9.6 Alignment

- Cards and panel share both edges. Content inside them starts at the card's padding.
- On a wide screen the section names, cards and headlines share one left edge.
- In the score panel, numbers and text stay left; the ball owns the right.
- **No text ever crosses the ball**, at any width from 320 up.

### 9.7 Density

One density. A compact mode was considered and dropped: it doubles every test for a problem nobody has reported.

---

## 10. Component design specifications

Every component answers the same sixteen questions in the same order. C1 to C31 are the components asked for. C0 and C32 to C35 are the ones this product also needs.

**What every component inherits**, so it is not repeated: Anek Latin; tabular numbers; `ink` text; 44 px targets; the focus ring of section 14.2; less movement as in 15.7. Names in `code` are the tokens of sections 7 and 8.

### C0. The ball

The brand, the picture and the pulse of a live match, in one object.

| Question | Specification |
|---|---|
| What it looks like | A leather cricket ball in 3D. One half `#8D253D`, one half `#F6EDDF`, three rows of raised stitching on each side of the seam, a foil stamp "krikbuzz", light from the upper left. The two leathers are the same in light and dark, as a real object would be |
| Position | Score panel: right side on a phone, lower right corner of the side panel on a wide screen, cropped by the edge. Landing page: the large picture. Lists of matches: 52 px. Not found page: 240 px |
| Screen space | Phone 1.34 × the score's size, 113 px at 390. Wide screen 86% of the panel width, at most 40% of the window's height. Landing: radius 32% of the window's height, at most 19% of its width |
| Internal layout | Drawn on its own canvas behind the text. It never carries information that is not also in words |
| Colours | Dark half `accent` of the light theme, light half `page` of the light theme, stitches in the colour of the other half |
| Type | Stamp in Anek Latin 600 and 500. Decorative, hidden from screen readers |
| Alignment | Seam tilted about 18 degrees from upright. The light half faces the edge of the panel |
| Spacing and padding | Never under text, never over text. The equation starts below it |
| Visual priority | Seen first on the landing page. In a match it is quiet: present, not leading |
| Interaction | Landing: drag to turn it, arrow keys turn it by one twelfth. In the score panel it is not a control |
| Appears and disappears | Always in the score panel, in every state of the match. Not on Chat, Ask or Scorecard on a phone, where the compact bar has no room for it |
| Data loads | The 3D code loads after the score is on screen. Until then a still picture of the same ball stands in its place |
| During live updates | One run or dot: rolls on by one sixth of a turn. Four: one and a half turns. Six: jumps towards the viewer and comes back. Wicket: stays still while the panel turns over |
| Across screen sizes | Smaller at 320, larger from 1024. Below 1.5 px per stitch the rows are drawn as lines |
| Movement | 520 ms, 1,100 ms, 1,250 ms, always slowing down at the end. See section 15 |
| Loading, empty, error, success | **Loading:** the still picture. **No 3D on this device:** the still picture stays; nothing else changes. **Less movement:** it turns to its new place without moving. **Empty, error, success:** none |

### C1. Navigation bar

Brand, way home and account. Never competes with the score.

| Question | Specification |
|---|---|
| What it looks like | A bare line on the page. Everything to press in it is a pill or a circle on `card` with a border, so it is seen to be a button |
| Position | Top of the landing page and of Live. From 1024 it splits: wordmark inside the side panel, sections and account at the top of the right side |
| Screen space | 58 px high on a phone, 84 from 1024 |
| Internal layout | Left: mark and wordmark. Right: light or dark, then "Log in" for a guest or the account button. A guest sees nothing else. The account button opens a menu: your predictions, wicket alerts, settings, match control (only for an admin), log out |
| Colours | `ink` on the page. The mark uses `accent` and `sec2` |
| Type | Wordmark 22 px, 700, width 87. Links 16 px, 600 |
| Alignment | Both ends on the gutters, items centred on one line |
| Spacing and padding | 6 px between items on the right (4 below 360), each at least 44 px wide and high |
| Visual priority | Low |
| Interaction | Wordmark goes to the landing page. "Log in" goes to `/login` and returns. The account button opens the menu; Esc, a press beside it or a choice closes it. Wicket alerts are switched in the menu, which stays open: on is a filled bell, the switch to the right and "On until 21:40". The sun or moon shows what the next press brings |
| Appears and disappears | Scrolls away on a phone and is replaced by the compact bar. Always visible from 1024 |
| Data loads | Nothing to load. The name comes from the stored session |
| During live updates | Does not change with the match |
| Across screen sizes | The name appears where the right side of the bar has 260 px; below that the button shows the first letter. It stays the button's name for a screen reader |
| Movement | Hover fills with `tint`, a press moves it 1 px, 160 ms. Light to dark is one fade of the page, 280 ms; none with Less movement |
| Loading, empty, error, success | **Loading:** the session is read before first paint, so "Log in" never flickers into a name. **Empty, error, success:** not applicable |

### C2. Mobile navigation

Five destinations inside a match, under the thumb.

| Question | Specification |
|---|---|
| What it looks like | A floating tan capsule. The open destination is an oxblood capsule inside it with cream icon and word |
| Position | 10 px above the bottom edge and the sides, below 1024. Not on the landing page, log in, `/me` or Match control |
| Screen space | 64 px high plus the phone's safe area; at most 520 px wide, centred from 768 |
| Internal layout | Five equal parts. Icon 22 px over one word. The chat count sits at the icon's upper right |
| Colours | Bar `sec`, open part `accent` with `onAccent`, others `ink`. Count `ink` with `page` |
| Type | `label` 13 px, 500, open part 600 |
| Alignment | Centred in each part |
| Spacing and padding | 6 px inside the bar |
| Visual priority | Low until needed, then found at once: it is one of three places with accent |
| Interaction | Tap to open. Tap the open one to go to its top; on Live that also returns to the latest over. Arrow keys move, Home and End jump |
| Appears and disappears | Always there in a match, also while reconnecting. Hidden when the page was opened offline, and while the on-screen keyboard is open |
| Data loads | No request. The count comes from messages already received |
| During live updates | Only the count changes. No word ever changes, so nothing moves |
| Across screen sizes | At 320 "Scorecard" still fits at 13 px. From 1024 the destinations become words at the top of the right side |
| Movement | The new part fills in 160 ms. Nothing slides |
| Loading, empty, error, success | **Loading:** drawn at once, before the match is known. **Empty:** no count. **Error:** when a section crashes the bar still works. **Success:** not applicable |

### C3. Match selection

Which match am I watching, and what else is on?

| Question | Specification |
|---|---|
| What it looks like | A list in a card: a small ball, the two cities, one sentence, the score |
| Position | Landing page under **More matches**. In a match, a sheet that opens from the team name; from 768 a panel in the centre |
| Screen space | Rows 80 px. Sheet: as tall as its rows, at most 82% of the screen |
| Internal layout | Ball 52 px, 14 px, two lines of text, score at the right. Order: live, upcoming, finished |
| Colours | Text `ink`, second line `soft`. The match being watched has a `tint` row and a tick |
| Type | Cities `h3`, sentence `small`, score `h2` |
| Alignment | Text left, score right, both centred on the ball |
| Spacing and padding | 14 px inside a row, 8 px inside the card |
| Visual priority | The live match on the landing page is not in this list: it has its own card at the top |
| Interaction | The whole row is one button. Hover `tint`. In the sheet, focus stays inside until it closes |
| Appears and disappears | Landing: always. Sheet: on request; closes by choosing, `Esc`, a tap outside or Back |
| Data loads | `GET /api/matches` on opening and every 5 s while visible |
| During live updates | Scores change in place. The list never changes its order while a finger or the keyboard is on it |
| Across screen sizes | Card beside its headline from 1024 |
| Movement | The sheet rises in 280 ms |
| Loading, empty, error, success | **Loading:** three rows with grey bars. **Empty:** "No matches yet. The next one will appear here by itself." **Error:** "We couldn't load the matches." with **Try again**. **Offline:** the saved list with its time |

### C4. Live scoreboard

The present. The largest, simplest and most truthful thing in the product.

| Question | Specification |
|---|---|
| What it looks like | A tan panel with a very large number, one sentence, and one bar. The ball rests at its right side |
| Position | First on Live. On the left side of every destination from 1024 |
| Screen space | 286 px of an 844 px phone. From 1024: 356, 408 or 484 px wide and the height of the window minus 32 |
| Internal layout | Team and status; score; overs; equation; progress bar; one sentence of two lines. From 1024 batters and bowler follow, then the ball |
| Colours | Panel `sec`, text `ink`, notes `soft`. Progress `accent` on `ink` at 14%, marker `ink` |
| Type | Score 600, 70 to 156 px, width by number of digits (section 8.3). Equation `h2`. Notes `small` |
| Alignment | Everything left, status right |
| Spacing and padding | 14 to 18 px at the edges of the phone panel, 28 px in the side panel |
| Visual priority | **First on every screen** |
| Interaction | The team name opens the matches sheet. The panel itself is not a control. The compact bar is, and leads back to Live. **Share** (28 px to see, 44 to press, below the tail of the stroke in the score) gives the match in one line and its link: a touch device opens its own share menu, a mouse copies, and the button says "Copied" for 2 s. If the browser refuses both, a sheet offers the line to copy by hand |
| Appears and disappears | Always on Live. On a phone, once its lower edge has passed the top, the compact bar takes over: score, overs, "Need 73 from 52", progress |
| Data loads | With the match request; then from every ball. On a repeat visit the saved score is shown at once with its time |
| During live updates | See section 17. Score, equation, bar and sentence change in the same frame. The panel never changes its height during play |
| Across screen sizes | Full width below 1024, a side panel from 1024 |
| Movement | Changed digits rise 0.14 of their height and fade in, 220 ms. A wicket turns the panel over (section 15) |
| Loading, empty, error, success | **Loading:** the panel with grey bars in place of text. **Empty:** "Waiting for the first ball" in place of the equation. **Error:** "We couldn't load this match." with **Try again** in the panel. **Result:** the equation is the result: "Mumbai Monsoons won by 4 wickets" |

### C5. Team information

Who is batting, and against whom.

| Question | Specification |
|---|---|
| What it looks like | The full team name in words, with a small down mark. No crest, no colour, no abbreviation |
| Position | Batting side: first line of the score panel. Other side: in the sentence under the progress bar |
| Screen space | One line, 24 px |
| Internal layout | Batting side: name. Other side: city, and its total where it matters: "Hyderabad made 171/9." |
| Colours | `ink` |
| Type | `h3` |
| Alignment | Left |
| Spacing and padding | 10 px to the score |
| Visual priority | Second in the panel |
| Interaction | The name is a button that opens the matches sheet. The target is 44 px high |
| Appears and disappears | Always. In sentences the city stands for the team: "Mumbai need 73" |
| Data loads | With the match |
| During live updates | Changes at a new innings, while the panel turns over |
| Across screen sizes | Two words fit at 320 beside the status. A longer name is cut with an ellipsis and read in full by screen readers |
| Movement | None of its own |
| Loading, empty, error, success | **Loading:** a 140 px bar. **Empty:** "Teams to be announced". **Error and success:** not applicable |

### C6. Current batters and bowler

Who is in, how they are going, who is bowling.

| Question | Specification |
|---|---|
| What it looks like | Three plain lines, no table heads: "V. Naik on strike 38 (29)", "P. Sawant 14 (8)", "N. Sastry bowling 1 for 22 (2.2)" |
| Position | Phone: in the card with this over. From 1024: in the side panel under the sentence |
| Screen space | Three lines of 32 px |
| Internal layout | Name and role left, figures right |
| Colours | `ink`, with `soft` for role, balls and overs |
| Type | `body`; the batter on strike and all key figures 600 |
| Alignment | Names left, figures right |
| Spacing and padding | A thin line above |
| Visual priority | Third: after the score and this over |
| Interaction | Text only |
| Appears and disappears | From the first ball to the end of the innings. "New batter next" replaces a dismissed batter until the next ball |
| Data loads | Added up from the stored balls, as today |
| During live updates | The batter on strike is always first, so two lines change places when the strike changes. They swap without movement |
| Across screen sizes | Same at every width |
| Movement | None. A swap every few seconds would be noise |
| Loading, empty, error, success | **Loading:** three grey lines. **Empty:** hidden before the first ball. **Error:** if the start of the innings is missing, names are shown with "figures not complete". **Success:** a fifty or a hundred becomes a key moment, not a badge |

### C7. Run rate and required run rate

Are we on track, and how fast do we need to go?

| Question | Specification |
|---|---|
| What it looks like | **A bar that answers first:** it fills with the runs made, and a dark marker shows where the other side was at this stage. Bar ahead of the marker: ahead. Then the sentence: "Level with Hyderabad at this stage. Scoring at 8.74 an over, need 8.42" |
| Position | Score panel, under the equation |
| Screen space | Bar 12 px, marker 22 px high, sentence two lines |
| Internal layout | Bar over the full width; under it the small marker again, so the sentence explains it |
| Colours | Fill `accent`, rest `ink` at 14%, marker `ink` |
| Type | `small`, tabular |
| Alignment | Left |
| Spacing and padding | 14 px above the bar, 10 px below |
| Visual priority | Third in the panel |
| Interaction | Text and picture only. The bar has a text alternative: "99 of the 172 needed" |
| Appears and disappears | In a first innings the bar shows overs bowled out of twenty, without a marker, and the sentence is "Scoring at 8.13 an over. Chennai bat next." |
| Data loads | Runs, target and both rates from the server's score on each ball. **The browser never calculates a rate.** The marker comes from the stored balls of the first innings |
| During live updates | Changes with the ball, in the same frame as the score |
| Across screen sizes | Same at every width |
| Movement | The fill grows in 400 ms |
| Loading, empty, error, success | **Loading:** an empty bar. **Empty:** hidden before the first ball. **Error:** if a rate is missing from the server that part of the sentence is left out; if the first innings is incomplete the marker is left out. **Success:** in a finished match the bar is full or stops short, and the sentence names the other side's total |

### C8. Recent deliveries

This over, ball by ball.

| Question | Specification |
|---|---|
| What it looks like | A row of circles: what happened, then empty rings for what is to come |
| Position | Phone: first line of the card under the score panel. From 1024: its own slim card at the top of the right side |
| Screen space | 34 px high |
| Internal layout | Left "This over", right the ball marks in order. Marks: dot, `1` `2` `3`, `4`, `6`, `W` (`W1` if a run was taken), `wd` `wd5`, `nb` `nb4`, `b2`, `lb1`. Extras take their own place in the row |
| Colours | Run: `sec` at 45% on the card. Four, six, wicket: their event colours. Extras: `edge` ring. To come: `line` ring |
| Type | 17 px, 600. Three letters 14 px, width 87 |
| Alignment | Label left, marks right |
| Spacing and padding | 4 px between marks |
| Visual priority | Second on the page |
| Interaction | Each mark is named for screen readers and shows its commentary in a tooltip on hover. On touch the marks are not controls |
| Appears and disappears | Always during an innings. Between overs the finished over stays until the next ball |
| Data loads | From the stored balls |
| During live updates | The newest mark appears. At the first ball of a new over the row starts again |
| Across screen sizes | 29 px marks below 360. More than eight deliveries wrap to a second line |
| Movement | Appears in 240 ms, growing from 60% |
| Loading, empty, error, success | **Loading:** six rings. **Empty:** six rings. **Error and success:** not applicable |

### C9. Ball-by-ball commentary

The story in order, newest first.

| Question | Specification |
|---|---|
| What it looks like | Lines in a card: ball number, ball mark, one sentence. At the end of an over a tan strip: "End of over 11: 15 runs, Mumbai 91/3" |
| Position | Live, last card, under the segments **Every ball** and **Key moments** |
| Screen space | Six lines at first, then 24 more each time. About 48 px a line |
| Internal layout | Number 34 px, mark 34 px, text for the rest. When an over is open in the chart, only that over |
| Colours | Text `ink`, number `soft`, strip `sec` at 40% |
| Type | Text `body`, number `small`, strip 600 |
| Alignment | All left. Marks stand in a column, so wickets and boundaries can be found by looking down one line |
| Spacing and padding | 7 px above and below, 12 px between columns |
| Visual priority | Fourth: it is what you scroll to |
| Interaction | **Show earlier balls** loads more. A strip opens its over in the chart |
| Appears and disappears | From the first ball |
| Data loads | From the 300 balls loaded for the page. Up to 600 are kept |
| During live updates | New lines enter at the top. If the fan is reading further down, the page keeps its place. The card never moves what is being read |
| Across screen sizes | One column at every width |
| Movement | A new line fades in, 200 ms |
| Loading, empty, error, success | **Loading:** three small dots filling in turn, and two grey bars. **Empty:** "Waiting for the first ball." **Error:** a gap that cannot be filled says "Some balls are missing here." with **Try again**. **Success:** not applicable |

### C10. AI-generated commentary

One livelier line for some balls, never the only line.

| Question | Specification |
|---|---|
| What it looks like | The same line as any other, with a small "AI" after it. No sparkle icon, no colour |
| Position | Inside the feed, in the sentence's place |
| Screen space | The same line; up to two lines at 320 |
| Internal layout | Sentence, then "AI" as the last word |
| Colours | `ink`; the mark `soft` |
| Type | `body`; the mark `label` |
| Alignment | Left |
| Spacing and padding | 4 px before the mark |
| Visual priority | Same as the plain line |
| Interaction | "AI" explains itself on hover or focus: "Written by an AI model from the recorded ball." Screen readers hear "AI-written" |
| Appears and disappears | Arrives one to three seconds after its ball. Balls the model did not write keep their plain sentence and no mark |
| Data loads | As a `commentary` message on the open connection |
| During live updates | **Replaces the plain sentence in place.** The row keeps its height |
| Across screen sizes | Text wraps; the mark never stands alone on a line |
| Movement | None: old text out, new text in |
| Loading, empty, error, success | **Loading, empty and error:** the plain sentence, never a message. **Success:** the swap |

### C11. Match statistics

How the two innings compare, in the shape every fan knows.

| Question | Specification |
|---|---|
| What it looks like | One headline, two rising lines, one small table. The headline says it: "25 runs behind Hyderabad" |
| Position | Scorecard, segment **Compare** |
| Screen space | Drawing 246 px high, table rows 46 px |
| Internal layout | Headline and "At the same stage, after 11.2 overs."; the running total of both sides, ball after ball; overs 1 to 6, 7 to 15, 16 to 20, fours, sixes, balls without a run |
| Colours | Batting side `accent`, 5 px, with a dot at its end. Other side `edge`, 3 px. Guide lines `line` at 50, 100, 150 |
| Type | Headline `h2`, axis `label`, table `body`, batting side 600 |
| Alignment | Text left, numbers right under the two cities |
| Spacing and padding | 20 px card padding, 14 px above the drawing |
| Visual priority | Headline, then the end of the oxblood line |
| Interaction | Pointer, finger or arrow keys read any ball: "After 7.4 overs: Mumbai 52, Hyderabad 74". "As a table" gives every over |
| Appears and disappears | Only when there are two innings. In a first innings the segment is hidden and its address opens the innings |
| Data loads | Worked out in the browser from the stored balls, on opening |
| During live updates | The line grows by one ball. Phases that are not finished say "so far" |
| Across screen sizes | Full width of the column, at most 700 px |
| Movement | None |
| Loading, empty, error, success | **Loading:** guide lines and three grey bars. **Empty:** "The comparison starts with the second innings." **Error:** "Not enough recorded balls to compare." **Success:** at the end the headline is the result |

### C12. Scorecard

The full record, in the table every fan knows.

| Question | Specification |
|---|---|
| What it looks like | Two or three cards with ruled tables. No zebra stripes, no icons |
| Position | Scorecard, one segment for each innings |
| Screen space | Batting rows 68 px, bowling rows 46, wickets 52 |
| Internal layout | Batting: name with how out under it, runs, balls, fours, sixes, and strike rate where there is room; extras; "Yet to bat". Bowling: overs, runs, wickets, runs per over, maidens from 768. Wickets: ball mark, batter, score, over, and "partnership of 37" on a second line |
| Colours | `ink` and `soft`. Lines `line`. Wicket marks `out` |
| Type | Batters still in 600. Runs and wickets 600. Column heads `label` |
| Alignment | Names left, figures right in fixed columns of 42 px |
| Spacing and padding | 11 px above and below a row |
| Visual priority | The total, then the batters who are in |
| Interaction | A wicket opens its over on Live. Column heads do not sort: a scorecard has one order |
| Appears and disappears | Batters who have not batted are one line of text |
| Data loads | Added up in the browser from stored balls with the same rules as the server, on opening |
| During live updates | Figures change in place. A new batter adds a row at the end, never above what is being read |
| Across screen sizes | Strike rate from 480 px, maidens from 768 |
| Movement | None |
| Loading, empty, error, success | **Loading:** six rows. **Empty:** "No scorecard yet." **Error:** an innings whose first ball is missing is left out with a line that says so. **Success:** not applicable |

### C13. Prediction interface

Call the runs in the next over.

| Question | Specification |
|---|---|
| What it looks like | Three wide keys with a real lower edge, like keys on a scoreboard: 0–5, 6–10, 11+. Each says how often it has come: one dot for each over, and "7 of 11 overs so far" |
| Position | Predict, first segment. A short version with three small keys sits in a card on Live and in the aside |
| Screen space | Keys 78 px, small keys 58 px. The whole question fits above the bar at 844; two keys and the question at 640 |
| Internal layout | Question, when it closes and the rule; three keys; the state of the choice; "How points work" |
| Colours | Key `card` with `sec2` edge; chosen `accent` with `accentPress` edge; dots `accent` at 48% |
| Type | Question `h1`. Range 28 px, 600. Count `small` |
| Alignment | Range left, dots and count beside it, tick right |
| Spacing and padding | 14 px between keys, 18 px inside |
| Visual priority | First in Predict. On Live it follows the chart |
| Interaction | Press a key: it goes down, turns oxblood and says "Locking in 6–10" with **Undo** for three seconds; then it is sent and becomes "Locked in: 6–10". With one ball or less left there is no undo and it is sent at once. Arrow keys move, Space or Enter chooses |
| Appears and disappears | Opens for the over after the one in progress and moves on by itself. Hidden when the match is finished |
| Data loads | The question and counts from the balls on the page. Own choices from `GET …/predictions/me`. Sending: `POST …/predictions` |
| During live updates | "Closes in 4 balls" counts down with every ball |
| Across screen sizes | Keys fill the column, at most 760 px |
| Movement | Down 120 ms. The undo time runs out as a line, 3 s. Once locked the other keys fade to 55% |
| Loading, empty, error, success | **Loading:** three keys without counts. **Empty:** in the first over the keys say "runs" instead of a count. **Error:** the key comes up again and the reason appears under the keys. **Success:** "Locked in: 6–10. You get your points when over 13 ends." **Guest:** a press leads to log in and back |

### C14. Prediction results

Did I get it?

| Question | Specification |
|---|---|
| What it looks like | A card of plain sentences: "Over 11 you said 11+, it went for 15" and "+10" |
| Position | Predict, under the keys; `/me`. The newest result also appears as the news line on any destination |
| Screen space | Rows of 46 px, the last five; ten with "Show more" |
| Internal layout | Sentence left, points right |
| Colours | Points won `ok`, none `soft` |
| Type | Sentence `body`, points 600 |
| Alignment | Text left, points right |
| Spacing and padding | Divider between rows |
| Visual priority | Second in Predict |
| Interaction | A row opens that over on Live |
| Appears and disappears | From the first prediction in this match |
| Data loads | `GET …/predictions/me`, when Predict opens and after each scored over |
| During live updates | When the over ends: news line "Over 13: 9 runs. You scored +10" for six seconds, a new row, a new total |
| Across screen sizes | Same everywhere |
| Movement | None |
| Loading, empty, error, success | **Loading:** three rows. **Empty:** "Your results will appear here." **Waiting:** "Over 13, you said 6–10, waiting". **Void:** "Not bowled, does not count". **Error:** "We couldn't load your predictions." with **Try again** |

### C15. Points and scoring system

The rules, understood in one line.

| Question | Specification |
|---|---|
| What it looks like | One sentence under the question: "10 points if you are right, 3 if you are one range off." |
| Position | Predict, under the question. The link "How points work" opens a sheet with three examples |
| Screen space | One line, two on a phone |
| Internal layout | Sentence, link. Sheet: "Say you picked 6–10, and the over goes for:" then 8: +10, 4: +3, 15: +3 |
| Colours | `soft`; points `ok` |
| Type | `body` |
| Alignment | Left; points right in the sheet |
| Spacing and padding | 2 px under the question |
| Visual priority | Low, but always there before the first press |
| Interaction | The link opens the sheet |
| Appears and disappears | Always in Predict |
| Data loads | No request |
| During live updates | Never changes during a match |
| Across screen sizes | Same everywhere |
| Movement | Sheet 280 ms |
| Loading, empty, error, success | **Loading, empty, error:** none, it is fixed text. The sheet also says: "An over that is never bowled does not count. Points only: there is nothing to win or lose." |

### C16. Leaderboard

Where am I, and who is next?

| Question | Specification |
|---|---|
| What it looks like | The headline is about the fan: "10 points behind Kabir. One right answer puts you level." Then plain rows in a card; the own row is tinted with an oxblood edge at the left |
| Position | Predict, segment **Leaderboard** |
| Screen space | Rows 60 px, up to 20 |
| Internal layout | Rank, name with "2 of 5 exactly right" under it, places moved, points |
| Colours | Own row `tint` with a 4 px `accent` edge. No medals |
| Type | Rank 18 px, points 20 px, 600, tabular. Second line `small` |
| Alignment | Rank and name left, points right |
| Spacing and padding | 14 px inside a row, 6 px inside the card |
| Visual priority | The headline, then the own row |
| Interaction | Not a control, apart from **Predict the next over** under the list. When the own row has scrolled out of view it stays at the lower edge |
| Appears and disappears | Always readable. Guests read "Kavya leads with 46 points. Log in to play along." |
| Data loads | `GET …/leaderboard` on opening, then every 15 s and with each `leaderboard` message |
| During live updates | When an over is scored: rows travel to their new place, and a triangle with the number of places stays until the next one. Worked out from the previous list in the browser |
| Across screen sizes | Same everywhere, at most 760 px wide |
| Movement | Rows move 360 ms, at most 12 at a time |
| Loading, empty, error, success | **Loading:** eight rows. **Empty:** "No points yet. Be the first." **Error:** "We couldn't load the leaderboard." with **Try again**. **Outside the top 20:** "You are 34th, 12 points off the list". **Shared rank:** both show the same number |

### C17. Fan chat

Talking about the same ball at the same time.

| Question | Specification |
|---|---|
| What it looks like | Bubbles as people know them: others on a card at the left, own messages tinted at the right. Wickets and big overs stand between them as small tan capsules, so an old message still makes sense |
| Position | Chat |
| Screen space | Fills the space between the compact bar and the composer. Bubbles at most 84% wide |
| Internal layout | Name and time, then text. A shared over shows its ball marks above the text. Composer at the bottom |
| Colours | Others `card` with `lift`, own `tint`, dividers `sec` at 45% |
| Type | Name 600, text `body`, time `label` |
| Alignment | Others left, own right, dividers centred |
| Spacing and padding | 10 px between messages, 14 px inside |
| Visual priority | Newest message, then the composer |
| Interaction | Type and send. Tap a shared over to open it on Live. "New messages" appears when scrolled up. Sending keeps the keyboard open |
| Appears and disappears | Always readable. The composer is replaced by "Log in to chat" for guests |
| Data loads | Last 50 messages on opening, then live. 200 kept |
| During live updates | New messages join at the bottom only if the fan is there. **Dividers** are made in the browser from the ball times: wickets, innings changes, overs of 15 or more. Two dividers without a message between them become one, the latest |
| Across screen sizes | Column at most 760 px from 1024 |
| Movement | New messages fade in, 200 ms |
| Loading, empty, error, success | **Loading:** four bubbles in grey. **Empty:** "No one has said a word yet." **Too fast:** "You are sending messages too fast. Wait 6s." **Blocked:** "Your message was blocked by moderation. Edit it and try again." with the text kept. **Error:** "We couldn't load the chat." with **Try again**. **Success:** the message appears |

### C18. Ask the Match

A question, a sentence, and the balls that prove it.

| Question | Specification |
|---|---|
| What it looks like | One card for each question: the question small, the answer large, ball marks, then facts as rows. No robot, no typing dots |
| Position | Ask. A sample stands on the landing page |
| Screen space | Full column. An answer is about 260 px |
| Internal layout | Heading, scope, answers with the newest last, suggestions, composer. Card: question, answer, marks, facts, "From the recorded balls, after 11.2 overs." |
| Colours | `card`, `ink`, `soft`. A refusal looks like any answer |
| Type | Question `body` in `soft`, answer `h2`, fact values 600 |
| Alignment | Left. Fact values right |
| Spacing and padding | 12 px between cards |
| Visual priority | The latest answer |
| Interaction | Type, press a suggestion, or speak. The microphone fills the box and never sends. With an over open, two segments choose "This match" or "Over 11" |
| Appears and disappears | Always |
| Data loads | On sending: `POST …/ask`. The last 30 answers are kept while the match is open |
| During live updates | An answer is about one moment, so it never changes. After ten more balls a link "Ask again" appears beside its time |
| Across screen sizes | Suggestions scroll sideways in one line on a phone and wrap from 1024 |
| Movement | Three dots fill in turn while waiting. The answer replaces them |
| Loading, empty, error, success | **Loading:** "Checking the match data". **Empty:** heading and suggestions. **Refusal:** exactly "I don't have that in this match's data." **Limit:** "Wait 20s", question kept. **Error:** "Ask is busy. Try again in a moment." with **Try again**. **Success:** the answer |

### C19. AI innings summary

The innings in one paragraph, once it is over.

| Question | Specification |
|---|---|
| What it looks like | A card: headline "Hyderabad finish on 171/9", one paragraph, "Written by AI" |
| Position | Live, after the chart, until the fourth over of the next innings. Always at the foot of that innings in Scorecard |
| Screen space | About 180 px, more with highlights |
| Internal layout | Headline made from the total, paragraph from the server, three highlights as lines, the mark |
| Colours | `ink`, mark `soft` |
| Type | Headline `h2`, paragraph `body` |
| Alignment | Left |
| Spacing and padding | 6 px between headline and text |
| Visual priority | First thing to read during an innings break |
| Interaction | None. The highlights are plain sentences from the server. **Key moments**, on the same screen, can be opened |
| Appears and disappears | When the server sends it, a few seconds after the last ball of an innings |
| Data loads | With the match request for finished innings; `innings_summary` triggers a new read for the one just ended |
| During live updates | Does not change once written |
| Across screen sizes | In the aside from 1280 if there is room |
| Movement | Fades in, 200 ms, below what is being read |
| Loading, empty, error, success | **Loading:** "Writing the innings report" for up to 20 s, then nothing. **Empty:** hidden. **Error:** the server's plain version, without the AI mark. **Success:** the report |

### C20. Match highlights: Key moments

The balls that mattered, found by rule and not by opinion.

| Question | Specification |
|---|---|
| What it looks like | The same lines as the feed, filtered, with the fact in bold: "**S. Naik out for 32**, caught, 51/3", "**18 off over 11**, bowled by D. Yadagiri" |
| Position | Live, second segment beside **Every ball** |
| Screen space | 48 px a line, the newest twelve |
| Internal layout | Over number, ball mark or over total, sentence |
| Colours | As the feed |
| Type | Sentence `body`, the fact 600 |
| Alignment | As the feed |
| Spacing and padding | As the feed |
| Visual priority | Fourth, or first for someone who has just arrived |
| Interaction | Tap a moment to open its over |
| Appears and disappears | From the first moment on. Before that the segments are replaced by the title "Ball by ball" |
| Data loads | Worked out in the browser from the stored balls. Rules: every wicket; every six; an over of 15 or more; a maiden; a batter's 50 or 100; the target reached; in a chase, the over that moved the comparison most |
| During live updates | Added when their ball arrives. "Biggest swing" can move to another over |
| Across screen sizes | As the feed |
| Movement | As the feed |
| Loading, empty, error, success | **Loading:** as the feed. **Empty:** the segment is not shown. **Error:** as the feed |

### C21. Notifications

News inside the page, and wicket alerts outside it.

| Question | Specification |
|---|---|
| What it looks like | **News line:** a dark capsule with one sentence. **Wicket alert:** the phone's own notification with the ball as its icon |
| Position | News: above the navigation bar on a phone, at the lower edge of the right side from 1024; under the compact bar on Chat and Ask, where the composer is below. Alerts switch: the account menu |
| Screen space | 44 px high, as wide as its text |
| Internal layout | One sentence. Switch: name, one line, control |
| Colours | News `ink` with `page` text and `lift` |
| Type | `body` 600 |
| Alignment | Centred |
| Spacing and padding | 12 px and 20 px |
| Visual priority | High for a few seconds, then gone |
| Interaction | News takes no taps and lets them through. The alerts switch asks the browser for permission only after the press |
| Appears and disappears | News: "Caught up 12 balls" 4 s, "Over 13: 9 runs. You scored +10" 6 s, "Hello, Priya" 2.5 s. The newest replaces the oldest. Alerts: one hour, then off by itself |
| Data loads | Alerts: the subscription is sent on pressing. News: from messages already received |
| During live updates | A second wicket within the hour replaces the first notification |
| Across screen sizes | **Never over the score**, at any size |
| Movement | Rises 8 px and fades in, 240 ms |
| Loading, empty, error, success | **Working:** "Switching on. The first time this can take half a minute." **On:** "On until 21:40". **Off:** "Off". **No match:** "No match is live now". **Guest:** not shown. **Refused by the browser:** "Notifications are blocked. Allow them for this site in your browser, then try again." **Error:** "The alerts could not be switched on. Try again in a moment." **iPhone in a browser tab:** "For wicket alerts on iPhone, add Krikbuzz to your Home Screen first." |

### C22. Authentication screens

Get in, and go back to what you were doing.

| Question | Specification |
|---|---|
| What it looks like | One card with a short form. Above it the wordmark, and the live score as the way back: "99/3, back to the match" |
| Position | Own pages `/login` and `/signup` |
| Screen space | At most 460 px wide, about 420 px high, so the button stays above the keyboard on common phones |
| Internal layout | Heading, reason, fields, button; under the card the link to the other form. Log in: email, password. Sign up: name, email, password |
| Colours | `card`, button `accent` |
| Type | Heading `h1`, labels 600, hints `small` |
| Alignment | Left; button full width; the link under the card centred |
| Spacing and padding | 24 px card padding, 8 px between fields |
| Visual priority | The first field, then the button |
| Interaction | Labels above fields. Show and hide the password. Enter sends. Autofill and password managers work: correct `autocomplete`, paste allowed |
| Appears and disappears | Opened by "Log in" or by an action that needs an account. The heading names that action: "Log in to predict" |
| Data loads | Nothing to load. Sends on the button |
| During live updates | The score at the top goes on. If the over closes while the fan is typing, they return to the next one |
| Across screen sizes | Same at every width |
| Movement | None. Errors appear without movement |
| Loading, empty, error, success | **Working:** the button says "One moment" and keeps its width. **Field error:** under its field with an icon, and focus moves to the first one. **Other error:** one line above the button. **Success:** back to the same place, same over, same draft, and the news line "Hello, Priya" |

### C23. User profile

My name, my match, my way out.

| Question | Specification |
|---|---|
| What it looks like | The fan's name, one line of numbers, then cards |
| Position | `/me`, opened from the name in the top bar |
| Screen space | At most 600 px wide |
| Internal layout | Name; "23 points in this match, 4th"; own last overs; settings; Match control for the scorer; Log out last |
| Colours | `ink`, `soft`, points `ok`. Log out is an outline button, not red: it destroys nothing |
| Type | Name `h1` |
| Alignment | Left |
| Spacing and padding | 16 to 28 px between groups |
| Visual priority | Name, then points |
| Interaction | **Log out** happens at once and returns to the match |
| Appears and disappears | For fans. A guest sees "Settings" and **Log in** |
| Data loads | Points and predictions of the last opened match, the same two requests as Predict |
| During live updates | Points change when an over is scored |
| Across screen sizes | One column at every width |
| Movement | None |
| Loading, empty, error, success | **Loading:** name at once from the session, bars for the numbers. **Empty:** "Your results will appear here." **Error:** the numbers are left out with **Try again**. *Totals across all matches need a new server endpoint and are not part of the first release* |

### C24. Settings

Three choices, all of them reversible. Light or dark is in the top bar, wicket alerts are in the account menu. A guest is not shown the way here; the page itself holds nothing private and works for everyone.

| Question | Specification |
|---|---|
| What it looks like | A card with rows. Each says what it does, with the control beside it |
| Position | `/settings`, from the account menu |
| Screen space | Rows of about 72 px |
| Internal layout | Name, one line of explanation, control |
| Colours | Chosen segment `card` in light, `sec2` in dark. Switch on `accent` |
| Type | Name 600, line `small` |
| Alignment | Text left, control right; under the text where there is no room |
| Spacing and padding | 14 px above and below, dividers between |
| Visual priority | Equal |
| Interaction | **Movement:** Normal, Less. **Celebrations:** on, off. **Spoken updates:** Key moments, Overs, Off |
| Appears and disappears | Always, for guests too |
| Data loads | Read from the browser's storage before first paint |
| During live updates | Take effect at once, everywhere, without reloading |
| Across screen sizes | Controls wrap under the text below 430 |
| Movement | A switch moves in 160 ms |
| Loading, empty, error, success | **Loading:** none. **Empty:** defaults: Normal, on, Key moments. **Error:** if storage is blocked the choice lasts until the page is closed, and a line says so. *Settings stay on the device. Keeping them with the account would need the server* |

### C25. Modals and drawers

A short errand, without leaving the match.

| Question | Specification |
|---|---|
| What it looks like | A sheet with 28 px corners over a 45% dark veil. The match behind it steps back by 3.5% |
| Position | Phone: from the bottom edge. From 768: a panel of 440 px in the centre |
| Screen space | As tall as its content, at most 82% of the screen |
| Internal layout | Title and close button, content |
| Colours | `card` |
| Type | Title `h2` |
| Alignment | Left |
| Spacing and padding | 18 px, more at the bottom for the safe area |
| Visual priority | Highest while open |
| Interaction | Closes by the button, `Esc`, a tap outside, or Back. Focus moves in, stays in, and returns |
| Appears and disappears | Only on request. **Nothing opens by itself, ever.** Used for: matches, how points work, copy fallback |
| Data loads | Content is already in the page or loads inside |
| During live updates | The match goes on behind it. A wicket does not close it |
| Across screen sizes | Bottom sheet below 768, centred panel above |
| Movement | Rises in 280 ms, the veil fades in 200 ms |
| Loading, empty, error, success | **Loading:** grey bars inside. **Error:** inside, with **Try again**. **Success:** closes |

### C26. Tooltips

A name for a picture, and a value under the finger.

| Question | Specification |
|---|---|
| What it looks like | A small dark label with cream text, no arrow |
| Position | Above its owner; for the chart, above the bar being read |
| Screen space | One line, 34 px high |
| Internal layout | Text only. Never a control inside |
| Colours | `ink`, `page` |
| Type | `small` 600, tabular |
| Alignment | Centred over its owner, kept inside the card |
| Spacing and padding | 8 px and 14 px |
| Visual priority | Low |
| Interaction | Hover at once on the chart, after 400 ms elsewhere; focus at once; gone on leaving or with `Esc`. On touch only the chart has one, while the finger slides |
| Appears and disappears | Used for: icon buttons without a word, ball marks, "AI", the chart. Never for information that is needed to use the page |
| Data loads | Nothing |
| During live updates | Updated if a ball lands in the over being read |
| Across screen sizes | Not shown on touch apart from the chart |
| Movement | None |
| Loading, empty, error, success | **Loading, empty, error, success:** none |

### C27. Buttons and input fields

One look for doing, one for typing.

| Question | Specification |
|---|---|
| What it looks like | **Filled:** `accent` capsule. **Outline:** 1.5 px `edge` capsule. **Text:** oxblood and underlined. **Round:** 44 px circle with an icon. **Key:** for predictions only. **Input:** 14 px corners on `card`; the composer is a capsule with its button inside |
| Position | Where the action's object is. One filled button in a view |
| Screen space | Buttons 46 high, at least 92 wide. Inputs 50, composer 54 |
| Internal layout | Icon, 8 px, word |
| Colours | See section 7.5 |
| Type | 16 px, 600. Inputs 16 px, 400 |
| Alignment | Text centred in buttons, left in inputs |
| Spacing and padding | 22 px at the sides of a button, 16 in an input |
| Visual priority | Filled, outline, text, in that order |
| Interaction | Hover, pressed, focus and disabled as in section 7.5. Disabled stays focusable and says why |
| Appears and disappears | With their object |
| Data loads | Nothing |
| During live updates | A button never moves or changes size because of new data |
| Across screen sizes | Side by side and equal in the live card of the landing page on a phone; full width in forms |
| Movement | Colour 160 ms, down 100 ms |
| Loading, empty, error, success | **Working:** the word changes ("Sending"), width kept, second press ignored. **Input error:** 2.5 px `err` outline, icon and sentence under it. **Input at its limit:** a counter from 40 characters before the end. **Success:** the result itself |

### C28. Loading skeletons

The shape of what is coming.

| Question | Specification |
|---|---|
| What it looks like | Grey bars with round ends where text will be, rings where ball marks will be, three dots that fill in turn. **No shimmer** |
| Position | In the exact place and size of the content |
| Screen space | Exactly the space of the content |
| Internal layout | Follows the component it stands for |
| Colours | `line` on a card; `ink` at 14% on a panel |
| Type | None |
| Alignment | As the content |
| Spacing and padding | As the content |
| Visual priority | Low |
| Interaction | None |
| Appears and disappears | After 200 ms of waiting; if data comes sooner nothing is shown. Once shown, stays at least 300 ms |
| Data loads | Not applicable |
| During live updates | Replaced component by component, the score first |
| Across screen sizes | Follows the component |
| Movement | The dots: 1.4 s, repeating. Less movement: they stand still |
| Loading, empty, error, success | **After 5 s:** "Still loading. Your connection is slow." **After 15 s:** the error state |

### C29. Empty states

What will be here, and how to make it happen.

| Question | Specification |
|---|---|
| What it looks like | One bold sentence, one quiet one, sometimes a button. No drawing |
| Position | Where the first item will be |
| Screen space | Its text only |
| Internal layout | Sentence, sentence, button |
| Colours | `ink`, `soft` |
| Type | 600 and `body` |
| Alignment | Left, on the content's edge |
| Spacing and padding | Card padding |
| Visual priority | Low |
| Interaction | The button, if there is one, does the thing that fills the space |
| Appears and disappears | When there is nothing, and it is certain. While loading, the skeleton is shown instead |
| Data loads | With the component |
| During live updates | Replaced by the first item without a reload |
| Across screen sizes | Same everywhere |
| Movement | None |
| Loading, empty, error, success | All texts are in [Appendix A](#appendix-a-copy-deck). Each says what is missing and what happens next |

### C30. Error states

What went wrong, what still works, what to do.

| Question | Specification |
|---|---|
| What it looks like | An icon in `err`, one bold sentence, one plain sentence, one button. Never a red area |
| Position | At the smallest place that failed: a field, a card, a page |
| Screen space | As long as its text |
| Internal layout | Icon, sentences, button |
| Colours | Icon `err`, text `ink` |
| Type | Sentence 600 |
| Alignment | Left |
| Spacing and padding | 12 px between icon and text |
| Visual priority | High within its card, never above the score |
| Interaction | **Try again** repeats the request that failed, not the page |
| Appears and disappears | On failure. Leaves by itself when a later attempt works |
| Data loads | Lists are asked again automatically when the network returns |
| During live updates | The score panel and the other destinations go on. A crash in Chat never stops the match |
| Across screen sizes | Same everywhere |
| Movement | None. Never shakes |
| Loading, empty, error, success | **Four levels:** field, card ("This section stopped working. The score and the other sections still work."), page, not found |

### C31. Offline and reconnecting states

Honest about how old the numbers are.

| Question | Specification |
|---|---|
| What it looks like | The status word and its shape change; everything else stays exactly where it was |
| Position | Status: top right of the score panel, and in place of the equation in the compact bar. Sentence: a card under the score panel when the page was opened offline |
| Screen space | One line of status; the card about 110 px |
| Internal layout | Shape, word. Card: icon, "You're offline. Showing the scorecard saved at 20:14.", **Try now** |
| Colours | `live` on the panel; the card's icon `warn` |
| Type | Word 15 px, 600. Sentence 600 |
| Alignment | Right for status, left for the card |
| Spacing and padding | As their places |
| Visual priority | First thing a worried fan looks for, so always in the same place |
| Interaction | None needed. After three failed attempts **Try now** appears |
| Appears and disappears | Reconnecting shows after 1 s without a connection, so a blink of the network stays invisible. Paused shows after 20 s without a ball in a match that is not the demo |
| Data loads | Reconnects after 0.5, 1, 2, then every 5 s, from the last ball seen. Then the missed balls, then the chat |
| During live updates | While catching up, the balls are drawn in one step and the news says "Caught up 12 balls". No celebration for a wicket more than 10 s old |
| Across screen sizes | Same everywhere |
| Movement | The ring pulses, 1.8 s |
| Loading, empty, error, success | **Reconnecting:** everything readable; sending is off with "You can send again when you are back". **Offline, saved:** score, chart, crease and scorecard work. **Offline, not saved:** "This match isn't saved on this device yet." **Success:** "Live" and the news line |

### C32. Runs each over, and one over in detail

How the innings went, and what happened in any over of it.

| Question | Specification |
|---|---|
| What it looks like | Twenty rounded bars, a red dot above a bar for each wicket. The chosen over is full oxblood on a tinted column with its runs on top. Under the chart that over in words: "Over 11, 15 runs. A six and two fours." and its six ball marks |
| Position | Live, second card. Also on the landing page, working |
| Screen space | 369 px on a phone, 415 from 1024. Chart 142 or 180 px |
| Internal layout | Title and **Show Hyderabad**; bars; legend; divider; over in words with previous and next; ball marks. Once an older over is open: "Mumbai went from 68/3 to 76/3. T. Srinu bowled.", **Ask about this over**, **Share in chat**, **Back to latest** |
| Colours | Bars `accent` at 48%, chosen `accent` on `tint`, wickets `out`, other side a 3 px `ink` tick across each over, overs to come a small dash |
| Type | Title `h3`, headline `h2`, numbers `label` 600, legend `small` |
| Alignment | Over numbers centred under 1, 5, 10, 15, 20 and the chosen one |
| Spacing and padding | Card padding; the bars touch it on both sides |
| Visual priority | Second on the page |
| Interaction | Tap a bar, or slide to read overs one by one with a label above, let go to open. Previous and next step along. Keyboard: one Tab stop, arrows by one over, Page Up and Down by five, Home, End. **Show Hyderabad** adds the other side; it is off at first. "As a table" lists all overs |
| Appears and disappears | From the first ball. Follows play: it opens the latest finished over and moves on by itself. When the fan has chosen an over it stays until "Back to latest" |
| Data loads | From the stored balls. No request. Headline and movement from the existing functions in `story.ts` |
| During live updates | The last bar grows. The chosen over does not change while the fan is reading it |
| Across screen sizes | Bars 62% of their column, at most 16 px. A match longer than 25 overs shows groups of five overs |
| Movement | The growing bar 260 ms. Everything else changes at once |
| Loading, empty, error, success | **Loading:** twenty small dashes. **Empty:** "The first over is about to start." **Error:** an innings whose first ball is missing says "The start of this innings is no longer kept." and shows the overs that are complete. **A shared over that is no longer kept:** "That over is no longer kept.", and the latest one is shown |

### C33. Since you left

Pick up where you were.

| Question | Specification |
|---|---|
| What it looks like | A tinted card with one bold sentence: "37 runs since you left" |
| Position | Live, first thing under the score panel |
| Screen space | About 150 px on a phone |
| Internal layout | Sentence with runs and wickets, "You left at 20:31, when Mumbai were 62/3.", two buttons |
| Colours | Card `tint` |
| Type | Sentence `h2` |
| Alignment | Left |
| Spacing and padding | Card padding |
| Visual priority | Second, after the score, until it is dismissed |
| Interaction | **Catch up from over 9** opens the first over missed in the chart; "next" then walks through the rest. **Dismiss** |
| Appears and disappears | After at least one minute and under six hours away, and six or more balls. Goes away after catching up, on dismissing, or after 30 balls |
| Data loads | From the time stored on leaving and the balls on the page |
| During live updates | Counts up while it is shown |
| Across screen sizes | Buttons wrap at 320 |
| Movement | None |
| Loading, empty, error, success | **Loading:** never delays the page. **Empty:** hidden. **New innings:** "A new innings has started since you left." **Error:** hidden |

### C34. Match control

For the scorer: start it, step it, see that it is well.

| Question | Specification |
|---|---|
| What it looks like | A quiet working page in the same cards |
| Position | `/admin` |
| Screen space | Rows 72 px from 768, 140 px stacked on a phone |
| Internal layout | Server line; one row for each match with its score, state and three buttons; log |
| Colours | Neutral. `ok` and `err` only for icons |
| Type | `h1` heading, rows `body` |
| Alignment | Left; buttons right |
| Spacing and padding | Card padding |
| Visual priority | Server line, then the running match |
| Interaction | **Start** or **Pause**, **Bowl a ball**, **Bowl six**. The demo says "Always live" |
| Appears and disappears | For the scorer. Others read "This page is for the scorer." |
| Data loads | `GET /api/status` every 5 s, `GET /api/matches`. Commands: `POST …/simulate` |
| During live updates | "Running, last ball 2 s ago" counts by itself |
| Across screen sizes | Stacked below 768 |
| Movement | Press feedback only |
| Loading, empty, error, success | **Loading:** "Checking the server". **Empty:** "What you do on this page is listed here until you leave it." **Error:** "Failed: " and the server's own words, in the log. **Success:** "Bowled 6 balls" in the log |

### C35. Landing story

What the stitches mean, told once.

| Question | Specification |
|---|---|
| What it looks like | The large ball, then the same ball with stitches of different length, then two halves apart, then one straight line of stitches on a card with its marks named |
| Position | Landing page, first 380% of the window's height, with the picture held in place while the page scrolls |
| Screen space | The whole window |
| Internal layout | Step 1: headline left, ball at the edge of a tan panel, live card. Step 2: caption left, ball right. Step 3: halves above and below. Step 4: caption, then the card with the line |
| Colours | Page, one `sec` panel, one `card`. Stitches cream on leather, oxblood on the card, boundaries gold, wickets orange-red |
| Type | Headline `hero`, captions `h1` at 52 px from 1024 |
| Alignment | Captions on the left edge of the page's text; the last one starts where the first stitch stands |
| Spacing and padding | From section 9. The last caption, a gap (28 px, 40 from 1024) and the card stand together in the middle of the window. In a low window the stitches get shorter, never the gap |
| Visual priority | The headline, then the ball |
| Interaction | Scrolling moves it, in both directions. The ball can be turned by hand in step 1. **Follow live** is there from the start, so nobody has to scroll |
| Appears and disappears | Step 1 is complete without the rest. The labels appear only when the line is still |
| Data loads | The live match, the same balls as the live card |
| During live updates | A new ball adds a stitch, also while the line is shown. In step 1 the ball turns a little |
| Across screen sizes | Phone: headline above, ball in the middle on the edge of the panel, live card below. Two or three labels instead of five. Below 720 px of height the sentence under the headline is left out |
| Movement | Follows the scroll, smoothed over 80 ms |
| Loading, empty, error, success | **Loading:** a still picture of the ball, then the 3D one in the same place. **No 3D:** steps 2 and 3 are left out; step 4 is drawn flat. **Less movement:** only step 1 and step 4, without the way between them. **No live match:** "The next match starts soon", and the last innings on the line |

---

## 11. Screen-by-screen design specifications

Wireframes and pictures for these screens are in section 12.

### S1. Landing

Address: `/`

| Aspect | Specification |
|---|---|
| Purpose | Say what this is in one glance, show it working, and let a fan into the live match in one tap |
| Content hierarchy | Headline and live card; what the stitches mean; the match on one screen; calling an over; asking; more matches |
| Component placement | First screen: headline left, ball at the edge of a tan panel, live card. Then sections of headline left and working part right. Every second section stands on a tan panel |
| Alignment | Text on one left edge, working parts on the right |
| Navigation | Wordmark (here), "Log in" or name. No bottom bar: there is no match open yet |
| Primary action | **Follow live** |
| Secondary actions | **Predict an over**; open an over in the chart; choose a prediction; press a question; open another match |
| What is visible | Without scrolling: what it is, the live score, the two buttons |
| Interactions | The working parts are the real components, on the real live match. A question turns the answer card over |
| Scrolling | Normal page scroll. The picture is held in place during the story (C35), and scrolling back plays it backwards |
| Sticky and fixed | Only the picture during the story |
| Responsive | Two columns from 1024, one below. On a phone the buttons are inside the live card |
| Entry and exit | First visit: the headline is there at once, the ball rolls in. To a match: 220 ms fade |
| Data-loading sequence | 1 headline and buttons, in the first HTML. 2 `GET /api/matches`. 3 balls of the live match. 4 3D code, when the page is idle. Matches every 5 s while visible |

### S2. Match, Live

Address: `/match/:id`

| Aspect | Specification |
|---|---|
| Purpose | Everything about now, and one touch from anything before |
| Content hierarchy | Score panel; this over and who is in; runs each over; next prediction; report; every ball |
| Component placement | See the measured column in section 9.3. "Since you left" comes first when it applies. From 1024 the score panel is at the left, from 1280 the prediction stands in an aside |
| Alignment | One left edge for everything, figures at the right |
| Navigation | Navigation bar, Live open. Top bar with light or dark and account |
| Primary action | Tap a bar to open an over |
| Secondary actions | Predict; previous and next over; the other innings; ask, share, copy, key moments |
| What is visible | Above the fold: score, equation, progress, this over, who is in, the bars. Below: one over in words, prediction, feed. Shown on request: the other innings, the over table, earlier balls |
| Interactions | Slide along the chart; tap strips and moments. No swipe between destinations |
| Scrolling | The page scrolls. The feed loads more on request, never endlessly |
| Sticky and fixed | Compact bar once the score panel has left. Navigation bar. From 1024 the whole score panel |
| Responsive | One column to 1023, at most 640 wide. Side panel from 1024. Aside from 1280 |
| Entry and exit | In: 220 ms fade. Between destinations: 180 ms fade of the content only |
| Data-loading sequence | 1 shell and saved snapshot. 2 match. 3 last 300 balls. 4 connection opens from the last ball. 5 chat count and own prediction. 6 the 3D ball, when idle |

### S3. Match, Scorecard

Address: `?tab=scorecard`

| Aspect | Specification |
|---|---|
| Purpose | The record: who scored, who bowled, how it added up |
| Content hierarchy | Total, batters, extras, yet to bat; bowlers; wickets |
| Component placement | Two or three cards in one column |
| Alignment | Names left, figures right |
| Navigation | Segments: the innings, latest first, and Compare. In the demo a third one can read "Kolkata, last match" |
| Primary action | Read |
| Secondary actions | Change innings; open the over of a wicket |
| What is visible | All of it, from the top |
| Interactions | Tap segments and wickets |
| Scrolling | Normal. The position is kept for each innings |
| Sticky and fixed | Compact bar, navigation bar |
| Responsive | Strike rate from 480, maidens from 768. Aside with this over and the prediction from 1280 |
| Entry and exit | As the other destinations |
| Data-loading sequence | Nothing is requested. Worked out from stored balls when first opened; the code is loaded in advance when the page is idle |

### S4. Match, Compare

Address: `?tab=compare`

| Aspect | Specification |
|---|---|
| Purpose | Is the chase on, compared with the innings before? |
| Content hierarchy | Headline, two lines, table |
| Component placement | Drawing card, then table card |
| Alignment | Text left, numbers right |
| Navigation | Last segment of Scorecard |
| Primary action | Read the drawing |
| Secondary actions | Read any ball by sliding; as a table |
| What is visible | Headline and drawing above the fold |
| Interactions | Slide, arrow keys, table |
| Scrolling | Normal |
| Sticky and fixed | Compact bar, navigation bar |
| Responsive | Drawing at most 700 wide |
| Entry and exit | As Scorecard |
| Data-loading sequence | As Scorecard |

### S5. Match, Predict

Address: `?tab=predict`

| Aspect | Specification |
|---|---|
| Purpose | Choose a range for the next over, knowing how the others went |
| Content hierarchy | Question and closing time, three keys, state of the choice, own last overs |
| Component placement | One column. On a phone the keys sit between 28% and 62% of the height, under the thumb |
| Alignment | Ranges left, counts beside them |
| Navigation | Segments Predict and Leaderboard; own points and rank at the right of the same line |
| Primary action | Press a key |
| Secondary actions | Undo; how points work; open a past over |
| What is visible | Question, keys and state are above the fold at 844; question and two keys at 640 |
| Interactions | One press. No slider, no confirm step. Undo for three seconds |
| Scrolling | Normal |
| Sticky and fixed | Compact bar, navigation bar |
| Responsive | Column at most 760. Aside with this over from 1280 |
| Entry and exit | As the other destinations |
| Data-loading sequence | 1 keys from stored balls, at once. 2 own predictions |

### S6. Match, Leaderboard

Address: `?tab=board`

| Aspect | Specification |
|---|---|
| Purpose | Show the fan where they stand and what would change it |
| Content hierarchy | Own position as a headline, up to twenty rows, the next prediction |
| Component placement | One list in a card |
| Alignment | Rank and name left, points right |
| Navigation | Segments Predict and Leaderboard |
| Primary action | **Predict the next over** |
| Secondary actions | None |
| What is visible | Headline and about eight rows above the fold; own row always visible |
| Interactions | Own row returns to its place on tap |
| Scrolling | Normal; the own row stays at the lower edge when it is out of view |
| Sticky and fixed | Compact bar, own row, navigation bar |
| Responsive | Same at every width |
| Entry and exit | As the other destinations. Rows move when an over is scored |
| Data-loading sequence | 1 what this session already has. 2 `GET …/leaderboard`. 3 again every 15 s and on the message |

### S7. Match, Chat

Address: `?tab=chat`

| Aspect | Specification |
|---|---|
| Purpose | Talk about the same ball with other fans |
| Content hierarchy | Messages with match dividers, newest at the bottom, composer |
| Component placement | List fills the space, composer above the bar |
| Alignment | Others left, own right |
| Navigation | Navigation bar, count cleared on opening |
| Primary action | Send a message |
| Secondary actions | Share an over, open a shared over |
| What is visible | The last 50 messages; the page opens at the newest |
| Interactions | Type, send, tap a shared over. While the keyboard is open the navigation bar hides and the composer sits on the keyboard |
| Scrolling | The list follows new messages only from the bottom |
| Sticky and fixed | Compact bar, composer |
| Responsive | Column at most 760. Aside with this over and the prediction from 1280 |
| Entry and exit | As the other destinations |
| Data-loading sequence | 1 messages received so far. 2 `GET …/chat?limit=50`. 3 live messages |

### S8. Match, Ask

Address: `?tab=ask`

| Aspect | Specification |
|---|---|
| Purpose | Answer a question about this match with recorded facts only |
| Content hierarchy | Heading and scope, answers, suggestions, composer |
| Component placement | Answers fill the space, composer above the bar |
| Alignment | Text left, fact values right |
| Navigation | Navigation bar. With an over open, segments "This match" and "Over 11" |
| Primary action | Ask |
| Secondary actions | A suggestion, the microphone, Ask again |
| What is visible | Heading and suggestions at first; later the newest answer |
| Interactions | Type, press, speak. Speech fills the box and waits |
| Scrolling | A new answer is brought into view |
| Sticky and fixed | Compact bar, suggestions, composer |
| Responsive | Aside with this over from 1280 |
| Entry and exit | As the other destinations |
| Data-loading sequence | Nothing on opening. One request for each question |

### S9. Log in and sign up

Address: `/login`, `/signup`

| Aspect | Specification |
|---|---|
| Purpose | Make an account take under 30 seconds and lead back to the exact place |
| Content hierarchy | Why, fields, button, the other form |
| Component placement | One card in the middle of the page |
| Alignment | Left, button full width |
| Navigation | Wordmark. The live score at the top leads back to the match |
| Primary action | **Log in** or **Create account** |
| Secondary actions | Show password; change form |
| What is visible | Everything fits without scrolling at 640 px with the keyboard closed |
| Interactions | Enter moves on and sends |
| Scrolling | Only if the keyboard needs it |
| Sticky and fixed | None |
| Responsive | Card at most 460 wide |
| Entry and exit | 220 ms fade. After success the match is there at once, because it was never closed |
| Data-loading sequence | None before sending |

### S10. You and settings

Address: `/me`

| Aspect | Specification |
|---|---|
| Purpose | Own numbers |
| Content hierarchy | "Your predictions", points in the last match, last overs. A guest is asked to log in |
| Component placement | Cards in one column |
| Alignment | Text left, control right |
| Navigation | Account menu, "Your predictions" |
| Primary action | Open an over again |
| Secondary actions | None. Settings, Match control and log out are in the menu |
| What is visible | All of it is one short page |
| Interactions | A row opens its over |
| Scrolling | Normal |
| Sticky and fixed | None |
| Responsive | At most 600 wide |
| Entry and exit | 220 ms fade |
| Data-loading sequence | 1 name from the session. 2 points and predictions of the last match |

### S11. Match control

Address: `/admin`

| Aspect | Specification |
|---|---|
| Purpose | Run the matches and see that the server is well |
| Content hierarchy | Server line, matches, log |
| Component placement | Cards; one row for each match with three buttons |
| Alignment | Text left, buttons right |
| Navigation | Wordmark, top bar. Reached from the top bar or the account menu |
| Primary action | **Start** or **Pause** the match |
| Secondary actions | Bowl a ball, bowl six |
| What is visible | Everything |
| Interactions | Buttons answer in the log below |
| Scrolling | Normal |
| Sticky and fixed | None |
| Responsive | Rows stack below 768 |
| Entry and exit | None |
| Data-loading sequence | 1 role from the session. 2 status and matches. 3 again every 5 s |

### S12. Opened without a network

Address: any match.

| Aspect | Specification |
|---|---|
| Purpose | Give the last known truth instead of an error |
| Content hierarchy | What and when it was saved, then score, chart, crease, scorecard |
| Component placement | As Live, with the offline card first and without prediction, alerts and AI lines |
| Alignment | As Live |
| Navigation | Two segments, Live and Scorecard, under the score panel. The navigation bar is hidden, because the other three need the server |
| Primary action | Read |
| Secondary actions | Try now |
| What is visible | Everything that can be worked out from the saved balls |
| Interactions | Chart and overs work as usual |
| Scrolling | Normal |
| Sticky and fixed | Compact bar with "Saved 20:14" in place of the equation |
| Responsive | As Live |
| Entry and exit | When the server answers, the page becomes live in place without a reload |
| Data-loading sequence | 1 service worker opens the app. 2 saved balls from this device. 3 asks again when the browser is online and every 10 s |

### S13. Not found, and when something breaks

Address: any address.

| Aspect | Specification |
|---|---|
| Purpose | Say what happened and offer one way on |
| Content hierarchy | One sentence, one button |
| Component placement | The score panel with "0/1", the ball at its lower right corner, and the sentence as the equation |
| Alignment | Left, as a score |
| Navigation | Wordmark |
| Primary action | **Back to the start**, or **Load again** after a crash |
| Secondary actions | None |
| What is visible | The whole message |
| Interactions | One button |
| Scrolling | None |
| Sticky and fixed | None |
| Responsive | Panel at most 640 wide |
| Entry and exit | None |
| Data-loading sequence | None. It works without the server |

---

## 12. Wireframes and layout references

Numbers at the right are heights in px. `◐` the ball, `•` status, `[ ]` button, `( )` ball mark.

### 12.1 Live, phone, 390 × 844

![Live from the top, further down, a wicket in the dark theme, Scorecard and Compare](ui-spec-assets/03-phone-match.png)

```
┌────────────────────────────────────────┐
│ ◐ krikbuzz                 ⧉   Log in  │  58
│ ╭────────────────────────────────────╮ │
│ │ Mumbai Monsoons ▾           • Live │ │  score panel, 286
│ │ 99/3                          ╭──╮ │ │  84 px type
│ │ 11.2 overs                    │◐ │ │ │  ball 113, cropped
│ │ Need 73 from 52 balls         ╰──╯ │ │
│ │ ███████████████████┃░░░░░░░░░░░░░░ │ │  marker: Hyderabad at this stage
│ │ ┃ Level with Hyderabad at this …   │ │
│ │ Scoring at 8.74 an over, need 8.42 │ │
│ ╰────────────────────────────────────╯ │
│ ╭────────────────────────────────────╮ │  12 between cards
│ │ This over   (4)(4)( )( )( )( )     │ │ 183
│ │ ────────────────────────────────── │ │
│ │ V. Naik on strike          38 (29) │ │
│ │ P. Sawant                   14 (8) │ │
│ │ N. Sastry bowling     1 for 22 (2.2)│ │
│ ╰────────────────────────────────────╯ │
│ ╭────────────────────────────────────╮ │
│ │ Runs each over      Show Hyderabad │ │ 369
│ │      •     █          15           │ │
│ │ █ █• █ █ █ █ █ █• █ █ █ █ - - - -  │ │ 142
│ │ 1       5           11   15     20 │ │
│ │ ■ Mumbai  • Wicket  Tap an over …  │ │
│ │ ────────────────────────────────── │ │
│ │ Over 11, 15 runs           (‹) (›) │ │
│ │ A six and two fours.               │ │
│ │ (4)(1)(4)(·)(6)(·)                 │ │
│ ╰────────────────────────────────────╯ │
│ ╭────────────────────────────────────╮ │
│ │ How many runs in over 13?          │ │ 148
│ │ Closes in 4 balls                  │ │
│ │ [  0–5  ] [  6–10  ] [  11+  ]     │ │
│ ╰────────────────────────────────────╯ │
│ ╭────────────────────────────────────╮ │
│ │ [Every ball | Key moments]         │ │
│ │ 11.2 (4) Four. V. Naik finds the … │ │
│ │ ▒ End of over 11: 15 runs, 91/3  ▒ │ │
│ ╰────────────────────────────────────╯ │
│ ╭────────────────────────────────────╮ │
│ │ ▣Live  Scorecard  Predict Chat Ask │ │  64, floating, fixed
│ ╰────────────────────────────────────╯ │
└────────────────────────────────────────┘
```

### 12.2 Live, desktop, 1440 × 900

```
16                      424  460                          1050 1074            1404
┌────────────────────────────────────────────────────────────────────────────────┐
│ ╭─────────────────────╮  [Live] Scorecard Predict Chat Ask          ⧉   Log in │ 84
│ │ ◐ krikbuzz          │  ╭───────────────────────────────╮ ╭─────────────────╮ │
│ │                     │  │ This over    (4)(4)( )( )( )( )│ │How many runs in │ │
│ │ Mumbai Monsoons • Live │  ╰───────────────────────────────╯ │over 13?         │ │
│ │ 99/3       128 px   │  ╭───────────────────────────────╮ │[0–5][6–10][11+] │ │
│ │ 11.2 overs          │  │ Runs each over  Show Hyderabad│ ╰─────────────────╯ │
│ │ Need 73 from 52     │  │  bars, 180 high               │                     │
│ │ ███████████┃░░░░░░░ │  │ ■ Mumbai • Wicket  Tap an …   │                     │
│ │ ┃ Level with …      │  │ ───────────────────────────── │                     │
│ │ ─────────────────── │  │ Over 11, 15 runs       (‹)(›) │                     │
│ │ V. Naik      38 (29)│  │ A six and two fours.          │                     │
│ │ P. Sawant    14 (8) │  │ (4)(1)(4)(·)(6)(·)            │                     │
│ │ N. Sastry 1 for 22  │  ╰───────────────────────────────╯                     │
│ │              ╭──────│  ╭───────────────────────────────╮                     │
│ │             │  ◐    │  │ [Every ball | Key moments]    │                     │
│ ╰─────────────────────╯  │ 11.2 (4) Four. V. Naik …      │                     │
└────────────────────────────────────────────────────────────────────────────────┘
  side panel 408 × 868, fixed   column 590, scrolls            aside 330, sticky
```

### 12.3 Predict, Leaderboard, Chat, Ask, and coming back

![Predict with a locked choice, Leaderboard, Chat, Ask, and Since you left](ui-spec-assets/04-phone-play-talk.png)

```
Predict                               the line under the keys
┌──────────────────────────────┐
│ 99/3 11.2    Need 73 from 52 │  1  How points work
│ [Predict|Leaderboard] 23, 4th│  2  [ Locking in 6–10                      Undo ]
│ How many runs in over 13?    │  3  ✓ Locked in: 6–10. You get your points when
│ Closes in 4 balls. 10 points │       over 13 ends.
│ if you are right, 3 if …     │  4  ! Over 13 has already started. The next over
│ ╭──────────────────────────╮ │       opens in a moment.
│ │ 0–5   ••                 │ │  5  ! Could not save your prediction. Check your
│ │       2 of 11 overs …    │ │       connection and try again.   [ Try again ]
│ ╰══════════════════════════╯ │  6  Log in to predict.             (guest)
│ ╭──────────────────────────╮ │  7  This match has finished.
│ │ 6–10  •••••••          ✓ │ │
│ ╰══════════════════════════╯ │     the double line is the lower edge of a key,
│ ╭──────────────────────────╮ │     6 px, 2 px while pressed
│ │ 11+   ••                 │ │
│ ╰══════════════════════════╯ │
└──────────────────────────────┘
```

### 12.4 Landing, log in, you

![Landing on a phone, the unrolled innings, landing in the dark, log in, and the profile](ui-spec-assets/07-phone-landing-account.png)

```
Landing, desktop, first screen
┌────────────────────────────────────────────────────────────────────┐
│ ◐ krikbuzz                         ╭──────────────────────── Log in╮
│                                    │                               │
│ Follow every              ╭────────┼───╮                           │
│ ball. Call the           │         │    │                          │
│ next over.              │     the ball   │                         │
│                         │   seam at 18°  │                         │
│ Live cricket scores …    │         │  ╭─┴───────────────────╮      │
│                           ╰────────┼──│ Mumbai v Hyderabad  │      │
│ [Follow live] [Predict an over]    │  │ 99/3        • Live  │      │
│                                    │  │ Need 73 from 52     │      │
│                                    │  │ ████████┃░░░░░░░    │      │
│                                    ╰──╰─────────────────────╯──────╯
└────────────────────────────────────────────────────────────────────┘
  page                              sec, 44 px corners, 16 px from the edges
  The ball's centre stands on the left edge of the panel, at 61.5% of the width.
```

### 12.5 Match control, offline, not found

These three are described here and are not part of the clickable preview, apart from "not found".

```
Match control, from 768
┌──────────────────────────────────────────────────────────────────────┐
│ Match control                                                        │
│ ✓ All systems working. Up for 3 hours, 12 fans connected, a2e15e6.   │
│ ╭──────────────────────────────────────────────────────────────────╮ │
│ │ Mumbai v Hyderabad  99/3 (11.2)  Running, last ball 2 s ago      │ │
│ │                                                   Always live    │ │
│ │ Chennai v Kolkata   62/1 (7.2)   Paused                          │ │
│ │                          [Start] [Bowl a ball] [Bowl six]        │ │
│ ╰──────────────────────────────────────────────────────────────────╯ │
│ Log    20:14  Bowled 6 balls (Final 2026)                            │
└──────────────────────────────────────────────────────────────────────┘

Opened without a network             Not found
┌──────────────────────────────┐     ┌──────────────────────────────┐
│ ◐ krikbuzz                   │     │ ◐ krikbuzz                   │
│ ╭──────────────────────────╮ │     │ ╭──────────────────────────╮ │
│ │ Mumbai Monsoons ◦ Offline│ │     │ │ 0/1                      │ │
│ │ 99/3                     │ │     │ │ This page went for a duck│ │
│ │ Need 73 from 52 balls    │ │     │ │ The address is wrong, or │ │
│ ╰──────────────────────────╯ │     │ │ the page has moved.      │ │
│ ╭──────────────────────────╮ │     │ │ [ Back to the start ]  ◐ │ │
│ │ ! You're offline. Showing│ │     │ ╰──────────────────────────╯ │
│ │ the scorecard saved at   │ │     └──────────────────────────────┘
│ │ 20:14.      [ Try now ]  │ │
│ ╰──────────────────────────╯ │
│ [ Live | Scorecard ]         │
│ chart, overs, batters …      │
└──────────────────────────────┘
```

---

## 13. Responsive design specifications

### 13.1 Two layouts

**Stacked** below 1024: the score panel is the first block of one column. **Side by side** from 1024: the same panel stands at the left and never scrolls. The DOM order is the same in both, so the reading order never changes.

### 13.2 Seven classes of device

| Class | Width | What is particular |
|---|---|---|
| **Small phones** | 320 to 359 | Gutter 12, card padding 14, ball marks 29, landing headline 38 px. The sentence under the headline is left out below 720 px of height |
| **Standard phones** | 360 to 429 | The reference. Gutter 16, score 77 to 94 px |
| **Large phones** | 430 to 767 | Same layout, more air. Strike rate appears in the scorecard from 480 |
| **Tablets** | 768 to 1023 | One column of at most 640, centred; card padding 20; navigation bar 520 wide; sheets become a centred panel |
| **Laptops** | 1024 to 1439 | Side panel 356 or 408. Section names at the top. An aside of 330 from 1280 |
| **Desktop monitors** | 1440 to 1919 | Side panel 408, 484 from 1600. Gutter 36 |
| **Large displays** | 1920 and up | Same. The content is at most 1,180 wide and stays against the panel, so the eye never travels across an empty screen. The score is 156 px and can be read from across a room |

### 13.3 Other conditions

| Condition | Behaviour |
|---|---|
| Phone on its side (height under 480) | One column. The compact bar replaces the panel as soon as the page is scrolled; the navigation bar becomes 48 high with the word beside the icon |
| Low window on a laptop (under 700) | In the side panel the resting ball is at most 40% of the height; under 560 it is left out |
| Notch and home bar | `env(safe-area-inset-*)` above the top bar and below the navigation bar |
| Browser bars that come and go | Heights use `dvh`. The bar stays on the visual bottom |
| Browser zoom 200% and 400% | Falls to the narrower layout. At 400% on 1280 it equals 320: one column, no sideways scrolling |
| Mouse or finger | Hover effects only under `@media (hover: hover)`. Targets are the same size for both |

### 13.4 One hand

- The lower 60% of a phone holds every repeated action: the chart, previous and next, prediction keys, navigation, composer.
- The top holds only what is read, plus three rare actions: other matches, copy, account.
- Nothing needs two fingers. Nothing needs a long press.

---

## 14. Interaction design

### 14.1 Gestures

| Gesture | Where | Result | The same without the gesture |
|---|---|---|---|
| Tap | Everywhere | Opens or does | Enter or Space |
| Press and slide | Chart, Compare | Reads overs, opens on release | Arrow keys; previous and next; "As a table" |
| Drag | The ball on the landing page | Turns it | Arrow keys. It is only for pleasure |
| Pull down | Page | The browser's own refresh. Not replaced | |

There are no swipes between destinations: they would fight with the chart and with the suggestions in Ask.

**Slide on the chart, exactly.** `touch-action: pan-y`, so the page still scrolls when the finger goes up or down. Reading starts after 8 px of horizontal movement. The label stands above the chart and stays inside the card. Letting go opens the over.

### 14.2 Focus

A 3 px ring in `accent`, 2 px away from the control, at least 4.9 to 1 on every surface. `:focus-visible` only, never removed. `scroll-padding` of 80 px at the top and 90 px at the bottom keeps a focused element clear of the two bars.

### 14.3 Optimistic or honest

| Action | What the fan sees at once | If it fails |
|---|---|---|
| Predict | Key down and oxblood, "Locking in" | Key comes up, reason under the keys |
| Chat | "Sending" on the button; the message appears when the server has it | Text stays in the box |
| Ask | Question in the list, dots filling | Question stays in the box |
| Setting | Done | |

A prediction is never shown as locked before the server says so. A chat message is never shown as sent before it is.

### 14.4 The three-second undo

Today a tap on a range is final. That makes people hesitate, and a slip costs an over. The browser now holds the choice for three seconds.

1. Press: the key goes down, "Locking in 6–10, Undo". Nothing is sent.
2. Another key within three seconds: the choice moves and the time starts again.
3. After three seconds: `POST`. Then "Locked in".
4. **It is sent at once, without undo, when** one ball or less is left before the over closes, when the sixth ball lands, when the page is hidden or closed (`fetch` with `keepalive`), or when the fan opens another destination.
5. The server's rule is unchanged: once stored, a prediction cannot be changed.

### 14.5 Forms and typing

- Errors are checked on sending, then on leaving a field that had one. Never while typing a first attempt.
- The composer sends with Enter. Messages are one line.
- What was typed survives an error, a change of destination, a lost connection and a login.

### 14.6 Feedback, by size of event

| Size | Example | Feedback |
|---|---|---|
| Small | Copy, setting | The control itself changes |
| Medium | Prediction locked, points | The control, and a news line if the fan is elsewhere |
| Large | Four, six | The resting ball |
| Largest | Wicket, new innings | The score panel turns over |

---

## 15. Animation and motion guidelines

### 15.1 Rules

1. **Two things perform:** the ball and the score panel. Everything else fades or simply changes.
2. Motion answers one question: **what just changed?** If nothing changed, nothing moves.
3. Only `transform` and `opacity` move, apart from the progress bar's width.
4. No movement lasts longer than the gap between two balls.
5. One celebration at a time. A new one ends the old one at once.
6. Everything can be interrupted. Nothing loops, except the waiting signs.

### 15.2 Times and curves

| Token | Value | Use |
|---|---|---|
| `press` | 100 to 120 ms | Response to a finger |
| `quick` | 160 to 220 ms, `ease-out` | Fades, colour, changed digits |
| `move` | 240 to 360 ms, `ease-out` | One thing goes to a new place |
| `turn` | 240 ms `ease-in` out, 420 ms `ease-out` back | The panel |
| `ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Arrivals: fast start, soft end |
| `ease-in` | `cubic-bezier(0.5, 0, 0.9, 0.6)` | Departures |

### 15.3 Every movement

| # | Movement | Trigger | What happens | Time | With less movement |
|---|---|---|---|---|---|
| 1 | **Score update** | `ball` changed the score | Changed digits rise by 0.14 of their height and fade in. The progress bar grows | 220 ms; 400 ms | Numbers change |
| 2 | **New delivery** | `ball` | Its mark grows from 60% to 100%; the resting ball rolls on by one sixth of a turn; the last bar grows | 240, 520 and 260 ms | Appear |
| 3 | **Wicket** | `ball` with a wicket, younger than 10 s | The score panel turns over around its middle, edge on, and comes round dark with "Out: V. Naik, 38 from 30 balls". The score stays readable on both sides. It turns back by itself. **The words stay until the next ball** | 240 + 420 ms, holds until 2.1 s, then back | Words change, panel stays |
| 4a | **Four** | `ball`, 4 off the bat | The resting ball rolls one and a half turns | 1,100 ms | Ball mark only |
| 4b | **Six** | `ball`, 6 off the bat | The resting ball comes towards the viewer, 1.3 times its size, turns twice and lands back | 1,250 ms | Ball mark only |
| 5 | **Prediction** | Press; then the server's yes | The key goes down 4 px and fills. A line runs out while undo is possible. The other keys fade | 120 ms; 3 s; 160 ms | Changes at once |
| 6 | **Rank changes** | New `leaderboard` | Rows travel to their new places | 360 ms, at most 12 rows | Rows appear in place, triangles shown |
| 7 | **Chat message** | `chat` | Fades in | 200 ms | Appears |
| 8 | **Destination change** | Tap in the bar | The content fades in. Bar and panel stay still | 180 ms | Changes at once |
| 9 | **Buttons** | Press | 1 px down, keys 4 px | 100 to 120 ms | Colour only |
| 10 | **Page change** | Landing to match, log in | The new page fades in | 220 ms | Changes at once |
| 11 | **Skeleton** | Waiting over 200 ms | Three dots fill in turn | 1.4 s, repeating | Stand still |
| 12 | **Reconnected** | Connection back | Ring becomes dot; news line "Caught up 12 balls" | with 13 | Same |
| 13 | **News line** | See C21 | Rises 8 px and fades in; goes away without movement | 240 ms | Appears, disappears |
| 14 | **New innings, new match** | First ball | The score panel turns over once and shows the other side | 660 ms | Changes at once |
| 15 | **Sheet** | Open | Rises; the match behind it steps back to 96.5% | 280 ms | Appears |
| 16 | **Answer on the landing page** | Press a question | The answer card turns over | 580 ms | Text changes |
| 17 | **Landing story** | Scrolling | See 15.4 | Follows the finger | Two still pictures |

### 15.4 The 3D story, step by step

Progress runs from 0 to 1 over 280% of the window's height, smoothed over 80 ms.

| Progress | What happens |
|---|---|
| 0 | Ball at the edge of the tan panel, seam 18 degrees from upright, even stitching. On a first visit it rolls in from above, 1.3 s |
| 0.02 to 0.10 | Headline and live card fade, the panel leaves to the right (on a phone: downwards) |
| 0.04 to 0.24 | The ball turns until the seam lies flat, dark half above, and grows by 12% |
| 0.18 to 0.36 | The stitches of the main row take the length of the runs. Wickets become pins. The latest six is lit, the others step back. Caption: "Every stitch is one ball." |
| 0.44 to 0.64 | The halves part, turn their cut faces to the viewer and leave above and below. The two other rows fade |
| 0.58 to 0.80 | The ring of stitches opens into a straight line |
| 0.70 to 0.86 | A card rises under the line. Caption: "Unrolled, it is the whole innings." |
| 0.86 to 0.94 | Labels and over numbers appear |

**Numbers of the drawing:** 120 places in 20 groups of six, with a gap of 0.55 of a place between groups. On the ball one run is 6.6% of the radius long; on the line 24 px, 11 on a phone. A dot ball is 0.3 of a run. A wicket is a pin of 5.4 runs with a round head.

### 15.5 What 3D is allowed to do

- **One object only:** the ball. No 3D text, no floating shapes, no tilted cards, no parallax.
- **Its light comes from the upper left**, always, and its shadow falls to the lower right.
- **It never carries information alone.** Everything the ball shows is also in words or in the chart.
- **It never delays the score.** It loads last and starts as a still picture.
- **It stops when nobody sees it:** hidden page, scrolled out of view, less movement. Between two deliveries nothing is drawn.
- **It gives way:** if the device has no WebGL, if data saver is on, or if the first frames take longer than 50 ms, the still picture stays.

### 15.6 What we never do

Confetti. Sound. Vibration. Shaking. Flashing (the panel turns dark once and back, far below three times a second). Counting numbers up. Movement for balls that are replayed after a gap.

### 15.7 Less movement

It applies when the device asks for it **or** when the fan chooses Less. One rule in CSS removes every transition and animation; the code that starts moments checks the same setting. **No information exists only in a movement.** "Celebrations off" keeps the ordinary roll of the ball and the words of a wicket, and removes rows 3, 4a and 4b.

---

## 16. Feature visibility and loading strategy

### 16.1 The ten questions

| Question | Answer |
|---|---|
| **What loads at once?** | The shell, the font, the match, its last 300 balls. From these everything on Live is drawn |
| **What must be above the fold?** | Status, team, score, equation, progress, this over, who is in, the bars of the chart |
| **What loads step by step?** | Match, then balls, then the live connection, then chat count and own prediction. AI lines whenever they come |
| **What loads late?** | The 3D ball, when the page is idle. The code of Scorecard, Predict, Chat and Ask, also when idle. Log in, `/me` and Match control when opened. The leaderboard when opened |
| **What is collapsed?** | The other innings in the chart, the actions of an over until one is opened, the over table, earlier balls, "How points work" |
| **What is always visible?** | Score, equation and status, on every destination and every size. The navigation bar on a phone |
| **What updates in real time?** | Score panel, this over, crease, chart, prediction, feed, Compare, chat, leaderboard |
| **What depends on context?** | Prediction card (match running), Since you left (long absence), innings report (break), Compare (second innings), Key moments (at least one), Try now (offline), Undo (three seconds) |
| **What if the network is slow?** | See 16.3 |
| **How do things arrive without a jump?** | Fixed heights, grey bars in the exact size, additions only below or outside what is being read |

### 16.2 The first three seconds, 4G phone

| Time | On screen |
|---|---|
| 0 to 0.4 s | Page and panel in their colours, the mark, the navigation bar. On a repeat visit: the saved match with its time |
| up to 1.0 s | Font ready, score and equation from `GET /api/matches/:id` |
| up to 1.8 s | Balls loaded: this over, crease and chart appear in one step |
| up to 2.5 s | "Live" |
| idle | The 3D ball in place of its still picture; code of the other destinations |

### 16.3 Slow and failing networks

| Condition | Behaviour |
|---|---|
| Balls take over 5 s | The live connection replays them instead, as today |
| Nothing after 5 s | "Still loading. Your connection is slow." The score is already there if the match has answered |
| Data saver, or `effectiveType` 2g | No 3D, no code in advance |
| Connection comes and goes | Reconnect plan in C31. No full reload |
| Server asleep on free hosting (up to 60 s) | The saved match stays on screen with its time; the word is "Connecting" |

### 16.4 Budgets

| Measure | Target | How it is checked |
|---|---|---|
| Largest contentful paint, mid-range phone, 4G | 2.0 s | Lighthouse on the production build |
| Layout shift for ten minutes on Live | 0.05 or less | PerformanceObserver in the browser test |
| Interaction to next paint | 200 ms or less | Same |
| First JavaScript, compressed | 130 kB or less; today 125 kB. **The 3D ball is never part of it** | Vite build output |
| 3D ball, loaded when idle | 145 kB or less. Measured in the preview: 139 kB with three.js | Same |
| Styles, compressed | 15 kB or less | Same |
| Font | One file, 80 kB or less. The full Latin file is 104 kB | Same |
| Frames while scrolling the landing story | 50 a second on a mid-range phone. Measured in the preview on a laptop with Intel graphics: 82 | Performance panel |
| Work for one ball | 8 ms or less on a mid-range phone, without the 3D ball | Performance panel |

---

## 17. Real-time UI behavior

### 17.1 One ball, in order

```
0 ms       ball arrives and is stored; a ball already known is ignored
0 ms       everything below changes in ONE render: score, equation, progress, sentence, this over,
           crease, chart, feed, closing time, browser tab title. Never the score first and the rest later
0–260      digits, mark and bar settle
0–520      the resting ball rolls on (four 1,100, six 1,250)
0–2,800    wicket, if it was one: the panel turns, holds, and turns back
300        spoken update, if this ball deserves one
1–3 s      the AI sentence replaces the plain one, in place
```

### 17.2 Message by message

| Message | Changes | Does not change |
|---|---|---|
| `ball` | As above | The over being read, the scroll position, anything typed |
| `commentary` | One line of the feed | Its height |
| `replay_complete` | Status "Live"; after a gap, the news line | |
| `leaderboard` | Leaderboard, own points, own predictions, news line with points | The list while a finger is on it: applied on release |
| `chat` | Chat, or its count | Scroll position, unless at the bottom |
| `innings_summary` | Innings report | |
| `innings_start` | Nothing by itself; the first ball does it | |
| `error`, unknown match | "Match not found" | |
| anything else | Ignored | |

### 17.3 Several things at once

| Case | Rule |
|---|---|
| A new celebration starts during another | The old one ends at once, on its final state |
| Balls arrive faster than 700 ms apart (scorer bowls six) | Numbers, marks and bars only; the last ball may celebrate |
| Catching up after a gap | All in one step, no celebration, one news line |
| Two news lines | The newer one. Points win over greetings |
| The page is hidden | Data goes on, nothing is animated; on return the final state is there |
| A finger is on the chart | Bars go on; the label is updated; the reading does not move |
| Over 13 starts while the fan chooses | The question moves to over 14 at the same place. A choice in its three seconds has already been sent |

### 17.4 Present and past

The rule of today stays: **the score panel, the prediction and the copied score always show now. The chart card and the feed show the over that was chosen.** While an old over is open, the card carries "Back to latest", and the over is part of the address.

### 17.5 Connection

```mermaid
stateDiagram-v2
  [*] --> Connecting
  Connecting --> Live: balls loaded
  Live --> Reconnecting: no connection for 1 s
  Reconnecting --> CatchingUp: connection open
  CatchingUp --> Live: missed balls drawn in one step
  Live --> Paused: no ball for 20 s, not the demo
  Paused --> Live: next ball
  Live --> Offline: browser offline
  Offline --> Reconnecting: browser online
  Connecting --> CannotConnect: unknown match, or 3 failures
  CannotConnect --> Connecting: Try again
```

### 17.6 Who is allowed to calculate

| From the server only | Worked out in the browser from stored balls |
|---|---|
| Runs, wickets, overs, run rate, required rate, target, result, points, ranks | Runs each over, batting and bowling figures, partnerships, headlines, the marker "at this stage", Compare, key moments, dividers, closing time, counts for each range, gaps on the leaderboard (by subtraction of server points) |

---

## 18. Loading, empty, error, and offline states

| Screen | Loading | Empty | Error | Offline |
|---|---|---|---|---|
| Landing | Headline at once, live card with grey bars, still picture of the ball | "The next match starts soon." in the live card | "We couldn't load the matches." Try again. Headline and story stay | Saved matches with their time |
| Live | Panel with grey bars | "Waiting for the first ball" | "We couldn't load this match." Try again, or "Match not found" | Saved scorecard, or "This match isn't saved on this device yet." |
| Runs each over | Twenty dashes | "The first over is about to start." | "The start of this innings is no longer kept." | Works |
| Feed | Dots and two grey bars | "Waiting for the first ball." | "Some balls are missing here." Try again | Saved lines |
| Scorecard | Six rows | "No scorecard yet." | Line that says which innings is incomplete | Works |
| Compare | Guide lines | "The comparison starts with the second innings." | "Not enough recorded balls to compare." | Works |
| Predict | Keys without counts | Keys say "runs" | Reason under the keys | "You can predict again when you are back." |
| Results | Three rows | "Your results will appear here." | "We couldn't load your predictions." Try again | Last known |
| Leaderboard | Eight rows | "No points yet. Be the first." | "We couldn't load the leaderboard." Try again | Last known, with its time |
| Chat | Four grey bubbles | "No one has said a word yet." | "We couldn't load the chat." Try again | Messages stay; sending is off |
| Ask | "Checking the match data" | Suggestions | "Ask is busy. Try again in a moment." | Answers stay; asking is off |
| Log in | "One moment" on the button | | Under the field, or one line above the button | "Could not reach the server. Check your connection and try again." |
| You | Bars for numbers | "Your results will appear here." | Numbers left out, Try again | Settings work |
| Match control | "Checking the server" | "What you do on this page is listed here until you leave it." | "Failed: " and the server's words | "The server is not answering." |

**Rules**

1. A state replaces only its own card.
2. Order of preference: real data, saved data with its age, skeleton, empty, error.
3. Success is shown by the result itself, not by a green message.
4. No state moves the score panel.

---

## 19. Accessibility guidelines

Target: **WCAG 2.2, level AA**, with AAA contrast for body text.

### 19.1 Criteria that shaped the design

| Criterion | How it is met |
|---|---|
| 1.1.1 Text alternatives | Chart: name, value text and a table. Progress bar: "99 of the 172 needed". Ball marks are named: "Six. P. Sawant hits V. Raju for 6". The leather ball is decorative and hidden |
| 1.3.1, 1.3.2 Structure and order | One `h1` in each view. DOM order equals visual order in both layouts |
| 1.4.1 Use of colour | Wicket: W, or a round dot above a bar. Four and six: numbers. Chosen: full bar, column and its number. Own row: edge and "You". Status: shape and word |
| 1.4.3 Text contrast | Lowest pair of reading text: second text on a panel in light, 5.3; second text on a selected row in dark, 6.0. Letters on wicket marks: 4.7 and 4.6 |
| 1.4.4, 1.4.10 Resize and reflow | 200% text; 320 px without sideways scrolling, apart from the line of suggestions, which can also be reached by Tab |
| 1.4.11 Non-text contrast | Control borders at least 3.9, accent on a panel at least 4.9. Bars at rest are lighter; each has its number in the label and in the table |
| 1.4.12 Text spacing | No fixed heights on text that wraps |
| 1.4.13 Content on hover or focus | Tooltips stay under the pointer, close with `Esc` |
| 2.1.1, 2.1.2 Keyboard | Everything, no traps. Sheets hold focus and give it back |
| 2.2.2 Pause, stop, hide | The match updates by nature. Celebrations and movement can be switched off, and an opened over stays |
| 2.3.1 Flashes | None above one a second |
| 2.4.3, 2.4.7, 2.4.11 Focus | Section 14.2 |
| 2.5.7 Dragging | Sliding on the chart has buttons, keys and a table. Turning the ball has arrow keys |
| 2.5.8 Target size | 44 × 44, segments 40; the criterion asks for 24. The chart is one control 142 px high |
| 3.2.6 Consistent help | "How points work" and Settings always in the same place |
| 3.3.1, 3.3.3 Errors | In words, next to the field, with what to do |
| 3.3.7 Redundant entry | Name and email are asked once; drafts survive |
| 3.3.8 Accessible authentication | Paste and password managers work. No puzzle |
| 4.1.2, 4.1.3 Name, role, status | Native elements first. Status messages through live regions |

### 19.2 The score, spoken

One polite live region for the match. It never reads the visible text; it gets sentences made for the ear.

| Setting | What is spoken |
|---|---|
| **Key moments** (default) | On opening: the whole situation once. Wickets. End of each over. New innings. Result. Own points. Fours and sixes are **not** spoken |
| **Overs** | End of each over and result only |
| **Off** | Nothing by itself. The score is read when the fan goes to it |

| Moment | Sentence |
|---|---|
| Opening | "Mumbai Monsoons, 99 for 3 after 11.2 overs. Need 73 from 52 balls. Live." |
| Wicket | "Wicket. V. Naik caught, 38 from 30 balls. Mumbai 99 for 4." |
| End of over | "End of over 11. 15 runs. Mumbai 91 for 3, need 81 from 54 balls." |
| New innings | "New innings. Mumbai need 172 to win." |
| Points | "Over 13, 9 runs. You scored 10 points." |
| Connection | "Reconnecting." "Live again, caught up 12 balls." |

Rules: at most one sentence every five seconds. A wicket goes before anything waiting. Nothing is repeated after a gap except one summary. Errors in forms use `role="alert"`; everything else is polite.

### 19.3 The chart for keyboard and screen reader

```html
<div role="slider" tabindex="0" aria-label="Overs" aria-valuemin="1" aria-valuemax="20"
     aria-valuenow="11" aria-valuetext="Mumbai, over 11, 15 runs, no wicket. Latest.">
  <!-- bars, aria-hidden -->
</div>
```

The change of value is spoken by the slider itself, so the over below is not a live region. The table "As a table" is always in the page, closed.

### 19.4 Patterns

| Part | Pattern |
|---|---|
| Destinations | `nav` with a `tablist`, as today, roving focus |
| Segments | The same, one level down |
| Prediction | `radiogroup`. Space or Enter chooses; moving with the arrows alone does **not** send anything |
| Feed, chat, answers | `role="log"` with `aria-live="off"`, read on demand |
| Leaderboard, scorecard | Ordered list; real tables with `th scope` |
| Sheets | `<dialog>` with `showModal()` |
| Switches | `button role="switch"` |

**What has been checked:** an automated scan (axe, WCAG 2.2 A and AA) of every screen of the preview in both themes found nothing to correct. **What has not:** a real screen reader, a real phone, and people with disabilities. All three belong to phase 6.

---

## 20. Design consistency rules

### 20.1 The rules in one list

1. The score is the largest thing in a match.
2. Three surfaces: page, card, panel. No fourth.
3. One filled button in a view.
4. Accent marks where to press and where you are. Never a wicket.
5. Gold means the ball reached the rope. Orange-red with a W means out.
6. One shadow. No gradient, no outline around cards.
7. The ball is the only decoration, and the only thing that celebrates.
8. Text never crosses the ball.
9. Sentence case. No capitals, no labels above headings, no arrows after words.
10. One headline in a destination, and it is a sentence with a fact in it.
11. Text left, columns of numbers right.
12. A new thing uses an existing token. If it cannot, the token is discussed first.

### 20.2 One word for one thing

| We say | Not |
|---|---|
| Over 13 | Over 12 (as the API counts) |
| Batter | Batsman |
| Predict, prediction | Bet, stake, odds, wager, play |
| Leaderboard | Table, board, rankings |
| Locked in | Submitted, confirmed |
| Log in, Create an account | Sign in, register |
| Key moments | Highlights, events |
| Runs each over | Manhattan, over chart |
| Need 73 from 52 balls | Target remaining |

### 20.3 Adding something later

| Future feature | Where it goes | What already allows it |
|---|---|---|
| Fifty-over matches | Same screens | The chart groups five overs in one bar |
| Hindi, Tamil, Bangla, Telugu, Kannada, Marathi | Same screens | Anek in the same weights and widths. Texts leave 40% room |
| More teams | Same screens | Teams are words, so there is no colour to find |
| Series table, team pages | Landing page, after More matches | Cards and rows |
| Totals across matches | `/me` | Needs a server endpoint |
| Player pages | From names in the crease and scorecard | |
| More prediction games | Predict | Keys take any set of answers; segments take a third word |
| Reactions in chat | Chat | Ball marks as the only reactions: 4, 6, W |
| Another palette, or a special one for a final | `<html data-theme>` | Every colour is a token; four complete palettes are on file |

---

## 21. Recommended implementation approach

### 21.1 Boundaries

- **No change to the server, the API or the database.** Everything in this design is drawn from data the browser already has.
- **One new runtime dependency: three.js**, for the ball, loaded on demand and never needed to use the app. The two old font packages leave.
- **The live engine stays as it is:** `live-client.ts`, `live-match.ts`, `offline-snapshot.ts`, `queries.ts`, `innings.ts`, `story.ts`, `situation.ts`, `predict.ts`, `over-ref.ts`. They are tested and they are right. This is a new face on the same machine.
- **The preview is a reference, not a source.** Its layout, sizes and shader can be copied; its plain JavaScript and simulated match are not meant for the app.

### 21.2 From old files to new ones

| Today | Becomes | Notes |
|---|---|---|
| `styles/index.css` | Rewritten | Section 7.8 |
| none | `lib/moments.ts` | Pure function: balls to key moments. Unit test for each rule |
| none | `stores/settings.ts` | Five settings in `localStorage`, safe when storage is blocked |
| none | `components/BallMark.tsx` | Replaces `Delivery.tsx` |
| none | `components/Icon.tsx` | Sprite of fourteen |
| none | `components/Sheet.tsx`, `NewsLine.tsx` | |
| none | `features/ball/` | `RestingBall.tsx`, `ball-scene.ts` (three.js, loaded with `import()`), `ball.webp` |
| `ScoreHero`, `ChaseStrip` | `ScorePanel.tsx`, `CompactBar.tsx`, `ChaseBar.tsx` | Same inputs |
| `AtTheCrease` | Same name | |
| `OverChart`, `OverByOver` | `RunsEachOver.tsx` | Keeps `use-over-history.ts` |
| `Feed` | Same name | Gains key moments and end-of-over strips |
| `Comparison` | `Compare.tsx` | Same calculation, drawn as two totals |
| `Scorecard` | Same name | |
| `PredictPanel` | `PredictKeys.tsx`, `PredictCard.tsx`, `Results.tsx` | Undo lives in one hook, `use-prediction.ts` |
| `BoardPanel` | `Leaderboard.tsx` | Movement from the previous list |
| `ChatPanel`, `AskPanel`, `Composer` | Same names | Chat gains dividers |
| `SinceYouLeft`, `InningsReport`, `CopyScore`, `WicketAlerts` | Same names | Restyled |
| `LeadMatch`, `MatchRow`, `MatchesPage` | `pages/LandingPage.tsx`, `features/landing/*` | The story is its own file, loaded when idle |
| `Tabs`, `InningsChoice` | `Destinations.tsx`, `Segments.tsx` | Keeps the keyboard behaviour |
| `Skeleton`, `EmptyState`, `Banner`, `OfflineBanner`, `ErrorBoundary`, `ConnectionStatus`, `AiMark`, `Wordmark`, `Page` | Same names | |
| `Stadium.tsx` | Deleted | |
| `pages/*` | Same, plus `MePage.tsx`, `SettingsPage.tsx` | Admin, log in, `/me` and `/settings` loaded when opened |

### 21.3 How to build the ball

- **One module** with `mount(canvas)`, `draw(state)`, `dispose()`. The preview's `ball.src.js` is about 200 lines and can be ported as it is.
- **Stitches are one instanced mesh.** Each has its place along the seam, its side, its length and its growth as attributes. The vertex shader bends the flat strip around the ball with one number, the curvature; at zero curvature it is a straight line. That is the whole transition from ball to innings.
- **Leather** is a canvas texture: the dye colour, soft noise for uneven dye, and the stamp. A noise texture gives the grain. No image files, no model files.
- **Light:** one directional light from the upper left and a small generated environment. Neutral tone mapping, so the leather matches `#8D253D`.
- **The resting ball** uses a small second renderer of 640 px that draws only while it rolls and copies its picture to a plain canvas.
- **The still picture** `ball.webp` is rendered once from the same scene, so the change cannot be seen.
- `forceContextLoss()` on leaving the landing page, because browsers limit the number of 3D contexts.

### 21.4 Font

1. Take the variable font from Ek Type's repository. Keep the licence file with it.
2. Limit the axes to weight 400 to 700 and width 75 to 112 (`fonttools varLib.instancer`).
3. Keep Basic Latin, the rupee sign, dashes, curly quotes and the ellipsis; keep `tnum` and `kern` (`pyftsubset`).
4. Put the `woff2` in the app, `font-display: swap`, one `<link rel="preload">`.

### 21.5 Things to look out for

| Risk | Answer |
|---|---|
| Tests look for old names and texts | About a dozen component test files query labels such as "Board" and "Over by over". Update them in the same commit as the component. Tests of `lib` and `stores` must not change: if one fails, behaviour was broken |
| Content security policy | three.js needs no `eval` and no outside host. Check that shaders and textures from canvas work under the present policy in the first week, not the last |
| Old Android phones | The rule in 15.5: slow first frames keep the still picture |
| Saved snapshots from the old version | The shape of the data is the same. Bump the service worker's version so that old styles do not stay |
| `/` changes its meaning | The landing page must still work as the list of matches: "More matches" has every group the old page had |
| `role="slider"` with touch screen readers | Test early. If TalkBack handles it badly, previous and next and the table already cover it |
| The three-second undo | The most delicate new behaviour. Unit test every way out: timer, sixth ball, page hidden, destination left, second choice |

### 21.6 In this document, but not in the preview

So that nobody searches for them there: "As a table" for the chart and Compare, partnerships in the wickets list, reading Compare by sliding, "Ask again", highlights in the innings report, the last match's innings, the wicket alerts line at the foot of Live, the offline page, Match control, skeletons for each screen, and starting an installed app in the last match.

### 21.7 How the work is checked

- Unit tests for key moments, the undo hook, and the share of counts for each range.
- The existing component tests, updated.
- axe on every screen in both themes.
- Pictures of ten screens at 320, 390, 820, 1024, 1440 and 1920 in both themes, looked at by a person.
- One hour on the live demo on a real, inexpensive Android phone.

---

## 22. Phased implementation roadmap

Each phase ends with something that can be shown. Work happens on a branch, so the live site keeps its present design until phase 4 is accepted.

| Phase | Contents | Done when | Depends on |
|---|---|---|---|
| **0. Agree** | Palette chosen. The points in 22.1 decided | Written yes | |
| **1. Foundation** | Tokens, themes, font, icons, buttons, inputs, segments, keys, ball mark, cards, sheet, news line, settings store | A hidden page shows every part in both themes; axe finds nothing | 0 |
| **2. The present** | Score panel, compact bar, chase bar, this over, crease, runs each over, destinations, connection states, both layouts. The ball as a still picture | Live works on demo data at all widths | 1 |
| **3. The record** | Feed, key moments, since you left, innings report, Scorecard, Compare | Everything in table 4.4 that belongs to Live and Scorecard is there | 2 |
| **4. The fan** | Predict, leaderboard, chat, Ask, log in, `/me`, alerts, Match control, offline, not found, landing page without the story | Table 4.4 is complete. **The new design can replace the old one** | 3 |
| **5. The ball** | 3D resting ball, wicket and six, landing story, spoken updates | Every row of 15.3 seen at normal speed and with less movement; budgets of 16.4 met | 4 |
| **6. Proof** | Real phones, a real screen reader, five fans doing the nine journeys, fixes, new docs 03 and 16 | Section 23 is all yes | 5 |

**First to build if time is short:** phases 1 to 3. **First to drop:** the landing story, then the 3D resting ball. The still picture carries the identity without them.

### 22.1 Decisions

| # | Question | State |
|---|---|---|
| 1 | Palette | **Decided: Almond & Oxblood** |
| 2 | Board becomes Leaderboard inside Predict; old addresses go on working | **Decided** |
| 3 | Three seconds to undo a prediction; the server's rule does not change | **Decided** |
| 4 | A landing page at `/`, with the list of matches in it | **Decided** |
| 5 | three.js as a dependency, loaded on demand | **Decided** |
| 6 | Light or dark follows the device at first | Shown in the preview. Proposed |

---

## 23. UI/UX acceptance criteria

Each line can be answered with yes or no.

**Comprehension**
1. After two seconds with the Live screen, 4 of 5 people can say who is batting, the score, and what is needed.
2. Without help, 4 of 5 people open the over they are asked for within 10 seconds.
3. 4 of 5 people say correctly whether the chase is ahead or behind, from the progress bar alone.
4. After the landing page, 4 of 5 people can say what the app is for.

**Layout**
5. At 390 × 844 everything from the status to the bars of the chart is visible without scrolling; at 360 × 640 everything to the bowler.
6. No sideways scrolling of the page at 320, 360, 390, 430, 768, 1024, 1440 and 1920, nor at 400% zoom.
7. The score fits its panel for `10/0`, `99/9`, `100/0`, `199/9` and `200/10`, and the line below does not move between them.
8. No text crosses the ball at any width, during play, on a six and on a wicket.
9. From 1024 the score panel stays in place on all five destinations.

**Behaviour**
10. Every row of table 4.4 works.
11. Addresses with the old `tab` and `over` values open the right place.
12. Score, equation, progress, this over and chart change in the same frame.
13. With an old over open for one minute, the score panel goes on and the chart card stays.
14. A prediction can be undone for three seconds, and is stored in every case of 14.4 point 4.
15. After ten seconds without a network: status within 1 s, then "Caught up", no ball missing, no ball twice.
16. A reload without a network opens the saved match with its time.
17. A crash forced in Chat leaves the score and the other destinations working.

**Colour**
18. Every colour on screen is one of the tokens of section 7.2, or a mix written there.
19. Pages, cards and panels together cover at least 90% of Live; accent at most 10%.
20. No background is pure white or pure black.

**Realtime and movement**
21. Layout shift over ten minutes on Live is 0.05 or less.
22. Bowling six balls at once from Match control leaves the screen readable and ends in the right state.
23. With less movement nothing moves, and all information is still there.
24. No celebration is longer than 3 s, and none covers the score.
25. With 3D blocked, every screen is complete.

**Accessibility**
26. axe: no violations on any screen in light and dark.
27. Every function works with the keyboard alone, and focus is always visible.
28. With TalkBack or NVDA: score on opening, wicket, end of over and result are spoken, and the chart can be read over by over.
29. Every target is at least 44 × 44, segments 40, links in sentences excepted.
30. In simulated deuteranopia and in greyscale: wicket, boundary, chosen over and status can still be told apart.

**Performance**
31. The budgets in 16.4 are met on the production build.

**Honesty**
32. No betting words, no real team names, no invented shots or chances of winning. (The line about the fictional league was required here until 26 December.)
33. AI text always carries its mark, on screen and spoken.

---

## 24. Final design quality checklist

Use it on every screen before it is called finished.

**Look**
- [ ] The score, or the headline, is found first with half-closed eyes
- [ ] One filled button at most
- [ ] Only page, card and panel as surfaces, and only one kind of shadow
- [ ] Gold and orange-red appear only for boundaries and wickets
- [ ] Left edges line up; number columns line up at the right
- [ ] Spacing is on the 4 px steps, and groups are visible by distance alone
- [ ] Light and dark have both been looked at, not only switched on

**Words**
- [ ] Sentence case; no capitals or arrows as decoration
- [ ] The headline contains a fact
- [ ] Buttons say what happens
- [ ] An error says what to do
- [ ] A person who does not follow cricket could guess what it means

**Life**
- [ ] Watched for two whole overs without touching it: nothing jumped, nothing tired the eye
- [ ] A wicket, a six and a new innings have been seen here
- [ ] Loading, empty, error and offline have been seen here
- [ ] A shared link opens the same thing

**People**
- [ ] Used with one thumb, standing
- [ ] Used with the keyboard only
- [ ] Heard with a screen reader
- [ ] Looked at in greyscale, at 200% and at 320 px
- [ ] Used with less movement, and without 3D

**Last question**
- [ ] What can be taken away?

---

## Appendix A. Copy deck

### A.1 The situation

One function, `situation.ts`, goes on writing this for the score panel, the landing page, the tab title and the copied score. In the score panel, where the team's name stands right above, a shorter form is used.

| Situation | Sentence | In the score panel |
|---|---|---|
| Before the first ball | Waiting for the first ball. | same |
| First over | Mumbai are 8/0 after 4 balls. | 4 balls bowled |
| First innings | Mumbai added 9 and lost 1 wicket in the last over. | Last over: 9 runs, 1 wicket |
| Innings break | Delhi need 168 to win. | same |
| Chase | Mumbai need 73 from 52 balls. | Need 73 from 52 balls |
| A wicket, until the next ball | Out: V. Naik, 38 from 30 balls | same |
| Result | Delhi Dynamos won by 4 wickets. | same |

### A.2 Headlines of an over

Unchanged, from `story.ts`: "A wicket maiden." "A six, then a wicket." "Back-to-back fours." "Two sixes in the over." "Only three runs." "The target is reached." And the movement, now in words: "Mumbai went from 68/3 to 76/3. T. Srinu bowled."

### A.3 Errors

| Code | Where | Text |
|---|---|---|
| `EMAIL_TAKEN` | Create account | This email is already registered. Try logging in instead. |
| `INVALID_CREDENTIALS` | Log in | Incorrect email or password. |
| `RATE_LIMITED` | Log in, create account | Too many attempts. Wait a minute and try again. |
| `OVER_LOCKED` | Predict | Over 13 has already started. The next over opens in a moment. |
| `PREDICTION_EXISTS` | Predict | You already predicted over 13. |
| `MATCH_COMPLETED` | Predict | This match has finished. |
| `RATE_LIMITED` | Predict | Slow down. Try again in a minute. |
| `UNAUTHENTICATED` | Predict, Chat | Your session ended. Log in again to predict. (to chat.) |
| `MESSAGE_BLOCKED` | Chat | Your message was blocked by moderation. Edit it and try again. |
| `RATE_LIMITED` | Chat | You are sending messages too fast. |
| `RATE_LIMITED` | Ask | You are asking too fast. Log in for a higher limit, or wait a moment. |
| `OVER_NOT_FOUND` | Ask | That over is no longer kept. Ask about the whole match instead. |
| Any other | Ask | Ask is busy. Try again in a moment. |
| No network | Predict | Could not save your prediction. Check your connection and try again. |
| No network | Chat | Could not send your message. Check your connection and try again. |
| No network | Ask | Could not reach the server. Check your connection and try again. |
| Unknown match | Match | Match not found. It may have been removed, or the link is wrong. |
| Section crash | Any section | This section stopped working. The score and the other sections still work. |
| Page crash | Any page | This page stopped working. The match goes on, and nothing you saved is lost. |

### A.4 Suggestions in Ask

The ten questions of today stay, word for word. Buttons for the match: "Run rate?", "Top scorer?", "Best bowler?", "Last wicket?", "Extras?" For an over: "What happened?", "Who scored?", "Any wickets?", "Boundaries?", "Who bowled it?" Each button sends its full question, as in `AskPanel.tsx`. The refusal is always exactly: "I don't have that in this match's data."

### A.5 Limits shown to the fan

Chat 280 characters, 5 messages in 10 seconds. Ask 300 characters, 5 questions a minute, 10 with an account. Password 8 to 72 characters. Wicket alerts one hour. Saved predictions list: last ten.

## Appendix B. Ideas judged and left out

| Idea | Why not |
|---|---|
| Chance of winning | We cannot prove it from the balls, and it reads like odds |
| Wagon wheel, pitch map | There is no data on where a ball went. Drawing it would be inventing it |
| Player photos, crests, team colours | Fictional players and teams. Version 1 used team colours, and they made every match look like a different, mostly green product |
| Both innings drawn ball by ball on Live | Built in version 1. Beautiful and too much. It lives on as the landing story |
| Prediction shelves, a tab called Play | Built in version 1. The review found them hard to understand |
| Tilted cards and turning tiles everywhere | 3D is special only while it is rare |
| Sound on wickets | People watch in trains, offices and next to a television |
| Swipe between destinations | Fights with the chart |
| Medals on the leaderboard | The rank already says it |
| Streaks and badges | Pressure to come back daily is not what this product is for |

## Appendix C. Sources and limits

**Read for this work**

- Review analysis of Cricbuzz, ESPNcricinfo, Hotstar, FanCode and CREX: <https://unstar.app/blog/cricbuzz-espncricinfo-hotstar-fancode-crex-cricket-apps-ranked-2026>
- Cricbuzz redesign studies: <https://saurabhcrai.com/projects/cricbuzz-app-redesign>, <https://senguptamayukh.wordpress.com/2018/10/22/ux-ui-redesign-case-study-redesigning-a-live-cricket-scoreboard-on-cricbuzz>
- Visualizing Cricket: <http://lascarides.github.io/cricket>
- Apple Sports, two critiques: <https://lickability.com/blog/apple-sports/>, <https://dailydesignchallenge.com/breakdowns/apple-sports>
- The Hundred, typography: <https://monotype.com/resources/case-studies/the-hundred>
- Construction of the ball: <https://ntrs.nasa.gov/api/citations/20000112958/downloads/20000112958.pdf>
- Anek: <https://github.com/EkType/Anek>, <https://fonts.google.com/specimen/Anek>
- WCAG 2.2: <https://www.w3.org/TR/WCAG22/>, <https://w3.org/WAI/standards-guidelines/wcag/new-in-22>
- The project's own documents: 01, 03, 06, 12, 13, 16 and audit 12, and the live site at 375 and 1440 px

**Limits**

- Cricbuzz itself could not be opened with the tools available. What is said about it comes from published studies and reviews, not from a direct look.
- Contrast was calculated with the WCAG formula. Colour separation was simulated for deuteranopia only; protanopia and tritanopia are to be simulated in phase 1.
- The preview was measured in Chrome on one laptop, in window sizes from 320 to 1920. Safari, Firefox and real phones are still to come.
- Only one person outside the design work has judged it so far: you. The first real test with fans is acceptance criterion 1.

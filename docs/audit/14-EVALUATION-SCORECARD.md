# 14 · Evaluation scorecard

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are now fixed in the working copy and tested locally. **They are not deployed, so the live link still behaves as described below.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

**These are my own strict estimates**, based on the rubric in your plan. The graders may weigh things differently. A feature I could not verify on the live link does not get full marks.

## Before any marks: the entry conditions

| Condition | State |
|---|---|
| The repository is public | **Not met** (KB-01). If graders cannot open it, engineering marks may be zero |
| Test logins are in the README | **Not met** (KB-03). Without them, predictions, chat and admin may not be graded |
| Commits across the 5 days | **At risk** (KB-02) |

The table below assumes the first two are fixed. If they are not, the score is much lower.

## Scores

| Category | Max | Now | After P0 | After P0 and P1 |
|---|---|---|---|---|
| Auth and roles | 10 | 8.5 | 9 | 9.5 |
| Live feed and data model | 12 | 10.5 | 11 | 11.5 |
| Realtime | 20 | 15 | 18.5 | 19 |
| Predictions and leaderboard | 15 | 11.5 | 14 | 14.5 |
| Chat | 10 | 5.5 | 8.5 | 9 |
| AI | 18 | 6 | 14 | 16 |
| Engineering | 15 | 10 | 12 | 13 |
| **Core total** | **100** | **67** | **87** | **92.5** |
| Bonus | 30 | 5 | 10 | 20 to 30 |
| **Total** | **130** | **72** | **97** | **112 to 122** |

"After P0" and later need an AI key, which only you can add.

## Why, category by category

### Auth: 8.5 of 10

- **Earned.** Signup, login, roles on the server, all attacks refused.
- **Lost.** Not checked with a login on the live link. A test that uses a common password would fail at the first step (KB-19).
- **To gain.** Run the live check with passwords. Decide on KB-19.

### Live feed: 10.5 of 12

- **Earned.** 617 balls with no gaps on the live link. Correct totals, extras and innings changes.
- **Lost.** `final-2026` is labelled live but frozen (KB-20). Small wording errors.
- **To gain.** Correct the status and resume admin matches.

### Realtime: 15 of 20

- **Earned.** 50 clients, max 506 ms, perfect replay, all on the live link.
- **Lost.** Late balls when 50 join together (KB-08), a process that a database disconnect can kill (KB-07), no Redis across instances (KB-12).
- **To gain.** Three small fixes and the Redis hub.

### Predictions: 11.5 of 15

- **Earned.** Locking, no duplicates, correct points, all proven locally.
- **Lost.** A burst stops the feed (KB-09). Logged-in flow not verified on the live link. The board mixes all past matches (KB-29).
- **To gain.** One database function and a live check.

### Chat: 5.5 of 10

- **Earned.** Realtime, history, exact limit, blocked text never kept.
- **Lost.** "AI moderation" has no AI, harmless cheering is blocked, plain insults pass (KB-05, KB-10).
- **To gain.** Fix the word list, add a key, measure on a labelled set.

### AI: 6 of 18

- **Earned.** A sound design, refusals that work, a line for every ball, honest labels (`source: "template"`).
- **Lost.** No AI on the live link. Ask gives false answers about unknown players. Invented details in the lines.
- **To gain.** This is the largest single gain available: about 10 marks.

### Engineering: 10 of 15

- **Earned.** 1,105 passing tests, clean types, CI, strong and honest documents, a good interface.
- **Lost.** CI is about to fail (KB-04), no browser test, no metrics, two days of commits.
- **To gain.** Fix the test, add one end-to-end test, commit steadily until the deadline.

### Bonus: 5 of 30

- The plan lists three bonus features. I assume 10 marks each, which the plan does not state.
- The offline scorecard works by code and by your own test. I give half until it is seen working on a real phone.
- **Voice Ask** is the cheapest next one: it runs in the browser and needs no server work. Support differs between browsers, so Chrome on Android should be the target.
- **Wicket push** needs keys, a table for subscriptions and a service worker change. On iPhone it works only after installing the app.

## Marks per hour of work

| Rank | Work | Marks | Effort |
|---|---|---|---|
| 1 | Public repository, demo passwords | Protects everything | Minutes, by you |
| 2 | Fix the date test | Unblocks everything | Minutes |
| 3 | AI key and limits | About 6 | Minutes, by you |
| 4 | Ask and word-list fixes | About 5 | Small |
| 5 | Join speed, crash, prediction lock | About 6 | Small to medium |
| 6 | Voice Ask | Up to 10 | Small |
| 7 | Redis and a second instance | 1 to 2, and a strong walkthrough story | Medium |
| 8 | Wicket push | Up to 10 | Medium |

## What I would not promise

- The AI score depends on how a real model behaves, and that is untested.
- 100 of 100 is unlikely. Graders compare projects, and some judgement is always involved.
- Half of the final result is the walkthrough. [16](16-INTERVIEW-PREPARATION.md) is worth as much of your time as the code.

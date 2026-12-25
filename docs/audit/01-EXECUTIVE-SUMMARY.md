# 01 · Executive summary

Audit date: 25 December 2026. Submission deadline: Sunday 27 December, 11:59 PM IST.
Code audited: `main`. The live API runs commit `f2331b3`, and no file under `api/` has changed since that commit, so findings about the API code also apply to the live link.
Nothing in the application source was changed during this audit.

> **Update, 25 December, after your approval.** KB-04 and KB-06 to KB-10 are fixed, each with a test that failed first, and live since 07:28 UTC (commit `e6b244e`). Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). KB-01, KB-03 and the AI key (KB-05) are still with you. The rest of this page describes the state before the fixes.
>
> **Second update, same day.** KB-13, KB-14, KB-16 and KB-17 are fixed too, and live since 09:08 UTC (commit `8694a87`). KB-14 was worse than these reports first said: 100 fans who all predict stopped the balls for 19.5 s. Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p1-fixes).
>
> **Third update, same day.** KB-18 and KB-20 are fixed and live since 10:27 UTC (commit `c426259`). For KB-19 you decided to keep the check on common passwords, and the README explains it. Results are in [11](11-PERFORMANCE-TESTING.md#after-the-signup-and-restart-fixes).
>
> **Correction, same day.** I had taken the hosting facts from `render.yaml`. The live service does not follow that file: it runs in **Oregon**, on the **free** plan, and deploys on every commit without waiting for CI. That is a new P0 finding, [KB-45](15-IMPLEMENTATION-ROADMAP.md#kb-45--the-live-service-does-not-follow-renderyaml). The statements about it in these reports are corrected. Since then you have set Render to wait for CI.

## The short answer

**The core is genuinely well built, but it is not ready to submit today.**

The hard part of this problem is delivering every ball exactly once, in order, with replay after a reconnect. That part works, and it was measured on the live link. What will cost marks is around it: the AI is not switched on in production, "Ask the match" can state something false, chat moderation gets simple cases wrong in both directions, a short database hiccup kills the server, and a crowd arriving or predicting at the same moment slows the feed. Several submission rules are also not met yet, such as a public repository.

| | Now | After P0 and P1 |
|---|---|---|
| Core score (out of 100) | **about 67** | about 92 |
| Bonus (out of 30) | about 5 | 20 to 30, if the two missing bonus features are built |
| Total (out of 130) | **about 72** | about 112 to 122 |

These are my estimates, not official marks. The reasoning is in [14-EVALUATION-SCORECARD.md](14-EVALUATION-SCORECARD.md).

## How to read the evidence

Every claim in these reports carries one of these labels.

| Label | Meaning |
|---|---|
| **LIVE** | I measured it on the deployed link, without logging in |
| **LOCAL** | I reproduced it on this laptop with the built API and a throwaway PostgreSQL 16 database |
| **CODE** | I read it in the source; I did not run it |
| **ESTIMATE** | A calculation or a judgement, not a measurement |

**What was not tested:** anything that needs a login on the live link (predictions, chat, admin). Entering passwords on a production site is not something I do. Those flows were tested locally instead. You can check them on the link with the command in [11-PERFORMANCE-TESTING.md](11-PERFORMANCE-TESTING.md#what-you-still-need-to-run). No real AI model was tested either, because no key is configured anywhere.

## Critical findings (P0)

Fix these before submitting. Full detail for each is in [15-IMPLEMENTATION-ROADMAP.md](15-IMPLEMENTATION-ROADMAP.md).

| ID | Finding | Evidence |
|---|---|---|
| KB-01 | The GitHub repository is **private**. The checklist asks for a public one. | Checked on GitHub |
| KB-02 | All 116 commits are on 21 and 22 December, none on 23 to 25. The checklist asks for commits across the 5 days. | Git history |
| KB-03 | The README does not give the test login passwords; it still has a placeholder. | [README.md:95](../../README.md#L95) |
| KB-04 | One web test only passes on 22 December 2026. **The next push will fail CI.** Correction: I wrote that this would stop every deploy. It would not have, because the live service does not wait for CI (KB-45). | LOCAL, proven by shifting the clock |
| KB-05 | **No AI model is running in production.** All 617 stored balls have `commentary_source: "template"`. | LIVE |
| KB-06 | "Ask the match" answers questions about people who are not in the match. "How many runs did Virat Kohli score?" returned "Delhi Dynamos are 149/5 after 14.3 overs." with `refused: false`. | LIVE |
| KB-07 | If PostgreSQL drops an idle connection, the **whole API process exits**, and every fan is disconnected. | LOCAL, twice |
| KB-08 | When 50 fans connect at the same instant, catching up takes 5.0 s at the median and 5.9 s at worst. Balls bowled in that window arrive 3.5 to 5.6 s late, which breaks the 1-second rule. | LIVE |
| KB-09 | When 50 fans submit a prediction together, **no ball is bowled for 14.9 s**. The rule is one ball at least every 3 s. | LOCAL, with the live database distance simulated |
| KB-10 | Chat moderation blocks "SIX !!!" and allows "you are an idiot", "I hate muslims" and Hindi abuse in Devanagari. | LOCAL |

## What is strong

These are worth showing in the walkthrough.

- **Gap-free ball numbers.** One database function stores the ball, its number, the simulator state and the scoring in a single transaction. The live link had 617 balls with 0 gaps.
- **Correct replay.** The server subscribes the fan first, replays second, and removes duplicates by number. In 50 forced reconnects on the live link: 0 missed, 0 duplicated.
- **Steady-state speed.** 50 clients on the live link: p50 237 ms, p95 287 ms, max 506 ms.
- **One simulator even with several servers.** A database lease means only one process bowls. Two local instances produced no duplicate balls, and the second took over 7.4 s after the first was killed.
- **Predictions are safe.** 20 identical requests at once gave 1 success and 19 refusals. 188 scored predictions were recomputed independently, with 0 errors.
- **Security basics are right.** A fan gets 403 on the admin endpoint. A forged token and an `alg: none` token get 401.
- **Quality.** 722 of 722 API tests pass, types and lint are clean, and there are 0 known dependency vulnerabilities.

## The pattern behind the problems

Three root causes explain most of the technical findings.

1. **The API is in Oregon and the database is in Frankfurt.** Each query costs about 170 ms. The project's own plan ([docs/04-tech-stack.md:136](../04-tech-stack.md)) put both in Singapore. With 4 connections, the API can run only about 23 queries per second (ESTIMATE). KB-08, KB-09 and KB-14 all come from this.
2. **Every join reads the database**, although all fans need the same recent balls. Keeping those balls in memory removes the work completely.
3. **The fallback path is what production runs.** The templates, word list and fact matcher were written as a safety net for the AI. With no AI key, the safety net is the product.

## What to do, in order

1. Fix KB-04 first, so that CI is green again.
2. Fix KB-06, KB-07, KB-08, KB-09 and KB-10. They are small changes in a few files.
3. You add an AI key on Render (KB-05). Only you can do this.
4. You publish the repository and the demo passwords (KB-01, KB-03).
5. Then P1: move the database next to the API, add Redis for two instances, and build the bonus features if there is time.

## The reports

| File | Contents |
|---|---|
| [02](02-REQUIREMENT-AUDIT.md) | Every requirement, one by one |
| [03](03-CODEBASE-AUDIT.md) | Code structure and quality |
| [04](04-CURRENT-SYSTEM-DESIGN.md) | Architecture today, and the inventory of every concept used |
| [05](05-SCALABILITY-ANALYSIS.md) | 50 to 1,000,000 fans, and what breaks first |
| [06](06-REDIS-AND-CACHING.md) | Where Redis helps and where it does not |
| [07](07-REALTIME-ARCHITECTURE.md) | WebSocket delivery and replay |
| [08](08-DATABASE-ANALYSIS.md) | Schema, queries, locking |
| [09](09-AI-ARCHITECTURE.md) | Commentary, Ask, moderation |
| [10](10-SECURITY-AUDIT.md) | Security |
| [11](11-PERFORMANCE-TESTING.md) | All measurements, and the tests that ran |
| [12](12-UI-UX-AUDIT.md) | Interface and accessibility |
| [13](13-ARCHITECTURE-DIAGRAMS.md) | Fifteen diagrams |
| [14](14-EVALUATION-SCORECARD.md) | Marks, now and possible |
| [15](15-IMPLEMENTATION-ROADMAP.md) | The fix plan, P0 to P4 |
| [16](16-INTERVIEW-PREPARATION.md) | Walkthrough answers |

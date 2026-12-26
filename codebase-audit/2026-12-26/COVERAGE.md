# Coverage

Commit `71ff67d`. 386 files under version control, all listed here.

| Depth | Files |
|---|---|
| Line by line | 198 |
| Read | 15 |
| Searched | 140 |
| Excluded | 33 |
| **All** | **386** |

- **Line by line:** read completely and checked.
- **Read:** read completely, for understanding.
- **Searched:** only searched, run, or read in parts. The note says which.
- **Excluded:** not examined.

Two files outside version control were touched: the names of the settings in `api/.env` and `web/.env`, and the host in `DATABASE_URL`. No value of a secret was printed or copied. The audit prompt itself (`docs/MASTER-CODEBASE-AUDIT-PROMPT.md`) is not yet under version control and is not part of the count.

## Phases

| Phase | State |
|---|---|
| 0 Prepare | Done |
| 1 Understand | Done |
| 2 Map | Done |
| 3 Measure | Done, except web coverage |
| 4 Trace journeys | Done |
| 5 File by file | Done for all application code |
| 6 Areas | Done |
| 7 Bad conditions | Done locally. Disk, memory and long runs not tested |
| 8 Tests | Done |
| 9 Challenge findings | Done. High findings checked twice |
| 10 Report | Done |

## .github (1)

| File | Depth | Note |
|---|---|---|
| `.github/workflows/ci.yml` | Line by line |  |

## api (7)

| File | Depth | Note |
|---|---|---|
| `api/.env.example` | Line by line |  |
| `api/eslint.config.js` | Line by line |  |
| `api/package-lock.json` | Searched | npm audit, licences, install scripts |
| `api/package.json` | Line by line |  |
| `api/tsconfig.build.json` | Line by line |  |
| `api/tsconfig.json` | Line by line |  |
| `api/vitest.config.ts` | Line by line |  |

## api/migrations (9)

| File | Depth | Note |
|---|---|---|
| `api/migrations/001_users.sql` | Line by line |  |
| `api/migrations/002_matches_balls.sql` | Line by line |  |
| `api/migrations/003_predictions.sql` | Line by line |  |
| `api/migrations/004_chat.sql` | Line by line |  |
| `api/migrations/005_record_ball.sql` | Line by line |  |
| `api/migrations/006_place_prediction.sql` | Line by line |  |
| `api/migrations/007_sim_running.sql` | Line by line |  |
| `api/migrations/008_push_subscriptions.sql` | Line by line |  |
| `api/migrations/009_row_level_security.sql` | Line by line |  |

## api/scripts (2)

| File | Depth | Note |
|---|---|---|
| `api/scripts/live-check.ts` | Line by line |  |
| `api/scripts/ws-load-test.ts` | Line by line |  |

## api/src (64)

| File | Depth | Note |
|---|---|---|
| `api/src/app.ts` | Line by line |  |
| `api/src/config/env.ts` | Line by line |  |
| `api/src/db/migrate.ts` | Line by line |  |
| `api/src/db/pool.ts` | Line by line |  |
| `api/src/db/seed.ts` | Line by line |  |
| `api/src/lib/errors.ts` | Line by line |  |
| `api/src/lib/logger.ts` | Line by line |  |
| `api/src/lib/validate.ts` | Line by line |  |
| `api/src/modules/admin/simulate.routes.ts` | Line by line |  |
| `api/src/modules/ai/answer-from-facts.ts` | Line by line |  |
| `api/src/modules/ai/ask.routes.ts` | Line by line |  |
| `api/src/modules/ai/ask.service.ts` | Line by line |  |
| `api/src/modules/ai/budget.ts` | Line by line |  |
| `api/src/modules/ai/commentary.ts` | Line by line |  |
| `api/src/modules/ai/facts.repo.ts` | Line by line |  |
| `api/src/modules/ai/facts.ts` | Line by line |  |
| `api/src/modules/ai/llm-client.ts` | Line by line |  |
| `api/src/modules/ai/number-guard.ts` | Line by line |  |
| `api/src/modules/ai/over-facts.ts` | Line by line |  |
| `api/src/modules/ai/question-words.ts` | Line by line |  |
| `api/src/modules/ai/summary.routes.ts` | Line by line |  |
| `api/src/modules/ai/summary.service.ts` | Line by line |  |
| `api/src/modules/ai/summary.ts` | Line by line |  |
| `api/src/modules/ai/templates.ts` | Line by line |  |
| `api/src/modules/auth/auth.middleware.ts` | Line by line |  |
| `api/src/modules/auth/auth.routes.ts` | Line by line |  |
| `api/src/modules/auth/auth.schemas.ts` | Line by line |  |
| `api/src/modules/auth/auth.service.ts` | Line by line |  |
| `api/src/modules/auth/common-passwords.ts` | Line by line |  |
| `api/src/modules/auth/token.ts` | Line by line |  |
| `api/src/modules/auth/users.repo.ts` | Line by line |  |
| `api/src/modules/chat/chat.repo.ts` | Line by line |  |
| `api/src/modules/chat/chat.routes.ts` | Line by line |  |
| `api/src/modules/chat/chat.service.ts` | Line by line |  |
| `api/src/modules/chat/moderation.ts` | Line by line |  |
| `api/src/modules/chat/rate-limiter.ts` | Line by line |  |
| `api/src/modules/chat/wordlist.ts` | Line by line |  |
| `api/src/modules/maintenance/retention.ts` | Line by line |  |
| `api/src/modules/matches/balls.repo.ts` | Line by line |  |
| `api/src/modules/matches/balls.service.ts` | Line by line |  |
| `api/src/modules/matches/matches.repo.ts` | Line by line |  |
| `api/src/modules/matches/matches.routes.ts` | Line by line |  |
| `api/src/modules/matches/params.ts` | Line by line |  |
| `api/src/modules/matches/scoreboard.ts` | Line by line |  |
| `api/src/modules/matches/serializers.ts` | Line by line |  |
| `api/src/modules/predictions/buckets.ts` | Line by line |  |
| `api/src/modules/predictions/predictions.repo.ts` | Line by line |  |
| `api/src/modules/predictions/predictions.routes.ts` | Line by line |  |
| `api/src/modules/predictions/predictions.service.ts` | Line by line |  |
| `api/src/modules/push/push.repo.ts` | Line by line |  |
| `api/src/modules/push/push.routes.ts` | Line by line |  |
| `api/src/modules/push/push.service.ts` | Line by line |  |
| `api/src/modules/realtime/hub.ts` | Line by line |  |
| `api/src/modules/realtime/recent-balls.ts` | Line by line |  |
| `api/src/modules/realtime/replay.ts` | Line by line |  |
| `api/src/modules/realtime/ws-server.ts` | Line by line |  |
| `api/src/modules/simulator/engine.ts` | Line by line |  |
| `api/src/modules/simulator/manager.ts` | Line by line |  |
| `api/src/modules/simulator/rng.ts` | Line by line |  |
| `api/src/modules/simulator/runner.ts` | Line by line |  |
| `api/src/modules/simulator/squads.ts` | Line by line |  |
| `api/src/modules/status/status.routes.ts` | Line by line |  |
| `api/src/server.ts` | Line by line |  |
| `api/src/types/express.d.ts` | Line by line |  |

## api/test (55)

| File | Depth | Note |
|---|---|---|
| `api/test/contract/ask-rate-limit.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/ask.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/auth-rate-limit.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/auth.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/chat.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/health.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/matches.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/predictions-rate-limit.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/predictions.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/push.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/simulate-rate-limit.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/status.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/contract/summary.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/global-setup.ts` | Read | test support |
| `api/test/helpers/facts-fixture.ts` | Read | test support |
| `api/test/helpers/matches.ts` | Read | test support |
| `api/test/helpers/users.ts` | Read | test support |
| `api/test/helpers/ws.ts` | Read | test support |
| `api/test/integration/chat-ws.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/commentary.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/db-disconnect.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/db-timeout.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/live-check.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/load-test.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/predictions.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/push.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/seed-matches.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/signup-burst.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/simulator.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/single-driver.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/summary.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/table-access.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/integration/ws.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/ask-golden.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/ask-misplaced.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/ask.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/auth-schemas.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/buckets.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/budget.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/engine.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/facts.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/llm-client.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/moderation.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/number-guard.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/over-facts.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/rate-limiter.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/rbac.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/recent-balls.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/replay.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/scoreboard.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/summary.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/templates.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/token.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/wordlist.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `api/test/unit/ws-helpers.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |

## docker (1)

| File | Depth | Note |
|---|---|---|
| `docker/initdb/01-test-db.sql` | Line by line |  |

## docs (68)

| File | Depth | Note |
|---|---|---|
| `docs/00-requirements-analysis.md` | Searched | read in large parts |
| `docs/01-prd.md` | Read |  |
| `docs/02-system-architecture.md` | Searched | searched for rules, commands and contradictions |
| `docs/03-ui-ux-design.md` | Searched | searched for rules, commands and contradictions |
| `docs/04-tech-stack.md` | Searched | searched for rules, commands and contradictions |
| `docs/05-database-design.md` | Read |  |
| `docs/06-api-design.md` | Searched | read in large parts |
| `docs/07-security-privacy.md` | Searched | read in large parts |
| `docs/08-project-structure-coding-standards.md` | Searched | searched for rules, commands and contradictions |
| `docs/09-testing-qa.md` | Searched | read in large parts |
| `docs/10-roadmap-execution-plan.md` | Searched | searched for rules, commands and contradictions |
| `docs/11-hackathon-strategy.md` | Searched | searched for rules, commands and contradictions |
| `docs/12-ai-design-guardrails.md` | Searched | searched for rules, commands and contradictions |
| `docs/13-cricket-domain-simulator.md` | Read |  |
| `docs/14-deployment-operations.md` | Searched | read in large parts |
| `docs/15-deploy-guide.md` | Searched | read in large parts |
| `docs/16-ui-build-spec.md` | Searched | searched for rules, commands and contradictions |
| `docs/KRIKBUZZ-COLOR-PALETTES.md` | Searched | searched for rules, commands and contradictions |
| `docs/KRIKBUZZ-UI-UX-DESIGN-SPECIFICATION.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/01-EXECUTIVE-SUMMARY.md` | Searched | read in large parts |
| `docs/audit/02-REQUIREMENT-AUDIT.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/03-CODEBASE-AUDIT.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/04-CURRENT-SYSTEM-DESIGN.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/05-SCALABILITY-ANALYSIS.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/06-REDIS-AND-CACHING.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/07-REALTIME-ARCHITECTURE.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/08-DATABASE-ANALYSIS.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/09-AI-ARCHITECTURE.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/10-SECURITY-AUDIT.md` | Searched | read in large parts |
| `docs/audit/11-PERFORMANCE-TESTING.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/12-UI-UX-AUDIT.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/13-ARCHITECTURE-DIAGRAMS.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/14-EVALUATION-SCORECARD.md` | Searched | searched for rules, commands and contradictions |
| `docs/audit/15-IMPLEMENTATION-ROADMAP.md` | Searched | read in large parts |
| `docs/audit/16-INTERVIEW-PREPARATION.md` | Searched | searched for rules, commands and contradictions |
| `docs/reports/load-2026-12-22-live.md` | Searched | searched for rules, commands and contradictions |
| `docs/reports/load-2026-12-22-local.md` | Searched | searched for rules, commands and contradictions |
| `docs/reports/load-2026-12-22-slow-db.md` | Searched | searched for rules, commands and contradictions |
| `docs/reports/load-live.md` | Searched | searched for rules, commands and contradictions |
| `docs/reports/load-live_v1.md` | Searched | searched for rules, commands and contradictions |
| `docs/reports/load-live_v2.md` | Searched | searched for rules, commands and contradictions |
| `docs/superpowers/plans/2026-12-25-ui-redesign.md` | Searched | searched for rules, commands and contradictions |
| `docs/superpowers/plans/2026-12-25-ui-redesign/01-colours-and-lettering.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/02-words-from-the-balls.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/03-shared-parts.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/04-predict.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/05-chat-and-ask.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/06-match-page.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/07-other-pages.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/08-clear-out.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/09-the-ball.patch` | Excluded | old patch, already part of the history |
| `docs/superpowers/plans/2026-12-25-ui-redesign/10-landing-story.patch` | Excluded | old patch, already part of the history |
| `docs/ui-prototype/anek-latin-LICENSE.txt` | Excluded | clickable preview, not shipped |
| `docs/ui-prototype/anek-latin.woff2` | Excluded | image or font |
| `docs/ui-prototype/app.js` | Excluded | clickable preview, not shipped |
| `docs/ui-prototype/ball.js` | Excluded | clickable preview, not shipped |
| `docs/ui-prototype/ball.src.js` | Excluded | clickable preview, not shipped |
| `docs/ui-prototype/index.html` | Excluded | clickable preview, not shipped |
| `docs/ui-prototype/match.js` | Excluded | clickable preview, not shipped |
| `docs/ui-prototype/palettes.js` | Excluded | clickable preview, not shipped |
| `docs/ui-prototype/style.css` | Excluded | clickable preview, not shipped |
| `docs/ui-spec-assets/01-landing.png` | Excluded | image or font |
| `docs/ui-spec-assets/02-landing-story.png` | Excluded | image or font |
| `docs/ui-spec-assets/03-phone-match.png` | Excluded | image or font |
| `docs/ui-spec-assets/04-phone-play-talk.png` | Excluded | image or font |
| `docs/ui-spec-assets/05-desktop.png` | Excluded | image or font |
| `docs/ui-spec-assets/06-palettes.png` | Excluded | image or font |
| `docs/ui-spec-assets/07-phone-landing-account.png` | Excluded | image or font |

## root (6)

| File | Depth | Note |
|---|---|---|
| `.gitattributes` | Line by line |  |
| `.gitignore` | Line by line |  |
| `ARCHITECTURE.md` | Read |  |
| `README.md` | Read |  |
| `docker-compose.yml` | Line by line |  |
| `render.yaml` | Line by line |  |

## web (18)

| File | Depth | Note |
|---|---|---|
| `web/.env.example` | Line by line |  |
| `web/eslint.config.js` | Line by line |  |
| `web/index.html` | Line by line |  |
| `web/package-lock.json` | Searched | npm audit, licences, install scripts |
| `web/package.json` | Line by line |  |
| `web/public/apple-touch-icon.png` | Excluded | image or font |
| `web/public/ball.webp` | Excluded | image or font |
| `web/public/favicon.ico` | Excluded | image or font |
| `web/public/icon-192.png` | Excluded | image or font |
| `web/public/icon-512.png` | Excluded | image or font |
| `web/public/icon-maskable-512.png` | Excluded | image or font |
| `web/public/logo.svg` | Excluded | image or font |
| `web/public/manifest.webmanifest` | Line by line |  |
| `web/public/theme.js` | Line by line |  |
| `web/sw/sw.js` | Line by line |  |
| `web/tsconfig.json` | Line by line |  |
| `web/vercel.json` | Line by line |  |
| `web/vite.config.ts` | Line by line |  |

## web/src (105)

| File | Depth | Note |
|---|---|---|
| `web/src/App.tsx` | Line by line |  |
| `web/src/components/AccountMenu.tsx` | Line by line |  |
| `web/src/components/AiMark.tsx` | Line by line |  |
| `web/src/components/BallMark.tsx` | Line by line |  |
| `web/src/components/Banner.tsx` | Line by line |  |
| `web/src/components/Composer.tsx` | Line by line |  |
| `web/src/components/ConnectionStatus.tsx` | Line by line |  |
| `web/src/components/Destinations.tsx` | Line by line |  |
| `web/src/components/EmptyState.tsx` | Line by line |  |
| `web/src/components/ErrorBoundary.tsx` | Line by line |  |
| `web/src/components/Icon.tsx` | Line by line |  |
| `web/src/components/OfflineBanner.tsx` | Line by line |  |
| `web/src/components/Page.tsx` | Line by line |  |
| `web/src/components/Segments.tsx` | Line by line |  |
| `web/src/components/Sheet.tsx` | Line by line |  |
| `web/src/components/Skeleton.tsx` | Line by line |  |
| `web/src/components/ThemeToggle.tsx` | Line by line |  |
| `web/src/components/TopBar.tsx` | Line by line |  |
| `web/src/components/Wordmark.tsx` | Line by line |  |
| `web/src/features/ask/AskPanel.tsx` | Line by line |  |
| `web/src/features/ball/RestingBall.tsx` | Line by line |  |
| `web/src/features/ball/ball-scene.js` | Read | drawing code, for understanding only |
| `web/src/features/ball/ball-worker.js` | Line by line |  |
| `web/src/features/ball/load.ts` | Line by line |  |
| `web/src/features/ball/seam.ts` | Line by line |  |
| `web/src/features/board/Leaderboard.tsx` | Line by line |  |
| `web/src/features/chat/ChatPanel.tsx` | Line by line |  |
| `web/src/features/landing/Hero.tsx` | Line by line |  |
| `web/src/features/landing/LiveCard.tsx` | Line by line |  |
| `web/src/features/landing/Sections.tsx` | Line by line |  |
| `web/src/features/landing/star.ts` | Line by line |  |
| `web/src/features/landing/story-stage.ts` | Line by line |  |
| `web/src/features/landing/use-innings.ts` | Line by line |  |
| `web/src/features/live/CompactBar.tsx` | Line by line |  |
| `web/src/features/live/Crease.tsx` | Line by line |  |
| `web/src/features/live/Feed.tsx` | Line by line |  |
| `web/src/features/live/InningsReport.tsx` | Line by line |  |
| `web/src/features/live/LiveSection.tsx` | Line by line |  |
| `web/src/features/live/LiveView.tsx` | Line by line |  |
| `web/src/features/live/OfflineScorecard.tsx` | Line by line |  |
| `web/src/features/live/OverChart.tsx` | Line by line |  |
| `web/src/features/live/RunsEachOver.tsx` | Line by line |  |
| `web/src/features/live/ScorePanel.tsx` | Line by line |  |
| `web/src/features/live/ShareScore.tsx` | Line by line |  |
| `web/src/features/live/SinceYouLeft.tsx` | Line by line |  |
| `web/src/features/live/WicketAlerts.tsx` | Line by line |  |
| `web/src/features/live/use-current.ts` | Line by line |  |
| `web/src/features/live/use-live-feed.ts` | Line by line |  |
| `web/src/features/live/use-over-history.ts` | Line by line |  |
| `web/src/features/live/use-panel-turn.ts` | Line by line |  |
| `web/src/features/live/use-paused.ts` | Line by line |  |
| `web/src/features/live/use-snapshot-saver.ts` | Line by line |  |
| `web/src/features/matches/MatchList.tsx` | Line by line |  |
| `web/src/features/matches/MatchesSheet.tsx` | Line by line |  |
| `web/src/features/predict/PredictCard.tsx` | Line by line |  |
| `web/src/features/predict/PredictKeys.tsx` | Line by line |  |
| `web/src/features/predict/PredictPanel.tsx` | Line by line |  |
| `web/src/features/predict/Results.tsx` | Line by line |  |
| `web/src/features/predict/use-prediction.ts` | Line by line |  |
| `web/src/features/predict/use-scored-notices.ts` | Line by line |  |
| `web/src/features/scorecard/Compare.tsx` | Line by line |  |
| `web/src/features/scorecard/Scorecard.tsx` | Line by line |  |
| `web/src/lib/api.ts` | Line by line |  |
| `web/src/lib/ball.ts` | Line by line |  |
| `web/src/lib/buckets.ts` | Line by line |  |
| `web/src/lib/chase.ts` | Line by line |  |
| `web/src/lib/chat-lines.ts` | Line by line |  |
| `web/src/lib/format.ts` | Line by line |  |
| `web/src/lib/innings.ts` | Line by line |  |
| `web/src/lib/live-client.ts` | Line by line |  |
| `web/src/lib/moments.ts` | Line by line |  |
| `web/src/lib/offline-snapshot.ts` | Line by line |  |
| `web/src/lib/over-ref.ts` | Line by line |  |
| `web/src/lib/predict.ts` | Line by line |  |
| `web/src/lib/queries.ts` | Line by line |  |
| `web/src/lib/redirect.ts` | Line by line |  |
| `web/src/lib/register-sw.ts` | Line by line |  |
| `web/src/lib/situation.ts` | Line by line |  |
| `web/src/lib/spoken.ts` | Line by line |  |
| `web/src/lib/standing.ts` | Line by line |  |
| `web/src/lib/story.ts` | Line by line |  |
| `web/src/lib/use-cooldown.ts` | Line by line |  |
| `web/src/lib/use-media.ts` | Line by line |  |
| `web/src/lib/use-online.ts` | Line by line |  |
| `web/src/lib/use-speech.ts` | Line by line |  |
| `web/src/lib/use-title.ts` | Line by line |  |
| `web/src/lib/words.ts` | Line by line |  |
| `web/src/main.tsx` | Line by line |  |
| `web/src/pages/AdminPage.tsx` | Line by line |  |
| `web/src/pages/AuthPage.tsx` | Line by line |  |
| `web/src/pages/LandingPage.tsx` | Line by line |  |
| `web/src/pages/MatchCentrePage.tsx` | Line by line |  |
| `web/src/pages/MePage.tsx` | Line by line |  |
| `web/src/pages/NotFoundPage.tsx` | Line by line |  |
| `web/src/pages/SettingsPage.tsx` | Line by line |  |
| `web/src/stores/ask.ts` | Line by line |  |
| `web/src/stores/auth.ts` | Line by line |  |
| `web/src/stores/chat.ts` | Line by line |  |
| `web/src/stores/live-match.ts` | Line by line |  |
| `web/src/stores/settings.ts` | Line by line |  |
| `web/src/styles/components.css` | Read | sizes and colours not checked one by one |
| `web/src/styles/index.css` | Read | sizes and colours not checked one by one |
| `web/src/styles/landing.css` | Read | sizes and colours not checked one by one |
| `web/src/types/api.ts` | Line by line |  |
| `web/src/vite-env.d.ts` | Line by line |  |

## web/test (50)

| File | Depth | Note |
|---|---|---|
| `web/test/a11y.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/admin.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/ask-panel.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/ask-store.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/auth.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/ball-load.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/ball-roll.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/ball.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/board-panel.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/chat-panel.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/chat-store.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/header.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/helpers.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/icons.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/innings-data.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/landing-hero.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/landing-story.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/landing.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/live-client.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/live-store.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/live.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/match-centre.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/matches-page.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/moments.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/offline-scorecard.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/offline-snapshot.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/offline-store.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/offline-ui.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/over-history.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/panel-words.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/predict-panel.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/prediction-undo.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/push.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/redirect.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/register-sw.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/render.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/scorer.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/section-crash.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/service-worker.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/settings.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/setup.ts` | Read | test support |
| `web/test/snapshot-saver.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/spoken.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/standing.test.ts` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/steady.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/summary-card.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/tabs.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/use-cooldown.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/voice.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |
| `web/test/wicket-alerts.test.tsx` | Searched | all test names read, all run, bodies read only where a finding needed it |

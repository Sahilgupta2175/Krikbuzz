# 10 · Security audit

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

## Verdict

**No critical security hole found.** The access rules are enforced on the server and held up against every attempt. The most serious issue is availability: some ordinary events can stop or slow the server.

This was a code review with targeted tests. It was not a full penetration test.

## Can a fan use admin features?

**No.** I tried it five ways on the local copy of the same code.

| Request to `POST /simulate` | Result |
|---|---|
| No token | 401 (also LIVE) |
| Valid fan token | **403** |
| Token claiming `admin`, signed with another key | 401 |
| Token claiming `admin`, with `alg: none` | 401 |
| Real admin token | 200 |

Sending `"role": "admin"` at signup is ignored, and the account is a fan. The check is in [simulate.routes.ts:28](../../api/src/modules/admin/simulate.routes.ts#L28), through `requireAdmin`. The web app also hides the admin page from fans, but that is only for looks. The server decides.

## Checklist

| Area | Status | Notes |
|---|---|---|
| Password hashing | Good | bcrypt, cost 12. Runs in JavaScript and blocks other work (KB-18) |
| Password rules | Good | 8 characters to 72 bytes, common ones refused |
| Finding out who has an account | Partly | Login gives nothing away. Signup says "already registered", which is normal |
| JWT signature | Good | Algorithm pinned, claims validated |
| Token lifetime | Acceptable | 24 h, with no way to cancel one sooner (KB-32) |
| Role checks | Good | On the server, for every admin route |
| Input validation | Good | zod on every body, parameter and query |
| SQL injection | Good | All queries use parameters. I found no built-up SQL with user input |
| XSS | Good | React escapes output, no raw HTML, strict script policy |
| CORS | Good | Only listed origins. A foreign origin got no permission (LIVE) |
| CSRF | Not applicable | Tokens travel in a header, and there are no cookies |
| Rate limiting | Partial | On login, signup, chat, predictions, Ask, simulate. None on public reads. Depends on KB-15 |
| WebSocket | Good | Read-only, 1 kB input limit, connection caps. No origin check, which is low risk for a public feed |
| Secrets | Good | None in the repository or its history |
| Payload size | Good | 10 kB, otherwise 413 |
| Error messages | Good | No stack traces. Two wrong status codes (KB-24) |
| Dependencies | Good | 0 known vulnerabilities on 25 December |
| Headers | Good | CSP, HSTS, nosniff, no framing (LIVE) |
| Logs | Good | Blocked chat text and passwords are never logged |

## Findings

### KB-07 · A dropped database connection stops the server (High, availability)

Described in [07](07-REALTIME-ARCHITECTURE.md). An attacker cannot trigger it directly, but ordinary database maintenance can.

### KB-18 · Signups can slow the feed (Medium, availability)

Hashing one password takes about 270 ms of the only thread (LOCAL). With 50 fans connected:

| Signups at once | Ball delay, worst | Time to finish |
|---|---|---|
| 0 | 20 ms | |
| 10 | 979 ms | 2.8 s |
| 50 | 5,015 ms | 13.5 s |

At 100, my test client lost its connection, so there is no figure. The live plan has a slower processor, so real numbers will be worse. The limit of 30 signups a minute for each address helps against one attacker, but not against many real people.

### KB-15 · The address limit treats everyone as one person (Medium, confirmed)

`TRUST_PROXY` is 0 by default and is missing from [render.yaml](../../render.yaml). Behind Render's proxy, 0 means every visitor appears to have the proxy's address. So **all fans together** share 200 connections and 30 signups a minute.

**Confirmed on 25 December.** The live server logs `trustProxy: 0` when it starts, and counts connections from different people under one address. In 6 of 6 logged requests the real visitor was the third address from the server, so the right value is **`TRUST_PROXY=3`**. The guide suggests 1 or 2 ([docs/15-deploy-guide.md:192](../15-deploy-guide.md)), which would pick another proxy. Set it in Render under Environment, then follow the guide to check that the log shows your own address.

### KB-31 · Development uses the production database (Medium)

`npm run dev` in `api/` would change production. See [08](08-DATABASE-ANALYSIS.md).

### KB-32 · Defence in depth (Low)

| Point | Risk | Improvement |
|---|---|---|
| Token kept in `localStorage` | A script injected into the page could read it. None was found | Acceptable with the current script policy |
| `connect-src https://*.onrender.com` | An injected script could send data to anyone's Render app | Name the exact host |
| `DATABASE_SSL=no-verify` | The server's identity is not checked | Use Supabase's certificate |
| No token cancellation | A stolen token works for up to 24 h | A version number on the user, checked for admin actions |
| `/api/status` is public | Shows uptime, version and simulator state | Fine for a demo. Restrict it in a real product |

### Public demo logins

The brief asks for test logins in the README, so the admin password will be public. Anyone can then start or stop a simulation. That is acceptable, because the demo match cannot be stopped, at most 3 simulations run at once, and commands are limited to 30 a minute. **Do not use either password anywhere else**, and do not reuse it after the evaluation.

## Privacy

Emails are never returned to other users, and chat is deleted after 48 hours. There is no way to delete an account. A real product in India needs one.

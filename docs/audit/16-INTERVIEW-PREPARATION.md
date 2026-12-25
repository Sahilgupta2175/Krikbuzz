# 16 · Interview preparation

The walkthrough is 20 minutes and half of the result. These answers describe the system **as it is today**. Where a fix from [15](15-IMPLEMENTATION-ROADMAP.md) changes an answer, the text says so. Update them after Phase 2.

**The best general advice:** say what you measured, say what you did not, and name a weakness before they find it.

## The 60-second introduction

> Krikbuzz is a live cricket app. A simulator bowls a ball about every 2.4 seconds, and every fan sees it over a WebSocket. Fans can predict the runs in the next over, chat, and ask questions about the match.
>
> The main idea is that PostgreSQL is the single source of truth. Each ball gets a number, and is saved before anyone sees it. That one rule gives us ordering, replay, recovery after a crash, and correct scoring.
>
> It is one Node.js service and one database, on purpose. I measured 50 clients on the live link: the slowest ball took 506 milliseconds, with none missed.

## The four questions in the brief

### 1. How does a reconnecting fan get the missed balls?

> The browser remembers the last ball number and sends it when it reconnects. The server does three things in order. First it subscribes the fan to new balls and holds them in a buffer. Then it reads the missed balls from the database. Then it sends the buffer and skips anything already sent.
>
> The order matters. If I read first and subscribed second, a ball saved in between would be lost.

Show [replay.ts](../../api/src/modules/realtime/replay.ts). Evidence: 50 forced reconnects on the live link, 232 balls replayed, 0 missed, 0 repeated.

**Likely follow-up: "What if two copies of a ball arrive?"** The number decides. Both the server and the browser ignore a number they have already seen.

### 2. How do you stop the AI from inventing statistics?

> The AI never calculates. My code works out every fact from the balls, and the AI only turns facts into a sentence. Then code checks every number in that sentence against the facts. If one does not match, the sentence is thrown away, and a sentence written by code is used.

Be open about the limits:

> During an audit I found two holes. The check looked at numbers but not at names, and my fallback answered questions about players who were not in the match. "How many runs did Virat Kohli score" returned the team's score.

*After Phase 2, add:* "I fixed both, and those questions are now in the test set."

### 3. What breaks first at 100,000 fans?

> Not the sending. One process sent balls to 5,000 local clients in under 150 milliseconds. What breaks is joining. Each join reads the database, and I measured 50 simultaneous joins taking almost 6 seconds. At that rate, 100,000 fans would need about three hours.
>
> So I would keep recent balls in memory, which removes the database from joining. Then add servers with Redis Pub/Sub between them, because one process should hold only a few thousand connections. After that, the limit is bandwidth: about 240 megabits per second.

Say clearly that the 100,000 figures are calculations. Details are in [05](05-SCALABILITY-ANALYSIS.md).

### 4. Where did AI tools help, and how did you check them?

Answer this one yourself, honestly, using the AI usage log in the README. A good structure is: what you asked for, one thing it got wrong, and how you noticed. This audit gives you true examples:

- A test that passes on only one date.
- A load test that passed because clients joined gradually. Joining together showed a different result.
- A first measurement that said every ball was late. The laptop's clock was wrong by 0.7 seconds, not the server.

## System design questions

| Question | Short answer |
|---|---|
| Why one service and not microservices? | One team, one database, one match. Splitting adds network failures and gives nothing back. The modules are separate, so it can be split later |
| Why PostgreSQL? | The hard problems are about correctness: gap-free numbers, one prediction per over, scoring once. Transactions and constraints solve them |
| Why WebSocket and not polling? | 50,000 fans polling each second is 50,000 requests a second. With push it is none |
| Why not Server-Sent Events? | They would work for one-way data. The brief asks for `/ws` |
| Why no Redis today? | One instance does not need it. The hub has one interface, so Redis fits behind it |
| Why Pub/Sub and not Streams? | PostgreSQL already stores every ball, so Redis only has to announce it |
| Why not a Redis lock for the simulator? | The database lease commits together with the ball, so the lock and the data can never disagree |
| Why not `serial` for the ball number? | A sequence leaves a gap after a rollback, and a gap looks like a missing ball |
| Why no RAG? | One match fits in one small, exact fact sheet. Search would only add mistakes |
| Is it stateless? | Login is. Rooms, limits and small caches are in memory. Losing them is safe, because fans reconnect and replay |

## Correctness questions

**"Two servers are running. What stops both from bowling?"**
The match row stores an owner and an expiry time, set by the database clock. Each ball renews it, and the save function refuses anyone else. I killed one of two servers, and the other took over after 7.4 seconds with no duplicate ball.

**"A prediction arrives at the same moment as the first ball. Who wins?"**
PostgreSQL decides. The prediction takes a shared lock on the match row, and saving a ball needs to change that row. One of them commits first. If it is the ball, the prediction sees it and is refused.

**Weakness found and fixed:** the lock was held during several network trips, so 50 predictions at once delayed a ball by 14.9 seconds in my local test. The checks and the insert are now one database function ([006](../../api/migrations/006_place_prediction.sql)), and the longest gap in the same test is 2.7 seconds. What remains: with 200 at once, the last ones wait about 10 seconds and can be refused if the over starts meanwhile.

**"How do you know that points are given only once?"**
Scoring happens in the same transaction as the last ball of the over, and only for predictions still marked `open`. I recalculated 188 predictions separately, and all matched.

**"What happens when the server restarts in the middle of an over?"**
The simulator's state is saved with every ball. The new process loads it and continues with the next number.

## Failure questions

| If this fails | Then |
|---|---|
| The AI provider | After 3 failures it is skipped for a minute. Sentences written by code take over. Balls are never delayed |
| A fan's network | Retries after 0.5, 1, 2 and 5 seconds, with some randomness, then replay |
| A slow phone | Dropped when 1 MB behind. It reconnects and replays |
| The database, briefly | The process stays up and reconnects. Before the fix of 25 December it exited (KB-07). Say this only once the fix is deployed |
| The whole server | Render restarts it, and fans replay |

## Security questions

**"Can a fan start a simulation?"** No. The server checks the role inside the signed token. I tried a fan token, a forged token and an unsigned token. The results were 403, 401 and 401.

**"Why is the token in `localStorage`?"** There are no cookies, so CSRF is not possible. The risk is a script injected into the page. The page has a strict script policy, and React escapes all text. For a real product I would consider short tokens with a cookie for renewal.

**"What if someone sends abuse in chat?"** The word list runs first, then the AI classifier if a key is set. Blocked text is never saved or logged.

## Terms to explain in one sentence

| Term | Sentence |
|---|---|
| Idempotent | Doing it twice gives the same result as doing it once |
| Lease | A lock that ends by itself, so a crashed owner cannot block others |
| Back-pressure | What a system does when a receiver is too slow |
| Circuit breaker | After several failures, stop calling for a while |
| Fan-out | One message sent to many receivers |
| p95 | 95 of 100 results were at least this fast |
| Thundering herd | Many clients doing the same thing at the same moment |
| Horizontal scaling | More servers, instead of a bigger one |

## Things not to say

- "It scales to a million users." You tested 50 on the live link and 5,000 locally.
- "It uses Redis", unless it has been added by then.
- "AI writes the commentary", unless the live balls show `llm`.
- "The moderation is accurate." It has never been measured.

## A demo that takes four minutes

1. Open the live match on a phone and a laptop side by side.
2. Turn on airplane mode for 10 seconds, then turn it off. Point at "Caught up N balls".
3. Make a prediction, and try the same over again to show the refusal.
4. Ask "Who is the top scorer?", then "Who will win?".
5. Open the load report and show the 50-client result.

Practise it twice on the day, on the network you will use.

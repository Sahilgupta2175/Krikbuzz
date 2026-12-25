# Load test 2026-12-22: FAIL

- Target: `wss://krikbuzz-y2xb.onrender.com/ws`, match `demo`
- 50 clients for 120 s, run at 2026-12-22T13:23:57.269Z
- Chaos: every 20 s, 10 clients drop for 3 s (50 reconnects, 309 balls replayed)
- Balls bowled: 55. Live deliveries measured: 2441

| Check | Target | Result | |
|---|---|---|---|
| Balls received live | > 0 | 2441 | pass |
| Latency p95 | <= 250 ms | 1405 | **FAIL** |
| Latency max | <= 1000 ms | 2072 | **FAIL** |
| Missed balls | 0 | 0 | pass |
| Duplicate balls | 0 | 0 | pass |
| Unexpected disconnects | 0 | 0 | pass |
| Longest wait between balls | < 3000 ms | 3286 | **FAIL** |

Latency: p50 1029 ms, p95 1405 ms, p99 1603 ms, max 2072 ms.
Spread between the first and last client for one ball: max 1121 ms. Median time between balls: 2445 ms.

Latency is measured from the start of the database transaction that stored the ball to the client receiving it.
The clocks were aligned with `/api/status` (offset -43 ms, round trip 427 ms; the error is at most half the round trip).

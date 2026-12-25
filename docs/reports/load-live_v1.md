# Load test 2026-12-22: FAIL

- Target: `wss://krikbuzz-y2xb.onrender.com/ws`, match `demo`
- 50 clients for 120 s, run at 2026-12-22T13:55:57.688Z
- Chaos: every 20 s, 10 clients drop for 3 s (50 reconnects, 247 balls replayed)
- Balls bowled: 53. Live deliveries measured: 2403

| Check | Target | Result | |
|---|---|---|---|
| Balls received live | > 0 | 2403 | pass |
| Latency p95 | <= 250 ms | 362 | **FAIL** |
| Latency max | <= 1000 ms | 448 | pass |
| Missed balls | 0 | 0 | pass |
| Duplicate balls | 0 | 0 | pass |
| Unexpected disconnects | 0 | 0 | pass |
| Longest wait between balls | < 3000 ms | 2798 | pass |

Latency: p50 235 ms, p95 362 ms, p99 426 ms, max 448 ms.
Spread between the first and last client for one ball: max 242 ms. Median time between balls: 2369 ms.

Latency is measured from the start of the database transaction that stored the ball to the client receiving it.
The clocks were aligned with `/api/status` (offset -67 ms, round trip 406 ms; the error is at most half the round trip).

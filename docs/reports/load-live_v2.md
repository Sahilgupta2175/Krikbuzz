# Load test 2026-12-22: FAIL

- Target: `wss://krikbuzz-y2xb.onrender.com/ws`, match `demo`
- 50 clients for 120 s, run at 2026-12-22T14:36:24.509Z
- Chaos: every 20 s, 10 clients drop for 3 s (50 reconnects, 249 balls replayed)
- Balls bowled: 54. Live deliveries measured: 2451

| Check | Target | Result | |
|---|---|---|---|
| Balls received live | > 0 | 2451 | pass |
| Latency p95 | <= 250 ms | 385 | **FAIL** |
| Latency max | <= 1000 ms | 720 | pass |
| Missed balls | 0 | 0 | pass |
| Duplicate balls | 0 | 0 | pass |
| Unexpected disconnects | 0 | 0 | pass |
| Longest wait between balls | < 3000 ms | 2788 | pass |

Latency: p50 207 ms, p95 385 ms, p99 481 ms, max 720 ms.
Spread between the first and last client for one ball: max 512 ms. Median time between balls: 2332 ms.

Latency is measured from the start of the database transaction that stored the ball to the client receiving it.
The clocks were aligned with `/api/status` (offset -106 ms, round trip 443 ms; the error is at most half the round trip).

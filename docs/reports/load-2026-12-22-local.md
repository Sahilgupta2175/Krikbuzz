# Load test 2026-12-22: PASS

- Target: `ws://localhost:8080/ws`, match `demo`
- 50 clients for 120 s, run at 2026-12-22T13:13:00.215Z
- Chaos: every 20 s, 10 clients drop for 3 s (50 reconnects, 80 balls replayed)
- Balls bowled: 50. Live deliveries measured: 2420

| Check | Target | Result | |
|---|---|---|---|
| Balls received live | > 0 | 2420 | pass |
| Latency p95 | <= 250 ms | 26 | pass |
| Latency max | <= 1000 ms | 54 | pass |
| Missed balls | 0 | 0 | pass |
| Duplicate balls | 0 | 0 | pass |
| Unexpected disconnects | 0 | 0 | pass |
| Longest wait between balls | < 3000 ms | 2790 | pass |

Latency: p50 19 ms, p95 26 ms, p99 52 ms, max 54 ms.
Spread between the first and last client for one ball: max 8 ms. Median time between balls: 2452 ms.

Latency is measured from the start of the database transaction that stored the ball to the client receiving it.
The clocks were aligned with `/api/status` (offset 1 ms, round trip 3 ms; the error is at most half the round trip).

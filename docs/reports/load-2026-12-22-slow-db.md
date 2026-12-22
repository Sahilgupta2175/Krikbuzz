# Load test 2026-12-22: PASS

- Setup: local API and PostgreSQL, with a proxy delaying every database packet by 80 ms each way
- Target: `ws://127.0.0.1:8090/ws`, match `demo`
- 50 clients for 120 s, run at 2026-12-22T13:49:04.870Z
- Chaos: every 20 s, 10 clients drop for 3 s (50 reconnects, 236 balls replayed)
- Balls bowled: 53. Live deliveries measured: 2414

| Check | Target | Result | |
|---|---|---|---|
| Balls received live | > 0 | 2414 | pass |
| Latency p95 | <= 250 ms | 96 | pass |
| Latency max | <= 1000 ms | 107 | pass |
| Missed balls | 0 | 0 | pass |
| Duplicate balls | 0 | 0 | pass |
| Unexpected disconnects | 0 | 0 | pass |
| Longest wait between balls | < 3000 ms | 2793 | pass |

Latency: p50 93 ms, p95 96 ms, p99 106 ms, max 107 ms.
Spread between the first and last client for one ball: max 4 ms. Median time between balls: 2337 ms.

Latency is measured from the start of the database transaction that stored the ball to the client receiving it.
The clocks were aligned with `/api/status` (offset 0 ms, round trip 185 ms; the error is at most half the round trip).

# 13 · Architecture diagrams

Each title says whether the diagram shows what exists **today** or what is **proposed**.

## 1. Current architecture (today)

```mermaid
flowchart LR
  Fan["Fan's browser"] -->|"page files"| Vercel["Vercel (static web app)"]
  Fan -->|"REST and WebSocket"| API
  subgraph Render["Render, Oregon: one Node.js process"]
    API["REST API and WebSocket server"]
    Hub["In-memory hub"]
    Sim["Simulator"]
    AI["AI module"]
    Sim -->|"ball after commit"| Hub
    Hub --> API
    AI --> Hub
  end
  API -->|"about 170 ms per query"| DB[("PostgreSQL, Supabase, Frankfurt")]
  Sim --> DB
  AI -.->|"no key set today"| LLM["AI provider"]
```

One program does all the work. The browser gets its files from Vercel and its data from Render. The long arrow to Frankfurt is the main cause of slowness, and the dotted arrow is not in use.

## 2. Recommended architecture (proposed)

```mermaid
flowchart LR
  Fan["Fans"] --> Vercel["Vercel (static web app)"]
  Fan --> LB["Render load balancer"]
  subgraph SG["One region, for example Singapore"]
    LB --> A["API instance A<br/>recent balls in memory"]
    LB --> B["API instance B<br/>recent balls in memory"]
    A <-->|"publish and subscribe"| R["Redis"]
    B <-->|"publish and subscribe"| R
    A --> DB[("PostgreSQL")]
    B --> DB
  end
  A --> LLM["AI provider and backup"]
  B --> LLM
```

Three changes: the API and the database are in the same region, each instance remembers recent balls, and Redis carries messages between the two. The code stays one program, simply run twice. One instance bowls, and the database lease decides which.

## 3. Entity relationship diagram (today)

```mermaid
erDiagram
  USERS ||--o{ PREDICTIONS : makes
  USERS ||--o{ CHAT_MESSAGES : writes
  MATCHES ||--o{ INNINGS : has
  INNINGS ||--o{ BALLS : contains
  MATCHES ||--o{ PREDICTIONS : receives
  MATCHES ||--o{ CHAT_MESSAGES : receives
  USERS {
    uuid id PK
    text email UK
    text password_hash
    text role
  }
  MATCHES {
    text id PK
    bigint last_seq
    int current_innings
    jsonb sim_state
    text sim_owner
    timestamptz sim_lease_until
  }
  INNINGS {
    text match_id PK
    int number PK
    int target
    text status
    jsonb summary
  }
  BALLS {
    text match_id PK
    bigint seq PK
    int innings FK
    int over_no
    boolean legal
    text commentary
  }
  PREDICTIONS {
    bigint id PK
    uuid user_id FK
    text match_id FK
    int innings
    int over_no
    text bucket
    smallint points
  }
  CHAT_MESSAGES {
    bigint id PK
    uuid user_id FK
    text match_id FK
    text text
  }
```

A match has innings, and an innings has balls. Balls are identified by match and `seq`, which is what makes replay simple. A fan can have only one prediction for each over, because the database refuses a second one.

## 4. WebSocket connection lifecycle (today)

```mermaid
stateDiagram-v2
  [*] --> Checking: connect
  Checking --> Refused: unknown match, bad since, or too many
  Checking --> Buffering: join the room
  Buffering --> Live: replay sent, buffer flushed
  Live --> Live: ball, chat, commentary
  Live --> Closed: no pong in 10 s
  Live --> Closed: over 1 MB behind
  Live --> Closed: server is restarting
  Closed --> Checking: browser retries with its last seq
  Refused --> [*]
```

A new connection is checked, then catches up, then goes live. However it ends, the browser comes back and says which ball it saw last.

## 5. Ball simulation and broadcasting (today)

```mermaid
sequenceDiagram
  participant T as Timer
  participant S as Simulator
  participant D as PostgreSQL
  participant H as Hub
  participant F as Fans
  T->>S: every 2.0 to 2.8 s
  S->>S: work out the next ball
  S->>D: record_ball()
  Note over D: seq, state, ball and points in one transaction
  D-->>S: committed ball
  S->>H: publish
  H->>F: same text to every fan
  S--)H: commentary line, later
  H--)F: commentary for that seq
```

The ball is saved first and shown second. If saving fails, nobody has seen it, and the same ball is tried again.

## 6. Reconnection and missed-ball recovery (today)

```mermaid
sequenceDiagram
  participant B as Browser (last seq 120)
  participant W as WebSocket server
  participant D as PostgreSQL
  Note over B: network drops, balls 121 to 124 are bowled
  B->>W: connect, since=120
  W->>W: join the room, buffer new balls
  W->>D: balls after 120
  Note over W: ball 125 arrives and waits in the buffer
  D-->>W: 121, 122, 123, 124, 125
  W-->>B: 121 to 125
  W->>W: 125 in the buffer was already sent, skip it
  W-->>B: replay_complete, last_seq 125
  W-->>B: 126, live
```

The server starts listening before it reads the past, so nothing falls between the two. The number on each ball removes the overlap.

## 7. Redis Pub/Sub (proposed)

```mermaid
sequenceDiagram
  participant A as Instance A (bowls)
  participant R as Redis channel match:demo
  participant B as Instance B
  participant FA as Fans on A
  participant FB as Fans on B
  A->>FA: deliver at once
  A->>R: publish ball
  R->>B: ball
  B->>FB: deliver
  B->>R: publish chat message
  R->>A: chat message
  A->>FA: deliver
  Note over A,B: if Redis fails, B reads new balls from the database every 500 ms
```

Redis is a loudspeaker between servers. It stores nothing. If it stops, the match goes on.

## 8. Prediction submission and scoring (proposed)

```mermaid
sequenceDiagram
  participant F as Fan
  participant A as API
  participant D as PostgreSQL
  participant S as Simulator
  F->>A: innings, over, bucket
  A->>D: place_prediction()
  Note over D: lock, check, insert in one trip
  alt over not started
    D-->>F: 201 created
  else already started
    D-->>F: 409 OVER_LOCKED
  else already predicted
    D-->>F: 409 PREDICTION_EXISTS
  end
  S->>D: last ball of the over, record_ball()
  Note over D: score open predictions once: 10, 3 or 0
```

The rules are the same as today. Now the lock is held during about four network trips. In the proposal it is held during none, so a crowd cannot delay the next ball.

## 9. Leaderboard update (proposed)

```mermaid
flowchart LR
  Over["Over ends"] --> Score["Points saved with the last ball"]
  Score --> Query["One leaderboard query"]
  Query --> Cache["Kept in memory for 1 s"]
  Cache --> Push["Pushed to every fan"]
  Push --> Screen["Board shows the pushed list"]
  Screen -.->|"no longer needed"| Refetch["Each fan asks again"]
```

The server already pushes the standings, but the browser ignores them and asks again. Using the pushed list turns thousands of requests into one query.

## 10. Chat and AI moderation (today, with a key)

```mermaid
flowchart TD
  M["Message"] --> L{"More than 5 in 10 s?"}
  L -->|yes| E1["429"]
  L -->|no| W{"Word list match?"}
  W -->|yes| E2["422, text is not kept"]
  W -->|no| C{"Seen before?"}
  C -->|"blocked before"| E2
  C -->|"allowed before"| S["Save"]
  C -->|no| A{"AI classifier, 1.5 s"}
  A -->|block| E2
  A -->|allow| S
  A -->|"slow, down or no key"| S
  S --> P["Send to every fan in the match"]
```

Cheap checks run first. If the AI does not answer, the message is allowed, so chat never stops. Today there is no key, so the last arrow is the one always taken.

## 11. AI commentary (today, with a key)

```mermaid
flowchart TD
  B["Ball is saved and sent"] --> Q["Queue, at most 10"]
  Q --> K{"Key set, budget left, someone watching?"}
  K -->|no| T["Template line"]
  K -->|yes| L["AI writes one line, 2.5 s"]
  L --> G{"Numbers and words pass?"}
  G -->|no| T
  G -->|yes| U["Save, only if this ball has no line"]
  T --> U
  U --> P["Send with the ball's seq"]
```

The ball never waits. Every ball ends with a line, whether the AI answers or not.

## 12. Ask the match (proposed)

```mermaid
flowchart TD
  Q["Question"] --> O{"Prediction, other match, or trick?"}
  O -->|yes| R["Refuse"]
  O -->|no| F["Code computes facts from the balls"]
  F --> N{"Every name is in this match?"}
  N -->|no| R
  N -->|yes| A["AI writes the sentence from the facts"]
  A --> G{"Numbers, names and claims are in the facts?"}
  G -->|yes| Ans["Answer"]
  G -->|no| D{"Can code answer it exactly?"}
  D -->|yes| Ans
  D -->|no| R
```

The check for names is new. Without it, a question about Virat Kohli gets the team's score. The last step also refuses when it is not sure.

## 13. Multi-instance deployment (proposed)

```mermaid
flowchart TB
  LB["Load balancer"] --> A["Instance A<br/>holds the lease, bowls"]
  LB --> B["Instance B<br/>follows"]
  A -->|"renews the lease with every ball"| DB[("PostgreSQL")]
  B -->|"takes over when the lease ends"| DB
  A <--> R["Redis"]
  B <--> R
```

Both run the same program. Killing A in my test made B bowl after 7.4 s. During a normal deployment, A hands over immediately.

## 14. Background work and queue

```mermaid
flowchart LR
  subgraph Today["Today: memory only"]
    B1["New ball"] --> Q1["Queue"] --> W1["2 workers"] --> D1[("PostgreSQL")]
  end
  subgraph Proposed["Proposed addition"]
    T["Every minute"] --> F["Find balls with no line"] --> W2["Write the line"] --> D2[("PostgreSQL")]
  end
```

The queue is lost if the server restarts. The database already knows which balls have no line, so a small check each minute repairs the loss. A separate queue service would be more to run, with no extra benefit here.

## 15. Infrastructure for 100,000 fans (proposed, ESTIMATE)

```mermaid
flowchart TB
  Fans["100,000 fans"] --> CDN["CDN<br/>web app, and public reads kept 1 s"]
  Fans --> LB["Load balancer"]
  LB --> G["About 20 WebSocket instances<br/>5,000 fans each"]
  CDN --> API["2 to 4 API instances"]
  W["Match worker, plus one standby"] -->|"one ball every few seconds"| DB[("PostgreSQL primary")]
  W --> R["Redis Pub/Sub"]
  R --> G
  API --> DB
  API -->|"predictions in batches"| DB
  C["AI worker"] --> LLM["AI providers"]
  C --> R
  W --> C
  G --> M["Metrics and alerts"]
  API --> M
```

The work is divided by how it grows. Connections grow with fans, so those instances are many and simple. The match does not grow with fans, so one worker is enough. **Do not build this now.** It is the answer to a question in the walkthrough, not a need of the evaluation.

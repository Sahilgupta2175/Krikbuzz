# 09 · AI architecture

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

This area is worth 18 marks, plus the "AI moderation" part of chat. It has the largest gap between the design and what runs.

**The design is good. The production system does not use AI at all.**

## What runs on the live link

| Feature | Designed as | What runs today | Evidence |
|---|---|---|---|
| Commentary | AI phrases one ball, checked, with a template as a fallback | Templates only: 617 of 617 | LIVE |
| Ask the match | Code computes facts, AI phrases them | Keyword matching only | LIVE |
| Moderation | Word list, then AI classifier | Word list only | CODE and LIVE, since no key is in use |
| Innings summary | AI phrases chosen facts | Template only | CODE |

[render.yaml](../../render.yaml) has no `LLM_*` variables, and nothing on the live link shows an AI answer. With a key, **none of the AI behaviour below has been tested against a real model**, by me or by the project's tests, which use a stand-in.

## The design

1. **Code does the maths.** [facts.ts](../../api/src/modules/ai/facts.ts) calculates every score, rate and figure from the stored balls.
2. **The AI only writes the sentence.** It gets those facts as JSON and strict instructions.
3. **Code checks the sentence.** Every number must exist in the facts, and the word list must pass.
4. **If anything fails, code writes the answer.** The fan never waits for long and never sees an error.

This is the right structure. **RAG is not needed.** RAG finds relevant text in a large collection. Here the whole match fits in one small, exact fact sheet. Function calling is not needed either, because the fact sheet already holds everything a question could use.

## Commentary

| Question | Answer |
|---|---|
| Can it delay a ball? | No. It starts after the ball is stored and sent |
| Can a line land on the wrong ball? | No. It is stored and sent by `(match_id, seq)` |
| Late or repeated answers? | `where commentary is null` keeps only the first line |
| Overload | 2 at a time, queue of 10. The oldest waiting ball then gets a template |
| Retries | None to the same provider; the second provider is tried once |
| Lost on restart? | **Yes**, for the balls in the queue. 1 of 235 balls had no line after restarts (LOCAL, KB-26) |
| Only from ball data? | **Not strictly** (KB-16) |

**KB-16 · Lines that say more than the data.** The brief says one line "from the ball data only". These templates add details that no field contains ([templates.ts](../../api/src/modules/ai/templates.ts)):

| Line | Not in the data |
|---|---|
| "strays down the leg side" | Where the wide went |
| "Pushed into the gap", "works it away" | The shot |
| "Tight line from ..., ... defends" | Line and shot |
| "into the stands" | Where the six landed |
| "off the pads" | True for most leg-byes, but not recorded |
| "a free chance" on a no-ball | The simulator has no free hits |
| "K. Mehta gets A. Rao, run out" | A bowler does not get credit for a run-out. This one is **wrong cricket** |

A strict grader could call these invented. Plain wording is safe: "Wide from K. Mehta, 1 run added."

**Fixed and live since 25 December, 09:08 UTC.** Every template now uses recorded fields only, and a run-out names no bowler.

**With a key, most lines would still be templates.** The default is 10 AI lines a minute, and about 25 balls are bowled a minute. Raise `LLM_COMMENTARY_PER_MIN` and `LLM_MAX_RPM` to match the provider's limit.

## Ask the match

**KB-06 · It answers a different question from the one asked.** The fallback in [answer-from-facts.ts](../../api/src/modules/ai/answer-from-facts.ts) looks for topic words such as "runs" or "sixes". It never notices a name it does not know.

| Question | Answer | Correct? |
|---|---|---|
| How many runs did Virat Kohli score? | "Delhi Dynamos are 149/5 after 14.3 overs." | **No** (LIVE) |
| How many sixes did Rohit Sharma hit? | "7 sixes so far." | **No** (LIVE) |
| How many wickets did Bumrah take? | "1 wicket has fallen (13/1)." | **No** (LOCAL) |
| What is the run rate of Australia? | "Mumbai Monsoons are scoring at 13.00 an over..." | **No** (LOCAL) |
| What was the score after 3 overs? | The current score | **No** (LOCAL) |
| How many runs in the powerplay? | The current score | **No** (LOCAL) |
| How many fours did Rao hit? | "A. Rao has 1 off 1 balls, not out." | Does not answer |
| Who will win? | Refusal | Yes (LIVE) |
| Who won the toss? | Refusal | Yes (LOCAL) |

The number is real, so the number guard is satisfied, but the fan reads it as Kohli's score. The brief asks for no invented facts, and this is the first thing a grader is likely to try. The 20-question test set includes Kohli's *average*, which is refused, but not his *runs*.

**This remains a problem with a key**, because the same fallback answers whenever the AI is slow or fails its check.

**Fix.** Answer without AI only if every meaningful word in the question is known: cricket terms, team names, and players in this match. Anything else is refused.

**KB-17 · The number guard checks only numbers.** I gave it a stand-in model that lies. All of these passed (LOCAL):

- "Virat Kohli is the top scorer with 8."
- "A. Rao is the top scorer with 8." (V. Naik was.)
- "A. Rao brought up his century."
- "A maiden over with a hat-trick from K. Mehta."
- "Delhi Dynamos won by one wicket."

**Fix.** Add two checks: capitalised names must come from the facts, and words such as *century*, *hat-trick*, *maiden* and *won* must be supported by them. A person attached to the wrong real number is harder. The safest approach is to let the AI rephrase the sentence that code has already written, and compare the names and numbers.

**Fixed on 25 December.** The code is live, but does nothing there until a model is connected (KB-05). All five sentences are refused. The guard checks numbers, names, initials and about 70 claim words, and a sentence about one player may use only his own numbers. The rules are in [12-ai-design-guardrails.md](../12-ai-design-guardrails.md).

**What still passes:** "K. Mehta was dismissed by N. Desai" when it was the other way round. If a sentence names two players, or a team and a player, the guard cannot tell who did what. Nor does it notice an unknown name written in small letters.

| Other concern | Result |
|---|---|
| Prompt injection | Good. Common attempts are refused before the AI is called, the question is marked as data, and output is checked |
| Mixing matches | Not possible. Facts come from one match id |
| Fast-changing data | Good. Each answer says which ball it is based on (`as_of_seq`) |
| Hindi and Hinglish | "score kya hai" works. "स्कोर क्या है?" is refused without AI |
| Rate limit | 5 a minute, 10 when logged in |

## Moderation

**KB-10 · The word list is wrong in both directions** (LOCAL, [wordlist.ts](../../api/src/modules/chat/wordlist.ts)).

| Blocked, but harmless | Allowed, but abusive |
|---|---|
| "SIX !!!", "wow !!!", "*** what a ball ***" | "you idiot", "you are worthless" |
| "we will beat them today" | "shut up loser" |
| "India beat them in 2011" | "go back to your country" |
| "great over.me happy" (seen as a link) | "I hate muslims" |
| "I will find a seat" (seen as a threat) | "मादरचोद", "chutia", "bsdk" |
| "Shitole takes wicket" (a surname) | "nude pics", a phone number |

**Why "!!!" is blocked.** A symbol counts as any letter, so three symbols match every three-letter word on the list. A word should need at least one real letter to match.

Blocking a cheering fan is worse than it sounds: a grader's first message may well be "SIX !!!".

With a key, the AI should catch most of the right-hand column. The left-hand column **stays broken**, because the word list runs first and its answer is final.

| Other concern | Result |
|---|---|
| If the AI fails | The message is allowed. That keeps chat working, but should be a conscious choice |
| Delay | Up to 1.5 s for each provider, so 3 s with both (KB-28) |
| Accuracy | **Never measured.** There is no labelled test set |

## Performance and cost

| Topic | State |
|---|---|
| Timeouts | Commentary 2.5 s, Ask 4 s, moderation 1.5 s, summary 5 s, **per provider** (KB-28) |
| Circuit breaker | 3 failures, then 60 s of rest. Honours `Retry-After` |
| Budget | 25 calls a minute and 8,000 a day by default, but only commentary obeys it (KB-28) |
| Provider choice | Any OpenAI-compatible service, plus a second one |
| Caching | Ask and moderation, in memory |

**Cost per match (ESTIMATE).** About 250 balls, 180 tokens in and 30 out for each: 45,000 tokens in and 7,500 out. With a small model at $0.10 and $0.40 per million tokens (an assumed price), that is **under one cent a match**. The demo never stops, so 36,000 balls a day would cost about a dollar a day. Commentary runs only while someone is watching, which cuts it further.

## Is a separate worker needed?

No. One line per ball is a tiny load. What is missing is recovery: once a minute, find balls without a line and fill them in. That is one query, not a new service.

## Order of work

1. Fix the fallbacks (KB-06, KB-10, KB-16). They help with or without a key.
2. Strengthen the guard (KB-17).
3. You add a key. Then set the limits and run the 20 questions, plus the ones above, against the real model.
4. Build a small labelled set of about 60 chat messages in English, Hindi and Hinglish, and publish the result in the README.

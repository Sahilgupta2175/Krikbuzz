import type { Pool, PoolClient } from 'pg';
import { getMatchRow } from '../matches/matches.repo.js';
import { formatOvers, sumBalls } from '../matches/scoreboard.js';
import { buildFacts, type FactBall, type FactsInput, type Facts } from './facts.js';
import { buildOverFacts, type OverFacts } from './over-facts.js';

type Db = Pool | PoolClient;

export async function inningsBalls(db: Db, matchId: string, innings: number, upToSeq: number): Promise<FactBall[]> {
  const { rows } = await db.query<FactBall>(
    `select over_no, ball_in_over, legal, runs_bat, extras, extra_type, wicket, dismissal, batter, non_striker, bowler
       from balls where match_id = $1 and innings = $2 and seq <= $3 order by seq`,
    [matchId, innings, upToSeq],
  );
  return rows;
}

/** The fact sheet for a match right now, and the last ball it covers. null if there is no such match. */
export async function loadFacts(db: Db, matchId: string): Promise<{ facts: Facts; asOfSeq: number } | null> {
  const match = await getMatchRow(db, matchId);
  if (!match) return null;
  const n = match.current_innings;
  const asOfSeq = Number(match.last_seq); // balls stored after this are left out, so the facts and the cache key agree

  const inn = n > 0
    ? (await db.query<{ batting_team: string; bowling_team: string; target: number | null }>(
        'select batting_team, bowling_team, target from innings where match_id = $1 and number = $2', [matchId, n])).rows[0]
    : undefined;
  const balls = n > 0 ? await inningsBalls(db, matchId, n, asOfSeq) : [];

  // In the second innings of a match (even innings numbers), the first innings is part of the story
  let previous: { team: string; runs: number; wickets: number; overs: string } | null = null;
  if (n > 0 && n % 2 === 0) {
    const first = (await db.query<{ batting_team: string }>('select batting_team from innings where match_id = $1 and number = $2', [matchId, n - 1])).rows[0];
    if (first) {
      const totals = sumBalls(await inningsBalls(db, matchId, n - 1, asOfSeq));
      previous = { team: first.batting_team, runs: totals.runs, wickets: totals.wickets, overs: formatOvers(totals.legalBalls) };
    }
  }

  const facts = buildFacts({
    oversPerInnings: match.overs_per_innings,
    inningsInMatch: n > 0 ? ((n - 1) % 2) + 1 : 1,
    battingTeam: inn?.batting_team ?? match.team_a,
    bowlingTeam: inn?.bowling_team ?? match.team_b,
    target: inn?.target ?? null,
    balls,
    previous,
  });
  return { facts, asOfSeq };
}

export type OverRef = { innings: number; over: number };

/** The fact sheet of one over, and the last ball it covers. null if it was not bowled or is no longer kept. */
export async function loadOverFacts(db: Db, matchId: string, ref: OverRef): Promise<{ facts: OverFacts; asOfSeq: number } | null> {
  const { rows } = await db.query<FactBall & { seq: string; batting_team: string; target: number | null }>(
    `select b.seq, b.over_no, b.ball_in_over, b.legal, b.runs_bat, b.extras, b.extra_type, b.wicket, b.dismissal, b.batter, b.non_striker, b.bowler,
            i.batting_team, i.target
       from balls b join innings i on i.match_id = b.match_id and i.number = b.innings
      where b.match_id = $1 and b.innings = $2 and b.over_no <= $3 order by b.seq`,
    [matchId, ref.innings, ref.over],
  );
  const last = rows.at(-1);
  if (!last) return null;
  const facts = buildOverFacts({ over: ref.over, inningsInMatch: ((ref.innings - 1) % 2) + 1, battingTeam: last.batting_team, target: last.target, balls: rows });
  return facts && { facts, asOfSeq: Number(last.seq) };
}

/** Everything the summary of one finished innings is built from. null if there is no such innings. */
export async function loadSummaryInput(db: Db, matchId: string, innings: number): Promise<{ input: FactsInput; result: string | null; hasSummary: boolean } | null> {
  const match = await getMatchRow(db, matchId);
  if (!match) return null;
  const inn = (
    await db.query<{ batting_team: string; bowling_team: string; target: number | null; result: string | null; summary: unknown }>(
      'select batting_team, bowling_team, target, result, summary from innings where match_id = $1 and number = $2', [matchId, innings])
  ).rows[0];
  if (!inn) return null;
  const balls = await inningsBalls(db, matchId, innings, Number(match.last_seq));
  return {
    input: {
      oversPerInnings: match.overs_per_innings, inningsInMatch: inn.target === null ? 1 : 2, battingTeam: inn.batting_team,
      bowlingTeam: inn.bowling_team, target: inn.target, balls,
    },
    result: inn.result,
    hasSummary: inn.summary !== null,
  };
}

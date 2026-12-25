// Commentary lines built from one ball's own fields, with no LLM (M6, docs/12 section 3.2). Used whenever the LLM
// is busy, slow, down, over budget or its line fails the guard. A line says only what the ball's fields hold: not the
// shot, not where the ball pitched or went, and a run out is not the bowler's wicket.
export type CommentaryBall = {
  seq: number;
  over: number;
  ball_in_over: number;
  legal: boolean;
  runs_bat: number;
  extras: number;
  extra_type: 'wide' | 'noball' | 'bye' | 'legbye' | null;
  wicket: boolean;
  dismissal: string | null;
  batter: string;
  bowler: string;
  score: { runs: number; wickets: number; overs: string };
};

// Different wording for different balls, but always the same wording for the same ball (seq decides)
const pick = (b: CommentaryBall, lines: string[]) => lines[b.seq % lines.length] as string;

export function templateCommentary(b: CommentaryBall): string {
  const { batter, bowler, extras, runs_bat } = b;
  const runs = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const score = `${b.score.runs}/${b.score.wickets}`;
  if (b.wicket) {
    const how = b.dismissal ?? 'out';
    if (how === 'run out') return pick(b, [`OUT! ${batter} is run out. ${score}.`, `Gone! ${batter}, run out. ${score}.`]);
    return pick(b, [`OUT! ${batter} is ${how}, ${bowler} strikes. ${score}.`, `Gone! ${bowler} gets ${batter}, ${how}. ${score}.`]);
  }
  switch (b.extra_type) {
    case 'wide':
      return pick(b, [`Wide from ${bowler}, ${extras} added.`, `Wide, and ${runs(extras, 'extra', 'extras')} from ${bowler}.`]);
    case 'noball':
      return runs_bat > 0 ? `No-ball from ${bowler}! ${batter} gets ${runs_bat} off it.` : `No-ball from ${bowler}, ${extras} added.`;
    case 'bye':
      return `${runs(extras, 'bye', 'byes')}, nothing off the bat.`;
    case 'legbye':
      return `${runs(extras, 'leg bye', 'leg byes')}, nothing off the bat.`;
    default:
  }
  if (runs_bat === 6) return pick(b, [`SIX! ${batter} hits ${bowler} for 6.`, `Maximum! 6 runs for ${batter}.`]);
  if (runs_bat === 4) return pick(b, [`FOUR! ${batter} finds the boundary off ${bowler}.`, `Boundary for ${batter}, 4 runs.`]);
  if (runs_bat === 0) return pick(b, [`${bowler} to ${batter}, no run.`, `Dot ball from ${bowler} to ${batter}.`]);
  return pick(b, [`${batter} takes ${runs_bat} off ${bowler}.`, `${runs(runs_bat, 'run', 'runs')} for ${batter}.`]);
}

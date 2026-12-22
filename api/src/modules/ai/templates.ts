// Commentary lines built from one ball's own fields, with no LLM (M6, docs/12 section 3.2). Used whenever the LLM
// is busy, slow, down, over budget or its line fails the number guard. Every number comes from the ball itself.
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
  const { batter, bowler } = b;
  const score = `${b.score.runs}/${b.score.wickets}`;
  if (b.wicket) {
    const how = b.dismissal ?? 'out';
    return pick(b, [`OUT! ${batter} is ${how}, ${bowler} strikes. ${score}.`, `Gone! ${bowler} gets ${batter}, ${how}. ${score}.`]);
  }
  switch (b.extra_type) {
    case 'wide':
      return pick(b, [`Wide from ${bowler}, ${b.extras} added.`, `${bowler} strays down the leg side: wide, ${b.extras}.`]);
    case 'noball':
      return b.runs_bat > 0
        ? `No-ball from ${bowler}! ${batter} gets ${b.runs_bat} off it.`
        : `No-ball from ${bowler}, an extra run and a free chance for ${batter}.`;
    case 'bye':
      return `${b.extras} ${b.extras === 1 ? 'bye' : 'byes'}, the batters scamper through.`;
    case 'legbye':
      return `${b.extras} leg ${b.extras === 1 ? 'bye' : 'byes'} off the pads.`;
    default:
  }
  if (b.runs_bat === 6) return pick(b, [`SIX! ${batter} sends ${bowler} into the stands.`, `Huge! ${batter} launches ${bowler} for 6.`]);
  if (b.runs_bat === 4) return pick(b, [`FOUR! ${batter} finds the boundary off ${bowler}.`, `Cracked away by ${batter}, 4 runs.`]);
  if (b.runs_bat === 0) return pick(b, [`${bowler} to ${batter}, no run.`, `Tight line from ${bowler}, ${batter} defends.`]);
  return pick(b, [`${batter} works it away for ${b.runs_bat}.`, `Pushed into the gap, they take ${b.runs_bat}.`]);
}

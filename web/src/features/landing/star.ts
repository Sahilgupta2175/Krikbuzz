import type { Ball } from '../../types/api';

/** The ball the story lights up: the latest six, or four, or simply the latest */
export const starOf = (balls: Ball[]) => balls.findLast((b) => b.legal && b.runs_bat === 6 && !b.wicket) ?? balls.findLast((b) => b.legal && b.runs_bat === 4 && !b.wicket) ?? balls.findLast((b) => b.legal);

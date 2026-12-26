// What the API sends. The API's contract tests guard these shapes (api/test/contract).
export type Score = {
  innings: number;
  runs: number;
  wickets: number;
  overs: string;
  legal_balls: number;
  run_rate: number;
  target: number | null;
  required_run_rate: number | null;
};

export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye';

export type Ball = {
  type: 'ball';
  match_id: string;
  seq: number;
  innings: number;
  /** 0-based: the first over's deliveries are 0.1 to 0.6 */
  over: number;
  ball_in_over: number;
  legal: boolean;
  runs_bat: number;
  extras: number;
  extra_type: ExtraType | null;
  wicket: boolean;
  dismissal: string | null;
  batter: string;
  non_striker: string;
  bowler: string;
  commentary: string | null;
  commentary_source: string | null;
  created_at: string;
  /** The score right after this ball, computed by the server */
  score: Score;
};

export type MatchSummary = {
  id: string;
  title: string;
  status: 'scheduled' | 'live' | 'completed';
  is_demo: boolean;
  format: string;
  overs_per_innings: number;
  team_a: string;
  team_b: string;
  current_innings: number;
  last_seq: number;
  score: (Score & { batting_team: string }) | null;
};

// The recap of a finished innings (G2). `source` says whether the LLM or a template wrote the wording.
export type InningsSummary = { text: string; highlights: [string, string, string]; source: 'llm' | 'template' };

export type InningsItem = Score & {
  number: number;
  batting_team: string;
  bowling_team: string;
  status: 'live' | 'completed';
  result: string | null;
  summary?: InningsSummary | null;
};

export type MatchDetail = MatchSummary & { innings: InningsItem[] };

// Messages the WebSocket sends. Unknown types must be ignored.
export type ServerMessage =
  | Ball
  | { type: 'replay_complete'; match_id: string; last_seq: number }
  | { type: 'error'; code: string; message: string }
  | { type: string; [key: string]: unknown };

export type User = { id: string; email: string; name: string; role: 'fan' | 'admin'; created_at: string };
export type AuthResponse = { token: string; user: User };
export type MyAuthResponse = AuthResponse & { has_password: boolean };

export type Bucket = '0-5' | '6-10' | '11+';

export type Prediction = {
  id: number;
  match_id: string;
  innings: number;
  /** 0-based, like the ball labels */
  over: number;
  bucket: Bucket;
  actual_runs: number | null;
  points: number | null;
  status: 'open' | 'scored' | 'void';
  created_at: string;
};

/** GET /api/matches/:id/predictions/me: the last 50, and the points of all */
export type MyPredictions = { predictions: Prediction[]; total_points: number };

export type LeaderboardRow = { rank: number; user_id: string; name: string; points: number; predictions: number; exact: number };
export type LeaderboardResponse = { match_id: string; leaderboard: LeaderboardRow[]; me?: { rank: number; points: number } };

export type ChatMessage = { id: number; match_id: string; user: { id: string; name: string }; text: string; created_at: string };

// POST /api/matches/:id/ask. `facts_used` are the figures the answer was built from, shown as chips.
export type FactChip = { key: string; label: string; value: string };
export type AskAnswer = { answer: string; refused: boolean; facts_used: FactChip[]; as_of_seq: number };

// GET /api/status, and what POST /api/matches/:id/simulate returns.
export type ServerStatus = {
  db: boolean;
  uptime_s: number;
  ws_clients: number;
  version: string;
  /** "Sign in with MyAuth" is set up on this server */
  myauth: boolean;
  simulator: Record<string, { running: boolean; finished: boolean; last_ball_age_ms: number | null }>;
};
export type SimResult = { match_id: string; status: 'running' | 'paused' | 'completed'; last_seq: number; balls_added: number };

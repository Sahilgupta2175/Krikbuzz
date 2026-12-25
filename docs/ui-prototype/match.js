// A simulated match, so that every number on every screen agrees. Preview only: the real app gets its balls from the server.
const TEAMS = [
  ['Mumbai Monsoons', '#00767E', '#5AD1D8', 'A. Rao,K. Mehta,V. Naik,D. Kulkarni,P. Sawant,N. Desai,M. Joshi,T. Patkar,S. Wagle,H. Bhonsle,L. Dhuri'],
  ['Delhi Dynamos', '#4A7A12', '#B5DB6B', 'R. Malhotra,S. Bhasin,T. Arora,G. Khurana,M. Sethi,J. Anand,B. Tandon,C. Grover,H. Walia,Y. Suri,P. Kakkar'],
  ['Chennai Cyclones', '#2460D8', '#9CC0FF', 'V. Krishnan,S. Narayanan,M. Subbu,R. Venkat,K. Ganesh,A. Murali,D. Selvam,P. Ramesh,N. Balaji,T. Chandran,G. Anbu'],
  ['Kolkata Comets', '#7A1259', '#F07FC4', 'S. Banerjee,A. Mukherjee,D. Chatterjee,R. Dasgupta,P. Sengupta,T. Ghoshal,B. Sarkar,M. Bhowmik,K. Haldar,N. Pal,J. Roy'],
  ['Bengaluru Blazers', '#43258C', '#AC8FF2', 'N. Gowda,S. Hegde,K. Shetty,M. Bhat,R. Poojary,A. Kamath,V. Nayak,P. Acharya,D. Shenoy,H. Rai,T. Kini'],
  ['Hyderabad Hawks', '#633208', '#DC9A52', 'A. Reddy,K. Naidu,S. Varma,P. Chowdary,M. Goud,R. Prasad,V. Raju,N. Sastry,D. Yadagiri,B. Mohan,T. Srinu'],
].map(([name, kit, lift, p]) => ({ name, city: name.split(' ')[0], kit, lift, players: p.split(',') }));
const PAIRINGS = [[5, 0], [2, 3], [4, 1], [0, 2], [3, 5], [1, 4]];

const random = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const cap = (t) => t[0].toUpperCase() + t.slice(1);

class Innings {
  constructor(bat, bowl, target = null) { Object.assign(this, { bat, bowl, target, D: [], r: 0, w: 0, l: 0, st: bat.players[0], ns: bat.players[1], next: 2 }); }
  get over() { return this.l >= 120 || this.w >= 10 || (this.target !== null && this.r >= this.target); }
  bowlOne(R, force) {
    const over = Math.floor(this.l / 6), bw = this.bowl.players[6 + (over % 5)], x = R();
    const d = { over, bw, bat: this.st, runs: 0, x: 0, w: false, legal: true, lab: '', at: Date.now() };
    const pick = force ?? (x < 0.03 ? 'wd' : x < 0.31 ? 0 : x < 0.63 ? 1 : x < 0.71 ? 2 : x < 0.845 ? 4 : x < 0.915 ? 6 : x < 0.96 ? 'W' : 1);
    if (pick === 'wd') { d.legal = false; d.x = 1; d.lab = 'wd'; this.r++; }
    else {
      if (pick === 'W') { d.w = true; d.lab = 'W'; d.out = this.st; d.how = R() < 0.6 ? 'caught' : R() < 0.5 ? 'bowled' : 'lbw'; this.w++; this.st = this.bat.players[this.next++] ?? null; }
      else { d.runs = +pick; d.lab = d.runs ? String(d.runs) : ''; this.r += d.runs; if (d.runs % 2) [this.st, this.ns] = [this.ns, this.st]; }
      if (++this.l % 6 === 0) [this.st, this.ns] = [this.ns, this.st];
    }
    Object.assign(d, { r: this.r, wk: this.w, l: this.l, st: this.st, ns: this.ns, i: this.D.length }); this.D.push(d); return d;
  }
  inOver(k) { return this.D.filter((d) => d.over === k); }
  at(l) { return l <= 0 ? { r: 0, wk: 0 } : this.D.findLast((d) => d.l <= l) ?? { r: 0, wk: 0 }; }
}

const sum = (D) => D.reduce((t, d) => t + d.runs + d.x, 0), wks = (D) => D.filter((d) => d.w).length, legal = (D) => D.filter((d) => d.legal).length;
const ov = (l) => `${Math.floor(l / 6)}.${l % 6}`;
const batting = (I, n) => { const list = I.D.filter((d) => d.bat === n && d.legal); return { list, r: list.reduce((t, d) => t + d.runs, 0), b: list.length, f4: list.filter((d) => d.runs === 4).length, f6: list.filter((d) => d.runs === 6).length, out: I.D.find((d) => d.out === n) }; };
const bowling = (I, n) => { const D = I.D.filter((d) => d.bw === n), b = legal(D); let m = 0; for (const k of new Set(D.map((d) => d.over))) { const o = I.inOver(k); if (legal(o) === 6 && sum(o) === 0) m++; } return { w: wks(D), r: sum(D), o: ov(b), m, e: b ? (sum(D) / (b / 6)).toFixed(2) : '0.00', b }; };
const extras = (I) => I.D.reduce((t, d) => t + d.x, 0);

function headline(o) { // the rules of web/src/lib/story.ts, shortened
  const f = o.filter((d) => d.runs === 4).length, x = o.filter((d) => d.runs === 6).length, w = wks(o), r = sum(o);
  const n = (k, a, b) => (k === 1 ? 'a ' + a : WORDS[k] + ' ' + b), hits = [x && n(x, 'six', 'sixes'), f && n(f, 'four', 'fours')].filter(Boolean).join(' and ');
  if (w) return r === 0 ? (w === 1 ? 'A wicket maiden.' : cap(n(w, 'wicket', 'wickets')) + ' and not a run.') : hits ? `${cap(hits)}, and ${n(w, 'wicket', 'wickets')}.` : cap(n(w, 'wicket', 'wickets')) + ' in the over.';
  if (r === 0) return 'Not a run from the over.';
  if (hits) return x && f ? cap(hits) + '.' : cap(hits) + ' in the over.';
  return r <= 3 ? `Only ${WORDS[r]} ${r === 1 ? 'run' : 'runs'}.` : `${cap(WORDS[r] ?? String(r))} runs, no boundary.`;
}
const say = (d) => d.w ? `Out! ${d.out} is ${d.how}, ${d.bw} strikes.` : !d.legal ? `Wide from ${d.bw}.` : d.runs === 4 ? `Four. ${d.bat} finds the boundary.` : d.runs === 6 ? `Six. ${d.bat} hits ${d.bw} for 6.` : d.runs === 0 ? `Dot ball from ${d.bw} to ${d.bat}.` : `${d.runs} to ${d.bat} off ${d.bw}.`;
const AI_LINES = { 6: ['{b} sends it all the way. Six more.', 'Clean from {b}, and that is six.'], 4: ['{b} pierces the field for four.', 'Four more to {b}. {o} will not enjoy that.'], 0: ['{o} keeps {b} quiet.', 'Nothing off that one for {b}.'], 1: ['{b} turns the strike over.', 'Just the single to {b}.'], 2: ['{b} comes back for the second.', 'Two to {b}, good running.'] };
const aiLine = (d) => { const L = AI_LINES[d.w || !d.legal ? '' : d.runs]; return L ? L[d.i % L.length].replace('{b}', d.bat).replace('{o}', d.bw) : null; };

function moments(I, first) {
  const M = [];
  for (const d of I.D) {
    if (d.w) { const f = batting(I, d.out); M.push({ d, kind: 'w', text: `<b>${d.out} out for ${f.r}</b>, ${d.how}, ${d.r}/${d.wk}` }); }
    if (d.runs === 6) M.push({ d, kind: 'b', text: `<b>Six</b> by ${d.bat} off ${d.bw}` });
    if (d.legal && d.l % 6 === 0) { const o = I.inOver(d.over); if (sum(o) >= 15) M.push({ d, over: true, kind: 'o', text: `<b>${sum(o)} off over ${d.over + 1}</b>, bowled by ${d.bw}` }); if (sum(o) === 0) M.push({ d, over: true, kind: 'o', text: `<b>A maiden</b> by ${d.bw}` }); }
  }
  if (first) { let best = null; for (let k = 0; k < Math.floor(I.l / 6); k++) { const s = sum(I.inOver(k)) - sum(first.inOver(k)); if (!best || Math.abs(s) > Math.abs(best.s)) best = { k, s }; } if (best && Math.abs(best.s) > 5) M.push({ d: I.inOver(best.k).at(-1), over: true, kind: 'o', text: `<b>Biggest swing: over ${best.k + 1}</b>, ${Math.abs(best.s)} runs ${best.s > 0 ? I.bat.city : I.bowl.city}'s way` }); }
  return M.sort((a, b) => b.d.i - a.d.i);
}

const Match = {
  n: 225, R: random(11), inn: [], result: null, rest: 0,
  get I() { return this.inn.at(-1); }, get first() { return this.inn.length === 2 ? this.inn[0] : null; },
  /** the match of the specification: Mumbai chasing Hyderabad, over 12 in progress */
  opening() {
    for (let s = 1; ; s++) {
      const R = random(s), A = new Innings(TEAMS[5], TEAMS[0]); while (!A.over) A.bowlOne(R);
      if (A.l < 120 || A.r < 162 || A.r > 180) continue;
      const B = new Innings(TEAMS[0], TEAMS[5], A.r + 1); while (B.l < 68 && !B.over) B.bowlOne(R);
      const o = B.inOver(10); if (B.r < 90 || B.r > 99 || B.w !== 3 || wks(o) || sum(o) < 14 || !o.some((d) => d.runs === 6) || !B.inOver(11).some((d) => d.runs === 4)) continue;
      const t = Date.now(); [...A.D, ...B.D].reverse().forEach((d, i) => (d.at = t - i * 2600));
      this.inn = [A, B]; return;
    }
  },
  start(pair, overs = 17) { const [a, b] = pair; this.n++; this.result = null; this.rest = 0; const A = new Innings(TEAMS[a], TEAMS[b]); while (A.l < overs * 6 && !A.over) A.bowlOne(this.R); this.inn = [A]; },
  /** returns what happened: {ball} | {innings} | {result} | {match} | null */
  tick(force) {
    if (this.rest > 0) { this.rest--; return null; }
    if (this.result) { this.start(PAIRINGS[this.n % PAIRINGS.length]); return { match: true }; }
    const I = this.I;
    if (I.over) { this.inn.push(new Innings(I.bowl, I.bat, I.r + 1)); return { innings: true }; }
    const ball = I.bowlOne(this.R, force);
    if (I.over) { this.rest = 2; if (this.first) { this.rest = 5; const won = I.r >= I.target; this.result = won ? `${I.bat.name} won by ${plural(10 - I.w, 'wicket')}` : I.r === I.target - 1 ? 'Match tied' : `${I.bowl.name} won by ${plural(I.target - 1 - I.r, 'run')}`; } }
    return { ball };
  },
};
Match.opening();

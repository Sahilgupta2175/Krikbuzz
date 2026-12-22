// How an over is named outside the chart: in the address bar (?over=36.18) and inside a chat message.
// The innings number is part of it because the demo's matches follow one another in the same feed.
export type OverRef = { innings: number; /** 0-based */ over: number };

export const overParam = (r: OverRef) => `${r.innings}.${r.over + 1}`;

export function readOverParam(value: string | null): OverRef | null {
  const m = /^(\d{1,7})\.(\d{1,3})$/.exec(value ?? '');
  if (!m || Number(m[1]) < 1 || Number(m[2]) < 1) return null;
  return { innings: Number(m[1]), over: Number(m[2]) - 1 };
}

// Only the reference travels in the message. The figures shown beside it are looked up in the recorded balls,
// so nobody can post a made-up score that looks official.
export const withOver = (r: OverRef, text: string) => `[Over ${r.over + 1}, innings ${r.innings}] ${text}`.trim();

export function readChatOver(text: string): { ref: OverRef | null; text: string } {
  const m = /^\[Over (\d{1,3}), innings (\d{1,7})\]\s*/.exec(text);
  const ref = m && readOverParam(`${m[2]}.${m[1]}`);
  return ref ? { ref, text: text.slice(m[0].length) } : { ref: null, text };
}

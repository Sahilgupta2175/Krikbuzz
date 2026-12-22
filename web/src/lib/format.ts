// The demo match loops forever with the innings number always counting up: innings 1-2 are match 1,
// 3-4 are match 2 and so on (docs/13 section 4).
export const matchNumber = (innings: number) => Math.ceil(innings / 2);
export const inningsInMatch = (innings: number) => ((innings - 1) % 2) + 1;

/** Local wall-clock time as HH:MM (24 hour), for "saved at 20:14" */
export const formatClock = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** The time alone for today, with the date in front for any other day: "21 Dec, 07:41" */
export const formatWhen = (ms: number, now = Date.now()) => {
  const d = new Date(ms);
  const today = d.toDateString() === new Date(now).toDateString();
  return today ? formatClock(ms) : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${formatClock(ms)}`;
};

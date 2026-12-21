// The demo match loops forever with the innings number always counting up: innings 1-2 are match 1,
// 3-4 are match 2 and so on (docs/13 section 4).
export const matchNumber = (innings: number) => Math.ceil(innings / 2);
export const inningsInMatch = (innings: number) => ((innings - 1) % 2) + 1;

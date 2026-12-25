const PATHS = {
  live: 'M4 19V11M9.3 19V5M14.7 19v-9M20 19V8',
  scorecard: 'M4 6h16M4 12h16M4 18h10',
  predict: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
  chat: 'M4 5h16v11H11l-4 4v-4H4z',
  ask: 'M9 9.500a3 3 0 1 1 4.200 2.700c-.8.400-1.200 1-1.200 1.800M12 17.500v.010M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19z',
  prev: 'M14 6l-6 6 6 6',
  next: 'M10 6l6 6-6 6',
  down: 'M7 10l5 5 5-5',
  close: 'M6 6l12 12M18 6L6 18',
  copy: 'M11 8h6a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2',
  tick: 'M5 13l5 5 9-11',
  alert: 'M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zM12 7v6M12 16.500v.010',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
} as const;
export type IconName = keyof typeof PATHS;

/** Decorative: the words beside it, or the control's own name, say what it means */
export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" style={{ width: size, height: size }}>
    <path d={PATHS[name]} />
  </svg>
);

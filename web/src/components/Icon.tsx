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
  bell: 'M6 9.500a6 6 0 0 1 12 0c0 4.500 1.800 6 2 6.500H4c.200-.500 2-2 2-6.500zM10 19.500a2.200 2.200 0 0 0 4 0',
  sun: 'M12 7.800a4.200 4.200 0 1 0 0 8.400 4.200 4.200 0 0 0 0-8.400zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  moon: 'M20 14.200A8.300 8.300 0 0 1 9.800 4 8.300 8.300 0 1 0 20 14.200z',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zM9 14.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z',
  control: 'M5 5.500v13l9-6.500zM18.500 5.500v13',
  leave: 'M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M10.500 12H20M16.500 8.500L20 12l-3.500 3.500',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
} as const;
export type IconName = keyof typeof PATHS;

/** Decorative: the words beside it, or the control's own name, say what it means */
export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" style={{ width: size, height: size }}>
    <path d={PATHS[name]} />
  </svg>
);

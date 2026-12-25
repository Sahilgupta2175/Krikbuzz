import { Link } from 'react-router';

const ROWS = [5, 9, 13, 17, 21];

export const Wordmark = () => (
  <Link to="/" aria-label="Krikbuzz Live, all matches" className="wordmark shrink-0">
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <g transform="rotate(17 13 13)" strokeWidth="1.5" strokeLinecap="round">
        <path d="M13 1a12 12 0 0 0 0 24z" fill="var(--accent)" />
        <path d="M13 1a12 12 0 0 1 0 24z" fill="var(--sec2)" />
        <path d={ROWS.map((y) => `M9.4 ${y}h2`).join('')} stroke="var(--on-accent)" />
        <path d={ROWS.map((y) => `M14.6 ${y}h2`).join('')} stroke="var(--accent)" />
      </g>
    </svg>
    krikbuzz
  </Link>
);

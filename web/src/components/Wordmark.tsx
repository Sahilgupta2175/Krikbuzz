import { Link } from 'react-router';

export function Wordmark() {
  return (
    <Link
      to="/"
      aria-label="Krikbuzz Live, all matches"
      className="tap shrink-0 gap-1.5 font-display text-[30px] leading-none font-bold tracking-[-0.07em] italic tab:gap-2.5 tab:text-4xl"
    >
      <svg aria-hidden="true" viewBox="0 0 36 36" className="size-7 tab:size-8.5">
        <circle fill="#de4326" cx="18" cy="18" r="17.5" />
        <g fill="none" stroke="#fbf6e9" strokeWidth="1.45" transform="rotate(38 18 18)">
          <path d="M17 .5Q11 17 17 35.5M21 .8Q15 18 21 35" />
          <path d="M13 2Q7 17 13 34M25 2Q19 18 25 34" strokeDasharray="2.4 1.8" />
        </g>
      </svg>
      krikbuzz
    </Link>
  );
}

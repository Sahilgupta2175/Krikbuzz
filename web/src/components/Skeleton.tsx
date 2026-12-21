// Loading placeholder (M7). Decorative, so it is hidden from screen readers; the surrounding region says "busy".
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-sm bg-surface-3 ${className}`} />;
}

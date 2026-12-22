// Loading placeholder: the same hatching that marks an over still to be bowled. Decorative, so it is hidden from
// screen readers; the surrounding region says "busy".
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`hatch animate-wait ${className}`} />;
}

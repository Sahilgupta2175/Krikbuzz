import { BallChip } from '../../components/BallChip';
import { useLiveMatch } from '../../stores/live-match';

// Every delivery of the over currently being bowled, oldest first
export function ThisOver() {
  const balls = useLiveMatch((s) => s.balls);
  const last = balls.at(-1);
  if (!last) return null;
  const inOver = balls.filter((b) => b.innings === last.innings && b.over === last.over);

  return (
    <section aria-label={`Over ${last.over + 1}`} className="flex items-center gap-3 overflow-x-auto rounded-md border border-border-subtle bg-surface-1 px-4 py-3">
      <h2 className="shrink-0 text-sm font-medium text-secondary">Over {last.over + 1}</h2>
      <ol className="flex gap-2">
        {inOver.map((b) => (
          <li key={b.seq}>
            <BallChip ball={b} />
          </li>
        ))}
      </ol>
    </section>
  );
}

export type InningsOption = { innings: number; label: string };

/** Which innings a chart or a scorecard shows */
export function InningsChoice({ choices, value, onChange }: { choices: InningsOption[]; value: number; onChange: (innings: number) => void }) {
  return (
    <div role="group" aria-label="Innings" className="flex w-full flex-wrap gap-x-6">
      {choices.map((c) => {
        const chosen = c.innings === value;
        return (
          <button
            key={c.innings}
            type="button"
            aria-pressed={chosen}
            onClick={() => onChange(c.innings)}
            className={`tap text-sm tabular-nums ${chosen ? 'font-bold text-red underline decoration-2 underline-offset-[6px]' : 'text-quiet hover:text-ink'}`}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

import { useRef, type KeyboardEvent, type ReactNode } from 'react';

/** `count` is how many new things wait in a section. It hangs over the corner of the name, so the names never move. */
export type TabDef = { id: string; label: string; count?: number };

// The section line of the programme. Accessible tabs: roving tabindex, arrow keys, Home and End. On a phone it sits
// at the bottom within thumb reach; from tablet width up it runs under the masthead, so it never moves.
export function TabList({ tabs, value, onChange }: { tabs: TabDef[]; value: string; onChange: (id: string) => void }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value);
    const move = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (move === null) return;
    e.preventDefault();
    const target = tabs[(move + tabs.length) % tabs.length] as TabDef;
    onChange(target.id);
    refs.current[target.id]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Match sections"
      className="fixed inset-x-0 bottom-0 z-20 flex justify-between border-t-2 border-ink bg-paper px-1 pb-[env(safe-area-inset-bottom)] tab:static tab:justify-start tab:gap-7 tab:border-t-0 tab:border-b tab:border-rule tab:px-0"
    >
      {tabs.map((t) => {
        const selected = t.id === value;
        const count = t.count ? (t.count > 9 ? '9+' : String(t.count)) : null;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            id={`tab-${t.id}`}
            role="tab"
            type="button"
            aria-label={count ? `${t.label} ${count} new` : undefined}
            aria-selected={selected}
            aria-controls={`panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={onKeyDown}
            className={`relative min-h-14 flex-auto px-1 text-xs outline-offset-[-3px] sm:text-[13px] tab:min-h-12 tab:flex-none tab:px-0 tab:text-[15px] tab:outline-offset-3 ${
              selected
                ? 'font-bold text-red before:absolute before:inset-x-1.5 before:top-[-2px] before:h-1 before:bg-red tab:before:inset-x-0 tab:before:top-auto tab:before:bottom-[-1px] tab:before:h-[3px]'
                : 'text-quiet hover:text-ink'
            }`}
          >
            <span className="relative">
              {t.label}
              {count && (
                <>
                  {' '}
                  <span className="absolute bottom-full left-full -ml-1.5 min-w-4 bg-ink px-1 text-center text-[11px] leading-4 font-bold text-paper tabular-nums tab:-mb-1 tab:-ml-0.5">{count}</span>
                </>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ value, children }: { value: string; children: ReactNode }) {
  return (
    <div key={value} role="tabpanel" id={`panel-${value}`} aria-labelledby={`tab-${value}`} tabIndex={0} className="animate-fade outline-offset-8">
      {children}
    </div>
  );
}

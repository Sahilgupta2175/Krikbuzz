import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export type TabDef = { id: string; label: string };

// Accessible tabs (docs/03 section 11): roving tabindex, arrow keys, Home and End. On a phone the bar sits
// at the bottom within thumb reach; from tablet width up it is part of the page.
export function Tabs({ tabs, value, onChange, panelFor }: {
  tabs: TabDef[]; value: string; onChange: (id: string) => void; panelFor: (id: string) => ReactNode;
}) {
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
    <>
      <div
        role="tablist"
        aria-label="Match sections"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border-subtle bg-surface-1 pb-[env(safe-area-inset-bottom)] md:static md:z-auto md:rounded-md md:border md:pb-0"
      >
        {tabs.map((t) => {
          const selected = t.id === value;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              id={`tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.id)}
              onKeyDown={onKeyDown}
              className={`min-h-14 flex-1 px-2 text-sm font-medium md:min-h-12 ${selected ? 'border-t-2 border-accent bg-surface-2 text-accent md:border-t-0 md:border-b-2' : 'border-t-2 border-transparent text-secondary hover:bg-surface-2 md:border-t-0 md:border-b-2'}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`panel-${value}`} aria-labelledby={`tab-${value}`} tabIndex={0} className="space-y-4 focus-visible:outline-offset-4">
        {panelFor(value)}
      </div>
    </>
  );
}

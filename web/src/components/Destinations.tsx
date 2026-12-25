import { Icon, type IconName } from './Icon';
import { moveFocus } from './Segments';

const ALL = [
  ['live', 'Live'],
  ['scorecard', 'Scorecard'],
  ['predict', 'Predict'],
  ['chat', 'Chat'],
  ['ask', 'Ask'],
] as const satisfies readonly (readonly [IconName, string])[];
export type Destination = (typeof ALL)[number][0];

/** The five places inside a match: a bar under the thumb, from 1024 px words at the top of the right side */
export function Destinations({ value, newInChat, onChange }: { value: Destination; newInChat: number; onChange: (to: Destination) => void }) {
  return (
    <nav aria-label="Match">
      <div role="tablist" tabIndex={-1} aria-label="Match sections" className="tabs" onKeyDown={(e) => moveFocus(e, (i) => onChange((ALL[i] as (typeof ALL)[number])[0]))}>
        {ALL.map(([id, label]) => {
          const count = id === 'chat' && newInChat > 0 ? (newInChat > 9 ? '9+' : String(newInChat)) : null;
          return (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-label={count ? `${label} ${count} new` : undefined}
              aria-selected={id === value}
              aria-controls={`panel-${id}`}
              tabIndex={id === value ? 0 : -1}
              onClick={() => onChange(id)}
            >
              <Icon name={id} />
              {label}
              {count && <span className="count">{count}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

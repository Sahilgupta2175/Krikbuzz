import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { OverMarks } from '../src/components/BallMark';
import { ConnectionStatus } from '../src/components/ConnectionStatus';
import { Crease } from '../src/features/live/Crease';
import type { Current } from '../src/features/live/use-current';
import { oversOf } from '../src/lib/innings';
import { useLiveMatch } from '../src/stores/live-match';
import { bowl } from './helpers/innings-data';

// Found on the live match: with every ball something on the page moved. What only changes its content keeps its place.
it('a ball lands in the empty place that was waiting for it', () => {
  const view = render(<OverMarks balls={bowl('1 4')} toCome={4} />);
  const places = [...view.container.querySelectorAll('li')];
  view.rerender(<OverMarks balls={bowl('1 4 W')} toCome={3} />);
  expect([...view.container.querySelectorAll('li')]).toEqual(places);
  expect(within(places[2] as HTMLElement).getByRole('img', { hidden: true }).textContent).toBe('W');
});

it('the batters change ends without their lines changing places', () => {
  const show = (codes: string) => {
    const balls = bowl(codes);
    useLiveMatch.setState({ balls });
    return { overs: oversOf(balls, 1, 20) } as Current;
  };
  const view = render(<Crease current={show('0')} />);
  const lines = screen.getAllByRole('listitem');
  expect(lines[0]?.textContent).toContain('A. Rao on strike');
  view.rerender(<Crease current={show('0 1')} />);
  expect(screen.getAllByRole('listitem')).toEqual(lines);
  expect(lines[0]?.textContent).toContain('K. Mehta on strike');
});

it('no style name is also one of Tailwind\'s: "ring" drew a box around "Connecting"', () => {
  render(<ConnectionStatus state="connecting" />);
  expect(screen.getByRole('status').className.split(' ')).not.toContain('ring');
});

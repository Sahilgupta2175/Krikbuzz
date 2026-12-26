import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import { FakeSocket } from './helpers/socket';
import { goLive } from './helpers/live';
import { apiError, aUser, detail, mockApi, renderAt, summary, type Req } from './helpers/render';

let onDelete: (req: Req) => Response | object;
let sent: Req[];
beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  sent = [];
  onDelete = () => ({ deleted: true });
  mockApi({
    '/api/matches': () => ({ matches: [summary()] }),
    '/api/matches/demo': () => ({ match: detail() }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/predictions/me': () => ({ predictions: [], total_points: 0 }),
    '/api/health': () => ({ status: 'ok' }),
    '/api/auth/login': () => apiError(401, 'INVALID_CREDENTIALS'),
    '/api/auth/me': (req) => (sent.push(req), onDelete(req)),
  });
});
const login = () => useAuth.getState().setSession('tok', aUser);

describe('privacy', () => {
  it.each(['/signup', '/settings'])('is explained on a page of its own, reached from %s', async (path) => {
    renderAt(path);
    await userEvent.click(await screen.findByRole('link', { name: 'What we keep about you' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy' })).toBeTruthy();
    for (const fact of [/48 hours/, /AI service/, /one hour/, /Delete your account/]) expect(screen.getAllByText(fact).length).toBeGreaterThan(0);
  });
});

describe('deleting the account', () => {
  const open = async () => {
    login();
    renderAt('/settings');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    return screen.getByRole('dialog', { name: 'Delete your account?' });
  };
  it('asks for the password, deletes, and logs out', async () => {
    const dialog = await open();
    await userEvent.type(within(dialog).getByLabelText('Password'), 'my-password');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete for ever' }));
    await waitFor(() => expect(useAuth.getState().user).toBeNull());
    expect(sent).toEqual([expect.objectContaining({ method: 'DELETE', body: { password: 'my-password' } })]);
    expect(await screen.findByText('Your account is deleted.')).toBeTruthy();
  });
  it('a wrong password says so and keeps the login', async () => {
    onDelete = () => apiError(401, 'INVALID_CREDENTIALS');
    const dialog = await open();
    await userEvent.type(within(dialog).getByLabelText('Password'), 'wrong');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete for ever' }));
    expect((await within(dialog).findByRole('alert')).textContent).toBe('That is not your password.');
    expect(useAuth.getState().user).not.toBeNull();
  });
  it('is not there for a visitor', async () => {
    renderAt('/settings');
    await screen.findByRole('heading', { name: 'Settings' });
    expect(screen.queryByRole('button', { name: 'Delete account' })).toBeNull();
  });
});

describe('small things around the account', () => {
  it('someone who is logged in is sent on from the login page', async () => {
    login();
    renderAt('/login?next=%2Fsettings');
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(useAuth.getState().user).not.toBeNull();
  });
  it('a name may start with an emoji', async () => {
    useAuth.getState().setSession('tok', { ...aUser, name: '🏏 Priya' });
    renderAt('/settings');
    expect((await screen.findByRole('button', { name: /^Account/ })).querySelector('.initial')?.textContent).toBe('🏏');
  });
  it.each(['/settings', '/privacy'])('%s has no axe violations', async (path) => {
    login();
    const { container } = renderAt(path);
    await screen.findByRole('heading', { level: 1 });
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});

describe('the keyboard after a prediction in the small card', () => {
  it('stays in the card, although the choices are replaced by words', async () => {
    login();
    renderAt('/match/demo');
    await goLive(2);
    const card = (await screen.findByRole('heading', { name: 'How many runs in over 2?' })).closest('section') as HTMLElement;
    const choice = within(card).getByRole('radio', { name: /6–10/ });
    choice.focus();
    await act(async () => choice.click());
    expect(within(card).getByText(/Locking in/)).toBeTruthy();
    expect(card.contains(document.activeElement)).toBe(true);
  });
});

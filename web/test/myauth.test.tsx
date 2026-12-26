import { createHash } from 'node:crypto';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { API_URL } from '../src/lib/api';
import { myAuthUrl } from '../src/lib/myauth';
import { useAuth } from '../src/stores/auth';
import { apiError, aUser, mockApi, renderAt, type Req } from './helpers/render';

const button = () => screen.findByRole('button', { name: 'Sign in with MyAuth' });
const axeFinds = async (container: HTMLElement) => (await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })).violations.map((v) => v.id);

let sent: unknown[] = [];
/** Comes back from MyAuth to the tab that left for it. `answers`: what the server says, one for each try */
async function comeBack(answers: (Response | object)[], next = '/settings') {
  sent = [];
  await myAuthUrl(next);
  mockApi({ '/api/auth/myauth/session': (req: Req) => (sent.push(req.body), answers.shift() ?? apiError(500, 'INTERNAL')) });
  return renderAt('/auth/myauth#code=sealed');
}
afterEach(() => sessionStorage.clear());

describe('the button', () => {
  it.each(['/login', '/signup'])('is on %s when the server has MyAuth set up', async (path) => {
    mockApi({ '/api/status': () => ({ myauth: true }) });
    const { container } = renderAt(path);
    expect(await button()).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Terms' })).toBeTruthy();
    expect(await axeFinds(container)).toEqual([]);
  });
  it('is not there when it would lead nowhere', async () => {
    const api = mockApi({ '/api/status': () => ({ myauth: false }) });
    renderAt('/login');
    await waitFor(() => expect(api).toHaveBeenCalled());
    await screen.findByRole('button', { name: 'Log in' });
    expect(screen.queryByRole('button', { name: /MyAuth/ })).toBeNull();
  });
  it('sends only a hash of the secret that stays in this tab', async () => {
    const url = new URL(await myAuthUrl('/me'));
    const kept = JSON.parse(sessionStorage.getItem('krikbuzz.myauth') as string) as { verifier: string; next: string };
    expect(url.href.split('?')[0]).toBe(`${API_URL}/api/auth/myauth/start`);
    expect(url.searchParams.get('challenge')).toBe(createHash('sha256').update(kept.verifier).digest('hex'));
    expect(url.href).not.toContain(kept.verifier);
    expect(kept.next).toBe('/me');
  });
});

describe('back from MyAuth', () => {
  it('stores the session and goes to where the fan was', async () => {
    await comeBack([{ token: 'tok-9', user: aUser, has_password: false }]);
    const { verifier } = JSON.parse(sessionStorage.getItem('krikbuzz.myauth') as string) as { verifier: string };
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(useAuth.getState()).toMatchObject({ token: 'tok-9', user: aUser, hasPassword: false });
    expect(sent).toEqual([{ code: 'sealed', verifier }]);
    expect(sessionStorage.getItem('krikbuzz.myauth')).toBeNull();
  });
  it('replaces an older login instead of being sent away by it', async () => {
    useAuth.getState().setSession('old', aUser);
    await comeBack([{ token: 'new', user: aUser, has_password: false }]);
    await waitFor(() => expect(useAuth.getState().token).toBe('new'));
  });
  it('never leaves this site afterwards', async () => {
    await comeBack([{ token: 't', user: aUser, has_password: false }], '//evil.example');
    mockApi({ '/api/matches': () => ({ matches: [] }), '/api/auth/myauth/session': () => ({ token: 't', user: aUser, has_password: false }) });
    expect(await screen.findByText(/No matches yet/)).toBeTruthy();
  });

  it('asks once for the password of an account with the same email', async () => {
    const { container } = await comeBack([apiError(409, 'PASSWORD_REQUIRED'), apiError(401, 'INVALID_CREDENTIALS'), { token: 'tok', user: aUser, has_password: true }]);
    const input = await screen.findByLabelText('Password', { selector: 'input' });
    expect(screen.getByRole('heading', { level: 1, name: 'Connect your account' })).toBeTruthy();
    expect(await axeFinds(container)).toEqual([]);
    await userEvent.type(input, 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(await screen.findByText('That is not the password of this account.')).toBeTruthy();
    await userEvent.clear(input);
    await userEvent.type(input, 'my-password');
    await userEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(sent.at(-1)).toMatchObject({ code: 'sealed', password: 'my-password' });
    expect(useAuth.getState().hasPassword).toBe(true);
  });

  it.each([
    ['?error=access_denied', /You cancelled/],
    ['?error=login_expired', /took too long/],
    ['?error=failed', /did not work/],
    ['?error=<b>made up</b>', /did not work/],
    ['', /took too long/],
  ])('says what happened: "%s"', async (query, words) => {
    await myAuthUrl('/me');
    const api = mockApi({});
    const { container } = renderAt(`/auth/myauth${query}`);
    expect((await screen.findByRole('alert')).textContent).toMatch(words);
    expect(screen.getByRole('link', { name: 'Back to log in' }).getAttribute('href')).toBe('/login?next=%2Fme');
    expect(api).not.toHaveBeenCalled();
    expect(await axeFinds(container)).toEqual([]);
  });
  it('somebody who is still logged in is not told otherwise, and goes back to their page', async () => {
    useAuth.getState().setSession('tok', aUser);
    await myAuthUrl('/settings');
    mockApi({});
    renderAt('/auth/myauth?error=access_denied');
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('The sign-in did not finish');
    expect(screen.getByRole('link', { name: 'Go back' }).getAttribute('href')).toBe('/settings');
  });
  it('a code that this tab did not ask for is not sent anywhere', async () => {
    const api = mockApi({});
    renderAt('/auth/myauth#code=planted');
    expect((await screen.findByRole('alert')).textContent).toMatch(/another tab/);
    expect(api).not.toHaveBeenCalled();
  });
  it('an address that belongs to somebody else says so', async () => {
    await comeBack([apiError(409, 'EMAIL_TAKEN')]);
    expect((await screen.findByRole('alert')).textContent).toMatch(/already belongs to another account/);
  });
});

describe('deleting an account that has no password', () => {
  const open = async (answer: Response | object) => {
    useAuth.getState().setSession('tok', aUser, false);
    sent = [];
    mockApi({ '/api/auth/me': (req) => (sent.push(req.body), answer) });
    renderAt('/settings');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    expect(screen.queryByLabelText('Password')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Delete for ever' }));
  };
  it('asks for none', async () => {
    await open({ deleted: true });
    expect(await screen.findByText('Your account is deleted.')).toBeTruthy();
    expect(sent).toEqual([{}]);
  });
  it('asks for a fresh sign-in when the last one is too long ago', async () => {
    await open(apiError(403, 'SIGN_IN_AGAIN'));
    expect(await screen.findByRole('button', { name: 'Sign in with MyAuth again' })).toBeTruthy();
    expect(useAuth.getState().user).not.toBeNull();
  });
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useAuth } from '../src/stores/auth';
import { aUser, apiError, mockApi, renderAt } from './helpers/render';

const fill = async (labels: Record<string, string>) => {
  for (const [label, value] of Object.entries(labels)) await userEvent.type(await screen.findByLabelText(label), value); // the page loads on demand
};

describe('Login and signup pages', () => {
  it('signs up, stores the session and returns to where the fan was', async () => {
    const api = mockApi({
      '/api/auth/signup': () => ({ token: 'tok-1', user: aUser }),
      '/api/matches': () => ({ matches: [] }),
      '/api/matches/demo': () => new Promise(() => undefined),
    });
    renderAt('/signup?next=%2Fmatch%2Fdemo%3Ftab%3Dpredict');
    await fill({ Name: 'Priya', Email: 'priya@example.com', Password: 'a-long-passphrase' });
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(useAuth.getState().token).toBe('tok-1'));
    expect(useAuth.getState().user?.name).toBe('Priya');
    const post = api.mock.calls.find(([url]) => String(url).endsWith('/api/auth/signup'));
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ name: 'Priya', email: 'priya@example.com', password: 'a-long-passphrase' });
    expect(await screen.findByLabelText('Loading the match')).toBeTruthy(); // landed on the match page
  });

  it('logs in and goes home when there is no next', async () => {
    mockApi({ '/api/auth/login': () => ({ token: 'tok-2', user: aUser }), '/api/matches': () => ({ matches: [] }) });
    renderAt('/login');
    await fill({ Email: 'priya@example.com', Password: 'whatever-it-is' });
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText(/No matches yet/)).toBeTruthy();
    expect(useAuth.getState().token).toBe('tok-2');
  });

  it('never redirects to another site after login (open redirect)', async () => {
    mockApi({ '/api/auth/login': () => ({ token: 'tok', user: aUser }), '/api/matches': () => ({ matches: [] }) });
    renderAt('/login?next=%2F%2Fevil.example');
    await fill({ Email: 'priya@example.com', Password: 'whatever-it-is' });
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText(/No matches yet/)).toBeTruthy(); // the home page, not evil.example
  });

  it('shows a wrong password as one clear message', async () => {
    mockApi({ '/api/auth/login': () => apiError(401, 'INVALID_CREDENTIALS') });
    renderAt('/login');
    await fill({ Email: 'priya@example.com', Password: 'wrong-password' });
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Incorrect email or password.');
    expect(useAuth.getState().token).toBeNull();
  });

  it('puts the server\'s field errors next to the fields', async () => {
    mockApi({
      '/api/auth/signup': () =>
        new Response(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'password', message: 'This password is too common' }] } }), {
          status: 400, headers: { 'Content-Type': 'application/json' },
        }),
    });
    renderAt('/signup');
    await fill({ Name: 'Priya', Email: 'priya@example.com', Password: 'password123' });
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    const field = await screen.findByLabelText('Password', { selector: 'input' });
    await waitFor(() => expect(field.getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getByText('This password is too common').id).toBe(field.getAttribute('aria-describedby')); // and nothing dangling
  });

  it('says an email is taken in plain words', async () => {
    mockApi({ '/api/auth/signup': () => apiError(409, 'EMAIL_TAKEN') });
    renderAt('/signup');
    await fill({ Name: 'Priya', Email: 'priya@example.com', Password: 'a-long-passphrase' });
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/already registered/);
  });

  it('can show and hide the password', async () => {
    mockApi({});
    renderAt('/login');
    const input = await screen.findByLabelText('Password', { selector: 'input' });
    expect(input.getAttribute('type')).toBe('password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.getAttribute('type')).toBe('text');
  });

  it('links between the two forms and keeps the return path', async () => {
    mockApi({});
    renderAt('/login?next=%2Fmatch%2Fdemo');
    expect((await screen.findByRole('link', { name: 'Create an account' })).getAttribute('href')).toBe('/signup?next=%2Fmatch%2Fdemo');
  });
});

describe('Header', () => {
  it('shows Log in for a visitor and the name for a fan, who logs out from their page', async () => {
    mockApi({ '/api/matches': () => ({ matches: [] }) });
    const view = renderAt('/');
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeTruthy();
    view.unmount();

    useAuth.getState().setSession('tok', aUser);
    renderAt('/');
    expect(await screen.findByText('Priya')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /^Account/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(useAuth.getState().token).toBeNull();
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeTruthy();
  });

  it('hides the Log in link on the login page itself', async () => {
    mockApi({});
    renderAt('/login');
    await screen.findByRole('button', { name: 'Log in' });
    expect(screen.queryByRole('link', { name: 'Log in' })).toBeNull();
  });

  it('logs the fan out when the API says the token is no longer valid', async () => {
    useAuth.getState().setSession('expired', aUser);
    mockApi({ '/api/matches': () => apiError(401, 'UNAUTHENTICATED') });
    renderAt('/');
    await waitFor(() => expect(useAuth.getState().token).toBeNull());
  });

  it('sends the token with every request', async () => {
    useAuth.getState().setSession('tok-abc', aUser);
    const api = mockApi({ '/api/matches': () => ({ matches: [] }) });
    renderAt('/');
    await screen.findByText(/No matches yet/);
    const headers = api.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok-abc');
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';

const jsonResponse = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

describe('App shell', () => {
  it('shows a loading state, then the online status when /api/health returns ok', async () => {
    const fetchMock = vi.fn<typeof fetch>(() => jsonResponse({ status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);

    expect(screen.getByLabelText('Checking the live service')).toBeTruthy();
    expect(await screen.findByText('Live service is online')).toBeTruthy();
    expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/\/api\/health$/);
  });

  it('shows an alert with a working retry when the API is unreachable', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => Promise.reject(new TypeError('network down')))
      .mockImplementation(() => jsonResponse({ status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);

    expect((await screen.findByRole('alert')).textContent).toMatch(/can't reach the live service/);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Live service is online')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('treats an API error envelope as down', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ error: { code: 'INTERNAL', message: 'boom' } }, 500)));
    render(<App />);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('has a skip link, one h1 and a labelled status region', () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ status: 'ok' })));
    render(<App />);
    expect(screen.getByRole('link', { name: 'Skip to content' }).getAttribute('href')).toBe('#main');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('status')).toBeTruthy();
  });
});

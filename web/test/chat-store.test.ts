import { beforeEach, describe, expect, it } from 'vitest';
import { useChat } from '../src/stores/chat';
import type { ChatMessage } from '../src/types/api';

const msg = (id: number, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id, match_id: 'demo', user: { id: 'u', name: 'Asha' }, text: `m${id}`, created_at: '2026-12-23T10:00:00.000Z', ...over,
});
const ids = () => useChat.getState().messages.map((m) => m.id);

beforeEach(() => useChat.getState().reset('demo'));

describe('chat store', () => {
  it('keeps messages in id order and keeps a message once', () => {
    for (const id of [3, 1, 2, 2, 3]) useChat.getState().add(msg(id));
    expect(ids()).toEqual([1, 2, 3]);
  });

  it('mixes loaded history with messages that arrived live meanwhile, without repeats', () => {
    useChat.getState().add(msg(7));
    useChat.getState().add(msg(8));
    useChat.getState().merge([msg(5), msg(6), msg(7)]);
    expect(ids()).toEqual([5, 6, 7, 8]);
  });

  it('ignores a message that belongs to another match', () => {
    useChat.getState().add(msg(1, { match_id: 'other' }));
    expect(ids()).toEqual([]);
  });

  it('is emptied by reset, so one match never shows another match\'s chat', () => {
    useChat.getState().add(msg(1));
    useChat.getState().reset('other');
    expect(ids()).toEqual([]);
    useChat.getState().add(msg(2, { match_id: 'other' }));
    expect(ids()).toEqual([2]);
  });

  it('keeps only the latest 200 so a busy match uses flat memory', () => {
    useChat.getState().merge(Array.from({ length: 260 }, (_, i) => msg(i + 1)));
    expect(useChat.getState().messages).toHaveLength(200);
    expect(ids()[0]).toBe(61);
    expect(ids().at(-1)).toBe(260);
  });

  it('adding a known message returns the very same list (no needless re-render)', () => {
    useChat.getState().add(msg(1));
    const before = useChat.getState().messages;
    useChat.getState().add(msg(1));
    expect(useChat.getState().messages).toBe(before);
  });
});

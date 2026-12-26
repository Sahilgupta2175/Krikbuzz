import { vi } from 'vitest';

/** A browser's push service, driven by the test */
export const push = {
  steps: [] as string[],
  permission: 'default' as NotificationPermission,
  answer: 'granted' as NotificationPermission,
  current: null as { unsubscribe: () => Promise<boolean> } | null,
  registered: true,
};

export const pushManager = {
  getSubscription: async () => push.current,
  subscribe: async (options: object) => {
    push.steps.push('subscribe ' + JSON.stringify(options));
    push.current = {
      unsubscribe: async () => {
        push.steps.push('unsubscribe');
        push.current = null;
        return true;
      },
      toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }),
    } as typeof push.current;
    return push.current;
  },
};

export function browserWithPush() {
  Object.assign(push, { steps: [], permission: 'default', answer: 'granted', current: null, registered: true });
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', {
    get permission() {
      return push.permission;
    },
    requestPermission: async () => {
      push.steps.push('ask');
      return (push.permission = push.answer);
    },
  });
  const registration = { pushManager };
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => (push.registered ? registration : undefined), ready: Promise.resolve(registration) } });
  return () => void Reflect.deleteProperty(navigator, 'serviceWorker');
}

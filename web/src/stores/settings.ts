import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Choices = {
  theme: 'light' | 'dark';
  motion: 'normal' | 'less';
  celebrations: boolean;
  /** What a screen reader is told without asking */
  spoken: 'key' | 'overs' | 'off';
};
type Settings = Choices & { set: (change: Partial<Choices>) => void };

declare global {
  interface Window {
    /** public/theme.js: puts the choices on <html>, before the first paint and after every change */
    krikbuzzLook?: (chosen?: Partial<Choices>) => void;
  }
}

/** What public/theme.js put on the page: the saved choice, or on a first visit what the device prefers */
const shown = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/** Choices of this device, not of the account. With storage blocked they last until the page is closed. */
export const useSettings = create<Settings>()(
  persist((set) => ({ theme: shown(), motion: 'normal', celebrations: true, spoken: 'key', set }), {
    name: 'krikbuzz:v1:settings',
    merge: (saved, now) => ({ ...now, ...(saved as Partial<Settings>), theme: now.theme }), // the first version also saved 'device'
  }),
);
useSettings.subscribe((s) => window.krikbuzzLook?.(s));

/** For movement made in JavaScript. Movement made in CSS is switched off by one rule in styles/index.css. */
export const lessMovement = () => document.documentElement.dataset.motion === 'less';

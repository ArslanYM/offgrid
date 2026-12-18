import { create } from 'zustand';
import { getStore } from '@/storage/db';

const THINKING = 'thinking';

interface PrefsState {
  /** Let models that can reason step by step do so before answering. Slower, sometimes better. */
  thinking: boolean;
  load(): Promise<void>;
  setThinking(value: boolean): void;
}

/** User preferences, kept in the app's own database. */
export const usePrefs = create<PrefsState>((set) => ({
  thinking: false,
  async load() {
    const store = await getStore();
    set({ thinking: (await store.getSetting<boolean>(THINKING)) ?? false });
  },
  setThinking(value) {
    set({ thinking: value });
    getStore().then((store) => store.setSetting(THINKING, value));
  },
}));

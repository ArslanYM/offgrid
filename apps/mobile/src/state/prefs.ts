import {
  cleanInstructions,
  defaultGenerationSettings,
  parseGenerationSettings,
  type GenerationSettings,
} from '@offgrid/ai-core';
import { create } from 'zustand';
import { getStore } from '@/storage/db';

const THINKING = 'thinking';
const GENERATION = 'generation';

interface PrefsState {
  /** Let models that can reason step by step do so before answering. Slower, sometimes better. */
  thinking: boolean;
  /** Answer style, reply length, standing instructions and context size. */
  generation: GenerationSettings;
  load(): Promise<void>;
  setThinking(value: boolean): void;
  setGeneration(change: Partial<GenerationSettings>): void;
}

/** User preferences, kept in the app's own database. */
export const usePrefs = create<PrefsState>((set, get) => ({
  thinking: false,
  generation: defaultGenerationSettings,
  async load() {
    const store = await getStore();
    set({
      thinking: (await store.getSetting<boolean>(THINKING)) ?? false,
      generation: parseGenerationSettings(await store.getSetting<unknown>(GENERATION)),
    });
  },
  setThinking(value) {
    set({ thinking: value });
    getStore().then((store) => store.setSetting(THINKING, value));
  },
  setGeneration(change) {
    const generation = { ...get().generation, ...change };
    if (change.instructions !== undefined) generation.instructions = cleanInstructions(change.instructions);
    set({ generation });
    getStore().then((store) => store.setSetting(GENERATION, generation));
  },
}));

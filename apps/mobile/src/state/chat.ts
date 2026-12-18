import { ReasoningSplitter, type GenerationStats, type ModelInfo } from '@offgrid/ai-core';
import type { ChatMessage } from '@offgrid/shared-types';
import { create } from 'zustand';
import { engine, type ModelFile } from '@/inference/engine';

export interface Turn {
  id: string;
  role: 'user' | 'assistant';
  /** What is shown: for the assistant, the answer without its reasoning. */
  content: string;
  reasoning: string;
  createdAt: number;
  stats?: GenerationStats;
  error?: string;
}

type ModelState =
  | { status: 'none' }
  | { status: 'loading'; file: ModelFile; progress: number }
  | { status: 'ready'; file: ModelFile; info: ModelInfo }
  | { status: 'error'; file: ModelFile; message: string };

interface ChatState {
  model: ModelState;
  turns: Turn[];
  generating: boolean;
  loadModel(file: ModelFile): Promise<void>;
  unloadModel(): Promise<void>;
  send(text: string): Promise<void>;
  stop(): void;
  newConversation(): void;
}

let nextId = 0;
const id = () => `${Date.now().toString(36)}-${++nextId}`;

/** Updates are batched so a fast model does not re-render the list for every token. */
const FLUSH_MS = 50;

export const useChat = create<ChatState>((set, get) => ({
  model: { status: 'none' },
  turns: [],
  generating: false,

  async loadModel(file) {
    set({ model: { status: 'loading', file, progress: 0 } });
    try {
      const info = await engine.loadModel({ path: file.path, contextSize: 4096 }, (progress) => {
        const current = get().model;
        if (current.status === 'loading') set({ model: { ...current, progress } });
      });
      set({ model: { status: 'ready', file, info } });
    } catch (error) {
      set({ model: { status: 'error', file, message: error instanceof Error ? error.message : String(error) } });
    }
  },

  async unloadModel() {
    await engine.unloadModel();
    set({ model: { status: 'none' }, generating: false });
  },

  async send(text) {
    const prompt = text.trim();
    if (!prompt || get().generating || get().model.status !== 'ready') return;

    const user: Turn = { id: id(), role: 'user', content: prompt, reasoning: '', createdAt: Date.now() };
    const reply: Turn = { id: id(), role: 'assistant', content: '', reasoning: '', createdAt: Date.now() };
    // The model sees answers only; earlier reasoning is not fed back to it.
    const messages: ChatMessage[] = [...get().turns, user]
      .filter((t) => !t.error && t.content)
      .map((t) => ({ role: t.role, content: t.content }));
    set({ turns: [...get().turns, user, reply], generating: true });

    const patch = (change: Partial<Turn>) =>
      set({ turns: get().turns.map((t) => (t.id === reply.id ? { ...t, ...change } : t)) });

    const splitter = new ReasoningSplitter();
    let content = '';
    let reasoning = '';
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      patch({ content, reasoning });
    };
    const take = (delta: { answer: string; reasoning: string }) => {
      content += delta.answer;
      reasoning += delta.reasoning;
    };

    try {
      const stats = await engine.generate(messages, {}, (piece) => {
        take(splitter.push(piece));
        timer ??= setTimeout(flush, FLUSH_MS);
      });
      take(splitter.flush());
      if (timer) clearTimeout(timer);
      patch({ content: content.trimEnd(), reasoning: reasoning.trim(), stats });
    } catch (error) {
      if (timer) clearTimeout(timer);
      patch({ content, reasoning, error: error instanceof Error ? error.message : String(error) });
    } finally {
      set({ generating: false });
    }
  },

  stop() {
    engine.cancel();
  },

  newConversation() {
    if (get().generating) engine.cancel();
    set({ turns: [] });
  },
}));

import {
  contextSizeFor,
  generateOptionsFor,
  ReasoningSplitter,
  tokensPerSecond,
  type GenerationStats,
  type ModelInfo,
} from '@offgrid/ai-core';
import { contextPrompt } from '@offgrid/knowledge';
import type { ConversationSummary, MessageSource, StoredMessage } from '@offgrid/local-storage';
import type { ChatMessage } from '@offgrid/shared-types';
import { create } from 'zustand';
import { errorText } from '@/lib/errors';
import { success } from '@/lib/haptics';
import { useLibrary } from './library';
import { usePrefs } from './prefs';
import { engine, getDeviceInfo, listModelFiles, type ModelFile } from '@/inference/engine';
import { isTooLarge } from '@/lib/fit';
import { getStore } from '@/storage/db';

export interface Turn {
  id: string;
  role: 'user' | 'assistant';
  /** What is shown: for the assistant, the answer without its reasoning. */
  content: string;
  reasoning: string;
  createdAt: number;
  /** Description of the model that wrote this reply. */
  model: string | null;
  stats: GenerationStats | null;
  error: string | null;
  /** Library passages this reply was given to answer from. */
  sources: MessageSource[];
}

/** How many library passages are given to the model with a question. */
const LIBRARY_PASSAGES = 3;

export type ModelState =
  | { status: 'none' }
  | { status: 'loading'; file: ModelFile; progress: number }
  | { status: 'ready'; file: ModelFile; info: ModelInfo }
  | { status: 'error'; file: ModelFile; message: string };

interface ChatState {
  /** False until saved data has been read at launch. */
  hydrated: boolean;
  model: ModelState;
  conversationId: string | null;
  turns: Turn[];
  generating: boolean;
  conversations: ConversationSummary[];

  init(): Promise<void>;
  loadModel(file: ModelFile): Promise<void>;
  unloadModel(): Promise<void>;
  send(text: string): Promise<void>;
  /** Replaces the last reply with a new one. */
  regenerate(): Promise<void>;
  stop(): void;
  newConversation(): void;
  openConversation(id: string): Promise<void>;
  deleteConversation(id: string): Promise<void>;
  deleteAllConversations(): Promise<void>;
  /**
   * Generates a fixed passage with the loaded model and returns its speed in tokens per second,
   * or null if no model is ready. Nothing is shown or saved, so the figure is the engine alone.
   */
  measureSpeed(): Promise<number | null>;
}

const LAST_MODEL = 'lastModelPath';
/** Updates are batched so a fast model does not re-render the list for every token. */
const FLUSH_MS = 50;

let counter = 0;
const newId = () => `${Date.now().toString(36)}${(++counter).toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const toTurn = (m: StoredMessage<GenerationStats>): Turn => ({
  id: m.id,
  role: m.role,
  content: m.content,
  reasoning: m.reasoning,
  createdAt: m.createdAt,
  model: m.model,
  stats: m.stats,
  sources: m.sources,
  // A reply with no result and no error was cut off by the app closing.
  error: m.error ?? (m.role === 'assistant' && !m.stats ? 'This reply was interrupted.' : null),
});


export const useChat = create<ChatState>((set, get) => {
  const refreshConversations = async () => set({ conversations: await (await getStore()).listConversations() });

  /** Generates a reply to the current turns and saves it. */
  const reply = async () => {
    const model = get().model;
    if (model.status !== 'ready') return;
    const conversationId = get().conversationId;
    if (!conversationId) return;

    // The model sees answers only; earlier reasoning is not fed back to it.
    const messages: ChatMessage[] = get()
      .turns.filter((t) => t.content)
      .map((t) => ({ role: t.role, content: t.content }));
    // Qwen3 reasons at length before every answer unless told not to, which is slow on a phone.
    // "/no_think" is the switch its chat template documents; other models are left alone.
    const noThink = !usePrefs.getState().thinking && /qwen3/i.test(model.info.description);

    // With the library on, find the saved passages that share words with the question and hand them
    // to the model alongside it. The search and the passages never leave the device.
    let sources: MessageSource[] = [];
    const system: string[] = [];
    const settings = usePrefs.getState().generation;

    const question = [...get().turns].reverse().find((t) => t.role === 'user')?.content;
    const library = useLibrary.getState();
    if (question && library.useInChat && library.documents.length > 0) {
      const hits = await (await getStore()).searchLibrary(question, LIBRARY_PASSAGES);
      if (hits.length > 0) {
        system.push(contextPrompt(hits));
        sources = hits.map((hit) => ({ documentId: hit.documentId, title: hit.title, position: hit.position }));
      }
    }
    // The user's standing instructions go after the library text: small models follow what they read last.
    if (settings.instructions) system.push(settings.instructions);
    if (noThink) system.push('/no_think');
    if (system.length > 0) messages.unshift({ role: 'system', content: system.join('\n\n') });

    const turn: Turn = {
      id: newId(),
      role: 'assistant',
      content: '',
      reasoning: '',
      createdAt: Date.now(),
      model: model.info.description,
      stats: null,
      error: null,
      sources,
    };
    set({ turns: [...get().turns, turn], generating: true });
    const store = await getStore();
    await store.appendMessage(conversationId, turn);

    // Only touch the screen if this conversation is still the one being shown.
    const patch = (change: Partial<Turn>) => {
      if (get().conversationId !== conversationId) return;
      set({ turns: get().turns.map((t) => (t.id === turn.id ? { ...t, ...change } : t)) });
    };

    const splitter = new ReasoningSplitter();
    let content = '';
    let reasoning = '';
    let timer: ReturnType<typeof setTimeout> | null = null;
    const take = (delta: { answer: string; reasoning: string }) => {
      content += delta.answer;
      reasoning += delta.reasoning;
    };

    let stats: GenerationStats | null = null;
    let error: string | null = null;
    try {
      stats = await engine.generate(messages, generateOptionsFor(settings), (piece) => {
        take(splitter.push(piece));
        timer ??= setTimeout(() => {
          timer = null;
          patch({ content, reasoning });
        }, FLUSH_MS);
      });
    } catch (e) {
      error = errorText(e);
    }
    if (timer) clearTimeout(timer);
    take(splitter.flush());
    const final = { content: content.trimEnd(), reasoning: reasoning.trim(), stats, error };
    patch(final);
    await store.updateMessage(turn.id, final);
    set({ generating: false });
    if (stats?.stopReason === 'end') success();
    refreshConversations();
  };

  return {
    hydrated: false,
    model: { status: 'none' },
    conversationId: null,
    turns: [],
    generating: false,
    conversations: [],

    async init() {
      if (get().hydrated) return;
      const store = await getStore();
      await usePrefs.getState().load();
      await refreshConversations();
      set({ hydrated: true });
      // Reload the model used last time, if its file is still on the device.
      const lastPath = await store.getSetting<string>(LAST_MODEL);
      const file = lastPath ? listModelFiles().find((f) => f.path === lastPath) : undefined;
      // Do not reload a model that is too large for the device on its own: it would stall the phone at launch.
      const device = getDeviceInfo();
      const oversized = file && device ? isTooLarge(file, device.totalRamBytes) : false;
      if (file && !oversized && get().model.status === 'none') get().loadModel(file);
    },

    async loadModel(file) {
      set({ model: { status: 'loading', file, progress: 0 } });
      try {
        const contextSize = contextSizeFor(usePrefs.getState().generation.context, getDeviceInfo()?.totalRamBytes ?? null);
        const info = await engine.loadModel({ path: file.path, contextSize }, (progress) => {
          const current = get().model;
          if (current.status === 'loading') set({ model: { ...current, progress } });
        });
        set({ model: { status: 'ready', file, info } });
        (await getStore()).setSetting(LAST_MODEL, file.path);
      } catch (error) {
        set({ model: { status: 'error', file, message: errorText(error) } });
      }
    },

    async unloadModel() {
      await engine.unloadModel();
      set({ model: { status: 'none' }, generating: false });
      (await getStore()).removeSetting(LAST_MODEL);
    },

    async send(text) {
      const prompt = text.trim();
      if (!prompt || get().generating || get().model.status !== 'ready') return;
      const store = await getStore();
      const now = Date.now();

      let conversationId = get().conversationId;
      if (!conversationId) {
        conversationId = newId();
        await store.createConversation(conversationId, prompt, now);
        set({ conversationId });
      }
      const turn: Turn = { id: newId(), role: 'user', content: prompt, reasoning: '', createdAt: now, model: null, stats: null, error: null, sources: [] };
      set({ turns: [...get().turns, turn] });
      await store.appendMessage(conversationId, turn);
      await reply();
    },

    async regenerate() {
      const { turns, conversationId, generating, model } = get();
      const last = turns[turns.length - 1];
      if (generating || model.status !== 'ready' || !conversationId || last?.role !== 'assistant') return;
      await (await getStore()).deleteMessagesFrom(conversationId, last.id);
      set({ turns: turns.slice(0, -1) });
      await reply();
    },

    stop() {
      engine.cancel();
    },

    newConversation() {
      if (get().generating) engine.cancel();
      set({ conversationId: null, turns: [] });
    },

    async openConversation(id) {
      if (get().generating) engine.cancel();
      const messages = await (await getStore()).getMessages<GenerationStats>(id);
      set({ conversationId: id, turns: messages.map(toTurn) });
    },

    async deleteAllConversations() {
      get().newConversation();
      await (await getStore()).deleteAllConversations();
      await refreshConversations();
    },

    async measureSpeed() {
      const { model, generating } = get();
      if (model.status !== 'ready' || generating) return null;
      set({ generating: true });
      try {
        const messages: ChatMessage[] = [{ role: 'user', content: 'Describe, in detail, how rivers shape the land over time.' }];
        if (/qwen3/i.test(model.info.description)) messages.unshift({ role: 'system', content: '/no_think' });
        // A fixed seed and length make runs comparable between devices.
        const stats = await engine.generate(messages, { maxTokens: 128, seed: 1 }, () => {});
        return stats.generatedTokens > 0 ? tokensPerSecond(stats) : null;
      } catch {
        return null;
      } finally {
        set({ generating: false });
      }
    },

    async deleteConversation(id) {
      if (get().conversationId === id) get().newConversation();
      await (await getStore()).deleteConversation(id);
      await refreshConversations();
    },
  };
});

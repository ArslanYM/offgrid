import type { GenerateOptions } from './engine';

/** How freely the model picks its words. */
export type AnswerStyle = 'precise' | 'balanced' | 'creative';
/** Upper limit on the length of one reply. */
export type ReplyLength = 'short' | 'medium' | 'long' | 'unlimited';
/** Tokens of conversation the model keeps in view. 'auto' chooses from the device's memory. */
export type ContextChoice = 'auto' | 2048 | 4096 | 8192;

export interface GenerationSettings {
  style: AnswerStyle;
  length: ReplyLength;
  /** Standing instructions the user wrote, sent with every conversation. May be empty. */
  instructions: string;
  context: ContextChoice;
}

export const defaultGenerationSettings: GenerationSettings = {
  style: 'balanced',
  length: 'unlimited',
  instructions: '',
  context: 'auto',
};

export const MAX_INSTRUCTIONS_LENGTH = 1000;

export const ANSWER_STYLES: ReadonlyArray<{ value: AnswerStyle; label: string; detail: string }> = [
  { value: 'precise', label: 'Precise', detail: 'Sticks to the most likely wording. Best for facts, code and instructions.' },
  { value: 'balanced', label: 'Balanced', detail: 'The default. Suits most questions.' },
  { value: 'creative', label: 'Creative', detail: 'More varied wording. Better for stories and ideas, less reliable for facts.' },
];

export const REPLY_LENGTHS: ReadonlyArray<{ value: ReplyLength; label: string; detail: string }> = [
  { value: 'short', label: 'Short', detail: 'Stops after about 200 words.' },
  { value: 'medium', label: 'Medium', detail: 'Stops after about 600 words.' },
  { value: 'long', label: 'Long', detail: 'Stops after about 1,500 words.' },
  { value: 'unlimited', label: 'No limit', detail: 'The model decides when it is finished.' },
];

export const CONTEXT_CHOICES: ReadonlyArray<{ value: ContextChoice; label: string; detail: string }> = [
  { value: 'auto', label: 'Automatic', detail: 'Chosen from this device’s memory.' },
  { value: 2048, label: '2,048 tokens', detail: 'Uses the least memory. Short conversations only.' },
  { value: 4096, label: '4,096 tokens', detail: 'About 3,000 words of conversation.' },
  { value: 8192, label: '8,192 tokens', detail: 'Longer conversations and more library text. Needs more memory.' },
];

const STYLE_SAMPLING: Record<AnswerStyle, Pick<Required<GenerateOptions>, 'temperature' | 'topP'>> = {
  precise: { temperature: 0.2, topP: 0.8 },
  balanced: { temperature: 0.7, topP: 0.9 },
  creative: { temperature: 1.0, topP: 0.95 },
};

const LENGTH_TOKENS: Record<ReplyLength, number> = { short: 256, medium: 768, long: 2048, unlimited: 0 };

/** Sampling options for the engine that correspond to the user's choices. */
export function generateOptionsFor(settings: Pick<GenerationSettings, 'style' | 'length'>): GenerateOptions {
  return { ...STYLE_SAMPLING[settings.style], maxTokens: LENGTH_TOKENS[settings.length] };
}

const GIB = 1024 ** 3;

/**
 * Context window to load a model with. A larger window costs memory for every
 * token it can hold, so 'auto' only goes above 4,096 on devices with room for it.
 * Phones report slightly less than their nominal memory, hence 5.5 rather than 6.
 */
export function contextSizeFor(choice: ContextChoice, totalRamBytes: number | null): number {
  if (choice !== 'auto') return choice;
  if (totalRamBytes !== null && totalRamBytes >= 5.5 * GIB) return 8192;
  return 4096;
}

/** Trims the user's instructions and keeps them within the length limit. */
export function cleanInstructions(text: string): string {
  return text.replace(/\r\n?/g, '\n').trim().slice(0, MAX_INSTRUCTIONS_LENGTH);
}

const isOneOf = <T,>(options: ReadonlyArray<{ value: T }>, value: unknown): value is T => options.some((o) => o.value === value);

/** Reads saved settings, replacing anything missing or unrecognised with the default. */
export function parseGenerationSettings(saved: unknown): GenerationSettings {
  const raw = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
  return {
    style: isOneOf(ANSWER_STYLES, raw.style) ? raw.style : defaultGenerationSettings.style,
    length: isOneOf(REPLY_LENGTHS, raw.length) ? raw.length : defaultGenerationSettings.length,
    instructions: typeof raw.instructions === 'string' ? cleanInstructions(raw.instructions) : '',
    context: isOneOf(CONTEXT_CHOICES, raw.context) ? raw.context : defaultGenerationSettings.context,
  };
}

import type { ChatMessage } from '@offgrid/shared-types';

/**
 * The contract between OFFGRID's interface and whatever runs the model.
 *
 * The app talks only to this interface. Today it is implemented by the
 * llama.cpp-based native module on Android; iOS and desktop implementations
 * plug in here without the UI changing.
 */
export interface InferenceEngine {
  /** Loads a model from a file on the device, replacing any loaded model. */
  loadModel(options: LoadOptions, onProgress?: (progress: number) => void): Promise<ModelInfo>;
  unloadModel(): Promise<void>;
  getModelInfo(): ModelInfo | null;
  /**
   * Generates the assistant's reply to `messages`. `onText` receives the reply
   * piece by piece as it is produced. Resolves when generation stops for any
   * reason, including cancellation; rejects with an {@link InferenceError} on failure.
   */
  generate(messages: ChatMessage[], options: GenerateOptions, onText: (text: string) => void): Promise<GenerationStats>;
  /** Stops the generation in progress, if any. */
  cancel(): void;
}

export interface LoadOptions {
  path: string;
  /** Context window in tokens. Larger windows use more memory. */
  contextSize?: number;
  /** 0 lets the engine choose from the device's core count. */
  threads?: number;
  /** 0 runs on the CPU only. */
  gpuLayers?: number;
}

export interface ModelInfo {
  /** Architecture, size and quantization as read from the file, e.g. "qwen3 0.6B Q8_0". */
  description: string;
  sizeBytes: number;
  parameterCount: number;
  trainedContextSize: number;
  contextSize: number;
  threads: number;
  loadMs: number;
}

export interface GenerateOptions {
  /** 0 = until the model stops or the context fills. */
  maxTokens?: number;
  /** 0 = always pick the most likely token. */
  temperature?: number;
  topP?: number;
  topK?: number;
  minP?: number;
  repeatPenalty?: number;
  /** -1 = random. */
  seed?: number;
}

export const defaultGenerateOptions: Required<GenerateOptions> = {
  maxTokens: 0,
  temperature: 0.7,
  topP: 0.9,
  topK: 40,
  minP: 0.05,
  repeatPenalty: 1.05,
  seed: -1,
};

export type StopReason = 'end' | 'max_tokens' | 'cancelled' | 'context_full';

export interface GenerationStats {
  promptTokens: number;
  /** Prompt tokens reused from the previous turn instead of being processed again. */
  cachedTokens: number;
  generatedTokens: number;
  /** Oldest messages left out because the conversation no longer fits the context. */
  droppedMessages: number;
  promptMs: number;
  firstTokenMs: number;
  generationMs: number;
  stopReason: StopReason;
}

export type InferenceErrorCode =
  | 'ERR_INVALID_ARGUMENT'
  | 'ERR_MODEL_LOAD'
  | 'ERR_NO_MODEL'
  | 'ERR_PROMPT'
  | 'ERR_CONTEXT_FULL'
  | 'ERR_INFERENCE'
  | 'ERR_CANCELLED'
  | 'ERR_UNAVAILABLE'
  | 'ERR_UNKNOWN';

export class InferenceError extends Error {
  constructor(
    readonly code: InferenceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'InferenceError';
  }
}

export const tokensPerSecond = (stats: Pick<GenerationStats, 'generatedTokens' | 'generationMs'>): number =>
  stats.generationMs > 0 ? stats.generatedTokens / (stats.generationMs / 1000) : 0;

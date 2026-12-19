import {
  defaultGenerateOptions,
  InferenceError,
  type GenerateOptions,
  type GenerationStats,
  type InferenceEngine,
  type InferenceErrorCode,
  type LoadOptions,
  type ModelInfo,
} from '@offgrid/ai-core';
import type { ChatMessage } from '@offgrid/shared-types';
import { errorText } from '@/lib/errors';
import Native, { type DeviceInfo, type ModelFile } from '../../modules/offgrid-inference';

const unavailable = () =>
  new InferenceError('ERR_UNAVAILABLE', 'On-device inference is not available on this platform yet.');

const toInferenceError = (error: unknown): InferenceError => {
  if (error instanceof InferenceError) return error;
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  return new InferenceError((code as InferenceErrorCode) ?? 'ERR_UNKNOWN', errorText(message ?? error));
};

let nextRequest = 0;

/** The llama.cpp engine built into the app, reached through the native module. */
class NativeInferenceEngine implements InferenceEngine {
  async loadModel(options: LoadOptions, onProgress?: (progress: number) => void): Promise<ModelInfo> {
    if (!Native) throw unavailable();
    const subscription = onProgress ? Native.addListener('onLoadProgress', (e) => onProgress(e.progress)) : null;
    try {
      return await Native.loadModel(options);
    } catch (error) {
      throw toInferenceError(error);
    } finally {
      subscription?.remove();
    }
  }

  async unloadModel(): Promise<void> {
    // Stop a reply in progress first, so the unload does not wait for it to finish.
    Native?.cancel();
    await Native?.unloadModel();
  }

  getModelInfo(): ModelInfo | null {
    return Native?.getModelInfo() ?? null;
  }

  async generate(messages: ChatMessage[], options: GenerateOptions, onText: (text: string) => void): Promise<GenerationStats> {
    if (!Native) throw unavailable();
    const requestId = String(++nextRequest);
    const subscription = Native.addListener('onToken', (e) => {
      if (e.requestId === requestId) onText(e.text);
    });
    try {
      return await Native.generate(requestId, messages, { ...defaultGenerateOptions, ...options });
    } catch (error) {
      throw toInferenceError(error);
    } finally {
      subscription.remove();
    }
  }

  cancel(): void {
    Native?.cancel();
  }
}

export const engine: InferenceEngine = new NativeInferenceEngine();

export const isInferenceAvailable = Native != null;
export const getDeviceInfo = (): DeviceInfo | null => Native?.getDeviceInfo() ?? null;
export const listModelFiles = (): ModelFile[] => Native?.listModelFiles() ?? [];
export const getModelDirectories = (): string[] => Native?.getModelDirectories() ?? [];
export const getBackendVersion = (): string | null => Native?.getBackendVersion() ?? null;
export type { DeviceInfo, ModelFile };

import { NativeModule, requireOptionalNativeModule } from 'expo';
import type { GenerateOptions, GenerationStats, LoadOptions, ModelInfo } from '@offgrid/ai-core';
import type { ChatMessage } from '@offgrid/shared-types';

export interface DeviceInfo {
  totalRamBytes: number;
  availableRamBytes: number;
  cpuCores: number;
  abis: string[];
  model: string;
  osVersion: string;
}

export interface ModelFile {
  path: string;
  name: string;
  sizeBytes: number;
}

export type OffgridInferenceEvents = {
  onLoadProgress: (event: { progress: number }) => void;
  onToken: (event: { requestId: string; text: string }) => void;
};

declare class OffgridInferenceModule extends NativeModule<OffgridInferenceEvents> {
  getBackendVersion(): string;
  getDeviceInfo(): DeviceInfo;
  /** Folders scanned for .gguf files. The first can be written to over USB. */
  getModelDirectories(): string[];
  listModelFiles(): ModelFile[];
  getModelInfo(): ModelInfo | null;
  loadModel(options: LoadOptions): Promise<ModelInfo>;
  unloadModel(): Promise<void>;
  generate(requestId: string, messages: ChatMessage[], options: GenerateOptions): Promise<GenerationStats>;
  cancel(): void;
}

/** Null on platforms where the native engine has not been built yet (iOS, web). */
export default requireOptionalNativeModule<OffgridInferenceModule>('OffgridInference');

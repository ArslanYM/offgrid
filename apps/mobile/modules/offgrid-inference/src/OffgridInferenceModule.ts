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
  /** `totalBytes` is -1 when the server does not report a size. */
  onDownloadProgress: (event: { filename: string; receivedBytes: number; totalBytes: number }) => void;
  onImportProgress: (event: { filename: string; receivedBytes: number; totalBytes: number }) => void;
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

  getFreeStorageBytes(): number;
  /** Unfinished downloads: file name → bytes received so far. */
  getPartialDownloads(): Record<string, number>;
  /**
   * Downloads a model into the models folder, resuming if a partial file
   * exists. The file is checked against `sha256` before it becomes usable.
   */
  downloadModel(options: { url: string; filename: string; sha256?: string }): Promise<ModelFile>;
  cancelDownload(filename: string): void;
  importModel(sourcePath: string, filename: string): Promise<ModelFile>;
  /**
   * Copies a file chosen in the system file picker into the models folder.
   * Refuses files that do not start with the GGUF signature. `sizeBytes` is -1 if unknown.
   */
  importModelFromUri(uri: string, filename: string, sizeBytes: number): Promise<ModelFile>;
  deleteModel(path: string): Promise<boolean>;
  /** The text of each page of a PDF, in order. Rejects for locked or damaged files. */
  extractPdfText(uri: string): Promise<{ pages: string[] }>;
}

/** Null on platforms where the native engine is not built (web). */
export default requireOptionalNativeModule<OffgridInferenceModule>('OffgridInference');

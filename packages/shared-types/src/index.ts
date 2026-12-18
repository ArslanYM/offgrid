/** Types shared by the mobile app, the website and the engine packages. */

export type ModelStatus = 'verified' | 'experimental';

/** One downloadable file of a model, at a specific quantization. */
export interface ModelFile {
  quantization: string;
  filename: string;
  sizeBytes: number;
  sha256: string;
  url: string;
}

/** An entry in models/model-catalog.json. */
export interface CatalogModel {
  id: string;
  name: string;
  family: string;
  developer: string;
  /** Parameter count as published by the developer, e.g. "0.6B". */
  parameters: string;
  contextLength: number;
  license: { spdx: string; url: string };
  /** Repository the GGUF files are downloaded from. */
  source: { name: string; url: string };
  files: ModelFile[];
  /** Device RAM below which OFFGRID will not recommend this model. */
  minDeviceRamGb: number;
  /** Whether OFFGRID maintainers have run this model on a device. */
  status: ModelStatus;
  summary: string;
}

export interface ModelCatalog {
  schemaVersion: 1;
  updated: string;
  models: CatalogModel[];
}

export type MessageRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: MessageRole;
  content: string;
}

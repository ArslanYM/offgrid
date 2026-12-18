import { defaultFile } from '@offgrid/model-manager';
import type { CatalogModel } from '@offgrid/shared-types';
import { create } from 'zustand';
import Native, { type DeviceInfo, type ModelFile } from '../../modules/offgrid-inference';
import { success } from '@/lib/haptics';
import { useChat } from './chat';

export interface Download {
  receivedBytes: number;
  totalBytes: number;
  status: 'downloading' | 'paused' | 'failed';
  error?: string;
}

interface ModelsState {
  device: DeviceInfo | null;
  freeStorageBytes: number;
  /** Model files on this device. */
  files: ModelFile[];
  /** Downloads in progress or interrupted, by file name. */
  downloads: Record<string, Download>;
  refresh(): void;
  download(model: CatalogModel): Promise<void>;
  cancelDownload(filename: string): void;
  remove(file: ModelFile): Promise<void>;
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const useModels = create<ModelsState>((set, get) => {
  const setDownload = (filename: string, download: Download | null) => {
    const downloads = { ...get().downloads };
    if (download) downloads[filename] = download;
    else delete downloads[filename];
    set({ downloads });
  };

  Native?.addListener('onDownloadProgress', ({ filename, receivedBytes, totalBytes }) => {
    const current = get().downloads[filename];
    if (current?.status === 'downloading') setDownload(filename, { ...current, receivedBytes, totalBytes });
  });

  return {
    device: null,
    freeStorageBytes: 0,
    files: [],
    downloads: {},

    refresh() {
      if (!Native) return;
      // Partial files left by an earlier session show up as paused downloads.
      const downloads = { ...get().downloads };
      for (const [filename, receivedBytes] of Object.entries(Native.getPartialDownloads())) {
        downloads[filename] ??= { receivedBytes, totalBytes: -1, status: 'paused' };
      }
      set({
        device: Native.getDeviceInfo(),
        freeStorageBytes: Native.getFreeStorageBytes(),
        files: Native.listModelFiles(),
        downloads,
      });
    },

    async download(model) {
      if (!Native) return;
      const file = defaultFile(model);
      if (get().downloads[file.filename]?.status === 'downloading') return;
      const resumedFrom = get().downloads[file.filename]?.receivedBytes ?? 0;
      setDownload(file.filename, { receivedBytes: resumedFrom, totalBytes: file.sizeBytes, status: 'downloading' });
      try {
        await Native.downloadModel({ url: file.url, filename: file.filename, sha256: file.sha256 });
        setDownload(file.filename, null);
        success();
      } catch (error) {
        const code = (error as { code?: string }).code;
        const partial = Native.getPartialDownloads()[file.filename] ?? 0;
        if (code === 'ERR_CANCELLED') {
          // Cancelling keeps what was downloaded so it can be resumed.
          setDownload(file.filename, partial > 0 ? { receivedBytes: partial, totalBytes: file.sizeBytes, status: 'paused' } : null);
        } else {
          setDownload(file.filename, { receivedBytes: partial, totalBytes: file.sizeBytes, status: 'failed', error: errorText(error) });
        }
      }
      get().refresh();
    },

    cancelDownload(filename) {
      Native?.cancelDownload(filename);
    },

    async remove(file) {
      if (!Native) return;
      // A model that is loaded has to be released before its file goes away.
      const chat = useChat.getState();
      if (chat.model.status !== 'none' && chat.model.file.path === file.path) await chat.unloadModel();
      await Native.deleteModel(file.path);
      setDownload(file.name, null);
      get().refresh();
    },
  };
});

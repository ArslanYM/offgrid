import { extractText, isPdf, isSupportedDocument, textFromPdfPages, UnsupportedDocumentError } from '@offgrid/knowledge';
import type { LibraryDocument } from '@offgrid/local-storage';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { create } from 'zustand';
import Native from '../../modules/offgrid-inference';
import { errorText } from '@/lib/errors';
import { success } from '@/lib/haptics';
import { getStore } from '@/storage/db';

/** Larger files take long to index on a phone and are refused with an explanation. */
export const MAX_DOCUMENT_BYTES = 2_000_000;
/** A PDF carries fonts and pictures besides its text, so the file may be larger; its text still has to fit the limit above. */
export const MAX_PDF_BYTES = 30_000_000;

const USE_IN_CHAT = 'useLibrary';

interface LibraryState {
  loaded: boolean;
  documents: LibraryDocument[];
  /** Title of the document being read and indexed, while that is happening. */
  adding: string | null;
  error: string | null;
  /** Whether chat answers are given matching passages from the library. */
  useInChat: boolean;
  load(): Promise<void>;
  /** Opens the system file picker and adds the chosen file. */
  addFromDevice(): Promise<void>;
  /** Adds text the user typed or pasted. Returns false, with `error` set, if it could not be added. */
  addText(title: string, text: string): Promise<boolean>;
  remove(id: string): Promise<void>;
  setUseInChat(value: boolean): void;
  clearError(): void;
}

let counter = 0;
const newId = () => `d${Date.now().toString(36)}${(++counter).toString(36)}${Math.random().toString(36).slice(2, 8)}`;


/** Documents the user has saved on this device for the model to search. */
export const useLibrary = create<LibraryState>((set, get) => {
  const refresh = async () => set({ documents: await (await getStore()).listDocuments() });

  const add = async (title: string, sourceName: string | null, text: string) => {
    const store = await getStore();
    await store.addDocument({ id: newId(), title, sourceName, text, createdAt: Date.now() });
    await refresh();
    success();
  };

  return {
    loaded: false,
    documents: [],
    adding: null,
    error: null,
    useInChat: true,

    async load() {
      const store = await getStore();
      set({ useInChat: (await store.getSetting<boolean>(USE_IN_CHAT)) ?? true });
      await refresh();
      set({ loaded: true });
    },

    async addFromDevice() {
      if (get().adding) return;
      set({ error: null });
      const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      const asset = picked.canceled ? null : picked.assets[0];
      if (!asset) return;
      const copy = new File(asset.uri);
      try {
        // Check the kind and size before reading, so an unsupported or huge file is never loaded into memory.
        const pdf = isPdf(asset.name);
        const size = asset.size ?? copy.size ?? 0;
        if (pdf) {
          if (!Native) throw new UnsupportedDocumentError('PDF files cannot be read in this build.');
          if (size > MAX_PDF_BYTES) throw new UnsupportedDocumentError('This PDF is larger than 30 MB, which is more than the library can take.');
        } else {
          if (!isSupportedDocument(asset.name)) extractText(asset.name, '');
          if (size > MAX_DOCUMENT_BYTES) {
            throw new UnsupportedDocumentError('This file is larger than 2 MB. Split it into smaller files and add those.');
          }
        }
        set({ adding: asset.name });
        const { title, text } = pdf
          ? textFromPdfPages(asset.name, (await Native!.extractPdfText(asset.uri)).pages)
          : extractText(asset.name, await copy.text());
        if (text.length > MAX_DOCUMENT_BYTES) {
          throw new UnsupportedDocumentError('This document has more than 2 MB of text. Split it into smaller files and add those.');
        }
        await add(title, asset.name, text);
      } catch (error) {
        set({ error: errorText(error) });
      } finally {
        set({ adding: null });
        // The picker made a private copy to read from; the library keeps its own.
        try {
          copy.delete();
        } catch {
          // The cache is cleared by the system in any case.
        }
      }
    },

    async addText(title, text) {
      if (get().adding) return false;
      const body = text.trim();
      if (!body) {
        set({ error: 'There is no text to add.' });
        return false;
      }
      if (body.length > MAX_DOCUMENT_BYTES) {
        set({ error: 'This text is longer than 2 MB. Add it in smaller parts.' });
        return false;
      }
      const name = title.trim() || body.split('\n')[0]!.replace(/^#+\s*/, '').slice(0, 60).trim() || 'Untitled';
      set({ adding: name, error: null });
      try {
        await add(name, null, body);
        return true;
      } catch (error) {
        set({ error: errorText(error) });
        return false;
      } finally {
        set({ adding: null });
      }
    },

    async remove(id) {
      await (await getStore()).deleteDocument(id);
      await refresh();
    },

    setUseInChat(value) {
      set({ useInChat: value });
      getStore().then((store) => store.setSetting(USE_IN_CHAT, value));
    },

    clearError() {
      set({ error: null });
    },
  };
});

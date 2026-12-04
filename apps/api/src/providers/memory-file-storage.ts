import type { FileStorage } from './file-storage.js';

// In-memory bucket for the tests. The signed link is `memory://<key>`; `upload` plays the browser PUT to it, and the
// object keeps the type it was sent with, as the bucket does.
export const createMemoryFileStorage = () => {
  const objects = new Map<string, Buffer>();
  const types = new Map<string, string>();
  const keyOf = (url: string) => url.replace('memory://', '').split('?')[0] as string;
  const storage: FileStorage = {
    put: async (key, body, contentType) => {
      objects.set(key, body);
      types.set(key, contentType);
    },
    get: async (key) => objects.get(key) ?? null,
    remove: async (key) => {
      objects.delete(key);
      types.delete(key);
    },
    removeFolder: async (prefix) => {
      for (const key of [...objects.keys()].filter((item) => item.startsWith(prefix))) {
        objects.delete(key);
        types.delete(key);
      }
    },
    move: async (from, to) => {
      const body = objects.get(from);
      if (!body) return;
      objects.set(to, body);
      types.set(to, types.get(from) ?? '');
      objects.delete(from);
      types.delete(from);
    },
    signUpload: async (key, contentType) => ({ url: `memory://${key}`, headers: { 'Content-Type': contentType } }),
    signDownload: async (key, name) => `memory://${key}${name ? `?name=${encodeURIComponent(name)}` : ''}`,
    peek: async (key) => {
      const body = objects.get(key);
      return body ? { bytes: body.length, contentType: types.get(key) ?? '', head: body.subarray(0, 16) } : null;
    },
  };
  const upload = (url: string, body: Buffer, contentType: string) => {
    objects.set(keyOf(url), body);
    types.set(keyOf(url), contentType);
  };
  return { storage, objects, upload, keyOf };
};

/**
 * In-memory stand-in for the parts of the `chrome` extension API used by the
 * app, so components and stores can be tested in jsdom.
 */
type ChangeListener = (
  changes: Record<string, chrome.storage.StorageChange>,
  areaName: string,
) => void;

const data = new Map<string, unknown>();
const listeners = new Set<ChangeListener>();

function pick(keys?: string | string[] | null): Record<string, unknown> {
  const list = keys == null ? [...data.keys()] : Array.isArray(keys) ? keys : [keys];

  return Object.fromEntries(
    list.filter((key) => data.has(key)).map((key) => [key, structuredClone(data.get(key))]),
  );
}

export const chromeMock = {
  storage: {
    local: {
      get: async (keys?: string | string[] | null) => pick(keys),
      set: async (items: Record<string, unknown>) => {
        const changes: Record<string, chrome.storage.StorageChange> = {};

        for (const [key, value] of Object.entries(items)) {
          changes[key] = {
            oldValue: structuredClone(data.get(key)),
            newValue: structuredClone(value),
          };
          data.set(key, structuredClone(value));
        }

        // Real Chrome notifies listeners asynchronously.
        queueMicrotask(() => listeners.forEach((listener) => listener(changes, 'local')));
      },
      clear: async () => data.clear(),
    },
    onChanged: {
      addListener: (listener: ChangeListener) => listeners.add(listener),
      removeListener: (listener: ChangeListener) => listeners.delete(listener),
    },
  },
  commands: {
    getAll: async () => [{ name: 'increment-applications', shortcut: 'Ctrl+Shift+Y' }],
  },
  tabs: {
    create: async () => ({}),
  },
};

(globalThis as unknown as { chrome: unknown }).chrome = chromeMock;

// jsdom lacks matchMedia, used by the theme service.
globalThis.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})) as unknown as typeof matchMedia;

beforeEach(() => {
  data.clear();
  listeners.clear();
});

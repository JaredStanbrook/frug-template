/**
 * An in-memory KVNamespace: enough of get/put/delete/list for the OAuth
 * provider's records. Expiry is ignored; tests do not outlive a token.
 */
export const createMemoryKv = () => {
  const store = new Map<string, string>();
  return {
    store,
    async get(key: string, type?: string | { type?: string }) {
      const value = store.get(key) ?? null;
      const as = typeof type === "string" ? type : type?.type;
      return value !== null && as === "json" ? JSON.parse(value) : value;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
    async delete(key: string) {
      store.delete(key);
    },
    async list({ prefix = "" }: { prefix?: string } = {}) {
      const keys = [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name }));
      return { keys, list_complete: true, cursor: "" };
    },
  } as unknown as KVNamespace & { store: Map<string, string> };
};

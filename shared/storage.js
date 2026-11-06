// Tiny localStorage wrapper. Everything stays in this browser; nothing is sent anywhere.
// Storage can be unavailable (private mode, blocked site data), so every access is guarded.

export function createStore(key, defaults) {
  const fresh = () => structuredClone(defaults);

  return {
    load() {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fresh();
        return { ...fresh(), ...JSON.parse(raw) };
      } catch {
        return fresh();
      }
    },
    save(data) {
      try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
      } catch {
        return false;
      }
    },
    clear() {
      try {
        localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
}

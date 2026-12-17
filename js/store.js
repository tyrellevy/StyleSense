/* Style Sense – localStorage-backed data store.
 * Each collection is stored under its own key so the "database" is easy to inspect
 * in the browser's DevTools (Application → Local Storage).
 */
(function () {
  "use strict";

  const PREFIX = "styleSense.";
  const VERSION = "1";
  const COLLECTIONS = ["products", "hubs", "orders", "complaints", "patterns", "recommendations", "audit", "governance", "analytics", "pilot"];

  const clone = (v) => JSON.parse(JSON.stringify(v));

  function read(key) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn("Style Sense: could not read", key, e);
      return null;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      console.warn("Style Sense: could not save", key, e);
    }
  }

  function seed() {
    const s = window.STYLE_SENSE_SEED;
    COLLECTIONS.forEach((k) => write(k, clone(s[k])));
    write("meta", { version: VERSION, seededAt: new Date().toISOString(), counter: 2070 });
  }

  function init() {
    const meta = read("meta");
    if (!meta || meta.version !== VERSION) seed();
  }

  const Store = {
    init,
    reset() {
      Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
      seed();
    },
    get(key) { return read(key); },
    set(key, value) { write(key, value); },
    update(key, fn) {
      const v = read(key);
      const next = fn(v);
      write(key, next === undefined ? v : next);
      return read(key);
    },
    nextId(prefix) {
      const meta = read("meta");
      meta.counter += 1;
      write("meta", meta);
      return prefix + "-" + meta.counter;
    },
    addAudit(entry) {
      this.update("audit", (list) => { list.push(Object.assign({ ts: new Date().toISOString() }, entry)); return list; });
    },
  };

  window.Store = Store;
})();

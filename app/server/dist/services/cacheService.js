"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cache = void 0;
class TtlCache {
    store = new Map();
    ttlMs;
    constructor(ttlMs = 30 * 60 * 1000 /* 30 min default */) {
        this.ttlMs = ttlMs;
    }
    get(key) {
        const entry = this.store.get(key);
        if (!entry)
            return undefined;
        if (Date.now() > entry.expiresAt) {
            this.store.delete(key);
            return undefined;
        }
        return entry.value;
    }
    set(key, value) {
        this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    }
    delete(key) {
        this.store.delete(key);
    }
    clear() {
        this.store.clear();
    }
    size() {
        return this.store.size;
    }
}
exports.cache = new TtlCache();

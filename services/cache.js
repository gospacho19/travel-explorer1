class TTLCache {
  constructor(defaultTtl = 3600000) {
    this.store = new Map();
    this.defaultTtl = defaultTtl;
  }

  get(key) {
    const hit = this.store.get(key);
    if (!hit) return null;
    if (hit.expires < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return hit.value;
  }

  set(key, value, ttl) {
    this.store.set(key, {
      value,
      expires: Date.now() + (ttl ?? this.defaultTtl),
    });
  }

  size() {
    return this.store.size;
  }
}

module.exports = TTLCache;

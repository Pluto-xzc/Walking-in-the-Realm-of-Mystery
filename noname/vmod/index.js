// 行于迷域轻量 Polyfill（替代 947KB core-js-bundle，覆盖 Chromium 89+ / Safari 16+ 缺失的 ES2022-2025 API）
if (typeof Promise.withResolvers !== "function") {
  Promise.withResolvers = function () {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  };
}
if (typeof Object.hasOwn !== "function") {
  Object.hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(Object(obj), key);
}
if (typeof Object.groupBy !== "function") {
  Object.groupBy = function (items, cb) {
    const out = Object.create(null);
    let idx = 0;
    for (const item of items) {
      const k = cb(item, idx++);
      if (!out[k]) out[k] = [];
      out[k].push(item);
    }
    return out;
  };
}
if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, "at", {
    value(n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return (n < 0 || n >= this.length) ? void 0 : this[n]; },
    writable: true, configurable: true,
  });
}
if (!Array.prototype.findLast) {
  Object.defineProperty(Array.prototype, "findLast", {
    value(fn, thisArg) { for (let i = this.length - 1; i >= 0; i--) if (fn.call(thisArg, this[i], i, this)) return this[i]; },
    writable: true, configurable: true,
  });
}
if (!Array.prototype.findLastIndex) {
  Object.defineProperty(Array.prototype, "findLastIndex", {
    value(fn, thisArg) { for (let i = this.length - 1; i >= 0; i--) if (fn.call(thisArg, this[i], i, this)) return i; return -1; },
    writable: true, configurable: true,
  });
}
if (!Array.prototype.toSorted) {
  Object.defineProperty(Array.prototype, "toSorted", {
    value(cmp) { return Array.from(this).sort(cmp); },
    writable: true, configurable: true,
  });
}
if (!Array.prototype.toReversed) {
  Object.defineProperty(Array.prototype, "toReversed", {
    value() { return Array.from(this).reverse(); },
    writable: true, configurable: true,
  });
}
if (!Array.prototype.toSpliced) {
  Object.defineProperty(Array.prototype, "toSpliced", {
    value(start, deleteCount, ...items) { const a = Array.from(this); a.splice(start, deleteCount, ...items); return a; },
    writable: true, configurable: true,
  });
}
if (!Set.prototype.union) {
  Object.defineProperty(Set.prototype, "union", {
    value(other) { const s = new Set(this); for (const v of other) s.add(v); return s; },
    writable: true, configurable: true,
  });
}
if (!Set.prototype.intersection) {
  Object.defineProperty(Set.prototype, "intersection", {
    value(other) { const s = new Set(); for (const v of this) if (other.has(v)) s.add(v); return s; },
    writable: true, configurable: true,
  });
}
if (!Set.prototype.difference) {
  Object.defineProperty(Set.prototype, "difference", {
    value(other) { const s = new Set(); for (const v of this) if (!other.has(v)) s.add(v); return s; },
    writable: true, configurable: true,
  });
}
const index = {};
export { index as default };

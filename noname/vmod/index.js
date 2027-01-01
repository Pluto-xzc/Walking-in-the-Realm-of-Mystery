// 行于迷域轻量 Polyfill（替代 947KB core-js-bundle，覆盖 Chromium 89+ / Safari 16+ 缺失的 ES2020-2026 API）
if (typeof URL !== "undefined") {
  if (typeof URL.canParse !== "function") {
    URL.canParse = function (url, base) {
      try {
        if (arguments.length > 1 && base !== undefined) new URL(url, base);
        else new URL(url);
        return true;
      } catch {
        return false;
      }
    };
  }
  if (typeof URL.parse !== "function") {
    URL.parse = function (url, base) {
      try {
        return arguments.length > 1 && base !== undefined ? new URL(url, base) : new URL(url);
      } catch {
        return null;
      }
    };
  }
}
if (typeof Promise.withResolvers !== "function") {
  Promise.withResolvers = function () {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  };
}
if (typeof Promise.try !== "function") {
  Promise.try = function (fn, ...args) {
    return new Promise((resolve) => resolve(fn(...args)));
  };
}
if (typeof Promise.any !== "function") {
  Promise.any = function (iterable) {
    const arr = Array.from(iterable);
    return new Promise((resolve, reject) => {
      if (!arr.length) {
        const err = new Error("All promises were rejected");
        err.name = "AggregateError";
        err.errors = [];
        reject(err);
        return;
      }
      const errs = new Array(arr.length);
      let rejected = 0;
      arr.forEach((p, i) => {
        Promise.resolve(p).then(resolve, (e) => {
          errs[i] = e;
          if (++rejected === arr.length) {
            const err = new Error("All promises were rejected");
            err.name = "AggregateError";
            err.errors = errs;
            reject(err);
          }
        });
      });
    });
  };
}
if (typeof Promise.allSettled !== "function") {
  Promise.allSettled = function (iterable) {
    return Promise.all(Array.from(iterable).map((p) =>
      Promise.resolve(p).then(
        (value) => ({ status: "fulfilled", value }),
        (reason) => ({ status: "rejected", reason })
      )
    ));
  };
}
if (typeof globalThis.Iterator === "undefined") {
  globalThis.Iterator = {};
}
if (typeof globalThis.Iterator.zip !== "function") {
  globalThis.Iterator.zip = function (iterables, options) {
    const mode = (options && options.mode) || "shortest";
    const padding = options && options.padding ? Array.from(options.padding) : [];
    const iters = Array.from(iterables).map((it) => it[Symbol.iterator]());
    const doneFlags = iters.map(() => false);
    return {
      [Symbol.iterator]() { return this; },
      next() {
        if (!iters.length) return { value: undefined, done: true };
        const values = new Array(iters.length);
        let anyDone = false;
        let allDone = true;
        for (let i = 0; i < iters.length; i++) {
          if (doneFlags[i]) { anyDone = true; values[i] = padding[i]; continue; }
          const step = iters[i].next();
          if (step.done) { doneFlags[i] = true; anyDone = true; values[i] = padding[i]; }
          else { allDone = false; values[i] = step.value; }
        }
        if (mode === "longest") return allDone ? { value: undefined, done: true } : { value: values, done: false };
        if (mode === "strict" && anyDone && !allDone) throw new TypeError("Iterator.zip strict mode length mismatch");
        return anyDone ? { value: undefined, done: true } : { value: values, done: false };
      },
    };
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
if (typeof Map.groupBy !== "function") {
  Map.groupBy = function (items, cb) {
    const out = new Map();
    let idx = 0;
    for (const item of items) {
      const k = cb(item, idx++);
      let arr = out.get(k);
      if (!arr) { arr = []; out.set(k, arr); }
      arr.push(item);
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
if (!String.prototype.at) {
  Object.defineProperty(String.prototype, "at", {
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
if (!Array.prototype.with) {
  Object.defineProperty(Array.prototype, "with", {
    value(idx, val) {
      const a = Array.from(this);
      let i = Math.trunc(idx) || 0;
      if (i < 0) i += a.length;
      if (i < 0 || i >= a.length) throw new RangeError("Invalid index");
      a[i] = val;
      return a;
    },
    writable: true, configurable: true,
  });
}
if (!String.prototype.replaceAll) {
  Object.defineProperty(String.prototype, "replaceAll", {
    value(search, replacement) {
      if (search instanceof RegExp) {
        if (!search.global) throw new TypeError("replaceAll requires global RegExp");
        return this.replace(search, replacement);
      }
      return this.split(String(search)).join(String(replacement));
    },
    writable: true, configurable: true,
  });
}
if (typeof globalThis.structuredClone !== "function") {
  globalThis.structuredClone = (val) => val === undefined ? undefined : JSON.parse(JSON.stringify(val));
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
    value(other) { const s = new Set(this); for (const v of other) s.delete(v); return s; },
    writable: true, configurable: true,
  });
}
if (!Set.prototype.symmetricDifference) {
  Object.defineProperty(Set.prototype, "symmetricDifference", {
    value(other) { const s = new Set(this); for (const v of other) { if (s.has(v)) s.delete(v); else s.add(v); } return s; },
    writable: true, configurable: true,
  });
}
if (!Set.prototype.isSubsetOf) {
  Object.defineProperty(Set.prototype, "isSubsetOf", {
    value(other) { for (const v of this) if (!other.has(v)) return false; return true; },
    writable: true, configurable: true,
  });
}
if (!Set.prototype.isSupersetOf) {
  Object.defineProperty(Set.prototype, "isSupersetOf", {
    value(other) { for (const v of other) if (!this.has(v)) return false; return true; },
    writable: true, configurable: true,
  });
}
if (!Set.prototype.isDisjointFrom) {
  Object.defineProperty(Set.prototype, "isDisjointFrom", {
    value(other) { for (const v of this) if (other.has(v)) return false; return true; },
    writable: true, configurable: true,
  });
}
const index = {};
export { index as default };

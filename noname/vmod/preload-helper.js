const assetsURL = function(dep, importerUrl) {
  return new URL(dep, importerUrl).href;
};
const seen = {};
const __vitePreload = function preload(baseModule, deps, importerUrl) {
  let promise = Promise.resolve();
  // 行于迷域网络优化：仅预加载 CSS，跳过 200+ 冗余 JS modulepreload 并发风暴，避免国内访问 Cloudflare 时连接被重置
  if (deps && deps.length > 0) {
    const cssDeps = deps.filter((d) => typeof d === "string" && d.endsWith(".css"));
    if (cssDeps.length > 0) {
      const links = document.getElementsByTagName("link");
      promise = Promise.allSettled(cssDeps.map((dep) => {
        dep = assetsURL(dep, importerUrl);
        if (dep in seen) return;
        seen[dep] = true;
        for (let i = links.length - 1; i >= 0; i--) {
          if (links[i].href === dep && links[i].rel === "stylesheet") return;
        }
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.crossOrigin = "";
        link.href = dep;
        document.head.appendChild(link);
        return new Promise((res) => {
          link.addEventListener("load", res, { once: true });
          link.addEventListener("error", res, { once: true });
        });
      }));
    }
  }
  async function runWithRetry(retries = 2) {
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await baseModule();
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        }
      }
    }
    const e = new Event("vite:preloadError", { cancelable: true });
    e.payload = lastErr;
    window.dispatchEvent(e);
    if (!e.defaultPrevented) throw lastErr;
  }
  return promise.then(() => runWithRetry(2));
};
export {
  __vitePreload
};

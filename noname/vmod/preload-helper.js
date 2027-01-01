// 行于迷域网络优化：核心 CSS 已由 index.html 直接加载，跳过冗余 deps 预加载与路径解析，保留失败自动重试
const __vitePreload = function preload(baseModule) {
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
  return runWithRetry(2);
};
export {
  __vitePreload
};

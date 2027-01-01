/**
 * 行于迷域 · 媒体永久本地缓存 + GitHub Pages 国内镜像竞速 Service Worker
 * - 仅缓存 images/ 与 noname/fonts/ 静态媒体，不拦截 HTML/JS/CSS/MD，确保代码更新实时生效
 * - 在 GitHub Pages (pluto-xzc.github.io) 下，首次拉取图片优先走国内边缘镜像 cdn.jsdmirror.com，
 *   超时 (1000ms) 或失败时自动并行/回退本站，绝不裂图；命中一次后永久本地 0ms 秒出
 */
const MEDIA_CACHE = "xymy-media-v1";
const GH_HOST = "pluto-xzc.github.io";
const JSD_MIRROR_BASE = "https://cdn.jsdmirror.com/gh/Pluto-xzc/Walking-in-the-Realm-of-Mystery@main/";
const MIRROR_HEADSTART_MS = 1000;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== MEDIA_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isValidMediaResponse(res, isImage) {
  if (!res || !res.ok) return false;
  if (isImage) {
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (ct && !ct.startsWith("image/") && !ct.includes("octet-stream")) return false;
  }
  return true;
}

function getFullFallbackUrl(url) {
  const p = url.pathname;
  if (p.includes("/images/thumb/character/")) {
    return new URL(p.replace("/images/thumb/character/", "/images/character/"), url.origin).href;
  }
  if (p.includes("/images/thumb/deck/")) {
    return new URL(p.replace("/images/thumb/deck/", "/images/cardimages/deck/"), url.origin).href;
  }
  if (p.includes("/images/thumb/cardimages/")) {
    return new URL(p.replace("/images/thumb/cardimages/", "/images/cardimages/"), url.origin).href;
  }
  return null;
}

async function fetchOriginWithFallback(req, url, isImage) {
  const res = await fetch(req);
  if (isValidMediaResponse(res, isImage)) return res;
  if (res.status === 404 && isImage) {
    const fb = getFullFallbackUrl(url);
    if (fb) {
      const fbRes = await fetch(fb);
      if (isValidMediaResponse(fbRes, true)) return fbRes;
    }
  }
  return res;
}

async function fetchFromMirrorWithRace(req, url, relPath) {
  const mirrorUrl = JSD_MIRROR_BASE + relPath;
  const mirrorPromise = fetch(mirrorUrl, { mode: "cors", credentials: "omit" }).then((res) => {
    if (!isValidMediaResponse(res, true)) throw new Error("mirror invalid");
    return res;
  });

  // 给国内镜像 1000ms 先发优势；镜像出错或超 1000ms 未返回则立刻并行回源 GitHub Pages 竞速
  let timerId = null;
  const headStartOutcome = await new Promise((resolve) => {
    let settled = false;
    const finish = (v) => {
      if (settled) return;
      settled = true;
      if (timerId !== null) clearTimeout(timerId);
      resolve(v);
    };
    timerId = setTimeout(() => finish({ kind: "timeout" }), MIRROR_HEADSTART_MS);
    mirrorPromise.then(
      (res) => finish({ kind: "mirror", res }),
      () => finish({ kind: "error" })
    );
  });

  if (headStartOutcome.kind === "mirror") {
    return headStartOutcome.res;
  }

  const originPromise = fetchOriginWithFallback(req, url, true).then((res) => {
    if (!isValidMediaResponse(res, true)) throw new Error("origin invalid");
    return res;
  });

  if (headStartOutcome.kind === "error") {
    try {
      return await originPromise;
    } catch {
      return fetch(req);
    }
  }

  // 超时未决：让已在飞的 mirrorPromise 与 originPromise 真正竞速，谁先成功用谁
  try {
    return await new Promise((resolve, reject) => {
      let failed = 0;
      const onFail = () => { if (++failed === 2) reject(new Error("both failed")); };
      mirrorPromise.then(resolve, onFail);
      originPromise.then(resolve, onFail);
    });
  } catch {
    return fetch(req);
  }
}

async function handleMediaRequest(req, url, imgIdx) {
  const isImage = imgIdx !== -1;
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(req);
  if (cached) return cached;

  let res;
  if (isImage && url.hostname === GH_HOST) {
    const relPath = url.pathname.slice(imgIdx + 1);
    res = await fetchFromMirrorWithRace(req, url, relPath);
  } else {
    res = await fetchOriginWithFallback(req, url, isImage);
  }

  if (isValidMediaResponse(res, isImage)) {
    try {
      await cache.put(req, res.clone());
    } catch {}
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  const imgIdx = url.pathname.indexOf("/images/");
  const fontIdx = url.pathname.indexOf("/noname/fonts/");
  if (imgIdx === -1 && fontIdx === -1) return;

  event.respondWith(handleMediaRequest(req, url, imgIdx));
});

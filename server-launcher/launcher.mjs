/**
 * 行于迷域 · Windows 一键开服器
 * 自动启动本地无名杀联机服务 + Cloudflare Quick Tunnel，
 * 生成带 ?server=wss://... 的直连网址并自动复制到剪贴板。
 * 关闭此窗口即自动关服。
 */

import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { createNonameServer } from "./server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cfgPath = path.join(__dirname, "config.json");
const localCfExe = path.join(__dirname, "cloudflared.exe");

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  } catch {
    return { siteUrl: "", port: 8082 };
  }
}

function saveConfig(cfg) {
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), "utf8");
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (ans) => { rl.close(); resolve(ans.trim()); }));
}

function copyToClipboard(text) {
  try {
    spawnSync("clip", [], { input: text, encoding: "utf8" });
    return true;
  } catch {
    return false;
  }
}

function findCloudflared() {
  if (fs.existsSync(localCfExe)) return localCfExe;
  const res = spawnSync("where", ["cloudflared"], { encoding: "utf8" });
  if (res.status === 0 && res.stdout.trim()) {
    return res.stdout.trim().split(/\r?\n/)[0];
  }
  return null;
}

async function ensureCloudflared() {
  const found = findCloudflared();
  if (found) return found;

  console.log("\n[初始化] 首次运行未检测到 cloudflared.exe，正在自动下载官方组件（约 35 MB）...");
  const url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe";
  const curl = spawnSync("curl.exe", ["-L", "--progress-bar", "-o", localCfExe, url], { stdio: "inherit" });
  if (curl.status !== 0 || !fs.existsSync(localCfExe) || fs.statSync(localCfExe).size < 1000000) {
    try { fs.unlinkSync(localCfExe); } catch {}
    console.error("\n[错误] 自动下载 cloudflared.exe 失败。");
    console.error("请手动下载 cloudflared-windows-amd64.exe，改名为 cloudflared.exe 放进本目录后重试：");
    console.error("  " + url);
    process.exit(1);
  }
  console.log("[初始化] cloudflared.exe 下载完成！\n");
  return localCfExe;
}

async function main() {
  console.log("========================================================");
  console.log("       行于迷域 · 无名杀本地一键联机开服工具");
  console.log("       (关闭本窗口或按 Ctrl+C 即刻停止联机服)");
  console.log("========================================================\n");

  const cfg = loadConfig();
  const port = Number(cfg.port) || 8082;

  if (!cfg.siteUrl) {
    console.log("首次使用请填入你的 Cloudflare 网站域名（例如 https://xxx.pages.dev ）");
    const input = await ask("网站地址（留空则只输出 wss:// 联机地址）: ");
    if (input) {
      cfg.siteUrl = input.replace(/\/+$/, "");
      saveConfig(cfg);
    }
  }

  const cfBin = await ensureCloudflared();

  const srv = createNonameServer(port);
  await srv.start();
  console.log(`[1/2] 本地无名杀联机服务已启动：ws://127.0.0.1:${port}`);
  console.log("[2/2] 正在建立 Cloudflare 加密临时隧道，请稍候...\n");

  const cf = spawn(cfBin, ["tunnel", "--url", `http://127.0.0.1:${port}`, "--no-autoupdate"], {
    stdio: ["ignore", "pipe", "pipe"],
  });

  let announced = false;
  const handleOutput = (chunk) => {
    const text = chunk.toString("utf8");
    const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (m && !announced) {
      announced = true;
      const httpsUrl = m[0];
      const wssUrl = httpsUrl.replace(/^https:/i, "wss:");
      const inviteUrl = cfg.siteUrl
        ? `${cfg.siteUrl}/noname/?server=${encodeURIComponent(wssUrl)}`
        : wssUrl;

      const copied = copyToClipboard(inviteUrl);

      console.log("========================================================");
      console.log("  ✅ 联机服务器已就绪！把下面链接发给好友即可进房：");
      console.log("");
      console.log("  " + inviteUrl);
      console.log("");
      if (cfg.siteUrl) {
        console.log("  （纯服务器地址：" + wssUrl + "）");
      }
      if (copied) {
        console.log("  📋 链接已自动复制到剪贴板，直接 Ctrl+V 发给好友！");
      }
      console.log("  ⚠️ 保持本窗口不要关闭；关闭窗口 = 自动关服。");
      console.log("========================================================\n");
    }
  };

  cf.stdout.on("data", handleOutput);
  cf.stderr.on("data", handleOutput);

  const shutdown = async () => {
    console.log("\n正在关闭隧道与本地联机服...");
    try { cf.kill(); } catch {}
    try { await srv.stop(); } catch {}
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  cf.on("exit", async (code) => {
    console.log(`\n[提示] 隧道已退出 (code=${code})，正在关闭本地服...`);
    try { await srv.stop(); } catch {}
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("[启动失败]", err);
  process.exit(1);
});

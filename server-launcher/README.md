# 行于迷域 · Windows 一键联机开服工具

基于 [libnoname/noname](https://github.com/libnoname/noname) 联机协议（GPL-3.0）构建的**零依赖**本地联机服务端，配合 Cloudflare Quick Tunnel，实现：
- **房主 A 双击开服 → 自动生成加密联机链接并复制**
- **好友 B/C/D 浏览器点开链接直接进大厅，无需装任何软件**
- **房主 A 关闭窗口即刻自动关服**

## 使用步骤（房主 A）

1. 将本 `server-launcher` 文件夹保存到电脑任意位置（需已安装 Node.js 18+，或将便携版 `node.exe` 直接放进本目录）。
2. 双击 **`一键开服.bat`**：
   - 首次运行会询问你的 Cloudflare 网站地址（例如 `https://你的域名.pages.dev`），填一次后会自动保存到 `config.json`；
   - 首次运行若本机没有 `cloudflared.exe`，会自动从 Cloudflare 官方 GitHub 下载到本目录（约 35 MB，之后秒开）。
3. 稍等几秒，窗口出现绿勾后，**直连网址会自动复制到剪贴板**（形如 `https://你的域名/noname/?server=wss://xxxx.trycloudflare.com`）。
4. 房主 A 自己也打开这个链接创建房间，把链接发给好友 B/C/D 即可一起开玩！
5. 玩完后直接关闭黑色窗口即可关服。

/**
 * 行于迷域 · 无名杀极简联机服务端（零第三方依赖）
 * 协议 100% 兼容 libnoname/noname v1.11.7 (GPL-3.0)
 * 仅使用 Node.js 内置模块 node:http / node:crypto / node:events
 */

import http from "node:http";
import crypto from "node:crypto";
import { EventEmitter } from "node:events";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

class MiniWSClient extends EventEmitter {
  constructor(socket, req) {
    super();
    this.socket = socket;
    this.req = req;
    this.closed = false;
    this._buf = Buffer.alloc(0);
    this._fragOp = null;
    this._fragChunks = [];

    socket.on("data", (chunk) => this._onData(chunk));
    socket.on("close", () => this._emitClose());
    socket.on("error", () => this._emitClose());
  }

  _emitClose() {
    if (this.closed) return;
    this.closed = true;
    this.emit("close");
  }

  _sendFrame(opcode, payloadBuf) {
    if (this.closed || this.socket.destroyed) return;
    const len = payloadBuf.length;
    let header;
    if (len < 126) {
      header = Buffer.alloc(2);
      header[0] = 0x80 | opcode;
      header[1] = len;
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }
    try {
      this.socket.write(Buffer.concat([header, payloadBuf]));
    } catch {
      this.close();
    }
  }

  send(data) {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), "utf8");
    this._sendFrame(0x1, buf);
  }

  close() {
    if (this.closed) return;
    try {
      this._sendFrame(0x8, Buffer.alloc(0));
    } catch {}
    try {
      this.socket.end();
      this.socket.destroy();
    } catch {}
    this._emitClose();
  }

  _onData(chunk) {
    this._buf = Buffer.concat([this._buf, chunk]);
    while (this._buf.length >= 2) {
      const b0 = this._buf[0];
      const b1 = this._buf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;

      if (len === 126) {
        if (this._buf.length < 4) return;
        len = this._buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this._buf.length < 10) return;
        const bigLen = this._buf.readBigUInt64BE(2);
        if (bigLen > 32n * 1024n * 1024n) {
          this.close();
          return;
        }
        len = Number(bigLen);
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (this._buf.length < offset + maskLen + len) return;

      let payload = this._buf.subarray(offset + maskLen, offset + maskLen + len);
      if (masked) {
        const mask = this._buf.subarray(offset, offset + 4);
        const unmasked = Buffer.allocUnsafe(len);
        for (let i = 0; i < len; i++) unmasked[i] = payload[i] ^ mask[i & 3];
        payload = unmasked;
      } else {
        payload = Buffer.from(payload);
      }

      this._buf = this._buf.subarray(offset + maskLen + len);

      if (opcode === 0x8) {
        this.close();
        return;
      } else if (opcode === 0x9) {
        this._sendFrame(0xA, payload); // Pong
      } else if (opcode === 0xA) {
        // Ignore pong
      } else if (opcode === 0x1 || opcode === 0x2) {
        if (fin) {
          this.emit("message", payload.toString("utf8"));
        } else {
          this._fragOp = opcode;
          this._fragChunks = [payload];
        }
      } else if (opcode === 0x0) {
        this._fragChunks.push(payload);
        if (fin) {
          const full = Buffer.concat(this._fragChunks);
          this._fragChunks = [];
          this._fragOp = null;
          this.emit("message", full.toString("utf8"));
        }
      }
    }
  }
}

export function createNonameServer(port = 8082) {
  const clients = new Map();
  const rooms = new Map();
  const events = [];

  const clearClientTimers = (c) => {
    clearTimeout(c.keyCheck);
    clearInterval(c.heartbeat);
  };

  const util = {
    nickname(str) {
      return typeof str === "string" ? str.slice(0, 12) : "迷域旅人";
    },
    sendl(client, ...args) {
      try {
        client.send(JSON.stringify(args));
      } catch {
        client.close();
      }
    },
    newId() {
      return Math.floor(1e9 + Math.random() * 9e9).toString();
    },
    buildRoomList() {
      const roomList = [];
      const counts = new Map();
      rooms.forEach((_, key) => counts.set(key, 0));
      clients.forEach((c) => {
        if (c.room && !c.servermode) {
          counts.set(c.room.key, (counts.get(c.room.key) || 0) + 1);
        }
      });
      rooms.forEach((room, key) => {
        const count = counts.get(key) || 0;
        if (room.servermode) {
          roomList.push("server");
        } else if (room.owner && room.config) {
          if (count === 0) util.sendl(room.owner, "reloadroom");
          roomList.push([room.owner.nickname, room.owner.avatar, room.config, count, room.key]);
        }
      });
      return roomList;
    },
    buildClientList() {
      const out = [];
      clients.forEach((c) => {
        out.push([c.nickname, c.avatar, !c.room, c.status, c.wsid, c.onlineKey]);
      });
      return out;
    },
    updateRooms() {
      const roomList = util.buildRoomList();
      const clientList = util.buildClientList();
      clients.forEach((c) => {
        if (!c.room) util.sendl(c, "updaterooms", roomList, clientList);
      });
    },
    updateClients() {
      const list = util.buildClientList();
      clients.forEach((c) => {
        if (!c.room) util.sendl(c, "updateclients", list);
      });
    },
    checkEvents() {
      const now = Date.now();
      for (let i = 0; i < events.length; i++) {
        if (events[i].utc <= now) events.splice(i--, 1);
      }
      return events;
    },
    updateEvents() {
      util.checkEvents();
      clients.forEach((c) => {
        if (!c.room) util.sendl(c, "updateevents", events);
      });
    },
  };

  const handlers = {
    create(client, key, nickname, avatar) {
      if (client.onlineKey !== key) return;
      client.nickname = util.nickname(nickname);
      client.avatar = avatar;
      const room = { key, owner: client };
      rooms.set(key, room);
      client.room = room;
      delete client.status;
      util.sendl(client, "createroom", key);
      util.updateRooms();
      console.log(`[房间] ${client.nickname} 创建了房间 (${key})`);
    },
    enter(client, key, nickname, avatar) {
      const room = rooms.get(key);
      if (!room || !room.owner) return util.sendl(client, "enterroomfailed");
      if (!room.config || (room.config.gameStarted && (!room.config.observe || !room.config.observeReady))) {
        return util.sendl(client, "enterroomfailed");
      }
      client.nickname = util.nickname(nickname);
      client.avatar = avatar;
      client.room = room;
      delete client.status;
      client.owner = room.owner;
      util.sendl(room.owner, "onconnection", client.wsid);
      util.updateRooms();
      console.log(`[房间] ${client.nickname} 加入了房间 (${key})`);
    },
    changeAvatar(client, nickname, avatar) {
      client.nickname = util.nickname(nickname);
      client.avatar = avatar;
      util.updateClients();
    },
    key(client, id) {
      if (!id || typeof id !== "object") {
        util.sendl(client, "denied", "key");
        return client.close();
      }
      client.onlineKey = id[0];
      clearTimeout(client.keyCheck);
    },
    events(client, cfg, id, type) {
      if (typeof id !== "string" || client.onlineKey !== id) return client.close();
      let changed = false;
      const now = Date.now();
      if (typeof cfg === "string") {
        for (const ev of events) {
          if (ev.id === cfg) {
            if (type === "join" && !ev.members.includes(id)) {
              ev.members.push(id);
              changed = true;
            }
            if (type === "leave") {
              const idx = ev.members.indexOf(id);
              if (idx !== -1) {
                ev.members.splice(idx, 1);
                if (ev.members.length === 0) events.splice(events.indexOf(ev), 1);
                changed = true;
              }
            }
          }
        }
      } else if (cfg && typeof cfg === "object" && "utc" in cfg && "day" in cfg && "hour" in cfg && "content" in cfg) {
        if (events.length >= 20) util.sendl(client, "eventsdenied", "total");
        else if (cfg.utc <= now) util.sendl(client, "eventsdenied", "time");
        else {
          events.unshift({
            ...cfg,
            nickname: util.nickname(cfg.nickname),
            avatar: cfg.avatar || "xymy_xiaozaochuanshiyi",
            creator: id,
            id: util.newId(),
            members: [id],
          });
          changed = true;
        }
      }
      if (changed) util.updateEvents();
    },
    config(client, config) {
      const room = client.room;
      if (!room || room.owner !== client) return;
      if (room.servermode) room.servermode = false;
      room.config = config;
      util.updateRooms();
    },
    status(client, str) {
      if (typeof str === "string") client.status = str;
      else delete client.status;
      util.updateClients();
    },
    send(client, id, message) {
      const target = clients.get(id);
      if (target && target.owner === client) target.send(message);
    },
    close(client, id) {
      const target = clients.get(id);
      if (target && target.owner === client) target.close();
    },
  };

  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Walking in the Realm of Mystery - Noname Online Server Ready");
  });

  server.on("upgrade", (req, socket) => {
    const key = req.headers["sec-websocket-key"];
    if (!key) {
      socket.destroy();
      return;
    }
    const accept = crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n" +
      "Upgrade: websocket\r\n" +
      "Connection: Upgrade\r\n" +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );

    const client = new MiniWSClient(socket, req);
    client.wsid = util.newId();
    client.clientIp = req.socket.remoteAddress || "";
    clients.set(client.wsid, client);

    client.keyCheck = setTimeout(() => {
      util.sendl(client, "denied", "key");
      setTimeout(() => client.close(), 500);
    }, 3000);

    util.sendl(client, "roomlist", util.buildRoomList(), util.checkEvents(), util.buildClientList(), client.wsid);

    client.heartbeat = setInterval(() => {
      if (client.beat) {
        client.close();
        clearInterval(client.heartbeat);
        return;
      }
      client.beat = true;
      client.send("heartbeat");
    }, 60000);

    client.on("message", (raw) => {
      if (raw === "heartbeat") {
        client.beat = false;
        return;
      }
      if (client.owner) {
        util.sendl(client.owner, "onmessage", client.wsid, raw);
        return;
      }
      let arr;
      try {
        arr = JSON.parse(raw);
        if (!Array.isArray(arr)) throw new Error();
      } catch {
        util.sendl(client, "denied", "banned");
        return;
      }
      if (arr.shift() !== "server") return;
      const type = arr.shift();
      const fn = handlers[type];
      if (fn) fn(client, ...arr);
    });

    client.on("close", () => {
      clearClientTimers(client);
      rooms.forEach((room, rkey) => {
        if (room.owner === client) {
          clients.forEach((c) => {
            if (c.room === room && c !== client) util.sendl(c, "selfclose");
          });
          rooms.delete(rkey);
          console.log(`[房间] 房主断开，房间 (${rkey}) 已关闭`);
        }
      });
      if (client.owner) util.sendl(client.owner, "onclose", client.wsid);
      clients.delete(client.wsid);
      if (client.room) util.updateRooms();
      else util.updateClients();
    });
  });

  return {
    start() {
      return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, "127.0.0.1", () => {
          server.off("error", reject);
          resolve(port);
        });
      });
    },
    stop() {
      clients.forEach((c) => {
        clearClientTimers(c);
        c.close();
      });
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}`) {
  const p = Number(process.argv[2]) || 8082;
  const srv = createNonameServer(p);
  srv.start().then(() => console.log(`[服务端] 本地联机服务已启动：ws://127.0.0.1:${p}`));
}

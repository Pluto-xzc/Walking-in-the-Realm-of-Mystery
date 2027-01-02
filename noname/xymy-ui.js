/**
 * 行于迷域 · Apple HIG 实用交互增强层 (ES Module)
 * 提供：中央区、弃牌堆、实时对局日志抽屉、右键查看武将/卡牌详细信息、
 * 扩展势力标签颜色注入与“开始”菜单精简优化
 */
import { lib, game, ui, get, _status } from "noname";

window.__XYMY_API__ = { lib, game, ui, get, _status };

(function () {
  "use strict";

  const SUIT_MAP = { spade: "♠", heart: "♥", club: "♣", diamond: "♦" };
  const TYPE_MAP = { basic: "基本", trick: "锦囊", delay: "延时锦囊", equip: "装备", xymy_blessing: "星神赐福" };
  const SUB_MAP = {
    equip1: "装备 · 武器",
    equip2: "装备 · 防具",
    equip5: "装备 · 宝物",
    equip4: "装备 · -1马",
    equip3: "装备 · +1马",
  };
  const EQUIP_ORDER = ["equip1", "equip2", "equip5", "equip4", "equip3"];

  const centralZoneCards = []; // 本回合进入弃牌堆的牌
  const logEntries = [];
  let lastDiscardSnapshot = new Set();
  let lastPhasePlayer = null;
  let lastPhaseNumber = -1;
  let activePileTab = null; // "center" | "discard" | null

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function stripHtml(html) {
    const d = document.createElement("div");
    d.innerHTML = String(html || "");
    return (d.textContent || "").replace(/\s+/g, " ").trim();
  }

  function cardMeta(card) {
    const name = card?.name || card?.dataset?.cardName || "";
    const suit = card?.suit || "";
    const num = card?.number || "";
    const info = (lib && lib.card && lib.card[name]) || {};
    const numStr = (get && typeof get.strNumber === "function" && num) ? get.strNumber(num, true) : (num || "");
    let title = (get && typeof get.translation === "function" && name) ? get.translation(name) : name;
    let desc = (lib && lib.translate && (lib.translate[name + "_info"] || lib.translate[name + "_bg"])) || "暂无效果说明";
    if (name === "sha" && card?.nature && get) {
      if (card.nature === "stab") {
        title = "刺杀";
        desc = "非属性【杀】。目标决定使用【闪】抵消时，须先二选一：1.使用两张【闪】抵消；2.弃置一张牌后再使用一张【闪】抵消。";
      } else {
        const nat = get.translation(card.nature);
        if (nat && !title.startsWith(nat)) title = nat + title;
      }
    }
    const typeLabel = SUB_MAP[info.subtype] || TYPE_MAP[info.type] || "卡牌";
    const isRed = suit === "heart" || suit === "diamond";
    const artUrl = card?.node?.xymyFace?.dataset?.artUrl || "";
    const thumbUrl = card?.node?.xymyFace?.dataset?.thumbUrl || artUrl;
    const exactArt = card?.node?.xymyFace?.dataset?.exactArt === "1";
    return { name, suit, suitChar: SUIT_MAP[suit] || "", numStr, title, typeLabel, desc: stripHtml(desc), isRed, artUrl, thumbUrl, exactArt };
  }

  /* ========================================================================
   * 1. 顶部功能栏（中央区 / 弃牌堆 / 日志）+ 日志抽屉 + 牌堆弹窗
   *    注：“← 返回图鉴”已原生置于顶部“选项”按钮左侧
   * ======================================================================== */
  function buildShell() {
    if (!document.getElementById("xymy-boot-loader")) {
      const loader = document.createElement("div");
      loader.id = "xymy-boot-loader";
      loader.innerHTML = '<div class="xymy-boot-card"><span class="xymy-boot-spin"></span><span>行于迷域 · 正在加载牌桌…</span></div>';
      document.body.appendChild(loader);
    }
    if (document.getElementById("xymy-toolbar")) return;

    const tb = document.createElement("div");
    tb.id = "xymy-toolbar";
    tb.innerHTML =
      '<button type="button" class="xymy-tb-btn" id="xymy-btn-center">中央区 <span class="xymy-tb-badge" id="xymy-cnt-center">0</span></button>' +
      '<button type="button" class="xymy-tb-btn" id="xymy-btn-discard">弃牌堆 <span class="xymy-tb-badge" id="xymy-cnt-discard">0</span></button>' +
      '<button type="button" class="xymy-tb-btn" id="xymy-btn-log">日志</button>';
    document.body.appendChild(tb);

    const drawer = document.createElement("aside");
    drawer.id = "xymy-log-drawer";
    drawer.innerHTML =
      '<div class="xymy-drawer-head">' +
        '<span>对局日志</span>' +
        '<button type="button" class="xymy-drawer-close" id="xymy-log-close" aria-label="关闭">✕</button>' +
      '</div>' +
      '<div id="xymy-log-body"></div>';
    document.body.appendChild(drawer);

    const modal = document.createElement("div");
    modal.id = "xymy-pile-modal";
    modal.innerHTML =
      '<div class="xymy-pile-sheet">' +
        '<div class="xymy-drawer-head">' +
          '<span id="xymy-pile-title">弃牌堆</span>' +
          '<button type="button" class="xymy-drawer-close" id="xymy-pile-close" aria-label="关闭">✕</button>' +
        '</div>' +
        '<div class="xymy-pile-grid" id="xymy-pile-grid"></div>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById("xymy-btn-center").addEventListener("click", () => openPileModal("center"));
    document.getElementById("xymy-btn-discard").addEventListener("click", () => openPileModal("discard"));
    document.getElementById("xymy-btn-log").addEventListener("click", () => {
      const open = drawer.classList.toggle("open");
      document.getElementById("xymy-btn-log").classList.toggle("is-active", open);
      if (open) renderLog();
    });
    document.getElementById("xymy-log-close").addEventListener("click", () => {
      drawer.classList.remove("open");
      document.getElementById("xymy-btn-log").classList.remove("is-active");
    });
    document.getElementById("xymy-pile-close").addEventListener("click", closePileModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closePileModal();
    });
  }

  function closePileModal() {
    activePileTab = null;
    const modal = document.getElementById("xymy-pile-modal");
    if (modal) modal.classList.remove("open");
    document.getElementById("xymy-btn-center")?.classList.remove("is-active");
    document.getElementById("xymy-btn-discard")?.classList.remove("is-active");
  }

  function openPileModal(kind) {
    activePileTab = kind;
    const modal = document.getElementById("xymy-pile-modal");
    const titleEl = document.getElementById("xymy-pile-title");
    const grid = document.getElementById("xymy-pile-grid");
    if (!modal || !grid) return;

    document.getElementById("xymy-btn-center")?.classList.toggle("is-active", kind === "center");
    document.getElementById("xymy-btn-discard")?.classList.toggle("is-active", kind === "discard");

    let cards = [];
    if (kind === "center") {
      cards = centralZoneCards.slice().reverse();
      titleEl.textContent = `中央区（本回合进入弃牌堆 · 共 ${cards.length} 张）`;
    } else {
      cards = (ui && ui.discardPile) ? Array.from(ui.discardPile.childNodes).reverse() : [];
      titleEl.textContent = `弃牌堆（最新在前 · 共 ${cards.length} 张）`;
    }

    if (!cards.length) {
      grid.innerHTML = '<div class="xymy-pile-empty">当前暂无卡牌</div>';
    } else {
      grid.innerHTML = "";
      cards.forEach((c) => {
        const m = cardMeta(c);
        const tile = document.createElement("div");
        tile.className = "xymy-mini-card " + (m.isRed ? "is-red" : "is-black") + (m.artUrl ? " has-art" : "");
        if (m.artUrl) {
          tile.innerHTML =
            `<img class="mc-art" src="${esc(m.thumbUrl || m.artUrl)}" data-full="${esc(m.artUrl)}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src=this.dataset.full;}" alt="${esc(m.title)}" loading="lazy" decoding="async" draggable="false" />` +
            (m.exactArt ? "" : `<div class="mc-corner">${esc(m.numStr)}${esc(m.suitChar)}</div>`) +
            `<div class="mc-caption">${esc(m.title)}</div>`;
        } else {
          tile.innerHTML =
            `<div class="mc-head"><div class="mc-top">${esc(m.suitChar)}${esc(m.numStr)}</div><div class="mc-type">${esc(m.typeLabel)}</div></div>` +
            `<div class="mc-name">${esc(m.title)}</div>`;
        }
        tile.addEventListener("contextmenu", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          showCardInspector(c, ev);
        });
        tile.addEventListener("click", (ev) => showCardInspector(c, ev));
        grid.appendChild(tile);
      });
    }
    modal.classList.add("open");
  }

  /* ========================================================================
   * 2. 动态注入 28 个大扩展势力色表 + 追踪中央区/弃牌堆/日志
   * ======================================================================== */
  function injectGroupStyles() {
    if (document.getElementById("xymy-group-colors") || !lib || !lib.xymyGroupColors) return;
    const style = document.createElement("style");
    style.id = "xymy-group-colors";
    const lines = [];
    for (const [gid, color] of Object.entries(lib.xymyGroupColors)) {
      lines.push(
        `.button.character > .identity[data-nature="${gid}"], ` +
        `.button.character > .group[data-nature="${gid}"], ` +
        `.player > .name[data-nature="${gid}"] .xymy-group-dot, ` +
        `.xymy-ins-pill[data-group="${gid}"] { background-color: ${color} !important; color: #ffffff !important; border-color: ${color} !important; }`
      );
    }
    style.textContent = lines.join("\n");
    document.head.appendChild(style);
  }

  function appendLog(text, kind) {
    const clean = stripHtml(text);
    if (!clean) return;
    logEntries.push({ text: clean, kind: kind || "" });
    if (logEntries.length > 260) logEntries.shift();
    const drawer = document.getElementById("xymy-log-drawer");
    if (drawer && drawer.classList.contains("open")) renderLog();
  }

  function renderLog() {
    const body = document.getElementById("xymy-log-body");
    if (!body) return;
    if (!logEntries.length) {
      body.innerHTML = '<div class="xymy-pile-empty">对局开始后将实时记录战报</div>';
      return;
    }
    body.innerHTML = logEntries.map((item) => {
      const cls = item.kind ? " " + item.kind : "";
      return `<div class="xymy-log-line${cls}">${esc(item.text)}</div>`;
    }).join("");
    body.scrollTop = body.scrollHeight;
  }

  function polishStartMenu() {
    // 把原版单字“启”按钮优化为清晰的“开始游戏”
    const startBtn = document.querySelector(".menu-container .menu-content > div > .menubutton.round.highlight");
    if (startBtn && startBtn.textContent.trim() === "启") {
      startBtn.textContent = "开始游戏";
    }
  }

  function hookGameRuntime() {
    if (!game || !ui || !lib) return false;
    // 禁用鼠标悬停弹出介绍框（所有角色/标记/装备信息已整合到右键详情弹窗）
    if (lib.config) {
      lib.config.hover_all = false;
      lib.config.hover_handcard = false;
    }
    injectGroupStyles();
    polishStartMenu();

    if (!game.__xymyLogHooked && typeof game.log === "function") {
      game.__xymyLogHooked = true;
      const origLog = game.log.bind(game);
      game.log = function (...args) {
        try {
          const parts = args.map((a) => {
            if (a == null) return "";
            if (typeof a === "string" || typeof a === "number") return String(a);
            if (get && typeof get.translation === "function") return get.translation(a);
            return String(a);
          });
          const text = parts.join(" ");
          const kind = /【本局轮换牌组】/.test(text) ? "is-turn" : (/伤害|死亡|濒死|失去.*体力/.test(text) ? "is-dmg" : "");
          appendLog(text, kind);
        } catch {}
        return origLog(...args);
      };
    }

    if (!window.__xymySyncTimer) {
      window.__xymySyncTimer = setInterval(() => {
        try {
          injectGroupStyles();
          polishStartMenu();
          // 始终保持记牌器隐藏
          if (ui.deckMonitor && ui.deckMonitor.style.display !== "none") {
            ui.deckMonitor.style.display = "none";
          }

          // 控制启动加载遮罩淡出 & 局内工具栏（中央区/弃牌堆/日志）仅在进入对局后显示
          const splashEl = document.getElementById("splash");
          const splashVisible = Boolean(splashEl && getComputedStyle(splashEl).display !== "none" && splashEl.querySelector(".xymy-splash-card"));
          const arenaReady = Boolean(document.getElementById("arena") && document.querySelector("#system1") && (document.querySelector("#arena .player") || document.querySelector("#arena .dialog")));
          const loader = document.getElementById("xymy-boot-loader");
          if (splashVisible || arenaReady) {
            window.__XYMY_BOOT_OK__ = true;
            if (!document.getElementById("xymy-wenkai-css")) {
              const fl = document.createElement("link");
              fl.id = "xymy-wenkai-css";
              fl.rel = "stylesheet";
              fl.href = "./fonts/wenkai/wenkai.css";
              document.head.appendChild(fl);
            }
            if (loader && !loader.classList.contains("is-done")) {
              loader.classList.add("is-done");
              setTimeout(() => loader.remove(), 320);
            }
          }
          const inGame = !splashVisible && arenaReady;
          document.body.classList.toggle("xymy-in-game", inGame);

          const curPhase = _status && _status.currentPhase;
          const curNum = curPhase ? curPhase.phaseNumber : -1;
          if (curPhase && (curPhase !== lastPhasePlayer || curNum !== lastPhaseNumber)) {
            lastPhasePlayer = curPhase;
            lastPhaseNumber = curNum;
            centralZoneCards.length = 0;
            const pname = get ? get.translation(curPhase) : "";
            if (pname) appendLog(`── ${pname} 的回合开始 ──`, "is-turn");
          }

          if (ui.discardPile) {
            const curCards = Array.from(ui.discardPile.childNodes);
            const curSet = new Set(curCards);
            for (const c of curCards) {
              if (!lastDiscardSnapshot.has(c)) {
                centralZoneCards.push(c);
              }
            }
            for (let i = centralZoneCards.length - 1; i >= 0; i--) {
              if (!curSet.has(centralZoneCards[i])) {
                centralZoneCards.splice(i, 1);
              }
            }
            lastDiscardSnapshot = curSet;

            const cEl = document.getElementById("xymy-cnt-center");
            const dEl = document.getElementById("xymy-cnt-discard");
            if (cEl) cEl.textContent = String(centralZoneCards.length);
            if (dEl) dEl.textContent = String(curCards.length);
            if (activePileTab) openPileModal(activePileTab);
          }
        } catch {}
      }, 400);
    }
    return true;
  }

  /* ========================================================================
   * 3. 右击查看详细信息（武将 / 选将卡片 / 任意卡牌与装备）
   * ======================================================================== */
  function closeInspector() {
    const old = document.getElementById("xymy-inspector");
    if (old) old.remove();
  }

  function openInspector(html, ev) {
    closeInspector();
    const pop = document.createElement("div");
    pop.id = "xymy-inspector";
    pop.innerHTML = html + '<div class="xymy-ins-hint">点击空白处或按 Esc 关闭</div>';
    document.body.appendChild(pop);

    const r = pop.getBoundingClientRect();
    let x = (ev?.clientX || window.innerWidth / 2) + 14;
    let y = (ev?.clientY || window.innerHeight / 2) + 14;
    if (x + r.width > window.innerWidth - 14) x = Math.max(14, window.innerWidth - r.width - 14);
    if (y + r.height > window.innerHeight - 14) y = Math.max(14, window.innerHeight - r.height - 14);
    pop.style.left = x + "px";
    pop.style.top = y + "px";
  }

  function showCardInspector(cardEl, ev) {
    const m = cardMeta(cardEl);
    if (!m.name && !m.title) return;
    const thumbHtml = m.artUrl
      ? `<img class="xymy-ins-card-thumb" src="${esc(m.artUrl)}" alt="${esc(m.title)}" draggable="false" />`
      : "";
    const html =
      `<div class="xymy-ins-head">` +
        thumbHtml +
        `<div class="xymy-ins-head-body">` +
          `<div class="xymy-ins-title" style="color:${m.isRed ? '#d93025' : '#1d1d1f'}">${esc(m.suitChar)}${esc(m.numStr)} ${esc(m.title)}</div>` +
          `<div class="xymy-ins-meta"><span class="xymy-ins-pill">${esc(m.typeLabel)}</span></div>` +
        `</div>` +
      `</div>` +
      `<div class="xymy-ins-sec">` +
        `<div class="xymy-ins-sec-title">卡牌效果</div>` +
        `<div class="xymy-ins-card-desc">${esc(m.desc)}</div>` +
      `</div>`;
    openInspector(html, ev);
  }

  function showCharacterInspector(playerOrBtn, ev) {
    if (!lib) return;

    const isPlayer = playerOrBtn.classList && playerOrBtn.classList.contains("player");
    const charId = isPlayer ? (playerOrBtn.name || playerOrBtn.name1) : (playerOrBtn.link || playerOrBtn.name);
    if (!charId) return;

    const cinfo = lib.character && lib.character[charId];
    const displayName = (get && get.translation(charId)) || charId;
    const imgSrc = (cinfo && cinfo.img) || `../images/character/${encodeURIComponent(displayName)}.webp`;
    const hp = isPlayer ? playerOrBtn.hp : (cinfo ? (cinfo.hp ?? cinfo[2]) : "?");
    const maxHp = isPlayer ? playerOrBtn.maxHp : (cinfo ? (cinfo.maxHp ?? cinfo.hp ?? cinfo[2]) : "?");
    const armor = isPlayer ? (Number(playerOrBtn.hujia) || 0) : (cinfo && cinfo.hujia ? Number(cinfo.hujia) : 0);
    const handCount = isPlayer && typeof playerOrBtn.countCards === "function" ? playerOrBtn.countCards("h") : null;
    const groupId = isPlayer ? (playerOrBtn.group || (cinfo && cinfo.group)) : (cinfo && (cinfo.group ?? cinfo[1]));
    const groupName = groupId && lib.translate[groupId] ? lib.translate[groupId] : "";
    const groupColor = (groupId && lib.xymyGroupColors && lib.xymyGroupColors[groupId]) || "#0071e3";

    let skills = [];
    if (isPlayer && typeof playerOrBtn.getSkills === "function") {
      skills = playerOrBtn.getSkills(null, false, false) || [];
    }
    if (!skills.length && cinfo) {
      skills = Array.isArray(cinfo.skills) ? cinfo.skills : (Array.isArray(cinfo[3]) ? cinfo[3] : []);
    }
    skills = [...new Set(skills)].filter((s) => s && !s.startsWith("_") && lib.translate[s] && !(lib.skill[s] && lib.skill[s].equipSkill));

    let equipsHtml = "";
    if (isPlayer && typeof playerOrBtn.getCards === "function") {
      const eqs = playerOrBtn.getCards("e") || [];
      if (eqs.length) {
        eqs.sort((a, b) => {
          const sa = a._xymyVulcanSlot || (lib.card[a.name] && lib.card[a.name].subtype) || "";
          const sb = b._xymyVulcanSlot || (lib.card[b.name] && lib.card[b.name].subtype) || "";
          return (EQUIP_ORDER.indexOf(sa) + 1 || 99) - (EQUIP_ORDER.indexOf(sb) + 1 || 99);
        });
        equipsHtml =
          `<div class="xymy-ins-sec"><div class="xymy-ins-sec-title">当前装备</div>` +
          eqs.map((c) => {
            const m = cardMeta(c);
            let extraDesc = m.desc;
            if (c.name === "xymy_xia" && c._xymyXia) {
              const fmt = (arr) => (arr && arr.length) ? arr.map((x) => { const xm = cardMeta(x); return `${xm.suitChar}${xm.numStr}【${xm.title}】`; }).join("、") : "无";
              extraDesc = `上侧（视为智囊牌）：${fmt(c._xymyXia.up)} ｜ 下侧：${fmt(c._xymyXia.down)}`;
            }
            return `<div class="xymy-ins-skill"><div class="xymy-ins-skill-name">${esc(m.typeLabel)} · ${esc(m.suitChar)}${esc(m.numStr)} ${esc(m.title)}</div><div class="xymy-ins-skill-body">${esc(extraDesc)}</div></div>`;
          }).join("") +
          `</div>`;
      }
    }

    const skillsHtml = skills.length
      ? skills.map((s) => {
          const sname = lib.translate[s] || s;
          const sdesc = stripHtml(lib.translate[s + "_info"] || "暂无说明");
          return `<div class="xymy-ins-skill"><div class="xymy-ins-skill-name">${esc(sname)}</div><div class="xymy-ins-skill-body">${esc(sdesc)}</div></div>`;
        }).join("")
      : '<div class="xymy-ins-card-desc">暂无技能信息</div>';

    const groupPill = groupName
      ? `<span class="xymy-ins-pill is-group" data-group="${esc(groupId)}" style="background:${esc(groupColor)};color:#fff;">${esc(groupName)}</span>`
      : "";
    const armorPill = armor > 0
      ? `<span class="xymy-ins-pill is-armor">🛡 ${armor} 护甲</span>`
      : "";
    const handPill = handCount !== null
      ? `<span class="xymy-ins-pill">手牌 ${handCount}</span>`
      : "";
    const statusPills = [];
    if (isPlayer) {
      if (playerOrBtn.isLinked && playerOrBtn.isLinked()) statusPills.push('<span class="xymy-ins-pill" style="background:rgba(217,119,6,0.14);color:#b45309;">横置</span>');
      if (playerOrBtn.isTurnedOver && playerOrBtn.isTurnedOver()) statusPills.push('<span class="xymy-ins-pill" style="background:rgba(124,58,237,0.14);color:#6d28d9;">翻面</span>');
      if (playerOrBtn.isRest && playerOrBtn.isRest()) statusPills.push('<span class="xymy-ins-pill" style="background:rgba(14,165,233,0.16);color:#0369a1;">休整中</span>');
      else if (playerOrBtn._xymyDiaoli) statusPills.push('<span class="xymy-ins-pill" style="background:rgba(100,116,139,0.18);color:#334155;">调离</span>');
      if (playerOrBtn._xymySummoner) {
        const sName = (get && get.translation(playerOrBtn._xymySummoner)) || "";
        if (sName) statusPills.push(`<span class="xymy-ins-pill" style="background:rgba(124,58,237,0.14);color:#6d28d9;">召唤者：${esc(sName)}</span>`);
      }
      if (playerOrBtn.isDead && playerOrBtn.isDead()) statusPills.push('<span class="xymy-ins-pill" style="background:rgba(217,48,37,0.14);color:#c81e1e;">已阵亡</span>');
    }

    // 判定区（延时锦囊 / 焰尾【闪】 / 望【瑕】）
    let judgesHtml = "";
    if (isPlayer && typeof playerOrBtn.getCards === "function") {
      const js = playerOrBtn.getCards("j") || [];
      if (js.length) {
        judgesHtml =
          `<div class="xymy-ins-sec"><div class="xymy-ins-sec-title">判定区（${js.length} 张）</div>` +
          js.map((c) => {
            const m = cardMeta(c);
            let extraDesc = m.desc;
            if (c.name === "xymy_xia" && c._xymyXia) {
              const fmt = (arr) => (arr && arr.length) ? arr.map((x) => { const xm = cardMeta(x); return `${xm.suitChar}${xm.numStr}【${xm.title}】`; }).join("、") : "无";
              extraDesc = `上侧（视为智囊牌）：${fmt(c._xymyXia.up)} ｜ 下侧：${fmt(c._xymyXia.down)}`;
            }
            return `<div class="xymy-ins-skill"><div class="xymy-ins-skill-name">${esc(m.suitChar)}${esc(m.numStr)} 【${esc(m.title)}】</div><div class="xymy-ins-skill-body">${esc(extraDesc)}</div></div>`;
          }).join("") +
          `</div>`;
      }
    }

    // 所有标记 / 扣置牌 / 轮次技状态 / 木牛流马（原武将牌下方标记全部整合到此处）
    let marksHtml = "";
    if (isPlayer && playerOrBtn.marks) {
      const markItems = [];
      for (const [mkey, mnode] of Object.entries(playerOrBtn.marks)) {
        if (!mkey || mkey === "ghujia" || mkey === "xymy_exile_zone" || mkey === "xymy_xumou_zone") continue;
        if (mnode && mnode.style && mnode.style.display === "none") continue;
        let label = (lib.translate && lib.translate[mkey]) || "";
        let detail = "";
        if (mkey.endsWith("_roundcount")) {
          const base = mkey.slice(0, -"_roundcount".length);
          const baseName = (lib.translate && lib.translate[base]) || base;
          if (!label) label = `${baseName}（本轮已发动）`;
          detail = (lib.translate && lib.translate[mkey + "_info"]) || `【${baseName}】的轮次技本轮已发动。`;
        } else {
          if (!label) label = (lib.skill[mkey] && lib.skill[mkey].marktext) || mkey;
          const sk = lib.skill && lib.skill[mkey];
          const intro = sk && sk.intro;
          if (intro && intro.content === "expansion") {
            const exps = typeof playerOrBtn.getExpansions === "function" ? playerOrBtn.getExpansions(mkey) : [];
            if (exps.length) {
              const showDetail = playerOrBtn === game.me || !intro.markcount;
              detail = showDetail
                ? `共 ${exps.length} 张：` + exps.map((c) => { const m = cardMeta(c); return `${m.suitChar}${m.numStr}【${m.title}】`; }).join("、")
                : `共 ${exps.length} 张`;
            } else {
              detail = "当前 0 张";
            }
          } else if (mkey === "muniu_skill") {
            const eq = typeof playerOrBtn.getEquip === "function" ? playerOrBtn.getEquip("muniu") : null;
            const mc = (eq && eq.cards) || (playerOrBtn.storage && playerOrBtn.storage.muniu_skill) || [];
            if (mc.length) {
              detail = playerOrBtn === game.me
                ? `木牛流马下存牌（${mc.length} 张）：` + mc.map((c) => { const m = cardMeta(c); return `${m.suitChar}${m.numStr}【${m.title}】`; }).join("、")
                : `木牛流马下存牌 ${mc.length} 张`;
            } else {
              detail = "木牛流马下暂无存牌";
            }
          } else if (intro && typeof intro.content === "function") {
            try { detail = stripHtml(intro.content(playerOrBtn.storage && playerOrBtn.storage[mkey], playerOrBtn, mkey)); } catch {}
          } else if (intro && typeof intro.content === "string") {
            detail = stripHtml(intro.content);
          } else if (lib.translate && lib.translate[mkey + "_info"]) {
            detail = stripHtml(lib.translate[mkey + "_info"]);
          }
        }
        markItems.push(`<div class="xymy-ins-skill"><div class="xymy-ins-skill-name">${esc(label)}</div>${detail ? `<div class="xymy-ins-skill-body">${esc(detail)}</div>` : ""}</div>`);
      }
      if (markItems.length) {
        marksHtml = `<div class="xymy-ins-sec"><div class="xymy-ins-sec-title">状态与标记</div>${markItems.join("")}</div>`;
      }
    }

    let extraSecHtml = "";
    if (isPlayer) {
      // 明置手牌展示
      if (typeof playerOrBtn.getCards === "function") {
        const openCards = (playerOrBtn.getCards("h") || []).filter((c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
        if (openCards.length) {
          extraSecHtml +=
            `<div class="xymy-ins-sec"><div class="xymy-ins-sec-title">明置手牌（${openCards.length} 张）</div>` +
            `<div class="xymy-ins-card-desc">${openCards.map((c) => { const m = cardMeta(c); return `${esc(m.suitChar)}${esc(m.numStr)}【${esc(m.title)}】`; }).join("、")}</div></div>`;
        }
        // 点燃手牌展示
        const ignitedCards = (playerOrBtn.getCards("h") || []).filter((c) => c.hasGaintag && c.hasGaintag("xymy_dianran"));
        if (ignitedCards.length) {
          const isOwner = playerOrBtn === game.me;
          const ignText = isOwner
            ? ignitedCards.map((c) => { const m = cardMeta(c); return `${esc(m.suitChar)}${esc(m.numStr)}【${esc(m.title)}】`; }).join("、")
            : `共 ${ignitedCards.length} 张点燃手牌（无距离与次数限制；每弃置 2 张原持有者受 1 点火焰伤害）`;
          extraSecHtml +=
            `<div class="xymy-ins-sec"><div class="xymy-ins-sec-title">点燃手牌（${ignitedCards.length} 张）</div>` +
            `<div class="xymy-ins-card-desc">${ignText}</div></div>`;
        }
      }
      // 蓄谋牌展示（对所有角色均不可观看，仅显示数量）
      const xumou = playerOrBtn.storage && Array.isArray(playerOrBtn.storage.xymy_xumou) ? playerOrBtn.storage.xymy_xumou : [];
      if (xumou.length) {
        extraSecHtml +=
          `<div class="xymy-ins-sec"><div class="xymy-ins-sec-title">蓄谋牌（${xumou.length} 张）</div>` +
          `<div class="xymy-ins-card-desc">共 ${xumou.length} 张扣置于判定区（不可移动、对所有角色不可观看，判定阶段按后进先出使用）</div></div>`;
      }
      // 除外区展示（本人看具体牌，他人仅看数量）
      const exiled = playerOrBtn.storage && Array.isArray(playerOrBtn.storage.xymy_exile) ? playerOrBtn.storage.xymy_exile : [];
      if (exiled.length) {
        const isOwner = playerOrBtn === game.me;
        const exileText = isOwner
          ? exiled.map((c) => { const m = cardMeta(c); return `${esc(m.suitChar)}${esc(m.numStr)}【${esc(m.title)}】`; }).join("、")
          : `共 ${exiled.length} 张（仅持有者可见具体内容）`;
        extraSecHtml +=
          `<div class="xymy-ins-sec"><div class="xymy-ins-sec-title">除外区（${exiled.length} 张）</div>` +
          `<div class="xymy-ins-card-desc">${exileText}</div></div>`;
      }
    }

    const html =
      `<div class="xymy-ins-head">` +
        `<img class="xymy-ins-portrait" src="${esc(imgSrc)}" alt="${esc(displayName)}" onerror="this.style.display='none'">` +
        `<div class="xymy-ins-head-body">` +
          `<div class="xymy-ins-title">${esc(displayName)}</div>` +
          `<div class="xymy-ins-meta">` +
            groupPill +
            `<span class="xymy-ins-pill">体力 ${esc(hp)} / ${esc(maxHp)}</span>` +
            armorPill + handPill + statusPills.join("") +
          `</div>` +
        `</div>` +
      `</div>` +
      `<div class="xymy-ins-sec"><div class="xymy-ins-sec-title">武将技能</div>${skillsHtml}</div>` +
      equipsHtml +
      judgesHtml +
      marksHtml +
      extraSecHtml;

    openInspector(html, ev);
  }

  function bindGlobalListeners() {
    document.addEventListener("contextmenu", (ev) => {
      const cardEl = ev.target.closest && ev.target.closest(".card");
      if (cardEl && !cardEl.classList.contains("infohidden") && !cardEl.classList.contains("emptyequip")) {
        ev.preventDefault();
        ev.stopPropagation();
        showCardInspector(cardEl, ev);
        return;
      }
      const charBtn = ev.target.closest && ev.target.closest(".button.character");
      if (charBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        showCharacterInspector(charBtn, ev);
        return;
      }
      const playerEl = ev.target.closest && ev.target.closest(".player");
      if (playerEl) {
        ev.preventDefault();
        ev.stopPropagation();
        showCharacterInspector(playerEl, ev);
        return;
      }
    }, true);

    document.addEventListener("mousedown", (ev) => {
      const ins = document.getElementById("xymy-inspector");
      if (ins && !ins.contains(ev.target)) closeInspector();
    }, true);

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        closeInspector();
        closePileModal();
      }
    });
  }

  function startUi() {
    buildShell();
    bindGlobalListeners();
    const wait = setInterval(() => {
      if (hookGameRuntime()) clearInterval(wait);
    }, 300);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startUi);
  } else {
    startUi();
  }
})();

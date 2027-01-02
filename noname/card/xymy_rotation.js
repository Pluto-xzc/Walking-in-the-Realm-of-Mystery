import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 行于迷域 · 12张轮换牌组系统（5大轮换套牌，共60张，按卡面原文与逐项确认规则完整实现）
 * 每局开始随机选取 1 套（12张）加入196张主牌堆 → 精准凑齐 208 张（4副扑克牌），并在对局日志中公告
 */
const ROTATION_PACKS = [
  {
    id: "blessing",
    name: "星神赐福",
    list: [
      ["club", 4, "xymy_rot_ix"],
      ["club", 9, "xymy_rot_aha"],
      ["diamond", 8, "xymy_rot_aoboluosi"],
      ["diamond", 3, "xymy_rot_boshizun"],
      ["diamond", 13, "xymy_rot_fuli"],
      ["spade", 5, "xymy_rot_kelipo"],
      ["heart", 2, "xymy_rot_lan"],
      ["spade", 12, "xymy_rot_misi"],
      ["spade", 1, "xymy_rot_nanuke"],
      ["heart", 10, "xymy_rot_tayiziyuluosi"],
      ["club", 11, "xymy_rot_xipei"],
      ["heart", 6, "xymy_rot_yaoshi"],
    ],
  },
  {
    id: "ego",
    name: "E:G:O饰品",
    list: [
      ["club", 4, "xymy_rot_baimianhua"],
      ["heart", 6, "xymy_rot_baoyu"],
      ["spade", 1, "xymy_rot_pipatui"],
      ["spade", 5, "xymy_rot_maozu"],
      ["club", 11, "xymy_rot_dianziyang"],
      ["club", 9, "xymy_rot_mingjing"],
      ["diamond", 3, "xymy_rot_zhexue"],
      ["spade", 12, "xymy_rot_pingdeng"],
      ["diamond", 8, "xymy_rot_pobu"],
      ["heart", 2, "xymy_rot_jinianbi"],
      ["heart", 10, "xymy_rot_yeshijing"],
      ["diamond", 13, "xymy_rot_suolian"],
    ],
  },
  {
    id: "expansion",
    name: "官方牌拓展",
    list: [
      ["diamond", 8, "xymy_rot_baiyidujiang"],
      ["diamond", 3, "xymy_rot_chenhuodajie"],
      ["spade", 1, "xymy_rot_du"],
      ["spade", 5, "xymy_rot_guaguliaodu"],
      ["spade", 12, "xymy_rot_jinhe"],
      ["club", 11, "xymy_rot_sanshou"],
      ["diamond", 13, "xymy_rot_taigong"],
      ["club", 9, "xymy_rot_tiejili"],
      ["club", 4, "xymy_rot_tuixinzhifu"],
      ["heart", 6, "xymy_rot_xiaolicangdao"],
      ["heart", 10, "xymy_rot_yinfengjia"],
      ["heart", 2, "xymy_rot_zheji"],
    ],
  },
  {
    id: "coin",
    name: "大炎通宝",
    list: [
      ["spade", 5, "xymy_rot_baiyejuxing"],
      ["spade", 12, "xymy_rot_baizaoshengjing"],
      ["spade", 1, "xymy_rot_dayantongbao"],
      ["diamond", 8, "xymy_rot_yuliangyi"],
      ["diamond", 13, "xymy_rot_guiyidaibi"],
      ["heart", 6, "xymy_rot_hanchuangzhi"],
      ["heart", 2, "xymy_rot_hanre"],
      ["diamond", 3, "xymy_rot_hongni"],
      ["club", 4, "xymy_rot_wurenzhizheng"],
      ["heart", 10, "xymy_rot_yiziluo"],
      ["club", 9, "xymy_rot_zhanxueliu"],
      ["club", 11, "xymy_rot_zhengshangji"],
    ],
  },
  {
    id: "tower",
    name: "杀戮尖塔",
    list: [
      ["heart", 6, "xymy_rot_chuangzaoxingai"],
      ["spade", 12, "xymy_rot_chuishao"],
      ["heart", 10, "xymy_rot_dajiang"],
      ["heart", 2, "xymy_rot_emozhiyan"],
      ["spade", 5, "xymy_rot_laisheng"],
      ["diamond", 8, "xymy_rot_meiyun"],
      ["diamond", 3, "xymy_rot_sheyao"],
      ["club", 11, "xymy_rot_weijuebaoshi"],
      ["club", 9, "xymy_rot_yuxing"],
      ["club", 4, "xymy_rot_zhanhuozhujiu"],
      ["diamond", 13, "xymy_rot_zhiliangzhiyan"],
      ["spade", 1, "xymy_rot_zhushenhuanghun"],
    ],
  },
];

const DAMAGE_CARD_NAMES = new Set([
  "sha", "jiu", "juedou", "nanman", "wanjian", "jiedao", "shandian", "huogong",
  "xymy_fulei", "xymy_huoshaolianying", "xymy_shuiyan", "xymy_chuqibuyi",
  "xymy_rot_chenhuodajie", "xymy_rot_xiaolicangdao", "xymy_rot_dajiang", "xymy_rot_zhushenhuanghun",
]);

function isDamageClassCard(card) {
  if (!card) return false;
  if (lib.xymyIsDamageClassCard) return lib.xymyIsDamageClassCard(card);
  if (get.type(card) === "xymy_blessing") return false;
  const name = get.name(card);
  if (DAMAGE_CARD_NAMES.has(name)) return true;
  const sub = get.subtype(card);
  if (sub === "equip1" || sub === "equip4") return true;
  return Boolean(get.tag(card, "damage"));
}

function primaryType(card) {
  if (!card) return "other";
  if (lib.xymyGetPrimaryType) return lib.xymyGetPrimaryType(card) || "other";
  const t = get.type(card);
  if (t === "basic") return "basic";
  if (t === "trick" || t === "delay") return "trick";
  if (t === "equip") return "equip";
  return "other";
}

function pickRotationPack() {
  const idx = Math.floor(Math.random() * ROTATION_PACKS.length);
  const chosen = ROTATION_PACKS[idx];
  lib.xymyActiveRotation = chosen;
  return chosen;
}

function notBlessed(card, player, target) {
  return !target.storage.xymy_blessed;
}
function markBlessed(target) {
  target.storage.xymy_blessed = true;
}

// 登记召唤随从武将：奥斯提（1/1，法则技）
function registerOstiCharacter() {
  if (!lib || !lib.character) return;
  if (!lib.character.xymy_osti) {
    lib.character.xymy_osti = {
      sex: "none",
      group: "xymy_g20",
      hp: 1,
      maxHp: 1,
      skills: ["xymy_osti_rule"],
      img: "../images/excards/奥斯提.webp",
      isUnseen: true,
    };
  }
  if (lib.translate) {
    lib.translate.xymy_osti = "奥斯提";
    lib.translate.xymy_summon = "从";
    lib.translate.xymy_summon2 = "随从";
  }
}

function getAllActiveOstis() {
  return game.players.concat(game.dead).filter((p) => p && p._xymyIsSummon && !p.removed);
}

function getSummonerOstis(summoner, onlyActive = false) {
  return getAllActiveOstis().filter((p) => {
    if (p._xymySummoner !== summoner) return false;
    if (onlyActive) return p.isIn() && !p.isRest();
    return true;
  });
}

function getLaishengEquips(player) {
  if (!player || player.isDead() || player.removed) return [];
  const out = [];
  const seen = new Set();
  if (typeof player.getVCards === "function") {
    for (const v of player.getVCards("e")) {
      if (v && v.name === "xymy_rot_laisheng") {
        const entity = (Array.isArray(v.cards) && v.cards[0]) || v;
        if (!seen.has(entity)) {
          seen.add(entity);
          out.push(entity);
        }
      }
    }
  }
  if (typeof player.getCards === "function") {
    for (const c of player.getCards("e")) {
      if (c && c.name === "xymy_rot_laisheng" && !seen.has(c)) {
        seen.add(c);
        out.push(c);
      }
    }
  }
  return out;
}

function refreshOstiLabels(summoner) {
  if (!summoner) return;
  const list = getSummonerOstis(summoner, false);
  const multi = list.length > 1;
  list.forEach((osti, idx) => {
    const label = multi ? `奥斯提${idx + 1}号` : "奥斯提";
    game.broadcastAll((p, text) => {
      p._xymyOstiLabel = text;
      if (p.node && p.node.name) {
        p.node.name.innerHTML = text;
      }
    }, osti, label);
  });
}

function syncOstiControl(actor, summoner) {
  if (!actor || !summoner || summoner.isDead() || summoner.removed) return;
  // 1. 联机远端召唤者（客机控制自己的奥斯提与本体切换）
  if (_status.connectMode && summoner.isOnline2 && summoner.isOnline2()) {
    for (const o of getSummonerOstis(summoner, false)) {
      o.ws = summoner.ws;
      o.isAuto = summoner.isAuto;
    }
    if (summoner._xymyRemoteControlled !== actor) {
      summoner._xymyRemoteControlled = actor;
      summoner.send((target) => {
        if (target && game.me !== target && typeof game.swapControl === "function") {
          game.swapControl(target);
        }
      }, actor);
    }
    return;
  }
  // 2. 本地召唤者（单机或联机房主）
  const isLocalMaster = summoner === game.me || (game.me && game.me._xymySummoner === summoner);
  if (isLocalMaster && !_status.auto && game.me !== actor && typeof game.swapControl === "function") {
    game.swapControl(actor);
  }
}

async function dismissOsti(osti) {
  if (!osti || osti.removed || osti._xymyDismissing) return;
  osti._xymyDismissing = true;
  const summoner = osti._xymySummoner;

  // 先交回操控权并解绑 ws，防止 removePlayerOL 把召唤者客户端误塞入旁观队列或切掉房主视角
  if (summoner) {
    if (game.me === osti && summoner.isAlive() && !summoner.removed && typeof game.swapControl === "function") {
      game.swapControl(summoner);
    }
    if (_status.connectMode && summoner.isOnline2 && summoner.isOnline2() && summoner._xymyRemoteControlled === osti) {
      summoner._xymyRemoteControlled = summoner;
      summoner.send((target) => {
        if (target && game.me !== target && typeof game.swapControl === "function") {
          game.swapControl(target);
        }
      }, summoner);
    }
  }
  delete osti.ws;
  if (lib.node && lib.node.torespondtimeout && lib.node.torespondtimeout[osti.playerid]) {
    clearTimeout(lib.node.torespondtimeout[osti.playerid]);
    delete lib.node.torespondtimeout[osti.playerid];
  }
  if (lib.node && lib.node.torespond) {
    delete lib.node.torespond[osti.playerid];
  }

  // 清除休整记录与卡牌绑定
  game.broadcastAll((id) => {
    if (_status._rest_return) delete _status._rest_return[id];
  }, osti.playerid);
  if (osti._xymyLaishengCard && osti._xymyLaishengCard._xymyBoundOsti === osti) {
    delete osti._xymyLaishengCard._xymyBoundOsti;
  }
  delete osti._xymyLaishengCard;

  if (typeof game.removePlayerOL === "function") {
    await game.removePlayerOL(osti, { animate: false });
  } else {
    game.removePlayer(osti);
  }
  game.log(osti, "离开了游戏");

  if (summoner && !summoner.removed) {
    const rem = getSummonerOstis(summoner, false);
    if (rem.length === 0) {
      summoner.removeSkill("xymy_osti_master_ctrl");
    } else {
      refreshOstiLabels(summoner);
    }
  }
}

async function cleanupOrphanOstis() {
  const list = getAllActiveOstis();
  for (const osti of list) {
    if (!osti || osti.removed || osti._xymyDismissing) continue;
    const summoner = osti._xymySummoner;
    const equipped = getLaishengEquips(summoner);
    const bound = osti._xymyLaishengCard;
    const stillBound = bound ? equipped.includes(bound) : equipped.length > 0;
    if (!summoner || summoner.isDead() || summoner.removed || !stillBound) {
      await dismissOsti(osti);
    }
  }
}

async function ostiEnterRest(osti) {
  if (!osti || osti.removed || osti._xymyDismissing || osti._xymyEnteringRest || osti.isRest()) return;
  osti._xymyEnteringRest = true;
  try {
    const summoner = osti._xymySummoner;
    if (summoner && summoner.isAlive() && !summoner.removed) {
      syncOstiControl(summoner, summoner);
    }
    // Q2：全部弃置清零（弃置区域内所有牌、清空护甲、复原翻面与连环）
    const allCards = osti.getCards("hej");
    if (allCards.length) {
      await osti.discard(allCards);
    }
    const exps = osti.getCards("x");
    if (exps.length) {
      await osti.loseToDiscardpile(exps);
    }
    if (osti.isTurnedOver && osti.isTurnedOver()) {
      await osti.turnOver(false);
    }
    if (osti.isLinked && osti.isLinked()) {
      await osti.link(false);
    }
    game.broadcastAll((p) => {
      p.hujia = 0;
      p.maxHp = 1;
      p.hp = 1;
      p.update();
    }, osti);
    game.log(osti, "触发法则技：弃置区域内所有牌并清空护甲，恢复所有体力，休整至下个额定回合开始前");
    await osti.rest({ type: "round", count: 1 });
  } finally {
    osti._xymyEnteringRest = false;
  }
}

const OSTY_CHOOSE_TRIGGERS = [
  "chooseToUseBegin",
  "chooseToRespondBegin",
  "chooseToDiscardBegin",
  "chooseToCompareBegin",
  "chooseButtonBegin",
  "chooseCardBegin",
  "chooseTargetBegin",
  "chooseCardTargetBegin",
  "chooseControlBegin",
  "chooseBoolBegin",
  "choosePlayerCardBegin",
  "discardPlayerCardBegin",
  "gainPlayerCardBegin",
  "chooseToMoveBegin",
  "chooseToGiveBegin",
  "chooseToGuanxingBegin",
  "chooseButtonTargetBegin",
  "chooseNumbersBegin",
];

const cards = {
  /* ========================================================================
   * 轮换 1：星神赐福（12张）
   * ======================================================================== */
  xymy_rot_ix: {
    fullskin: true, type: "xymy_blessing", enable: false, notarget: true, wuxieable: false,
    async content() {},
    ai: { basic: { useful: 8.5, value: 8.5 } },
  },
  xymy_rot_aha: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      const t = event.target;
      markBlessed(t);
      const j = await t.judge().forResult();
      if (j.color === "red") { await t.recover(1); }
      else if (j.color === "black") { await t.loseHp(1); }
      if (j.number % 2 === 0) await t.draw(1);
      else if (t.countCards("he") > 0) await t.chooseToDiscard("he", true);
    },
    ai: { basic: { order: 6, useful: 4, value: 5.5 }, result: { target: 0.4 } },
  },
  xymy_rot_aoboluosi: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      markBlessed(event.target);
      event.target.addTempSkill("xymy_rot_aoboluosi_eff");
    },
    ai: { basic: { order: 7, useful: 5, value: 6.5 }, result: { target: 1.4 } },
  },
  xymy_rot_boshizun: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      const t = event.target;
      markBlessed(t);
      const watched = [];
      let cur = t.next;
      while (cur && cur !== t) {
        watched.push(cur);
        if (cur.countCards("h") > 0) {
          await t.gainPlayerCard(cur, "h", true, "visible");
        }
        cur = cur.next;
      }
      t.storage.xymy_boshizun_watched = watched;
      t.addTempSkill("xymy_rot_boshizun_view");
    },
    ai: { basic: { order: 8.5, useful: 6, value: 9 }, result: { target: 3 } },
  },
  xymy_rot_fuli: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      const t = event.target;
      markBlessed(t);
      const disc = Array.from(ui.discardPile.childNodes);
      const groups = [
        { label: "基本/锦囊", test: (c) => get.type(c) === "basic" || get.type(c) === "trick" || get.type(c) === "delay" },
        { label: "武器/防具", test: (c) => get.subtype(c) === "equip1" || get.subtype(c) === "equip2" },
        { label: "坐骑/宝物", test: (c) => get.subtype(c) === "equip3" || get.subtype(c) === "equip4" || get.subtype(c) === "equip5" },
      ];
      const gained = [];
      for (const g of groups) {
        const pool = disc.filter((c) => !gained.includes(c) && g.test(c));
        if (!pool.length) continue;
        const pick = await t.chooseCardButton(pool, `浮黎：从弃牌堆获得一张【${g.label}】`).set("ai", (b) => get.value(b.link, t)).forResult();
        if (pick && pick.bool && pick.links && pick.links.length) gained.push(pick.links[0]);
      }
      if (gained.length) await t.gain(gained, "gain2");
    },
    ai: { basic: { order: 7.5, useful: 5.5, value: 8.2 }, result: { target: 2.5 } },
  },
  xymy_rot_kelipo: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      markBlessed(event.target);
      await event.target.changeHujia(3);
    },
    ai: { basic: { order: 7, useful: 6.5, value: 8 }, result: { target: 2.6 } },
  },
  xymy_rot_lan: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      markBlessed(event.target);
      event.target.insertPhase();
    },
    ai: { basic: { order: 8.8, useful: 7.5, value: 9.5 }, result: { target: 4 } },
  },
  xymy_rot_misi: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      markBlessed(event.target);
      event.target.storage.xymy_misi_left = 2;
      event.target.addSkill("xymy_rot_misi_eff");
    },
    ai: { basic: { order: 7.2, useful: 5.5, value: 7.5 }, result: { target: 2 } },
  },
  xymy_rot_nanuke: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event, trigger, player) {
      const t = event.target;
      markBlessed(t);
      let loss = 1;
      if (player.countCards("h") >= 2) {
        const res = await player.chooseToDiscard("h", 2, `纳努克：是否弃置两张手牌令${get.translation(t)}改为失去2点体力？`).set("ai", (c) => {
          return get.attitude(player, t) < 0 ? 6 - get.value(c, player) : 0;
        }).forResult();
        if (res && res.bool) loss = 2;
      }
      await t.loseHp(loss);
    },
    ai: { basic: { order: 7.8, useful: 5.5, value: 8 }, result: { target: -2.5 } },
  },
  xymy_rot_tayiziyuluosi: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      const t = event.target;
      markBlessed(t);
      await t.draw(6);
      t.addTempSkill("xymy_rot_tayi_eff");
    },
    ai: { basic: { order: 7.5, useful: 6, value: 8.5 }, result: { target: 2.8 } },
  },
  xymy_rot_xipei: {
    fullskin: true, type: "xymy_blessing", enable: false, notarget: true, wuxieable: false,
    async content() {},
    ai: { basic: { useful: 8.5, value: 8 } },
  },
  xymy_rot_yaoshi: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event, trigger, player) {
      const t = event.target;
      markBlessed(t);
      const willReachMax = t.hp + 2 >= t.maxHp;
      await t.recover(2);
      if ((willReachMax || t.hp >= t.maxHp) && t.countCards("h") > 0) {
        // 对自己使用时也按原文观看并选拿一张手牌
        if (t === player) {
          const pick = await player.chooseCardButton(t.getCards("h"), true, "药师：观看并选择获得自己的一张手牌").forResult();
          if (pick && pick.links && pick.links.length) await player.gain(pick.links, "gain2");
        } else {
          await player.gainPlayerCard(t, "h", true, "visible");
        }
      }
    },
    ai: { basic: { order: 6.5, useful: 7, value: 8 }, result: { target(p, t) { return t.isDamaged() ? 2.8 : 0.8; } } },
  },

  /* ========================================================================
   * 轮换 2：E:G:O饰品（12张）
   * ======================================================================== */
  xymy_rot_baimianhua: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) {
      return target.isTurnedOver() || target.isLinked() || target.storage.xymy_hidden;
    },
    async content(event) {
      const t = event.target;
      if (t.storage.xymy_hidden) { t.storage.xymy_hidden = false; } // 退出隐匿且不触发隐匿技
      if (t.isTurnedOver()) await t.turnOver(false);
      if (t.isLinked()) await t.link(false);
      await t.loseHp(1);
    },
    ai: { basic: { order: 7, useful: 4, value: 6 }, result: { target: -1.8 } },
  },
  xymy_rot_baoyu: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_baoyu_skill"],
    ai: { basic: { equipValue: 7.2 } },
  },
  xymy_rot_pipatui: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -2 },
    skills: ["xymy_rot_pipatui_skill"],
    ai: { basic: { equipValue: 6.5 } },
  },
  xymy_rot_maozu: {
    fullskin: true, type: "equip", subtype: "equip3", distance: { globalTo: 1 },
    skills: ["xymy_rot_maozu_skill"],
    ai: { basic: { equipValue: 8 } },
  },
  xymy_rot_dianziyang: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -3 },
    skills: ["xymy_rot_dianziyang_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_mingjing: {
    fullskin: true, type: "equip", subtype: "equip1",
    skills: ["xymy_rot_mingjing_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_zhexue: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_zhexue_skill"],
    ai: { basic: { equipValue: 6.5 } },
  },
  xymy_rot_pingdeng: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -1 },
    skills: ["xymy_rot_pingdeng_skill"],
    async onEquip() {
      for (const p of game.filterPlayer()) {
        p.addSkillBlocker("xymy_rot_pingdeng_block");
      }
    },
    async onLose() {
      const stillAny = game.hasPlayer((p) => p.hasSkill("xymy_rot_pingdeng_skill"));
      if (!stillAny) {
        for (const p of game.filterPlayer()) {
          p.removeSkillBlocker("xymy_rot_pingdeng_block");
        }
      }
    },
    ai: { basic: { equipValue: 5.5 } },
  },
  xymy_rot_pobu: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_pobu_skill"],
    ai: { basic: { equipValue: 8 } },
  },
  xymy_rot_jinianbi: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_jinianbi_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_yeshijing: {
    fullskin: true, type: "trick", enable: true, filterTarget: true,
    async content(event, trigger, player) {
      const t = event.target;
      const hs = t.getCards("h");
      if (!hs.length) return;
      lib.xymyRevealHand(t, hs);
      await t.showCards(hs, `${get.translation(t)} 因【夜视镜】明置所有手牌`);
      t.addTempSkill("xymy_rot_yeshijing_conceal", { player: "phaseEnd" });
      const types = new Set(hs.map((c) => primaryType(c)));
      player.storage.xymy_yeshijing_bonus = (player.storage.xymy_yeshijing_bonus || 0) + types.size;
      player.addTempSkill("xymy_rot_yeshijing_eff");
    },
    ai: { basic: { order: 8, useful: 5, value: 7 }, result: { player: 1.8 } },
  },
  xymy_rot_suolian: {
    fullskin: true, type: "equip", subtype: "equip4", distance: { globalFrom: -1 },
    skills: ["xymy_rot_suolian_skill"],
    ai: { basic: { equipValue: 7 } },
  },

  /* ========================================================================
   * 轮换 3：官方牌拓展（12张）
   * ======================================================================== */
  xymy_rot_baiyidujiang: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player; },
    async content(event, trigger, player) {
      const t = event.target;
      const counts = game.filterPlayer().map((p) => p.countCards("h"));
      const maxH = Math.max(...counts), minH = Math.min(...counts);
      const res = await player.chooseControl("摸至全场最多", "弃至全场最少").set("prompt", `白衣渡江：令${get.translation(t)}执行一项`).set("ai", () => {
        return get.attitude(player, t) > 0 ? "摸至全场最多" : "弃至全场最少";
      }).forResult();
      if (res.control === "摸至全场最多") {
        const diff = maxH - t.countCards("h");
        if (diff > 0) await t.draw(diff);
      } else {
        const diff = t.countCards("h") - minH;
        if (diff > 0) await t.chooseToDiscard("h", diff, true);
      }
    },
    ai: { basic: { order: 7.5, useful: 5, value: 7.5 }, result: { target(p, t) { return get.attitude(p, t) > 0 ? 2 : -2; } } },
  },
  xymy_rot_chenhuodajie: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player && target.countCards("h") > 0; },
    async content(event, trigger, player) {
      const t = event.target;
      if (!t.countCards("h")) return;
      const pick = await player.choosePlayerCard(t, "h", true, "趁火打劫：选择展示其一张手牌").forResult();
      const c = pick.links[0];
      await t.showCards([c]);
      const ans = await t.chooseControl("将展示牌交给使用者", "受到1点伤害").set("prompt", `趁火打劫：选择一项`).set("ai", () => {
        return t.hp <= 1 || get.value(c, t) < 6 ? "将展示牌交给使用者" : "受到1点伤害";
      }).forResult();
      if (ans.control === "将展示牌交给使用者") await player.gain([c], t, "give");
      else await t.damage(1);
    },
    ai: { basic: { order: 7.4, useful: 5, value: 7.5 }, result: { target: -1.8 } },
  },
  xymy_rot_du: {
    fullskin: true, type: "basic", enable: false, notarget: true,
    async content() {},
    ai: { basic: { useful: -4, value: -4 } },
  },
  xymy_rot_guaguliaodu: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target.isDamaged(); },
    async content(event) {
      const t = event.target;
      await t.recover(1);
      if (t.countCards("h", { name: "xymy_rot_du" }) > 0) {
        const res = await t.chooseToDiscard("h", { name: "xymy_rot_du" }, "刮骨疗毒：是否无代价弃置一张【毒】？").set("ai", () => 10).forResult();
        if (res && res.bool && res.cards) res.cards.forEach((c) => { c._xymySafeDu = true; });
      }
    },
    ai: { basic: { order: 6.5, useful: 6, value: 7 }, result: { target: 2 } },
  },
  xymy_rot_jinhe: {
    fullskin: true, type: "equip", subtype: "equip5", selectTarget: 1, filterTarget: true, modTarget: true,
    skills: ["xymy_rot_jinhe_enter", "xymy_rot_jinhe_active", "xymy_rot_jinhe_punish"],
    ai: { basic: { equipValue: 5 } },
  },
  xymy_rot_sanshou: {
    fullskin: true, type: "equip", subtype: "equip2",
    skills: ["xymy_rot_sanshou_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_taigong: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_taigong_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_tiejili: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -4 },
    skills: ["xymy_rot_tiejili_skill"],
    ai: { basic: { equipValue: 5.5 } },
  },
  xymy_rot_tuixinzhifu: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player && target.countCards("hej") > 0; },
    async content(event, trigger, player) {
      const t = event.target;
      const n = Math.min(2, t.countCards("hej"));
      if (!n) return;
      const gainRes = await player.gainPlayerCard(t, "hej", [1, n], true).forResult();
      const got = (gainRes && gainRes.cards) ? gainRes.cards.length : 0;
      if (got > 0 && player.countCards("h") > 0) {
        const giveNum = Math.min(got, player.countCards("h"));
        const give = await player.chooseCard("h", giveNum, true, `推心置腹：将${giveNum}张手牌交给${get.translation(t)}`).forResult();
        if (give && give.cards && give.cards.length) await t.gain(give.cards, player, "giveAuto");
      }
    },
    ai: { basic: { order: 7.2, useful: 4.5, value: 6.5 }, result: { target: -1 } },
  },
  xymy_rot_xiaolicangdao: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player; },
    async content(event) {
      const t = event.target;
      const drawN = Math.min(5, t.getDamagedHp());
      if (drawN > 0) await t.draw(drawN);
      await t.damage(1);
    },
    ai: { basic: { order: 6.8, useful: 4.5, value: 6.8 }, result: { target(p, t) { return t.isDamaged() ? -0.8 : -2; } } },
  },
  xymy_rot_yinfengjia: {
    fullskin: true, type: "equip", subtype: "equip2", selectTarget: 1, filterTarget: true, modTarget: true,
    skills: ["xymy_rot_yinfengjia_skill"],
    ai: { basic: { order: 6, equipValue: -3 }, result: { target: -2 } },
  },
  xymy_rot_zheji: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: 1 }, selectTarget: 1, filterTarget: true, modTarget: true,
    ai: { basic: { order: 6, equipValue: -3 }, result: { target(p, t) { return t.getEquip(1) ? -2.5 : -0.8; } } },
  },

  /* ========================================================================
   * 轮换 4：大炎通宝（12张）
   * ======================================================================== */
  xymy_rot_baiyejuxing: {
    fullskin: true, type: "equip", subtype: "equip2", distance: { globalTo: 1 },
    skills: ["xymy_rot_baiyejuxing_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_baizaoshengjing: {
    fullskin: true, type: "equip", subtype: "equip2",
    skills: ["xymy_rot_baizaoshengjing_store", "xymy_rot_baizaoshengjing_use", "xymy_rot_baizaoshengjing_leave"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_dayantongbao: {
    fullskin: true, type: "equip", subtype: "equip5", subtypes: ["equip2", "equip5"],
    selectTarget: 1, filterTarget: true, modTarget: true,
    ai: { basic: { order: 5, equipValue: 5 }, result: { target: 1 } },
  },
  xymy_rot_yuliangyi: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player; },
    async content(event, trigger, player) {
      const t = event.target;
      const g1 = Math.max(0, 8 - player.countCards("h"));
      const g2 = Math.max(0, 8 - t.countCards("h"));
      const r1 = g1 > 0 ? await player.draw(g1).forResult() : null;
      const r2 = g2 > 0 ? await t.draw(g2).forResult() : null;
      const gainedP = Array.isArray(r1) ? r1 : (r1?.cards || []);
      const gainedT = Array.isArray(r2) ? r2 : (r2?.cards || []);
      // 调离除你与目标外的所有角色（本回合结束后自动调回）
      for (const cur of game.filterPlayer((p) => p !== player && p !== t)) {
        lib.xymyDiaoli(cur, { global: "phaseAfter" });
      }
      player.storage.xymy_yuliangyi = { target: t, cardsP: gainedP, cardsT: gainedT };
      player.addTempSkill("xymy_rot_yuliangyi_eff", { player: "phaseAfter" });
      player.addTempSkill("xymy_rot_yuliangyi_cleanup", { player: "phaseUseAfter" });
    },
    ai: { basic: { order: 7, useful: 5, value: 7.5 }, result: { player: 2 } },
  },
  xymy_rot_guiyidaibi: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -4 },
    skills: ["xymy_rot_guiyidaibi_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_hanchuangzhi: {
    fullskin: true, type: "trick", enable: true, selectTarget: -1,
    filterTarget(card, player, target) {
      const minH = Math.min(...game.filterPlayer().map((p) => p.countCards("h")));
      return target.countCards("h") === minH;
    },
    async content(event) {
      await event.target.draw(2);
      event.target.addTempSkill("xymy_rot_hanchuangzhi_eff");
    },
    ai: { basic: { order: 6, useful: 4.5, value: 6.5 }, result: { target: 1 } },
  },
  xymy_rot_hanre: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_hanre_skill"],
    ai: { basic: { equipValue: 6.8 } },
  },
  xymy_rot_hongni: {
    fullskin: true, type: "equip", subtype: "equip2",
    skills: ["xymy_rot_hongni_skill"],
    ai: { basic: { equipValue: 6.8 } },
  },
  xymy_rot_wurenzhizheng: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -2 },
    skills: ["xymy_rot_wurenzhizheng_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_yiziluo: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_yiziluo_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_zhanxueliu: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_zhanxueliu_skill"],
    ai: { basic: { equipValue: 5.5 } },
  },
  xymy_rot_zhengshangji: {
    fullskin: true, type: "trick", enable: true, selectTarget: -1, filterTarget: true,
    async content(event) {
      const t = event.target;
      const hs = t.getCards("h");
      if (!hs.length) return;
      const types = new Set(hs.map((c) => primaryType(c))).size;
      const suits = new Set(hs.map((c) => get.suit(c))).size;
      const drawN = types + Math.floor(suits / 2) * 3;
      const ok = await t.chooseBool(`争商机：是否弃置全部手牌(${hs.length}张)并摸${drawN}张牌？`).set("ai", () => drawN > hs.length).forResult();
      if (ok && ok.bool) {
        await t.discard(hs);
        if (drawN > 0) await t.draw(drawN);
      }
    },
    ai: { basic: { order: 7, useful: 4.5, value: 6.8 }, result: { target: 0.8 } },
  },

  /* ========================================================================
   * 轮换 5：杀戮尖塔（12张）
   * ======================================================================== */
  xymy_rot_chuangzaoxingai: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_chuangzaoxingai_skill"],
    ai: { basic: { equipValue: 8 } },
  },
  xymy_rot_chuishao: {
    fullskin: true, type: "trick", enable: true, filterTarget: true,
    async content(event) {
      const t = event.target;
      const elig = t.getCards("h", (c) => get.type(c) === "basic" && get.name(c) !== "sha");
      let count = 0;
      if (elig.length > 0) {
        const res = await t.chooseToDiscard("h", [1, Math.min(3, elig.length)], (c) => get.type(c) === "basic" && get.name(c) !== "sha", "吹哨：可熔铸至多3张非【杀】基本牌（每少1张依次承受翻面/1伤/1伤）").set("ai", (c) => 7 - get.value(c, t)).forResult();
        if (res && res.bool && res.cards && res.cards.length) {
          count = res.cards.length;
          await t.draw(1);
        }
      }
      const miss = 3 - count;
      if (miss >= 1) await t.turnOver();
      if (miss >= 2) await t.damage(1);
      if (miss >= 3) await t.damage(1);
    },
    ai: { basic: { order: 7.4, useful: 5, value: 7.8 }, result: { target: -2.4 } },
  },
  xymy_rot_dajiang: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player; },
    async content(event, trigger, player) {
      await event.target.damage(1);
      const pick = await player.chooseControl("点数小于5的伤害类", "点数大于9的非伤害类").set("prompt", "大奖：翻开牌堆顶3张，获得符合选项的牌").set("ai", () => "点数大于9的非伤害类").forResult();
      const top = get.cards(3);
      await game.cardsGotoOrdering(top);
      await player.showCards(top, "大奖 · 翻开牌堆顶3张");
      const take = [], disc = [];
      for (const c of top) {
        const num = get.number(c);
        const dmg = isDamageClassCard(c);
        const match = pick.control.startsWith("点数小于5") ? (num < 5 && dmg) : (num > 9 && !dmg);
        (match ? take : disc).push(c);
      }
      if (take.length) await player.gain(take, "gain2");
      if (disc.length) await game.cardsDiscard(disc);
    },
    ai: { basic: { order: 7.5, useful: 5, value: 7.8 }, result: { target: -2 } },
  },
  xymy_rot_emozhiyan: {
    fullskin: true, type: "trick", enable: true, selectTarget: -1, toself: true,
    filterTarget(c, p, t) { return t === p; }, modTarget: true,
    async content(event) {
      const t = event.target;
      const hs = t.getCards("h");
      if (hs.length) await t.showCards(hs, `${get.translation(t)} 展示手牌（恶魔之焰）`);
      // 按卡面原文：除外你区域内（手牌+装备+判定）所有非伤害类牌
      const nonDmg = t.getCards("hej", (c) => !isDamageClassCard(c));
      if (nonDmg.length) {
        await lib.xymyExileCards(t, nonDmg);
        const drawN = Math.floor(nonDmg.length / 3) * 2;
        if (drawN > 0) {
          const drawRes = await t.draw(drawN).forResult();
          const gained = Array.isArray(drawRes) ? drawRes : (drawRes?.cards || []);
          const dmgGained = gained.filter((c) => isDamageClassCard(c));
          if (dmgGained.length) {
            const pick = await t.chooseCardButton(dmgGained, [1, dmgGained.length], "恶魔之焰：展示所获得牌中的伤害类牌（仅展示的牌本回合无距离次数限制）").set("ai", () => 1).forResult();
            if (pick && pick.bool && pick.links && pick.links.length) {
              await t.showCards(pick.links, "恶魔之焰 · 展示无限制伤害牌");
              for (const c of pick.links) {
                if (c.addGaintag) c.addGaintag("xymy_emo_free");
              }
              t.addTempSkill("xymy_rot_emo_unlimited");
            }
          }
        }
      }
    },
    ai: { basic: { order: 6, useful: 3.5, value: 5.5 }, result: { target: 0.8 } },
  },
  xymy_rot_laisheng: {
    fullskin: true, type: "equip", subtype: "equip5", subtypes: ["equip2", "equip5"],
    skills: ["xymy_rot_laisheng_summon", "xymy_rot_laisheng_armor"],
    ai: { basic: { equipValue: 8 } },
  },
  xymy_rot_meiyun: {
    fullskin: true, type: "trick", enable: false, notarget: true,
    async content() {},
    ai: { basic: { useful: -6, value: -6 } },
  },
  xymy_rot_sheyao: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(c, p, t) { return t !== p; },
    async content(event) {
      const realCard = (event.cards && event.cards[0]) || event.card;
      const cnt = (realCard && realCard.storage && realCard.storage.xymy_sheyao_shown) || 0;
      if (cnt <= 0) return;
      const dus = [];
      for (let i = 0; i < cnt; i++) dus.push(game.createCard2("xymy_rot_du", "spade", 1));
      await event.target.gain(dus, "gain2");
    },
    ai: { basic: { order: 7, useful: 4.5, value: 6.5 }, result: { target: -1.8 } },
  },
  xymy_rot_weijuebaoshi: {
    fullskin: true, type: "trick", enable: true, selectTarget: -1, filterTarget: true,
    async content(event) {
      const t = event.target;
      await t.draw(1);
      if (t.countCards("h") > 0) {
        const res = await t.chooseCard("h", true, "未掘宝石：将一张手牌正面朝上放回牌堆").forResult();
        if (res && res.cards && res.cards.length) {
          const c = res.cards[0];
          await t.showCards([c], `${get.translation(t)} 正面向上放回牌堆（未掘宝石）`);
          c._xymyGemCard = true;
          await t.lose([c], ui.cardPile, "insert");
          ui.cardPile.appendChild(c);
        }
      }
    },
    async contentAfter() {
      const children = Array.from(ui.cardPile.childNodes);
      children.randomSort();
      for (const ch of children) ui.cardPile.appendChild(ch);
    },
    ai: { basic: { order: 6.5, useful: 4, value: 6 }, result: { target: 0.5 } },
  },
  xymy_rot_yuxing: {
    fullskin: true, type: "trick", enable: false, notarget: true,
    async content() {},
    ai: { basic: { useful: -5, value: -5 } },
  },
  xymy_rot_zhanhuozhujiu: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -2 },
    skills: ["xymy_rot_zhanhuozhujiu_put", "xymy_rot_zhanhuozhujiu_burst"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_zhiliangzhiyan: {
    fullskin: true, type: "trick", enable: true, filterTarget: true,
    async content(event) {
      const t = event.target;
      await t.draw(3);
      t.addTempSkill("xymy_rot_zhiliang_eff");
      t.addSkill("xymy_rot_zhiliang_nextloss");
    },
    ai: { basic: { order: 8, useful: 5.5, value: 8 }, result: { target: 2.2 } },
  },
  xymy_rot_zhushenhuanghun: {
    fullskin: true, type: "delay", enable: true, selectTarget: -1, toself: true,
    filterTarget(card, player, target) { return lib.filter.judge(card, player, target) && player === target; },
    judge(card) { return get.suit(card) === "diamond" ? -4 : 1; },
    judge2(res) { return res.bool === false; },
    async effect(event, trigger, player, result) {
      const jres = result || event.result;
      if (jres && jres.bool === false) {
        for (let i = 0; i < 3; i++) {
          const alive = game.filterPlayer();
          if (!alive.length) break;
          const victim = alive.randomGet();
          const dmg = 1 + Math.floor(Math.random() * 3);
          await victim.damage(dmg, "thunder", "nosource");
        }
      }
    },
    ai: { basic: { order: 2, useful: 1, value: 3 }, result: { target: -0.5 } },
  },
};

const skills = {
  // ---- 全局公告本局轮换牌组 & 追踪本回合首张红色牌 ----
  _xymy_rotation_announce: {
    trigger: { global: "gameStart" },
    forced: true,
    silent: true,
    filter() { return Boolean(lib.xymyActiveRotation && !_status.xymyRotationAnnounced); },
    async content() {
      registerOstiCharacter();
      _status.xymyRotationAnnounced = true;
      const p = lib.xymyActiveRotation;
      game.log(`【本局轮换牌组】${p.name}（12张）已加入牌堆，牌堆总计 ${lib.card.list.length} 张`);
    },
  },
  _xymy_track_first_red: {
    trigger: { global: ["phaseBegin", "useCard1"] },
    forced: true,
    silent: true,
    async content(event, trigger) {
      if (trigger.name === "phase") {
        _status.xymyFirstRedCardThisTurn = null;
      } else if (!_status.xymyFirstRedCardThisTurn && trigger.card && get.color(trigger.card) === "red") {
        _status.xymyFirstRedCardThisTurn = trigger.card;
      }
    },
  },

  // ---- 星神赐福：IX（响应任意使用或打出，含装备牌） ----
  _xymy_rot_ix_trigger: {
    trigger: { global: ["useCard", "respond"] },
    filter(event, player) {
      return event.card && event.card.name !== "xymy_rot_ix" && player.countCards("h", { name: "xymy_rot_ix" }) > 0;
    },
    async cost(event, trigger, player) {
      const card = player.getCards("h", { name: "xymy_rot_ix" })[0];
      const act = trigger.name === "respond" ? "打出" : "使用";
      const ok = await player.chooseBool(`IX：是否对${get.translation(trigger.player)}${act}的【${get.translation(trigger.card)}】使用【IX】令其效果无效？`).set("ai", () => {
        return get.attitude(player, trigger.player) < 0;
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool), cards: card ? [card] : [] };
    },
    async content(event, trigger, player) {
      if (event.cards && event.cards.length) {
        await player.useCard(event.cards[0], [], false);
      }
      if (trigger.name === "respond") {
        trigger.cancel();
      } else {
        trigger.targets.length = 0;
        trigger.all_excluded = true;
        trigger.cancel();
      }
      game.log(player, "使用星神赐福【IX】，令", trigger.card, "的效果无效");
    },
  },

  // ---- 星神赐福：希佩（使用【希佩】免伤 + 本回合全场伤害-1 + 三方摸1） ----
  _xymy_rot_xipei_trigger: {
    trigger: { global: "damageBegin4" },
    filter(event, player) {
      return !event.player.storage.xymy_blessed && player.countCards("h", { name: "xymy_rot_xipei" }) > 0;
    },
    async cost(event, trigger, player) {
      const card = player.getCards("h", { name: "xymy_rot_xipei" })[0];
      const ok = await player.chooseBool(`希佩：是否对${get.translation(trigger.player)}使用【希佩】令此次伤害变为0？`).set("ai", () => {
        return get.attitude(player, trigger.player) > 0 && trigger.num >= 1;
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool), cards: card ? [card] : [] };
    },
    async content(event, trigger, player) {
      markBlessed(trigger.player);
      if (event.cards && event.cards.length) {
        await player.useCard(event.cards[0], [], false);
      }
      trigger.cancel();
      game.addGlobalSkill("xymy_rot_xipei_global");
      player.addTempSkill("xymy_rot_xipei_cleanup", { global: "phaseAfter" });
      const drawers = [player, trigger.player];
      if (trigger.source && !drawers.includes(trigger.source)) drawers.push(trigger.source);
      for (const p of drawers) await p.draw(1);
    },
  },
  xymy_rot_xipei_global: {
    trigger: { global: "damageBegin4" },
    forced: true,
    silent: true,
    async content(event, trigger) { if (trigger.num > 0) trigger.num--; },
  },
  xymy_rot_xipei_cleanup: {
    onremove() { game.removeGlobalSkill("xymy_rot_xipei_global"); },
  },

  // ---- 星神赐福：奥博洛斯 ----
  xymy_rot_aoboluosi_eff: {
    mod: { maxHandcardFinal() { return 1; } },
    trigger: { source: "damageSource", player: "drawBegin" },
    async content(event, trigger, player) {
      if (trigger.name === "damage") {
        const ok = await player.chooseBool(`奥博洛斯：是否摸 ${trigger.num} 张牌？`).set("ai", () => true).forResult();
        if (ok && ok.bool) {
          const d = player.draw(trigger.num);
          d._xymyFromAoboluosi = true;
          await d;
        }
      } else if (trigger.num > 0 && !trigger._xymyFromAoboluosi) {
        const ok = await player.chooseBool("奥博洛斯：是否少摸一张牌并回复1点体力？").set("ai", () => player.isDamaged()).forResult();
        if (ok && ok.bool) {
          trigger.num--;
          await player.recover(1);
        }
      }
    },
  },

  // ---- 星神赐福：博识尊（本回合被观看手牌持续可见） ----
  xymy_rot_boshizun_view: {
    ai: {
      viewHandcard: true,
      skillTagFilter(player, tag, arg) {
        return Array.isArray(player.storage.xymy_boshizun_watched) && player.storage.xymy_boshizun_watched.includes(arg);
      },
    },
    onremove(player) { delete player.storage.xymy_boshizun_watched; },
  },

  // ---- 星神赐福：迷思（下两次用牌可扣置声明牌名，他人质疑一级类型真假） ----
  xymy_rot_misi_eff: {
    trigger: { player: "useCard" },
    filter(event, player) { return (player.storage.xymy_misi_left || 0) > 0 && event.card; },
    async content(event, trigger, player) {
      player.storage.xymy_misi_left--;
      if (player.storage.xymy_misi_left <= 0) player.removeSkill("xymy_rot_misi_eff");
      const realType = primaryType(trigger.card);
      const declOpts = [
        { label: "声明：杀（基本）", type: "basic" },
        { label: "声明：无中生有（锦囊）", type: "trick" },
        { label: "声明：八卦阵（装备）", type: "equip" },
      ];
      const chooseDecl = await player.chooseControl([...declOpts.map((o) => o.label), "不扣置声明"]).set("prompt", `迷思：是否扣置【${get.translation(trigger.card)}】并声明牌名？`).set("ai", () => {
        const match = declOpts.find((o) => o.type === realType);
        return match ? match.label : declOpts[0].label;
      }).forResult();
      if (!chooseDecl || chooseDecl.control === "不扣置声明") return;
      const declared = declOpts.find((o) => o.label === chooseDecl.control);
      const isTruth = declared.type === realType;
      game.log(player, "发动【迷思】扣置此牌并", declared.label);

      const others = game.filterPlayer((p) => p !== player);
      for (const cur of others) {
        const q = await cur.chooseBool(`迷思：${get.translation(player)}「${declared.label}」，是否质疑二者是否同类型？（为真该牌额外结算1次，为假你结算后摸1张）`).set("ai", () => {
          return get.attitude(cur, player) < 0 && Math.random() < 0.35;
        }).forResult();
        if (q && q.bool) {
          game.log(cur, "选择了质疑！翻开确认真实牌为", trigger.card, isTruth ? "（为真！）" : "（为假！）");
          if (isTruth) {
            trigger.effectCount = (trigger.effectCount || 1) + 1;
          } else {
            cur.storage.xymy_misi_reward = trigger.card;
            cur.addTempSkill("xymy_rot_misi_reward", { global: "useCardAfter" });
          }
          break;
        }
      }
    },
  },
  xymy_rot_misi_reward: {
    trigger: { global: "useCardAfter" },
    forced: true,
    filter(event, player) { return event.card === player.storage.xymy_misi_reward; },
    async content(event, trigger, player) {
      player.removeSkill("xymy_rot_misi_reward");
      delete player.storage.xymy_misi_reward;
      await player.draw(1);
    },
  },

  // ---- 星神赐福：塔伊兹育罗斯（严格 Cost 框架：使用/打出前须弃1牌或失1血，不支付则不能用） ----
  xymy_rot_tayi_eff: {
    mark: true,
    marktext: "虫",
    intro: { content: "本回合使用或打出牌前须弃置一张牌或失去1点体力，否则不能使用或打出。" },
    trigger: { player: ["useCardBefore", "respondBefore"] },
    priority: 100,
    forced: true,
    filter(event) { return !event._xymyTayiPaid; },
    async content(event, trigger, player) {
      const opts = [];
      if (player.countCards("he") > 0) opts.push("弃置一张牌");
      opts.push("失去1点体力", "取消使用/打出");
      const pick = await player.chooseControl(opts).set("prompt", `塔伊兹育罗斯：支付代价以继续使用/打出【${get.translation(trigger.card)}】`).set("ai", () => {
        if (player.countCards("he") > 1) return "弃置一张牌";
        if (player.hp > 2) return "失去1点体力";
        return "取消使用/打出";
      }).forResult();
      if (pick.control === "弃置一张牌") {
        const res = await player.chooseToDiscard("he", "塔伊兹育罗斯：请弃置一张牌作为代价").forResult();
        if (res && res.bool) { trigger._xymyTayiPaid = true; return; }
      } else if (pick.control === "失去1点体力") {
        await player.loseHp(1);
        trigger._xymyTayiPaid = true;
        return;
      }
      // 未支付 Cost：取消此次使用/打出并退还实体牌
      trigger.cancel();
      if (trigger.cards && trigger.cards.length) {
        const back = trigger.cards.filter((c) => get.itemtype(c) === "card" && get.owner(c) !== player);
        if (back.length) await player.gain(back, "draw");
      }
    },
  },

  // ---- EGO饰品技能 ----
  xymy_rot_baoyu_skill: {
    equipSkill: true,
    trigger: { global: "phaseDiscardAfter" },
    forced: true,
    filter(event, player) { return event.player !== player && event.cards && event.cards.length > 0; },
    async content(event, trigger, player) { await player.draw(1); },
    global: "xymy_rot_baoyu_mod",
  },
  xymy_rot_baoyu_mod: {
    mod: {
      maxHandcard(player, num) {
        const cnt = game.countPlayer((p) => p !== player && p.hasSkill("xymy_rot_baoyu_skill"));
        return num - cnt;
      },
    },
  },
  xymy_rot_pipatui_skill: {
    equipSkill: true,
    trigger: { source: "damageBegin1" },
    filter(event) { return event.hasNature("fire"); },
    async cost(event, trigger, player) {
      const opts = ["伤害+1"];
      if (player.countCards("he") >= 2) opts.push("重铸两张牌");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts).set("prompt", "火热多汁琵琶腿：选择一项").set("ai", () => "伤害+1").forResult();
      event.result = { bool: Boolean(pick && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data === "伤害+1") trigger.num++;
      else {
        const cr = await player.chooseCard("he", 2, true, "火热多汁琵琶腿：选择两张牌重铸").forResult();
        if (cr && cr.cards && cr.cards.length) await player.recast(cr.cards);
      }
    },
  },
  xymy_rot_maozu_skill: {
    equipSkill: true,
    trigger: { player: "useCardToPlayered" },
    filter(event, player) {
      const t = event.target;
      const dh = player.countCards("h") - t.countCards("h");
      const dhp = player.hp - t.hp;
      if (dh <= 0 && dhp <= 0) return false;
      const minX = Math.min(dh > 0 ? Math.max(1, 3 - dh) : 99, dhp > 0 ? Math.max(1, 3 - dhp) : 99);
      return player.countCards("he") >= minX;
    },
    async cost(event, trigger, player) {
      const t = trigger.target;
      const dh = player.countCards("h") - t.countCards("h");
      const dhp = player.hp - t.hp;
      let x;
      if (dh > 0 && dhp > 0) {
        const xh = Math.max(1, 3 - dh), xhp = Math.max(1, 3 - dhp);
        const pick = await player.chooseControl(`按手牌差熔铸${xh}张`, `按体力差熔铸${xhp}张`, "cancel2").set("prompt", `卯足：选择熔铸方案令对${get.translation(t)}伤害+1`).set("ai", () => {
          if (get.attitude(player, t) >= 0) return "cancel2";
          return xh <= xhp ? `按手牌差熔铸${xh}张` : `按体力差熔铸${xhp}张`;
        }).forResult();
        if (!pick || pick.control === "cancel2") { event.result = { bool: false }; return; }
        x = pick.control.includes("手牌") ? xh : xhp;
      } else {
        x = Math.max(1, 3 - Math.max(dh, dhp));
      }
      if (player.countCards("he") < x) { event.result = { bool: false }; return; }
      const res = await player.chooseToDiscard("he", x, `卯足：熔铸${x}张牌令此牌对${get.translation(t)}造成的伤害+1`).set("ai", (c) => {
        return get.attitude(player, t) < 0 ? 6.5 - get.value(c, player) : 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      await player.draw(1);
      trigger.getParent().baseDamage = (trigger.getParent().baseDamage || 1) + 1;
    },
  },
  xymy_rot_dianziyang_skill: {
    equipSkill: true,
    mod: {
      cardUsable(card, player, num) {
        if (card.name === "sha" && game.dead && game.dead.length > 0) return num + 1;
      },
    },
    trigger: { player: "useCardToPlayered" },
    forced: true,
    filter(event, player) { return event.card.name === "sha" && player.countCards("e") > 3; },
    async content(event, trigger) {
      trigger.getParent().shanRequired = (trigger.getParent().shanRequired || 1) + 1;
    },
  },
  xymy_rot_mingjing_skill: {
    equipSkill: true,
    mod: {
      attackRange(player, num) {
        const used = new Set(player.getHistory("useCard").map((e) => primaryType(e.card)));
        return used.size >= 1 ? num + 2 : num;
      },
    },
    trigger: { source: "damageBegin1", player: "useCardToPlayered" },
    forced: true,
    filter(event, player) {
      const used = new Set(player.getHistory("useCard").map((e) => primaryType(e.card)));
      if (event.name === "damage") return used.size >= 2;
      return used.size >= 3;
    },
    async content(event, trigger) {
      if (trigger.name === "damage") trigger.num++;
      else trigger.getParent().directHit.add(trigger.target);
    },
  },

  // ---- EGO：某种哲学（首次判定未触发牌面效果后，本局内你判定必触发牌面效果） ----
  xymy_rot_zhexue_skill: {
    equipSkill: true,
    group: ["xymy_rot_zhexue_record", "xymy_rot_zhexue_force"],
  },
  xymy_rot_zhexue_record: {
    equipSkill: true,
    trigger: { player: "judgeAfter" },
    forced: true,
    async content(event, trigger, player) {
      const jname = trigger.judgestr || trigger.card?.name || "";
      const isNegativeEffect = ["lebu", "bingliang", "shandian", "xymy_fulei", "xymy_rot_zhushenhuanghun"].includes(jname);
      if (trigger.result) {
        const triggeredEffect = isNegativeEffect ? (trigger.result.bool === false) : (trigger.result.bool !== false);
        if (!triggeredEffect && !player.storage.xymy_zhexue_on) {
          player.storage.xymy_zhexue_on = true;
          game.log(player, "触发【某种哲学】，本局内判定结果必为成功！");
        }
      }
    },
  },
  xymy_rot_zhexue_force: {
    equipSkill: true,
    trigger: { player: "judgeBegin" },
    forced: true,
    filter(event, player) { return Boolean(player.storage.xymy_zhexue_on); },
    async content(event, trigger) {
      const jname = trigger.judgestr || trigger.card?.name || "";
      const isNegativeEffect = ["lebu", "bingliang", "shandian", "xymy_fulei", "xymy_rot_zhushenhuanghun"].includes(jname);
      trigger.judge = isNegativeEffect ? () => -4 : () => 4;
      trigger.judge2 = isNegativeEffect ? () => false : () => true;
      if (jname === "bagua") {
        trigger.callback = async (ev) => {
          if (ev.judgeResult) { ev.judgeResult.color = "red"; ev.judgeResult.bool = true; }
        };
      }
    },
  },

  // ---- EGO：平等（你的回合内，所有角色不能使用/发动技能与其他装备效果；纯永续 mod 效果不受影响） ----
  xymy_rot_pingdeng_skill: {
    equipSkill: true,
    global: "xymy_rot_pingdeng_block",
    init() {
      for (const p of game.filterPlayer()) {
        p.addSkillBlocker("xymy_rot_pingdeng_block");
      }
    },
    onremove() {
      for (const p of game.filterPlayer()) {
        p.removeSkillBlocker("xymy_rot_pingdeng_block");
      }
    },
  },
  xymy_rot_pingdeng_block: {
    skillBlocker(skill, player) {
      const cur = _status.currentPhase;
      // 严禁在 skillBlocker 内调用带过滤的 hasSkill()，否则会触发 filterSkills -> is.blocked -> skillBlocker 无限递归！
      if (!cur || !cur.hasSkill("xymy_rot_pingdeng_skill", null, true, false)) return false;
      if (skill === "xymy_rot_pingdeng_skill" || skill === "xymy_rot_pingdeng_block") return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte) return false;
      // 仅封锁需要“使用/发动”的技能（含 enable / trigger），保留纯永续被动（如仅含 mod 且无 trigger/enable）
      const isPurePassive = Boolean(info.mod && !info.enable && !info.trigger);
      if (isPurePassive) return false;
      return true;
    },
  },

  // ---- EGO：破布（失牌获1回合末失去的护甲；触发回合手牌数只能因使用或打出而减少，跳过弃牌阶段） ----
  xymy_rot_pobu_skill: {
    equipSkill: true,
    group: ["xymy_rot_pobu_gain", "xymy_rot_pobu_clear"],
  },
  xymy_rot_pobu_gain: {
    equipSkill: true,
    trigger: { player: "loseAfter" },
    forced: true,
    filter(event) { return Boolean(event.cards && event.cards.length); },
    async content(event, trigger, player) {
      await player.changeHujia(1);
      player.storage.xymy_pobu_armor = (player.storage.xymy_pobu_armor || 0) + 1;
      player.addTempSkill("xymy_rot_pobu_protect", { global: "phaseAfter" });
    },
  },
  xymy_rot_pobu_clear: {
    equipSkill: true,
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) { return (player.storage.xymy_pobu_armor || 0) > 0; },
    async content(event, trigger, player) {
      const tmp = player.storage.xymy_pobu_armor || 0;
      if (tmp > 0 && player.hujia > 0) await player.changeHujia(-Math.min(tmp, player.hujia));
      player.storage.xymy_pobu_armor = 0;
    },
  },
  xymy_rot_pobu_protect: {
    mark: true,
    marktext: "布",
    intro: { content: "本回合你的手牌数只能因你使用或打出牌而减少（跳过弃牌阶段且免疫弃置/顺手等减少手牌）。" },
    group: ["xymy_rot_pobu_protect_discard", "xymy_rot_pobu_protect_lose"],
  },
  xymy_rot_pobu_protect_discard: {
    trigger: { player: "phaseDiscardBefore" },
    forced: true,
    priority: 90,
    async content(event, trigger) {
      trigger.cancel();
    },
  },
  xymy_rot_pobu_protect_lose: {
    trigger: { player: "loseBefore" },
    forced: true,
    priority: 90,
    filter(event) {
      if (!event.hs || !event.hs.length) return false;
      const pname = event.getParent()?.name || "";
      if (["useCard", "respond", "useSkill"].includes(pname) || event.type === "use" || event.type === "respond") return false;
      return true;
    },
    async content(event, trigger) {
      trigger.cards = trigger.cards.filter((c) => !trigger.hs.includes(c));
      trigger.hs.length = 0;
      if (!trigger.cards.length) trigger.cancel();
    },
  },

  // ---- EGO：锈蚀的纪念币（首张单体伤害牌循环结算直到造成伤害，最多重复15次防死循环） ----
  xymy_rot_jinianbi_skill: {
    equipSkill: true,
    usable: 1,
    trigger: { player: "useCardAfter" },
    forced: true,
    filter(event, player) {
      if (event.card?._xymyCoinLoop) return false;
      if (!isDamageClassCard(event.card) || !event.targets || event.targets.length !== 1) return false;
      const dealt = player.getHistory("sourceDamage", (e) => e.card === event.card).length > 0;
      return !dealt;
    },
    async content(event, trigger, player) {
      const t = trigger.targets[0];
      for (let i = 0; i < 15; i++) {
        if (!t || !t.isIn() || !player.isIn()) break;
        const vcard = get.autoViewAs({ name: trigger.card.name, nature: trigger.card.nature }, []);
        vcard._xymyCoinLoop = true;
        const beforeCount = player.getHistory("sourceDamage").length;
        await player.useCard(vcard, t, false);
        if (player.getHistory("sourceDamage").length > beforeCount) break;
      }
    },
  },

  // ---- EGO：夜视镜 ----
  xymy_rot_yeshijing_conceal: {
    trigger: { player: "phaseEnd" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      lib.xymyConcealHand(player);
      player.removeSkill("xymy_rot_yeshijing_conceal");
    },
  },
  xymy_rot_yeshijing_eff: {
    trigger: { source: "damageBegin1" },
    filter(event, player) { return (player.storage.xymy_yeshijing_bonus || 0) > 0; },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`夜视镜：是否消耗1次增伤令此伤害+1（剩余${player.storage.xymy_yeshijing_bonus}次）？`).set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      player.storage.xymy_yeshijing_bonus--;
      trigger.num++;
    },
    onremove(player) { player.storage.xymy_yeshijing_bonus = 0; },
  },

  // ---- EGO：永恒的缘分锁链（离场不清除指；对有X指的目标前X张牌无次数限制；攻击距离+X） ----
  xymy_rot_suolian_skill: {
    equipSkill: true,
    trigger: { global: "damageEnd" },
    filter(event) { return Boolean(event.source && event.source.isIn()); },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`永恒的缘分锁链：是否令${get.translation(trigger.source)}获得1枚“指”？`).set("ai", () => get.attitude(player, trigger.source) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger) {
      const src = trigger.source;
      src.storage.xymy_zhi = Math.min(3, (src.storage.xymy_zhi || 0) + 1);
      src.markSkill("xymy_rot_suolian_mark");
    },
    mod: {
      attackRange(player, num) {
        const maxZhi = Math.max(0, ...game.filterPlayer().map((p) => p.storage.xymy_zhi || 0));
        return num + maxZhi;
      },
      cardUsableTarget(card, player, target) {
        const x = target?.storage?.xymy_zhi || 0;
        if (x <= 0 || target === player) return;
        const usedAgainst = player.getHistory("useCard", (e) => e.targets && e.targets.includes(target)).length;
        if (usedAgainst < x) return true;
      },
    },
  },
  xymy_rot_suolian_mark: {
    marktext: "指",
    intro: { content: (st, p) => `当前拥有 ${p.storage.xymy_zhi || 0} 枚“指”` },
  },

  // ---- 官方牌拓展：毒（摸牌阶段摸到可免触发直接交给他人；正面离开失1血） ----
  _xymy_rot_du_draw_give: {
    trigger: { player: "gainAfter" },
    filter(event, player) {
      if (player !== _status.currentPhase) return false;
      if (event.getParent()?.name !== "draw") return false;
      if (event.getParent(2)?.name !== "phaseDraw") return false;
      if (event.getParent("_xymy_rot_du_draw_give")) return false;
      return Boolean(event.cards && event.cards.some((c) => c.name === "xymy_rot_du" && !c._xymyDuGiven && player.getCards("h").includes(c)));
    },
    async cost(event, trigger, player) {
      const dus = trigger.cards.filter((c) => c.name === "xymy_rot_du" && !c._xymyDuGiven && player.getCards("h").includes(c));
      if (!dus.length) { event.result = { bool: false }; return; }
      const res = await player.chooseTarget(`毒：摸牌阶段摸到【毒】，是否不触发效果直接交给一名其他角色？`, (c, p, t) => t !== p).set("ai", (t) => -get.attitude(player, t)).forResult();
      event.result = { bool: Boolean(res && res.bool), targets: res?.targets || [], cards: dus };
    },
    async content(event, trigger, player) {
      const target = event.targets[0];
      for (const c of event.cards) {
        c._xymySafeDu = true;
        c._xymyDuGiven = true;
      }
      await target.gain(event.cards, player, "giveAuto");
      for (const c of event.cards) {
        delete c._xymySafeDu;
        delete c._xymyDuGiven;
      }
    },
  },
  _xymy_rot_du_lose: {
    trigger: { player: "loseAfter" },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      if (!evtl || !evtl.hs) return false;
      return evtl.hs.some((c) => c.name === "xymy_rot_du" && !c._xymySafeDu && lib.xymyIsPublicHandLeave(event, player, c));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      const cnt = evtl.hs.filter((c) => c.name === "xymy_rot_du" && !c._xymySafeDu && lib.xymyIsPublicHandLeave(trigger, player, c)).length;
      if (cnt > 0) await player.loseHp(cnt);
    },
  },

  // ---- 官方牌拓展：锦盒（选牌堆顶/底看3扣1为礼获2；出牌主动弃礼+同花色手牌+锦盒；异常入弃牌堆弃全手牌） ----
  xymy_rot_jinhe_enter: {
    equipSkill: true,
    trigger: { player: "equipAfter" },
    forced: true,
    filter(event) { return event.card && event.card.name === "xymy_rot_jinhe"; },
    async content(event, trigger, player) {
      const side = await player.chooseControl("牌堆顶", "牌堆底").set("prompt", "锦盒：选择观看牌堆哪一侧的三张牌").set("ai", () => "牌堆顶").forResult();
      const top3 = side.control === "牌堆底" ? get.bottomCards(3) : get.cards(3);
      await game.cardsGotoOrdering(top3);
      const pick = await player.chooseCardButton(top3, true, "锦盒：选择一张扣置为“礼”，获得其余两张").forResult();
      const li = pick.links[0];
      const rest = top3.filter((c) => c !== li);
      await player.addToExpansion([li], "giveAuto").set("gaintag", ["xymy_jinhe_li"]);
      player.storage.xymy_jinhe_li = li;
      player.markSkill("xymy_rot_jinhe_mark");
      if (rest.length) await player.gain(rest, "gain2");
    },
  },
  xymy_rot_jinhe_mark: {
    marktext: "礼",
    intro: { content: (st, p) => p.storage.xymy_jinhe_li ? `扣置“礼”：${get.translation(p.storage.xymy_jinhe_li)}` : "无" },
  },
  xymy_rot_jinhe_active: {
    equipSkill: true,
    enable: "phaseUse",
    filter(event, player) { return Boolean(player.storage.xymy_jinhe_li && player.getEquip("xymy_rot_jinhe")); },
    async content(event, trigger, player) {
      const li = player.storage.xymy_jinhe_li;
      const suit = get.suit(li);
      const eq = player.getEquip("xymy_rot_jinhe");
      delete player.storage.xymy_jinhe_li;
      player.unmarkSkill("xymy_rot_jinhe_mark");
      await game.cardsDiscard([li]);
      const sameSuit = player.getCards("h", { suit });
      const toDisc = [...sameSuit];
      if (eq) { eq._xymyJinheClean = true; toDisc.push(eq); }
      if (toDisc.length) await player.discard(toDisc);
    },
  },
  xymy_rot_jinhe_punish: {
    trigger: { player: "loseAfter", global: ["loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      if (!evtl || !evtl.es) return false;
      return evtl.es.some((c) => c.name === "xymy_rot_jinhe" && !c._xymyJinheClean && (event.type === "discard" || ui.discardPile.contains(c)));
    },
    async content(event, trigger, player) {
      if (player.storage.xymy_jinhe_li) {
        await game.cardsDiscard([player.storage.xymy_jinhe_li]);
        delete player.storage.xymy_jinhe_li;
        player.unmarkSkill("xymy_rot_jinhe_mark");
      }
      const hs = player.getCards("h");
      if (hs.length) await player.discard(hs);
    },
  },

  xymy_rot_sanshou_skill: {
    equipSkill: true,
    trigger: { player: "damageBegin4" },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("三首：是否亮出牌堆顶3张牌尝试防止此伤害？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const top3 = get.cards(3);
      await player.showCards(top3, "三首 · 亮出牌堆顶3张");
      const usedTypes = new Set(game.getGlobalHistory("useCard").map((e) => primaryType(e.card)));
      if (top3.some((c) => !usedTypes.has(primaryType(c)))) trigger.cancel();
      await game.cardsDiscard(top3);
    },
  },
  xymy_rot_taigong_skill: {
    equipSkill: true,
    group: ["xymy_rot_taigong_begin", "xymy_rot_taigong_end", "xymy_rot_taigong_thunder"],
  },
  xymy_rot_taigong_begin: {
    equipSkill: true,
    trigger: { player: "phaseUseBegin" },
    async content(event, trigger, player) {
      player.storage.xymy_taigong_used = false;
      const pick = await player.chooseTarget("太公阴符：是否横置或重置一名角色？").set("ai", (t) => (t.isLinked() ? get.attitude(player, t) : -get.attitude(player, t))).forResult();
      if (pick && pick.bool && pick.targets && pick.targets.length) await pick.targets[0].link();
    },
  },
  xymy_rot_taigong_end: {
    equipSkill: true,
    trigger: { player: "phaseUseEnd" },
    filter(event, player) { return player.countCards("h") > 0; },
    async content(event, trigger, player) {
      const res = await player.chooseCard("h", [1, Infinity], "太公阴符：是否重铸任意张手牌？").set("ai", (c) => 5.5 - get.value(c, player)).forResult();
      if (res && res.bool && res.cards && res.cards.length) await player.recast(res.cards);
    },
  },
  xymy_rot_taigong_thunder: {
    equipSkill: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event, player) { return event.hasNature("thunder") && !player.storage.xymy_taigong_used; },
    async content(event, trigger, player) {
      player.storage.xymy_taigong_used = true;
      trigger.num++;
    },
  },
  xymy_rot_tiejili_skill: {
    equipSkill: true,
    group: ["xymy_rot_tiejili_dmg", "xymy_rot_tiejili_lose"],
  },
  xymy_rot_tiejili_dmg: {
    equipSkill: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) { return Boolean(event.card); },
    async content(event, trigger) {
      if (get.color(trigger.card) === "black") trigger.num++;
      else if (get.color(trigger.card) === "red" && trigger.num > 0) trigger.num--;
    },
  },
  xymy_rot_tiejili_lose: {
    equipSkill: true,
    trigger: { source: "damageSource" },
    forced: true,
    filter(event, player) { return player.hp > 1; },
    async content(event, trigger, player) { await player.loseHp(1); },
  },
  xymy_rot_yinfengjia_skill: {
    equipSkill: true,
    trigger: { player: "damageBegin3" },
    forced: true,
    filter(event) { return event.card && (get.type(event.card) === "trick" || get.type(event.card) === "delay"); },
    async content(event, trigger) { trigger.num++; },
  },

  // ---- 大炎通宝技能 ----
  xymy_rot_baiyejuxing_skill: {
    equipSkill: true,
    usable: 1,
    trigger: { target: "useCardToAfter" },
    forced: true,
    filter(event, player) { return Boolean(player.getEquip(3) && isDamageClassCard(event.card)); },
    async content(event, trigger, player) { await player.draw(1); },
  },
  xymy_rot_baizaoshengjing_store: {
    equipSkill: true,
    usable: 1,
    trigger: { player: "loseAfter" },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      const list = (evtl?.cards2 || []).filter((c) => c.name !== "xymy_rot_baizaoshengjing" && (ui.discardPile.contains(c) || get.position(c) === "d"));
      return list.length > 0;
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      const list = evtl.cards2.filter((c) => c.name !== "xymy_rot_baizaoshengjing" && (ui.discardPile.contains(c) || get.position(c) === "d"));
      if (!list.length) return;
      const card = list[0];
      await player.addToExpansion([card], "giveAuto").set("gaintag", ["xymy_rot_baizaoshengjing_mark"]);
      player.markSkill("xymy_rot_baizaoshengjing_mark");
    },
  },
  xymy_rot_baizaoshengjing_mark: {
    marktext: "灶",
    intro: { content: "expansion", markcount: "expansion" },
  },
  xymy_rot_baizaoshengjing_use: {
    equipSkill: true,
    round: 1,
    enable: ["chooseToUse", "chooseToRespond"],
    hiddenCard(player, name) {
      return player.getExpansions("xymy_rot_baizaoshengjing_mark").some((c) => c.name === name);
    },
    filter(event, player) {
      return player.getExpansions("xymy_rot_baizaoshengjing_mark").some((c) => event.filterCard && event.filterCard(c, player, event));
    },
    chooseButton: {
      dialog(event, player) {
        return ui.create.dialog("百灶盛景（轮次技）：移去一张扣置牌以视为使用或打出", player.getExpansions("xymy_rot_baizaoshengjing_mark"));
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        return evt.filterCard && evt.filterCard(button.link, player, evt);
      },
      check(button) {
        return get.value(button.link) || 5;
      },
      backup(links) {
        const c = links[0];
        return {
          viewAs: { name: c.name, nature: c.nature, suit: c.suit, number: c.number },
          filterCard: () => false,
          selectCard: -1,
          async precontent(event, trigger, player) {
            await game.cardsDiscard([c]);
          },
        };
      },
    },
  },
  xymy_rot_baizaoshengjing_leave: {
    trigger: { player: "loseAfter", global: ["equipAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.es && evtl.es.some((c) => c.name === "xymy_rot_baizaoshengjing"));
    },
    async content(event, trigger, player) {
      const stored = player.getExpansions("xymy_rot_baizaoshengjing_mark");
      const typeCount = new Set(stored.map((c) => primaryType(c))).size;
      if (stored.length) await game.cardsDiscard(stored);
      player.unmarkSkill("xymy_rot_baizaoshengjing_mark");
      if (typeCount > 0) await player.draw(typeCount * 2);
    },
  },
  // 大炎通宝：离开你任意区域（手牌/装备/判定，包括从手牌装备出去！）均摸1张
  _xymy_rot_dayantongbao_leave_any: {
    trigger: { player: "loseAfter", global: ["equipAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      if (!evtl) return false;
      const left = [...(evtl.hs || []), ...(evtl.es || []), ...(evtl.js || [])];
      return left.some((c) => c.name === "xymy_rot_dayantongbao");
    },
    async content(event, trigger, player) {
      await player.draw(1);
    },
  },
  xymy_rot_yuliangyi_eff: {
    mod: {
      playerEnabled(card, player, target) {
        const st = player.storage.xymy_yuliangyi;
        if (st && st.target && target !== st.target && target !== player) return false;
      },
    },
  },
  xymy_rot_yuliangyi_cleanup: {
    trigger: { player: "phaseUseEnd" },
    forced: true,
    async content(event, trigger, player) {
      const st = player.storage.xymy_yuliangyi;
      if (!st) return;
      const discP = (st.cardsP || []).filter((c) => player.getCards("h").includes(c));
      if (discP.length) await player.discard(discP);
      if (st.target && st.target.isIn()) {
        const discT = (st.cardsT || []).filter((c) => st.target.getCards("h").includes(c));
        if (discT.length) await st.target.discard(discT);
      }
      delete player.storage.xymy_yuliangyi;
    },
  },

  // 诡异代币：进摸2/离弃2；造成伤害不会被减少
  xymy_rot_guiyidaibi_skill: {
    equipSkill: true,
    group: ["xymy_rot_guiyidaibi_enter", "xymy_rot_guiyidaibi_leave", "xymy_rot_guiyidaibi_floor", "xymy_rot_guiyidaibi_guard"],
  },
  xymy_rot_guiyidaibi_enter: {
    equipSkill: true,
    trigger: { player: "equipAfter" },
    forced: true,
    filter(event) { return event.card?.name === "xymy_rot_guiyidaibi"; },
    async content(event, trigger, player) { await player.draw(2); },
  },
  xymy_rot_guiyidaibi_leave: {
    trigger: { player: "loseAfter", global: ["equipAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.es && evtl.es.some((c) => c.name === "xymy_rot_guiyidaibi") && player.countCards("he") > 0);
    },
    async content(event, trigger, player) {
      await player.chooseToDiscard("he", Math.min(2, player.countCards("he")), true);
    },
  },
  xymy_rot_guiyidaibi_floor: {
    equipSkill: true,
    trigger: { source: "damageBegin1" },
    priority: 100,
    forced: true,
    silent: true,
    async content(event, trigger) {
      trigger._xymyMinDmg = Math.max(trigger._xymyMinDmg || 0, trigger.num);
    },
  },
  xymy_rot_guiyidaibi_guard: {
    equipSkill: true,
    trigger: { source: "damageBegin4" },
    priority: -100,
    forced: true,
    silent: true,
    filter(event) { return Boolean(event._xymyMinDmg && event.num < event._xymyMinDmg); },
    async content(event, trigger) {
      trigger.num = trigger._xymyMinDmg;
    },
  },
  xymy_rot_hanchuangzhi_eff: {
    mod: { cardEnabled() { return false; }, cardRespondable() { return false; } },
  },
  // 旱热：本回合首张被使用的红色牌对你造成的伤害-1
  xymy_rot_hanre_skill: {
    equipSkill: true,
    trigger: { player: "damageBegin4" },
    forced: true,
    filter(event) {
      return Boolean(event.card && _status.xymyFirstRedCardThisTurn && event.card === _status.xymyFirstRedCardThisTurn && event.num > 0);
    },
    async content(event, trigger) { trigger.num--; },
  },
  xymy_rot_hongni_skill: {
    equipSkill: true,
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      const cols = new Set(game.getGlobalHistory("useCard", (e) => e.targets && e.targets.includes(player)).map((e) => get.color(e.card)));
      return cols.has("red") && cols.has("black");
    },
    async content(event, trigger, player) { await player.draw(2); },
  },
  xymy_rot_wurenzhizheng_skill: {
    equipSkill: true,
    trigger: { player: "useCardAfter" },
    filter(event) { return event.card.name === "sha"; },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("武人之争：是否进行判定？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const j = await player.judge().forResult();
      if (j.color === "red") player.addTempSkill("xymy_rot_wuren_red");
      else if (j.color === "black") player.addTempSkill("xymy_rot_wuren_black");
    },
  },
  xymy_rot_wuren_red: {
    trigger: { source: "damageBegin1" }, forced: true,
    filter(event) { return isDamageClassCard(event.card); },
    async content(event, trigger) { trigger.num++; },
  },
  xymy_rot_wuren_black: {
    trigger: { source: "damageBefore" }, forced: true,
    async content(event, trigger) { trigger.cancel(); await trigger.player.loseHp(trigger.num); },
  },
  // 一字落：摸牌阶段外不能获得牌 + 摸牌阶段不会被跳过 + 额定摸牌数+2
  xymy_rot_yiziluo_skill: {
    equipSkill: true,
    group: ["xymy_rot_yiziluo_block", "xymy_rot_yiziluo_noskip", "xymy_rot_yiziluo_draw"],
  },
  xymy_rot_yiziluo_block: {
    equipSkill: true,
    trigger: { player: "gainBefore" },
    forced: true,
    filter(event, player) {
      if (!_status.gameStarted || !game.roundNumber) return false;
      return !event.getParent("phaseDraw") || _status.currentPhase !== player;
    },
    async content(event, trigger) { trigger.cancel(); },
  },
  xymy_rot_yiziluo_noskip: {
    equipSkill: true,
    trigger: { player: "phaseDrawSkipped" },
    forced: true,
    filter(event) { return !event._xymyYiziluoReplay; },
    async content(event, trigger, player) {
      // 摸牌阶段不会被跳过：立即执行摸牌阶段
      const next = player.phaseDraw();
      next._xymyYiziluoReplay = true;
      await next;
    },
  },
  xymy_rot_yiziluo_draw: {
    equipSkill: true,
    trigger: { player: "phaseDrawBegin2" },
    forced: true,
    filter(event) { return !event.numFixed; },
    async content(event, trigger) { trigger.num += 2; },
  },
  xymy_rot_zhanxueliu_skill: {
    equipSkill: true,
    mod: { maxHandcard(player, num) { return num - 1; } },
    trigger: { target: "useCardToTargeted" },
    forced: true,
    filter(event, player) { return event.player !== player; },
    async content(event, trigger) { trigger.player.addTempSkill("xymy_rot_zhanxueliu_debuff"); },
  },
  xymy_rot_zhanxueliu_debuff: {
    mod: { maxHandcard(player, num) { return num - 1; } },
  },

  // ---- 杀戮尖塔技能 ----
  xymy_rot_chuangzaoxingai_skill: {
    equipSkill: true,
    trigger: { player: "phaseBegin" },
    forced: true,
    async content(event, trigger, player) {
      const pick = await player.chooseControl("随机获得一张杀戮尖塔牌", "摸两张牌").set("prompt", "创造性AI：选择一项").set("ai", () => "摸两张牌").forResult();
      if (pick.control === "摸两张牌") {
        await player.draw(2);
      } else {
        const towerPool = ROTATION_PACKS[4].list.filter((c) => c[2] !== "xymy_rot_meiyun" && c[2] !== "xymy_rot_yuxing");
        const chosen = towerPool.randomGet();
        await player.gain(game.createCard2(chosen[2], chosen[0], chosen[1]), "gain2");
      }
    },
  },
  xymy_rot_emo_unlimited: {
    mod: {
      targetInRange(card) { if (card && card.hasGaintag && card.hasGaintag("xymy_emo_free")) return true; },
      cardUsable(card) { if (card && card.hasGaintag && card.hasGaintag("xymy_emo_free")) return Infinity; },
    },
    onremove(player) {
      for (const c of player.getCards("h")) {
        if (c.removeGaintag) c.removeGaintag("xymy_emo_free");
      }
    },
  },

  // ---- 来生 + 召唤奥斯提（完整法则技、单机+联机操控、原生休整、按实体牌唯一绑定） ----
  xymy_rot_laisheng_summon: {
    equipSkill: true,
    trigger: { player: "equipAfter" },
    forced: true,
    filter(event) {
      return event.card?.name === "xymy_rot_laisheng" || Boolean(event.cards && event.cards.some((c) => c.name === "xymy_rot_laisheng"));
    },
    async content(event, trigger, player) {
      registerOstiCharacter();
      await cleanupOrphanOstis();

      const equipped = getLaishengEquips(player);
      const triggerEntity = (trigger.cards && trigger.cards.find((c) => c.name === "xymy_rot_laisheng")) || (trigger.card?.cards && trigger.card.cards[0]) || trigger.card;
      const bindCard = (triggerEntity && equipped.includes(triggerEntity)) ? triggerEntity : equipped.find((c) => !(c._xymyBoundOsti && !c._xymyBoundOsti.removed));

      // 防止同一张【来生】或双栏事件重复召唤多个奥斯提
      if (!bindCard) return;
      if (bindCard._xymyBoundOsti && !bindCard._xymyBoundOsti.removed) return;
      if (getSummonerOstis(player, false).length >= equipped.length) return;

      const side = await player.chooseControl("下家位置", "上家位置").set("prompt", "来生：选择召唤【奥斯提】的位置").set("ai", () => "下家位置").forResult();
      const isNext = side?.control !== "上家位置";

      const fellow = await game.addPlayerOL(player, "xymy_osti", null, isNext, { source: player, animate: false });
      if (!fellow) return;

      game.broadcastAll((f, s) => {
        f._xymyIsSummon = true;
        f._xymySummoner = s;
        f._trueMe = s;
        f.side = s.side;
        f.identity = "xymy_summon";
        f.identityShown = true;
        f.setIdentity("xymy_summon");
        if (f.node && f.node.identity && f.node.identity.firstChild) {
          f.node.identity.firstChild.innerHTML = "从";
        }
        f.hp = 1;
        f.maxHp = 1;
        f.hujia = 0;
        f.update();
      }, fellow, player);

      bindCard._xymyBoundOsti = fellow;
      fellow._xymyLaishengCard = bindCard;
      if (_status.connectMode && player.isOnline2 && player.isOnline2()) {
        fellow.ws = player.ws;
        fellow.isAuto = player.isAuto;
      }
      if (!player.hasSkill("xymy_osti_master_ctrl", null, true, false)) {
        player.addSkill("xymy_osti_master_ctrl");
      }
      refreshOstiLabels(player);
      game.log(player, "于", isNext ? "下家" : "上家", "召唤了", fellow);
    },
  },
  xymy_rot_laisheng_armor: {
    equipSkill: true,
    enable: "phaseUse",
    filterCard: true,
    selectCard: 2,
    position: "he",
    filter(event, player) {
      return player.countCards("he") >= 2 && getSummonerOstis(player, true).length > 0;
    },
    check(card) {
      if (card && card.name === "xymy_rot_laisheng") return -10;
      return 5 - get.value(card);
    },
    prompt: "来生：弃置两张牌（含装备区）令“奥斯提”获得2点护甲（不限次数）",
    async content(event, trigger, player) {
      // 若弃置的牌包含【来生】，其离场钩子已在弃牌阶段先令对应奥斯提离场
      await cleanupOrphanOstis();
      const actives = getSummonerOstis(player, true);
      if (!actives.length) return;
      let target = actives[0];
      if (actives.length > 1) {
        const res = await player.chooseTarget(1, "来生：选择一名未休整的奥斯提获得2点护甲", (c, p, t) => actives.includes(t), true).set("ai", (t) => 5 - t.hujia).forResult();
        if (res && res.bool && res.targets?.length) target = res.targets[0];
      }
      if (target && target.isIn() && !target.isRest() && !target.removed) {
        await target.changeHujia(2);
      }
    },
    ai: {
      order: 4,
      result: {
        player(player) {
          const actives = getSummonerOstis(player, true);
          if (!actives.some((o) => o.hujia < 5)) return 0;
          return player.countCards("h") >= 3 ? 1 : 0;
        },
      },
    },
  },
  _xymy_osti_lifecycle_guard: {
    charlotte: true,
    superCharlotte: true,
    forceDie: true,
    forceOut: true,
    forced: true,
    silent: true,
    priority: 180,
    trigger: {
      player: ["loseAfter", "equipAfter", "gainAfter", "dieAfter", "addJudgeAfter", "addToExpansionAfter"],
      global: ["loseAsyncAfter"],
    },
    filter(event, player) {
      if (event.name === "loseAsync" && player !== game.players[0]) return false;
      return getAllActiveOstis().length > 0;
    },
    async content() {
      await cleanupOrphanOstis();
    },
  },
  xymy_osti_master_ctrl: {
    charlotte: true,
    superCharlotte: true,
    firstDo: true,
    forced: true,
    silent: true,
    popup: false,
    priority: 200,
    forceDie: true,
    trigger: { player: OSTY_CHOOSE_TRIGGERS },
    filter(event, player) {
      if (event.autochoose && event.autochoose()) return false;
      if (lib.filter.wuxieSwap(event)) return false;
      return getSummonerOstis(player, false).length > 0;
    },
    async content(event, trigger, player) {
      syncOstiControl(player, player);
    },
  },
  xymy_osti_rule: {
    charlotte: true,
    superCharlotte: true,
    group: [
      "xymy_osti_maxhp",
      "xymy_osti_maxhp_fix",
      "xymy_osti_dying",
      "xymy_osti_die",
      "xymy_osti_guard",
      "xymy_osti_control",
      "xymy_osti_phase_end_ctrl",
    ],
  },
  xymy_osti_maxhp: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["changeMaxHpBefore", "loseMaxHpBefore", "gainMaxHpBefore"] },
    priority: 200,
    forced: true,
    async content(event, trigger, player) {
      trigger.cancel();
      if (player.maxHp !== 1) {
        player.maxHp = 1;
        if (player.hp > 1) player.hp = 1;
        player.update();
      }
    },
  },
  xymy_osti_maxhp_fix: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["changeMaxHpAfter", "changeHpAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      return player.maxHp !== 1 || player.hp > 1;
    },
    async content(event, trigger, player) {
      player.maxHp = 1;
      if (player.hp > 1) player.hp = 1;
      player.update();
    },
  },
  xymy_osti_dying: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dyingBefore" },
    priority: 200,
    forced: true,
    async content(event, trigger, player) {
      trigger.cancel();
      await ostiEnterRest(player);
    },
  },
  xymy_osti_die: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dieBefore" },
    priority: 200,
    forced: true,
    filter(event, player) {
      return !player._xymyDismissing;
    },
    async content(event, trigger, player) {
      trigger.cancel();
      await ostiEnterRest(player);
    },
  },
  xymy_osti_guard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "damageBefore" },
    priority: 200,
    forced: true,
    filter(event, player) {
      const summoner = player._xymySummoner;
      return Boolean(summoner && event.player === summoner && player.isIn() && !player.isRest() && !player.removed && !event._xymyOstiGuarded);
    },
    async content(event, trigger, player) {
      trigger._xymyOstiGuarded = true;
      trigger.player = player;
      game.log(player, "为", player._xymySummoner, "代受了此次伤害");
    },
  },
  xymy_osti_control: {
    charlotte: true,
    superCharlotte: true,
    firstDo: true,
    forced: true,
    silent: true,
    popup: false,
    priority: 200,
    forceDie: true,
    trigger: { player: OSTY_CHOOSE_TRIGGERS },
    filter(event, player) {
      if (event.autochoose && event.autochoose()) return false;
      if (lib.filter.wuxieSwap(event)) return false;
      const summoner = player._xymySummoner;
      return Boolean(summoner && !summoner.removed && summoner.isAlive());
    },
    async content(event, trigger, player) {
      syncOstiControl(player, player._xymySummoner);
    },
  },
  xymy_osti_phase_end_ctrl: {
    charlotte: true,
    superCharlotte: true,
    forced: true,
    silent: true,
    forceOut: true,
    trigger: { player: ["phaseAfter", "rest"] },
    filter(event, player) {
      const summoner = player._xymySummoner;
      return Boolean(summoner && !summoner.removed && summoner.isAlive());
    },
    async content(event, trigger, player) {
      syncOstiControl(player._xymySummoner, player._xymySummoner);
    },
  },

  // ---- 蛇咬：弃牌阶段主动展示计数且不计入手牌上限 ----
  _xymy_rot_sheyao_discard: {
    mod: {
      ignoredHandcard(card) {
        if (card && card.name === "xymy_rot_sheyao" && card._xymySheyaoKept) return true;
      },
    },
    trigger: { player: "phaseDiscardBegin" },
    filter(event, player) { return player.countCards("h", { name: "xymy_rot_sheyao" }) > 0; },
    async cost(event, trigger, player) {
      const sy = player.getCards("h", { name: "xymy_rot_sheyao" });
      const ok = await player.chooseBool("蛇咬：是否在弃牌阶段展示【蛇咬】（展示次数+1，且本阶段不计入手牌数）？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool), cards: sy };
    },
    async content(event, trigger, player) {
      await player.showCards(event.cards, `${get.translation(player)} 展示【蛇咬】`);
      for (const c of event.cards) {
        c.storage = c.storage || {};
        c.storage.xymy_sheyao_shown = (c.storage.xymy_sheyao_shown || 0) + 1;
        c._xymySheyaoKept = true;
      }
    },
  },

  // ---- 未掘宝石：带标记牌被获得时询问是否立即视为使用之 ----
  _xymy_rot_gem_gain: {
    trigger: { player: "gainAfter" },
    filter(event, player) {
      return Boolean(event.cards && event.cards.some((c) => c._xymyGemCard));
    },
    async content(event, trigger, player) {
      const gems = trigger.cards.filter((c) => c._xymyGemCard);
      for (const c of gems) {
        delete c._xymyGemCard;
        if (!player.getCards("h").includes(c)) continue;
        if (player.hasUseTarget(c)) {
          const ok = await player.chooseBool(`未掘宝石：获得了正面放回牌堆的【${get.translation(c)}】，是否立即视为使用之？`).set("ai", () => true).forResult();
          if (ok && ok.bool) {
            await player.chooseUseTarget(c, false);
          }
        }
      }
    },
  },

  // ---- 战火铸就：实体置于其上 + 造成伤害时弃3张令伤害最终变为3 ----
  xymy_rot_zhanhuozhujiu_put: {
    equipSkill: true,
    enable: "phaseUse",
    filterCard: true,
    selectCard: [2, Infinity],
    position: "he",
    prompt: "战火铸就：展示并将至少2张牌置于此牌上，若含伤害类牌则摸1张",
    async content(event, trigger, player) {
      await player.showCards(event.cards, "战火铸就 · 置牌");
      await player.addToExpansion(event.cards, "giveAuto").set("gaintag", ["xymy_rot_zhanhuo_mark"]);
      player.markSkill("xymy_rot_zhanhuo_mark");
      if (event.cards.some((c) => isDamageClassCard(c))) await player.draw(1);
    },
  },
  xymy_rot_zhanhuo_mark: {
    marktext: "铸",
    intro: { content: "expansion", markcount: "expansion" },
  },
  xymy_rot_zhanhuozhujiu_burst: {
    equipSkill: true,
    trigger: { source: "damageBegin4" },
    filter(event, player) {
      return player.getExpansions("xymy_rot_zhanhuo_mark").length >= 3;
    },
    async cost(event, trigger, player) {
      const stored = player.getExpansions("xymy_rot_zhanhuo_mark");
      const pick = await player.chooseCardButton(stored, 3, "战火铸就：是否弃置3张置于其上的牌，令此次伤害最终变为3？").set("ai", () => {
        return get.attitude(player, trigger.player) < 0 && trigger.num < 3 ? 1 : 0;
      }).forResult();
      event.result = { bool: Boolean(pick && pick.bool && pick.links?.length === 3), cards: pick?.links || [] };
    },
    async content(event, trigger) {
      await game.cardsDiscard(event.cards);
      trigger.num = 3;
    },
  },

  // ---- 至亮之焰：本回合有次数限制的牌和技能可用次数均+1；下次体力减少时额外失1血 ----
  xymy_rot_zhiliang_eff: {
    mark: true,
    marktext: "焰",
    intro: { content: "本回合有次数限制的牌与技能可用次数均+1" },
    mod: {
      cardUsable(card, player, num) {
        if (typeof num === "number" && Number.isFinite(num)) return num + 1;
      },
    },
    init(player) {
      // 同步为玩家当前回合所有带 usable 限制的技能增加 +1 可用次数
      player.storage.xymy_zhiliang_skills = [];
      for (const sk of player.getSkills(null, false, false)) {
        const info = lib.skill[sk];
        if (info && typeof info.usable === "number") {
          player.storage.xymy_zhiliang_skills.push([sk, info.usable]);
          info.usable += 1;
        }
      }
    },
    onremove(player) {
      for (const [sk, orig] of (player.storage.xymy_zhiliang_skills || [])) {
        if (lib.skill[sk]) lib.skill[sk].usable = orig;
      }
      delete player.storage.xymy_zhiliang_skills;
    },
  },
  xymy_rot_zhiliang_nextloss: {
    trigger: { player: "changeHp" },
    forced: true,
    filter(event) { return event.num < 0 && !event._xymyFromZhiliang; },
    async content(event, trigger, player) {
      player.removeSkill("xymy_rot_zhiliang_nextloss");
      const next = player.loseHp(1);
      next._xymyFromZhiliang = true;
      await next;
    },
  },

  // ---- 杀戮尖塔诅咒（霉运 / 愚行）：公开方式离开手牌区（含转化牌）不可无效 ----
  _xymy_rot_curse_lose: {
    trigger: { player: "loseAfter" },
    forced: true,
    charlotte: true,
    superCharlotte: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      if (!evtl || !evtl.hs) return false;
      return evtl.hs.some((c) => (c.name === "xymy_rot_meiyun" || c.name === "xymy_rot_yuxing") && !c._xymyCurseBusy && lib.xymyIsPublicHandLeave(event, player, c));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      const curses = evtl.hs.filter((c) => (c.name === "xymy_rot_meiyun" || c.name === "xymy_rot_yuxing") && !c._xymyCurseBusy && lib.xymyIsPublicHandLeave(trigger, player, c));
      for (const c of curses) {
        c._xymyCurseBusy = true;
        if (c.name === "xymy_rot_meiyun") {
          // 霉运：保持原体力，进行一次濒死求桃判定（救1桃/自酒即活并回1血，否则阵亡）
          game.log(player, "触发【霉运】濒死判定！（需1张【桃】或自己的【酒】救援）");
          let saved = false;
          const order = game.filterPlayer().sortBySeat(_status.currentPhase || player);
          for (const rescuer of order) {
            const allowJiu = rescuer === player;
            const res = await rescuer.chooseToUse({
              prompt: `霉运濒死判定：是否对${get.translation(player)}使用1张【桃】${allowJiu ? "或【酒】" : ""}救援？`,
              filterCard(card, p) {
                const nm = get.name(card);
                return nm === "tao" || (allowJiu && nm === "jiu");
              },
              filterTarget(card, p, t) { return t === player; },
              selectTarget: -1,
            }).forResult();
            if (res && res.bool) {
              saved = true;
              break;
            }
          }
          if (!saved && player.isIn()) {
            await player.die();
          }
        } else if (c.name === "xymy_rot_yuxing") {
          // 愚行：回收此牌并弃置1张此牌以外的其他牌（若无其他牌则不弃）
          await player.gain(c, "gain2");
          if (player.countCards("he", (x) => x !== c) > 0) {
            await player.chooseToDiscard("he", true, (x) => x !== c, "愚行：请弃置一张【愚行】以外的牌");
          }
        }
        delete c._xymyCurseBusy;
      }
    },
  },
};

const translate = {
  xymy_rotation: "轮换牌组",
  xymy_blessing: "星神赐福",
  xymy_osti: "奥斯提",
  xymy_summon: "从",
  xymy_summon2: "随从",
  xymy_osti_rule: "法则技",
  xymy_osti_maxhp: "法则技",
  xymy_osti_maxhp_fix: "法则技",
  xymy_osti_dying: "法则技",
  xymy_osti_die: "法则技",
  xymy_osti_guard: "法则技",
  xymy_osti_control: "法则技",
  xymy_osti_phase_end_ctrl: "法则技",
  xymy_osti_master_ctrl: "奥斯提操控",
  xymy_osti_rule_info: "法则技，你的体力上限始终为1；你的所有操作由召唤者操控；你没有濒死结算，死亡时改为弃置区域内所有牌、清空护甲并恢复所有体力，直到你的下个额定回合开始前休整；你不于休整期间，召唤者受到的所有伤害由你代受。",

  // 星神赐福
  xymy_rot_ix: "IX", xymy_rot_ix_info: "星神赐福。对一名角色使用或打出的一张牌使用。那张牌的效果无效。",
  xymy_rot_aha: "阿哈", xymy_rot_aha_info: "星神赐福。出牌阶段，对一名本局未受星神赐福的角色使用。目标角色进行一次判定，并按结果依次执行：红色回复1点体力；黑色失去1点体力；偶数摸一张牌；奇数弃置一张牌。",
  xymy_rot_aoboluosi: "奥博洛斯", xymy_rot_aoboluosi_info: "星神赐福。目标角色本回合手牌上限变为1，造成伤害时可摸伤害值张牌，用这张牌效果以外摸牌时可少摸一张牌并回复1点体力。",
  xymy_rot_boshizun: "博识尊", xymy_rot_boshizun_info: "星神赐福。目标角色从下家开始依次观看其余所有角色手牌并获得其中一张，本回合被观看角色的手牌对目标角色可见。",
  xymy_rot_fuli: "浮黎", xymy_rot_fuli_info: "星神赐福。目标角色至多获得弃牌堆中【基本/锦囊】、【武器/防具】、【坐骑/宝物】各一张。",
  xymy_rot_kelipo: "克里珀", xymy_rot_kelipo_info: "星神赐福。目标角色获得3点护甲。",
  xymy_rot_lan: "岚", xymy_rot_lan_info: "星神赐福。目标角色于当前回合结束后获得一个额外回合。",
  xymy_rot_misi: "迷思", xymy_rot_misi_info: "星神赐福。目标角色下两次使用牌时可扣置后声明牌名，其他角色依次质疑二者是否同类型：为真，该牌额外结算一次；为假，质疑角色于结算后摸一张牌。",
  xymy_rot_nanuke: "纳努克", xymy_rot_nanuke_info: "星神赐福。目标角色失去1点体力，你可弃置两张手牌令之改为失去2点体力。",
  xymy_rot_tayiziyuluosi: "塔伊兹育罗斯", xymy_rot_tayiziyuluosi_info: "星神赐福。目标角色摸六张牌，这个回合使用或打出牌前须弃置一张牌或失去1点体力，否则不能使用或打出牌。",
  xymy_rot_xipei: "希佩", xymy_rot_xipei_info: "星神赐福。未受赐福的角色受伤时对其使用：那次伤害变为0，本回合所有角色造成的伤害-1，然后你、受伤角色、伤害来源各摸一张牌。",
  xymy_rot_yaoshi: "药师", xymy_rot_yaoshi_info: "星神赐福。目标角色回复2点体力，若因此恢复至体力上限，你观看目标角色的手牌后获得其一张牌。",

  // EGO饰品
  xymy_rot_baimianhua: "白棉花", xymy_rot_baimianhua_info: "出牌阶段，对一名武将牌反面向上/被横置/隐匿的角色使用。目标角色退出隐匿，重置武将牌，失去1点体力（隐匿技不触发）。",
  xymy_rot_baoyu: "暴雨", xymy_rot_baoyu_info: "宝物。锁定技，其他角色的手牌上限-1，其他角色于弃牌阶段弃置牌后，你摸一张牌。",
  xymy_rot_pipatui: "火热多汁琵琶腿", xymy_rot_pipatui_info: "武器(范围3)。你造成火属性伤害时可选择一项：伤害+1；你重铸两张牌。",
  xymy_rot_maozu: "卯足", xymy_rot_maozu_info: "防御坐骑(+1马)。你使用牌指定目标时，若手牌数或体力值大于目标，你可熔铸X张牌令该牌对其造成的伤害+1（X为3-你对应项大于值，至少为1）。",
  xymy_rot_dianziyang: "梦中的电子羊", xymy_rot_dianziyang_info: "武器(范围4)。锁定技，若有角色死亡，你的出【杀】次数+1；若你的装备区牌数大于3，抵消你的【杀】需要【闪】数+1。",
  xymy_rot_mingjing: "明镜止水", xymy_rot_mingjing_info: "武器(范围1)。锁定技，你每使用过一种类型的牌，本回合依次获得：1.攻击范围+2；2.造成伤害+1；3.使用的牌不可被响应。",
  xymy_rot_zhexue: "某种哲学", xymy_rot_zhexue_info: "宝物。锁定技，首次与你有关的判定失败后，本局游戏内你进行判定，结果必为成功。",
  xymy_rot_pingdeng: "平等", xymy_rot_pingdeng_info: "武器(范围2)。锁定技，你的回合内，所有角色不能使用技能，不能发动除此牌以外的装备效果。",
  xymy_rot_pobu: "破布", xymy_rot_pobu_info: "宝物。锁定技，你每次失去牌后，获得1点本回合结束失去的护甲；这个效果触发的回合，你的手牌数只能因你使用或打出而减少。",
  xymy_rot_jinianbi: "锈蚀的纪念币", xymy_rot_jinianbi_info: "宝物。锁定技，每回合你使用的首张单体伤害类牌重复结算直到造成伤害为止（至多重复15次）。",
  xymy_rot_yeshijing: "夜视镜", xymy_rot_yeshijing_info: "出牌阶段，对一名角色使用。目标角色本回合明置所有手牌，每因此明置一种类，你本回合可令一次造成的伤害+1，其回合结束暗置所有手牌。",
  xymy_rot_suolian: "永恒的缘分锁链", xymy_rot_suolian_info: "进攻坐骑(-1马)。有角色受到伤害后，你可令伤害来源获得1枚“指”（至多3枚）。你的攻击距离+X，对其他角色使用的前X张牌无次数限制（X为其拥有的“指”数）。",

  // 官方牌拓展
  xymy_rot_baiyidujiang: "白衣渡江", xymy_rot_baiyidujiang_info: "出牌阶段，对一名其他角色使用。你令目标角色将手牌数摸至与手牌数最多的角色相同，或者弃置至于手牌数最少的角色相同。",
  xymy_rot_chenhuodajie: "趁火打劫", xymy_rot_chenhuodajie_info: "出牌阶段，对一名其他角色使用。你展示其1张手牌，令其选择一项：1.将展示牌交给你；2.你对其造成1点伤害。",
  xymy_rot_du: "毒", xymy_rot_du_info: "当此牌正面朝上或被转化牌而离开你的手牌区时，你失去1点体力；当你因摸牌阶段摸牌而获得【毒】后，你可不触发该牌效果的将之交给其他角色。",
  xymy_rot_guaguliaodu: "刮骨疗毒", xymy_rot_guaguliaodu_info: "出牌阶段，对一名已受伤角色使用。目标角色回复1点体力，然后其可以弃置一张【毒】（以此法弃置【毒】无须失去体力）。",
  xymy_rot_jinhe: "锦盒", xymy_rot_jinhe_info: "宝物(赠)。装备时观看牌堆一侧3张牌并扣置1张为“礼”，获得余下2张；出牌阶段可将“礼”入弃牌堆并弃所有同花色手牌和【锦盒】；未以此法入弃牌堆时弃置所有手牌。",
  xymy_rot_sanshou: "三首", xymy_rot_sanshou_info: "防具。当你受到伤害时，你可亮出牌堆顶三张牌，若其中有本回合没使用过的牌的类型，则防止此伤害。",
  xymy_rot_taigong: "太公阴符", xymy_rot_taigong_info: "宝物。出牌阶段开始时你可横置或重置一名角色；出牌阶段结束时可重铸任意张手牌；锁定技，每回合首次造成的雷属性伤害+1。",
  xymy_rot_tiejili: "铁蒺藜骨朵", xymy_rot_tiejili_info: "武器(范围5)。锁定技，你的黑色牌伤害+1，红色牌伤害-1，你造成伤害后失去1点体力（不会因此濒死）。",
  xymy_rot_tuixinzhifu: "推心置腹", xymy_rot_tuixinzhifu_info: "出牌阶段，对一名其他角色使用。你获得目标角色区域里至多两张牌，然后交给其等量的手牌。",
  xymy_rot_xiaolicangdao: "笑里藏刀", xymy_rot_xiaolicangdao_info: "出牌阶段，对一名其他角色使用。其摸已损失体力值（至多为5）张牌，然后你对其造成1点伤害。",
  xymy_rot_yinfengjia: "引蜂甲", xymy_rot_yinfengjia_info: "防具(赠)。锁定技，你受到锦囊牌的伤害+1。",
  xymy_rot_zheji: "折戟", xymy_rot_zheji_info: "武器(范围0，赠)。这是一把坏掉的武器……",

  // 大炎通宝
  xymy_rot_baiyejuxing: "百业俱兴", xymy_rot_baiyejuxing_info: "防具。锁定技，你的防御距离+1，若你有防御马，每回合首次成为伤害类牌目标结算后摸一张牌。",
  xymy_rot_baizaoshengjing: "百灶盛景", xymy_rot_baizaoshengjing_info: "防具。每回合首次不因此牌失去牌后扣置于该牌上，离装备区时摸两倍扣置牌种类数量的牌；轮次技，可移去一张扣置牌以视为使用或打出之。",
  xymy_rot_dayantongbao: "大炎通宝", xymy_rot_dayantongbao_info: "宝物/防具（同时占用防具区与宝物区，可对其他角色使用）。锁定技，此牌离开你的任意区域时你摸一张牌。",
  xymy_rot_yuliangyi: "遇良弈", xymy_rot_yuliangyi_info: "出牌阶段，对一名其他角色使用。目标与你各将手牌摸至8张后，本回合你仅能对其使用手牌，其余角色调离，出牌阶段结束后双方弃置以此法获得的牌。",
  xymy_rot_guiyidaibi: "诡异代币", xymy_rot_guiyidaibi_info: "武器(范围5)。锁定技，进/离装备区时摸/弃两张牌；你造成的伤害不会被减少。",
  xymy_rot_hanchuangzhi: "寒窗志", xymy_rot_hanchuangzhi_info: "出牌阶段，对手牌数最少的所有角色使用。目标角色各摸两张牌后，这个回合不能使用或打出牌。",
  xymy_rot_hanre: "旱热", xymy_rot_hanre_info: "宝物。锁定技，每回合首张被使用的红色牌对你造成的伤害-1。",
  xymy_rot_hongni: "虹霓", xymy_rot_hongni_info: "防具。锁定技，你成为过所有颜色牌目标的回合结束后，你摸两张牌。",
  xymy_rot_wurenzhizheng: "武人之争", xymy_rot_wurenzhizheng_info: "武器(范围3)。使用【杀】结算后可判定：红→本回合伤害类牌伤害+1；黑→本回合造成伤害视为失去体力。",
  xymy_rot_yiziluo: "一字落", xymy_rot_yiziluo_info: "宝物。锁定技，你不能于摸牌阶段外获得牌，你的摸牌阶段不会被跳过且额定摸牌数+2。",
  xymy_rot_zhanxueliu: "战血流", xymy_rot_zhanxueliu_info: "宝物。锁定技，你的手牌上限-1，你成为牌的目标时，使用者本回合手牌上限-1。",
  xymy_rot_zhengshangji: "争商机", xymy_rot_zhengshangji_info: "出牌阶段，对所有角色使用。依次选择是否弃置所有手牌，每弃1种类型摸1张，每弃2种花色摸3张。",

  // 杀戮尖塔
  xymy_rot_chuangzaoxingai: "创造性AI", xymy_rot_chuangzaoxingai_info: "宝物。锁定技，你的回合开始时，随机将1张“诅咒”以外的“杀戮尖塔”牌加入手牌，或摸两张牌。",
  xymy_rot_chuishao: "吹哨", xymy_rot_chuishao_info: "出牌阶段，对一名角色使用。目标可熔铸至多三张【杀】以外的基本牌，每少一张按顺序执行：1.翻面；2.受1伤；3.受1伤。",
  xymy_rot_dajiang: "大奖", xymy_rot_dajiang_info: "出牌阶段，对一名其他角色使用。造成1点伤害并选一项（点数<5伤害类 / 点数>9非伤害类），翻开牌堆顶3张获得符合选项的牌，弃其余。",
  xymy_rot_emozhiyan: "恶魔之焰", xymy_rot_emozhiyan_info: "出牌阶段，对你使用。展示手牌，然后除外你区域内所有非伤害类牌，每除外3张摸2张，并可展示获得牌中的伤害类牌并不受距离次数限制的使用之。",
  xymy_rot_laisheng: "来生", xymy_rot_laisheng_info: "宝物&防具（占用防具区与宝物区）。进装备区时于上/下家召唤“奥斯提”；出牌阶段可弃两张牌令“奥斯提”获2点护甲；离装备区时令“奥斯提”离开游戏。",
  xymy_rot_meiyun: "霉运", xymy_rot_meiyun_info: "诅咒（效果不会无效）。此牌以所有角色可见的方式离开你的手牌区后，你进行一次濒死判定（保持原体力，需1桃或自酒救援）。",
  xymy_rot_sheyao: "蛇咬", xymy_rot_sheyao_info: "出牌阶段，对一名其他角色使用。目标获得X张【毒】（X为此牌展示次数）。此牌可于弃牌阶段展示，并于计算手牌数时不计入。",
  xymy_rot_weijuebaoshi: "未掘宝石", xymy_rot_weijuebaoshi_info: "出牌阶段，对所有角色使用。依次摸一张牌并正面向上将一张手牌放回牌堆后洗切；此法放置的牌被获得时，获得角色可视为使用那张牌。",
  xymy_rot_yuxing: "愚行", xymy_rot_yuxing_info: "诅咒（效果不会无效）。此牌以所有角色可见的方式离开你的手牌区后，你须回收此牌并弃置1张除此牌以外的其他牌（若有）。",
  xymy_rot_zhanhuozhujiu: "战火铸就", xymy_rot_zhanhuozhujiu_info: "武器(范围3)。出牌阶段可展示并将至少2张牌置于此牌上，含伤害类牌则摸1张；造成伤害时可弃置3张其上牌令那次伤害最终变为3。",
  xymy_rot_zhiliangzhiyan: "至亮之焰", xymy_rot_zhiliangzhiyan_info: "出牌阶段，对一名角色使用。目标摸三张牌，本回合有次数限制的牌与技能可用次数均+1，下次体力减少时额外失去1点体力。",
  xymy_rot_zhushenhuanghun: "诸神之黄昏", xymy_rot_zhushenhuanghun_info: "延时锦囊。置入你的判定区，若判定结果为方块，随机3次每次令1名随机角色受到1~3点雷电伤害。",

  // 所有轮换牌衍生技能、主动按钮与标记的中文译名（杜绝界面显示英文内部ID）
  xymy_rot_xipei_global: "希佩（全场减伤）",
  xymy_rot_xipei_cleanup: "希佩",
  xymy_rot_aoboluosi_eff: "奥博洛斯",
  xymy_rot_boshizun_view: "博识尊（手牌可见）",
  xymy_rot_misi_eff: "迷思",
  xymy_rot_misi_reward: "迷思（质疑奖励）",
  xymy_rot_tayi_eff: "塔伊兹育罗斯",
  xymy_rot_tayi_eff_info: "本回合使用或打出牌前须弃置一张牌或失去1点体力，否则不能使用或打出牌。",
  xymy_rot_baoyu_skill: "暴雨",
  xymy_rot_baoyu_mod: "暴雨",
  xymy_rot_pipatui_skill: "火热多汁琵琶腿",
  xymy_rot_maozu_skill: "卯足",
  xymy_rot_dianziyang_skill: "梦中的电子羊",
  xymy_rot_mingjing_skill: "明镜止水",
  xymy_rot_zhexue_skill: "某种哲学",
  xymy_rot_zhexue_record: "某种哲学",
  xymy_rot_zhexue_force: "某种哲学",
  xymy_rot_pingdeng_skill: "平等",
  xymy_rot_pingdeng_block: "平等",
  xymy_rot_pobu_skill: "破布",
  xymy_rot_pobu_gain: "破布",
  xymy_rot_pobu_clear: "破布",
  xymy_rot_pobu_protect: "破布（手牌保护）",
  xymy_rot_pobu_protect_discard: "破布（手牌保护）",
  xymy_rot_pobu_protect_lose: "破布（手牌保护）",
  xymy_rot_pobu_protect_info: "本回合你的手牌数只能因你使用或打出而减少（自动跳过弃牌阶段）。",
  xymy_rot_jinianbi_skill: "锈蚀的纪念币",
  xymy_rot_yeshijing_conceal: "夜视镜（明置中）",
  xymy_rot_yeshijing_eff: "夜视镜（增伤）",
  xymy_rot_suolian_skill: "永恒的缘分锁链",
  xymy_rot_suolian_mark: "指",
  xymy_rot_suolian_mark_info: "永恒的缘分锁链标记“指”。",
  xymy_rot_jinhe_enter: "锦盒",
  xymy_rot_jinhe_mark: "礼",
  xymy_rot_jinhe_mark_info: "锦盒扣置的“礼”牌。",
  xymy_rot_jinhe_active: "锦盒（卸礼）",
  xymy_rot_jinhe_active_info: "将“礼”置入弃牌堆，并弃置所有与“礼”同花色的手牌及装备区里的【锦盒】。",
  xymy_rot_jinhe_punish: "锦盒",
  xymy_rot_sanshou_skill: "三首",
  xymy_rot_taigong_skill: "太公阴符",
  xymy_rot_taigong_begin: "太公阴符",
  xymy_rot_taigong_end: "太公阴符",
  xymy_rot_taigong_thunder: "太公阴符",
  xymy_rot_tiejili_skill: "铁蒺藜骨朵",
  xymy_rot_tiejili_dmg: "铁蒺藜骨朵",
  xymy_rot_tiejili_lose: "铁蒺藜骨朵",
  xymy_rot_yinfengjia_skill: "引蜂甲",
  xymy_rot_baiyejuxing_skill: "百业俱兴",
  xymy_rot_baizaoshengjing_store: "百灶盛景",
  xymy_rot_baizaoshengjing_mark: "灶",
  xymy_rot_baizaoshengjing_mark_info: "百灶盛景上扣置的牌。",
  xymy_rot_baizaoshengjing_use: "百灶盛景",
  xymy_rot_baizaoshengjing_use_info: "轮次技，移去一张扣置于【百灶盛景】上的牌以视为使用或打出之。",
  xymy_rot_baizaoshengjing_use_roundcount: "百灶盛景（本轮已发动）",
  xymy_rot_baizaoshengjing_use_roundcount_info: "百灶盛景的轮次技本轮已发动过。",
  xymy_rot_baizaoshengjing_leave: "百灶盛景",
  xymy_rot_yuliangyi_eff: "遇良弈",
  xymy_rot_yuliangyi_cleanup: "遇良弈",
  xymy_rot_guiyidaibi_skill: "诡异代币",
  xymy_rot_guiyidaibi_enter: "诡异代币",
  xymy_rot_guiyidaibi_leave: "诡异代币",
  xymy_rot_guiyidaibi_floor: "诡异代币",
  xymy_rot_guiyidaibi_guard: "诡异代币",
  xymy_rot_hanchuangzhi_eff: "寒窗志（禁用牌）",
  xymy_rot_hanre_skill: "旱热",
  xymy_rot_hongni_skill: "虹霓",
  xymy_rot_wurenzhizheng_skill: "武人之争",
  xymy_rot_wuren_red: "武人之争（红判增伤）",
  xymy_rot_wuren_black: "武人之争（黑判失血）",
  xymy_rot_yiziluo_skill: "一字落",
  xymy_rot_yiziluo_block: "一字落",
  xymy_rot_yiziluo_noskip: "一字落",
  xymy_rot_yiziluo_draw: "一字落",
  xymy_rot_zhanxueliu_skill: "战血流",
  xymy_rot_zhanxueliu_debuff: "战血流（上限-1）",
  xymy_rot_chuangzaoxingai_skill: "创造性AI",
  xymy_rot_emo_unlimited: "恶魔之焰（无限制）",
  xymy_rot_laisheng_summon: "来生",
  xymy_rot_laisheng_armor: "来生（赐甲）",
  xymy_rot_laisheng_armor_info: "出牌阶段，弃置两张牌（含装备区）令未休整的“奥斯提”获得2点护甲。",
  xymy_rot_zhanhuozhujiu_put: "战火铸就",
  xymy_rot_zhanhuozhujiu_put_info: "出牌阶段，展示并将至少2张牌置于【战火铸就】上，若含伤害类牌则摸1张。",
  xymy_rot_zhanhuo_mark: "铸",
  xymy_rot_zhanhuo_mark_info: "战火铸就上放置的牌。",
  xymy_rot_zhanhuozhujiu_burst: "战火铸就",
  xymy_rot_zhiliang_eff: "至亮之焰",
  xymy_rot_zhiliang_eff_info: "本回合有次数限制的牌与技能可用次数均+1。",
  xymy_rot_zhiliang_nextloss: "至亮之焰（额外失血）",
  xymy_rot_zhiliang_nextloss_info: "下次体力减少时额外失去1点体力。",
};

if (typeof lib !== "undefined" && Array.isArray(lib.arenaReady)) {
  lib.arenaReady.push(function () {
    registerOstiCharacter();
  });
}

const type = "card";
const xymy_rotation = {
  name: "xymy_rotation",
  connect: true,
  card: cards,
  skill: skills,
  translate,
  list() {
    registerOstiCharacter();
    return pickRotationPack().list.slice();
  },
};
export { xymy_rotation as default, type };

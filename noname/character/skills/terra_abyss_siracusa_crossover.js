import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉：深海猎人 + 新城旧法 + 异乡来客（12名武将；xymy_c031 结城理暂隐藏）
 * xymy_c027 斯卡蒂（深海掠食者、涌潮悲歌）
 * xymy_c028 缄默德克萨斯（封存旧事、难逃过往）
 * xymy_c029 子月（狩猎时刻、伏击之影）
 * xymy_c030 弑君者（不尽苦厄、硝焰遮目）
 * xymy_c032 闪击（闪光护盾、爆破闪盾）
 * xymy_c033 双月（全知者的战术、幻影诡雷）
 * xymy_c034 艾拉（“博萨克风暴”、震荡坚守）
 * xymy_c035 泰拉大陆调查团（老大你猫车了喵、老大回复蜜虫喵）
 * xymy_c036 火龙S黑角（居合·气刃斩、气刃兜割）
 * xymy_c037 麒麟R夜刀（鬼人化、空中回旋乱舞）
 * xymy_c038 战车（重火力倾泻、爆燃时刻）
 * xymy_c039 灰烬（致盲弹、突击战术）
 */

function extractCards(res) {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.cards)) return res.cards;
  return [];
}

function getPrimaryType(card) {
  if (lib.xymyGetPrimaryType) return lib.xymyGetPrimaryType(card);
  if (!card) return null;
  const t = get.type(card);
  if (t === "basic") return "basic";
  if (t === "trick" || t === "delay") return "trick";
  if (t === "equip") return "equip";
  return null;
}

function isInstantCard(card) {
  if (lib.xymyIsInstantCard) return lib.xymyIsInstantCard(card);
  if (!card) return false;
  const t = get.type(card);
  return t === "basic" || t === "trick";
}

function isDamageClassCard(card) {
  if (lib.xymyIsDamageClassCard) return lib.xymyIsDamageClassCard(card);
  if (!card || get.type(card) === "xymy_blessing") return false;
  return Boolean(get.tag(card, "damage"));
}

function isVirtualDamageCard(event) {
  if (lib.xymyIsVirtualDamageCard) return lib.xymyIsVirtualDamageCard(event);
  return Boolean(event && event.card && (!event.cards || event.cards.length === 0) && isDamageClassCard(event.card));
}

const SKADI_BASIC_LIST = [
  ["basic", "", "sha"],
  ["basic", "", "sha", "fire"],
  ["basic", "", "sha", "thunder"],
  ["basic", "", "sha", "stab"],
  ["basic", "", "shan"],
  ["basic", "", "tao"],
  ["basic", "", "jiu"],
];

function isRealCharacterSkill(sk) {
  if (!sk || sk.startsWith("_")) return false;
  const info = lib.skill && lib.skill[sk];
  if (!info) return false;
  if (info.equipSkill || info.charlotte || info.superCharlotte || info.temp) return false;
  // 排除状态类临时标记技能
  if (sk.endsWith("_state") || sk.endsWith("_buff") || sk.endsWith("_mark") || sk.endsWith("_lock") || sk.endsWith("_ban") || sk.endsWith("_sealed") || sk.endsWith("_unequip") || sk.endsWith("_noskill")) {
    return false;
  }
  return true;
}

function getEmptyEquipSlots(player) {
  const allSlots = ["equip1", "equip2", "equip3", "equip4", "equip5"];
  const used = new Set();
  for (const v of player.getVCards("e")) {
    for (const st of get.subtypes(v)) used.add(st);
  }
  const disabled = player.disabledEquip || [];
  return allSlots.filter((s) => !used.has(s) && !disabled.includes(s));
}

const EQUIP_SLOT_LABELS = {
  equip1: "武器栏（攻击范围2，每轮首伤摸1）",
  equip2: "防具栏",
  equip3: "+1马栏",
  equip4: "-1马栏",
  equip5: "宝物栏",
};

function isActiveTriggerOrEnableSkill(sk) {
  const info = lib.skill && lib.skill[sk];
  if (!info) return false;
  if (info.charlotte || info.superCharlotte) return false;
  // 纯永续（仅含 mod 且无 trigger/enable）不受封锁
  if (info.mod && !info.trigger && !info.enable && !info.group) return false;
  return Boolean(info.trigger || info.enable || info.group);
}

async function runTexasNantao(player) {
  if (!player || !player.isIn() || !player.hasSkill("xymy_nantaoguowang")) return;
  const nextX = (player.storage.xymy_nantao_count || 0) + 1;
  const needDisc = nextX - 1;
  if (player.countCards("he") < needDisc) return;

  const ok = await player.chooseBool(
    `难逃过往（第 ${nextX} 次）：是否弃置 ${needDisc} 张牌并摸 ${nextX} 张牌，然后可归零次数或重新隐匿？`
  ).set("ai", () => {
    return nextX <= 3 || player.countCards("he") >= needDisc + 1;
  }).forResult();
  if (!ok || !ok.bool) return;

  player.logSkill("xymy_nantaoguowang");
  player.storage.xymy_nantao_count = nextX;
  if (needDisc > 0) {
    await player.chooseToDiscard("he", needDisc, true, `难逃过往：弃置 ${needDisc} 张牌`);
  }
  if (player.isIn()) {
    await player.draw(nextX);
  }
  if (!player.isIn()) return;

  const opts = ["归零『难逃过往』发动次数"];
  if (!player.hasSkill("xymy_yinni_state")) opts.push("重新隐匿");
  opts.push("都不选择");
  const res = await player.chooseControl(opts).set("prompt", "难逃过往：选择后续效果").set("ai", () => {
    if (opts.includes("重新隐匿") && player.hp <= 2) return "重新隐匿";
    if (nextX >= 4) return "归零『难逃过往』发动次数";
    return opts.includes("重新隐匿") ? "重新隐匿" : "都不选择";
  }).forResult();
  if (res && res.control === "归零『难逃过往』发动次数") {
    player.storage.xymy_nantao_count = 0;
    game.log(player, "归零了【难逃过往】的发动次数");
  } else if (res && res.control === "重新隐匿") {
    player.addSkill("xymy_yinni_state");
    game.log(player, "重新进入了隐匿状态！");
  }
}

async function syncYueReveal(player) {
  if (!player || !player.isIn()) return;
  const x = player.storage.xymy_yue || 0;
  if (x <= 0) return;
  const curRev = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")).length;
  const need = x - curRev;
  if (need <= 0) return;
  const unrev = player.getCards("h", (c) => !c.hasGaintag || !c.hasGaintag("xymy_mingzhi"));
  if (!unrev.length) return;
  const pickCount = Math.min(need, unrev.length);
  const res = await player.chooseCard(
    "h",
    pickCount,
    true,
    (c) => !c.hasGaintag || !c.hasGaintag("xymy_mingzhi"),
    `全知者的战术：须明置 ${pickCount} 张手牌（当前“月”数：${x}）`
  ).set("ai", (c) => 7 - get.value(c, player)).forResult();
  const chosen = extractCards(res);
  if (chosen.length) {
    lib.xymyRevealHand(player, chosen);
    for (const c of chosen) {
      if (c.addGaintag) c.addGaintag("xymy_yue_revealed");
    }
  }
}

async function deployElaMines(player, maxCount) {
  if (!player || !player.isIn() || maxCount <= 0) return;
  for (let i = 0; i < maxCount; i++) {
    if (!player.isIn()) break;
    const res = await player.chooseTarget(
      `“博萨克风暴”：选择一名角色部署第 ${i + 1}/${maxCount} 个“雷鸣地雷”（可重复指定同一角色）`,
      i === 0 ? false : false
    ).set("ai", (target) => {
      return get.attitude(player, target) < 0 ? 5 - (target.storage.xymy_mine || 0) * 0.2 : -2;
    }).forResult();
    if (!res || !res.bool || !res.targets || !res.targets.length) break;
    const t = res.targets[0];
    t.storage.xymy_mine = (t.storage.xymy_mine || 0) + 1;
    t.addSkill("xymy_mine_mark");
    t.markSkill("xymy_mine_mark");
    game.log(player, "在", t, `上部署了1个“雷鸣地雷”（当前共 ${t.storage.xymy_mine} 个）`);
  }
}

function getTotalMines() {
  return game.filterPlayer().reduce((s, p) => s + (p.storage.xymy_mine || 0), 0);
}

async function removeMinesByActor(actor, count) {
  let removed = 0;
  for (let i = 0; i < count; i++) {
    const holders = game.filterPlayer((p) => (p.storage.xymy_mine || 0) > 0);
    if (!holders.length) break;
    let target = holders[0];
    if (holders.length > 1) {
      const res = await actor.chooseTarget(
        `选择移去一名角色上的1个“雷鸣地雷”（第 ${i + 1}/${count} 个）`,
        true,
        (c, p, t) => (t.storage.xymy_mine || 0) > 0
      ).set("ai", (t) => (t === actor ? 10 : get.attitude(actor, t) > 0 ? 5 : 1)).forResult();
      if (res && res.bool && res.targets && res.targets.length) target = res.targets[0];
    }
    target.storage.xymy_mine = Math.max(0, (target.storage.xymy_mine || 0) - 1);
    removed++;
    if (target.storage.xymy_mine <= 0) {
      delete target.storage.xymy_mine;
      target.removeSkill("xymy_mine_mark");
    } else {
      target.markSkill("xymy_mine_mark");
    }
    game.log(actor, "移去了", target, "上的1个“雷鸣地雷”");
  }
  return removed;
}

function isHeavyFireCard(card) {
  if (!card) return false;
  if (get.name(card) === "sha") return true;
  const sub = get.subtype(card);
  return sub === "equip1" || sub === "equip4";
}

function getTurnDiscardedPool(phaseNum) {
  if (!game._xymyTurnDiscarded) game._xymyTurnDiscarded = {};
  if (!game._xymyTurnDiscarded[phaseNum]) game._xymyTurnDiscarded[phaseNum] = [];
  return game._xymyTurnDiscarded[phaseNum];
}

async function fireYatoThunderSha(player) {
  if (!player || !player.isIn()) return;
  const vcard = { name: "sha", nature: "thunder", isCard: true };
  if (lib.filter.cardEnabled(vcard, player, "forceEnable") && lib.filter.cardUsable(vcard, player) && player.hasUseTarget(vcard, true, false)) {
    await player.chooseUseTarget(vcard, false, "nodistance");
  }
}

async function runYatoGuirenhua(player, trigger) {
  const phaseNum = game.phaseNumber || 0;
  if (player.storage.xymy_guirenhua_used_phase === phaseNum) return;
  const opts = ["①摸一张牌令伤害+1"];
  if (player.countCards("he") > 0) opts.push("②重铸一张牌令伤害-1");
  opts.push("cancel2");
  const isSource = trigger.source === player;
  const res = await player.chooseControl(opts).set(
    "prompt",
    `鬼人化（回合技）：选择一项调整本次伤害（上次选择：${player.storage.xymy_guirenhua_last === "plus" ? "①+1" : (player.storage.xymy_guirenhua_last === "minus" ? "②-1" : "无")}）`
  ).set("ai", () => {
    if (isSource && get.attitude(player, trigger.player) < 0) return "①摸一张牌令伤害+1";
    if (!isSource && opts.includes("②重铸一张牌令伤害-1")) return "②重铸一张牌令伤害-1";
    return "cancel2";
  }).forResult();
  if (!res || !res.control || res.control === "cancel2") return;

  player.logSkill("xymy_guirenhua");
  player.storage.xymy_guirenhua_used_phase = phaseNum;
  const curChoice = res.control.startsWith("①") ? "plus" : "minus";
  const isDiff = Boolean(player.storage.xymy_guirenhua_last && player.storage.xymy_guirenhua_last !== curChoice);
  player.storage.xymy_guirenhua_last = curChoice;

  if (curChoice === "plus") {
    await player.draw(1);
    trigger.num++;
    if (isDiff) trigger._xymyGuirenhuaFollowup = player;
  } else {
    const r = await player.chooseCard("he", 1, true, "鬼人化：选择一张牌重铸令伤害-1").set("ai", (c) => 7 - get.value(c, player)).forResult();
    const cs = extractCards(r);
    if (cs.length) await player.recast(cs);
    trigger.num--;
    if (trigger.num <= 0) {
      trigger.cancel();
      // 伤害减至0取消时不会触发 damageAfter，直接于此处执行后续雷【杀】
      if (isDiff) await fireYatoThunderSha(player);
    } else if (isDiff) {
      trigger._xymyGuirenhuaFollowup = player;
    }
  }
}

export const terraAbyssSiracusaCrossoverSkills = {
  /* ========================================================================
   * 1. 斯卡蒂（xymy_c027）：深海掠食者 + 涌潮悲歌
   * ======================================================================== */
  xymy_shenhailueshizhe: {
    trigger: { player: "phaseUseBegin" },
    filter(event, player) {
      return player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      const types = new Set(player.getCards("h").map((c) => getPrimaryType(c)).filter(Boolean));
      const x = types.size;
      const res = await player.chooseBool(
        `深海掠食者：是否摸 ${x} 张牌，然后令所有手牌至下回合开始前仅能视为不计入次数的基本牌使用或打出？`
      ).set("ai", () => x >= 2 || player.countCards("h") <= 3).forResult();
      event.result = { bool: Boolean(res && res.bool), cost_data: x };
    },
    async content(event, trigger, player) {
      const x = event.cost_data || 0;
      if (x > 0) await player.draw(x);
      if (player.isIn()) {
        player.addTempSkill("xymy_shenhailueshizhe_state", { player: "phaseBeginStart" });
      }
    },
  },
  xymy_shenhailueshizhe_state: {
    mark: true,
    marktext: "掠食",
    intro: {
      content: "直到自己下回合开始前，手牌仅能视为不计入次数的基本牌使用或打出；结算后无体力值变化可无视距离使用原牌，有体力值变化则转化失效。",
    },
    enable: ["chooseToUse", "chooseToRespond"],
    mod: {
      cardEnabled(card, player) {
        if (card?.storage?.xymyLueshiConverted || card?.storage?.xymyLueshiOrigFree) return;
        if (get.itemtype(card) === "card" && get.position(card) === "h") return false;
        if (Array.isArray(card.cards) && card.cards.some((c) => get.position(c) === "h")) return false;
      },
      cardRespondable(card, player) {
        if (card?.storage?.xymyLueshiConverted || card?.storage?.xymyLueshiOrigFree) return;
        if (get.itemtype(card) === "card" && get.position(card) === "h") return false;
        if (Array.isArray(card.cards) && card.cards.some((c) => get.position(c) === "h")) return false;
      },
      cardUsable(card) {
        if (card?.storage?.xymyLueshiConverted) return Infinity;
      },
    },
    filter(event, player) {
      if (player.countCards("h") === 0) return false;
      return SKADI_BASIC_LIST.some((item) => {
        const vc = { name: item[2], nature: item[3], storage: { xymyLueshiConverted: true } };
        return event.filterCard && event.filterCard(vc, player, event);
      });
    },
    chooseButton: {
      dialog(event, player) {
        return ui.create.dialog("深海掠食者：将一张手牌视为不计入次数的基本牌", [SKADI_BASIC_LIST, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        const vc = { name: button.link[2], nature: button.link[3], storage: { xymyLueshiConverted: true } };
        return evt.filterCard && evt.filterCard(vc, player, evt);
      },
      check(button) {
        const player = _status.event.player;
        const vc = { name: button.link[2], nature: button.link[3], isCard: true, storage: { xymyLueshiConverted: true } };
        if (vc.name === "tao" && player.isDamaged()) return 9;
        if (vc.name === "sha" && player.hasUseTarget(vc, false, true)) return 7;
        return 3;
      },
      backup(links, player) {
        return {
          filterCard: true,
          position: "h",
          selectCard: 1,
          viewAs: { name: links[0][2], nature: links[0][3], storage: { xymyLueshiConverted: true } },
          check(card) {
            return 7 - get.value(card);
          },
        };
      },
      prompt(links) {
        return `深海掠食者：选择一张手牌视为【${get.translation(links[0][3] || "")}${get.translation(links[0][2])}】使用或打出`;
      },
    },
    ai: {
      order: 6,
      result: { player: 1 },
      respondSha: true,
      respondShan: true,
      save: true,
      skillTagFilter(player, tag) {
        return player.countCards("h") > 0;
      },
    },
    group: [
      "xymy_shenhailueshizhe_track_hp",
      "xymy_shenhailueshizhe_after_use",
      "xymy_shenhailueshizhe_after_resp",
    ],
  },
  xymy_shenhailueshizhe_track_hp: {
    trigger: { global: "changeHp" },
    forced: true,
    silent: true,
    filter(event) {
      if (event.num === 0) return false;
      const u = event.getParent("useCard");
      if (u && u.card?.storage?.xymyLueshiConverted) return true;
      const r = event.getParent("respond");
      return Boolean(r && r.card?.storage?.xymyLueshiConverted);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard");
      if (u && u.card?.storage?.xymyLueshiConverted) u._xymyLueshiHpChanged = true;
      const r = trigger.getParent("respond");
      if (r && r.card?.storage?.xymyLueshiConverted) r._xymyLueshiHpChanged = true;
    },
  },
  xymy_shenhailueshizhe_after_use: {
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyLueshiConverted);
    },
    async content(event, trigger, player) {
      if (trigger._xymyLueshiHpChanged) {
        player.removeSkill("xymy_shenhailueshizhe_state");
        game.log(player, "的【深海掠食者】转化因体力值变化而失效！");
        return;
      }
      const orig = trigger.cards && trigger.cards[0];
      if (!orig) return;
      const info = get.info(orig);
      if (!info || info.enable === false) return;
      const origV = {
        name: orig.name,
        suit: orig.suit,
        number: orig.number,
        nature: get.nature(orig),
        isCard: true,
        storage: { xymyLueshiOrigFree: true },
      };
      if (!lib.filter.cardEnabled(origV, player, "forceEnable")) return;
      if (!lib.filter.cardUsable(origV, player)) return;
      if (!player.hasUseTarget(origV, true, false)) return;
      const usePhysical = (get.position(orig) === "d" || get.position(orig) === "o") ? [orig] : false;
      await player.chooseUseTarget(origV, usePhysical, false, "nodistance");
    },
  },
  xymy_shenhailueshizhe_after_resp: {
    trigger: { player: "respondAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyLueshiConverted);
    },
    async content(event, trigger, player) {
      if (trigger._xymyLueshiHpChanged) {
        player.removeSkill("xymy_shenhailueshizhe_state");
        game.log(player, "的【深海掠食者】转化因体力值变化而失效！");
        return;
      }
      const orig = trigger.cards && trigger.cards[0];
      if (!orig) return;
      const info = get.info(orig);
      if (!info || info.enable === false) return;
      const origV = {
        name: orig.name,
        suit: orig.suit,
        number: orig.number,
        nature: get.nature(orig),
        isCard: true,
        storage: { xymyLueshiOrigFree: true },
      };
      if (!lib.filter.cardEnabled(origV, player, "forceEnable")) return;
      if (!lib.filter.cardUsable(origV, player)) return;
      if (!player.hasUseTarget(origV, true, false)) return;
      const usePhysical = (get.position(orig) === "d" || get.position(orig) === "o") ? [orig] : false;
      await player.chooseUseTarget(origV, usePhysical, false, "nodistance");
    },
  },

  xymy_yongchaobeige: {
    group: [
      "xymy_yongchaobeige_use",
      "xymy_yongchaobeige_resp",
      "xymy_yongchaobeige_dmg",
      "xymy_yongchaobeige_rec",
      "xymy_yongchaobeige_equip_after_use",
      "xymy_yongchaobeige_equip_after_resp",
    ],
  },
  xymy_yongchaobeige_use: {
    trigger: { player: "useCard" },
    filter(event) {
      if (!event.card) return false;
      const types = new Set();
      const t0 = getPrimaryType(event.card);
      if (t0) types.add(t0);
      for (const c of event.cards || []) {
        const tc = getPrimaryType(c);
        if (tc) types.add(tc);
      }
      return types.size > 0;
    },
    async cost(event, trigger, player) {
      const types = new Set();
      const t0 = getPrimaryType(trigger.card);
      if (t0) types.add(t0);
      for (const c of trigger.cards || []) {
        const tc = getPrimaryType(c);
        if (tc) types.add(tc);
      }
      const desc = [];
      if (types.has("basic")) desc.push("基本牌：数值+1");
      if (types.has("trick")) desc.push("锦囊牌：摸1张牌");
      if (types.has("equip")) desc.push("装备牌：不可响应或结算后使用之");
      const res = await player.chooseBool(`涌潮悲歌：是否触发（${desc.join("；")}）？`).set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool), cost_data: [...types] };
    },
    async content(event, trigger, player) {
      const types = new Set(event.cost_data || []);
      // 所有包含的类型效果同时触发（不互斥！）
      if (types.has("basic")) {
        const cn = trigger.card.name;
        if (cn === "sha" || cn === "tao" || cn === "jiu") {
          trigger._xymyYongchaoBasicPlus = true;
          if (cn === "jiu") {
            trigger.baseDamage = (trigger.baseDamage || 1) + 1;
          }
        }
      }
      if (types.has("trick")) {
        await player.draw(1);
      }
      if (types.has("equip")) {
        const origEquips = (trigger.cards || []).filter((c) => getPrimaryType(c) === "equip");
        const canNoResp = get.type(trigger.card) !== "equip" && !get.info(trigger.card)?.notarget;
        const canEquipAfter = origEquips.length > 0 && get.type(trigger.card) !== "equip";
        let choice = null;
        if (canNoResp && canEquipAfter) {
          const r = await player.chooseControl("令此牌不可被响应", "于结算后使用该装备牌").set("prompt", "涌潮悲歌（装备牌）：选择一项").set("ai", () => {
            return trigger.card.name === "sha" ? "令此牌不可被响应" : "于结算后使用该装备牌";
          }).forResult();
          choice = r?.control;
        } else if (canNoResp) {
          choice = "令此牌不可被响应";
        } else if (canEquipAfter) {
          choice = "于结算后使用该装备牌";
        }
        if (choice === "令此牌不可被响应") {
          if (!trigger.directHit) trigger.directHit = [];
          trigger.directHit.addArray(game.filterPlayer());
          trigger.nowuxie = true;
        } else if (choice === "于结算后使用该装备牌") {
          trigger._xymyYongchaoEquipAfter = origEquips;
        }
      }
    },
  },
  xymy_yongchaobeige_resp: {
    trigger: { player: "respond" },
    filter(event) {
      const types = new Set();
      for (const c of event.cards || []) {
        const tc = getPrimaryType(c);
        if (tc) types.add(tc);
      }
      return types.has("trick") || types.has("equip");
    },
    async cost(event, trigger, player) {
      const types = new Set();
      for (const c of trigger.cards || []) {
        const tc = getPrimaryType(c);
        if (tc) types.add(tc);
      }
      const desc = [];
      if (types.has("trick")) desc.push("锦囊牌：摸1张牌");
      if (types.has("equip")) desc.push("装备牌：于结算后使用之");
      const res = await player.chooseBool(`涌潮悲歌：是否触发（${desc.join("；")}）？`).set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool), cost_data: [...types] };
    },
    async content(event, trigger, player) {
      const types = new Set(event.cost_data || []);
      if (types.has("trick")) await player.draw(1);
      if (types.has("equip")) {
        const origEquips = (trigger.cards || []).filter((c) => getPrimaryType(c) === "equip");
        if (origEquips.length) trigger._xymyYongchaoEquipAfter = origEquips;
      }
    },
  },
  xymy_yongchaobeige_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc._xymyYongchaoBasicPlus && uc.card?.name === "sha");
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },
  xymy_yongchaobeige_rec: {
    trigger: { global: "recoverBegin" },
    forced: true,
    silent: true,
    filter(event, player) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc.player === player && uc._xymyYongchaoBasicPlus && (uc.card?.name === "tao" || uc.card?.name === "jiu"));
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },
  xymy_yongchaobeige_equip_after_use: {
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event._xymyYongchaoEquipAfter && event._xymyYongchaoEquipAfter.length);
    },
    async content(event, trigger, player) {
      for (const eq of trigger._xymyYongchaoEquipAfter) {
        if (!player.isIn()) break;
        if (get.position(eq) === "d" || get.position(eq) === "o") {
          await player.equip(eq);
        }
      }
    },
  },
  xymy_yongchaobeige_equip_after_resp: {
    trigger: { player: "respondAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event._xymyYongchaoEquipAfter && event._xymyYongchaoEquipAfter.length);
    },
    async content(event, trigger, player) {
      for (const eq of trigger._xymyYongchaoEquipAfter) {
        if (!player.isIn()) break;
        if (get.position(eq) === "d" || get.position(eq) === "o") {
          await player.equip(eq);
        }
      }
    },
  },

  /* ========================================================================
   * 2. 缄默德克萨斯（xymy_c028）：封存旧事（隐匿技）+ 难逃过往
   * ======================================================================== */
  xymy_yinni_state: {
    charlotte: true,
    superCharlotte: true,
    mark: true,
    marktext: "隐",
    intro: {
      content: "处于隐匿状态：受到伤害时防止之并登场，或回合开始时登场。",
    },
    init(player) {
      player.storage.xymy_yinni = true;
    },
    onremove(player) {
      player.storage.xymy_yinni = false;
    },
    group: ["xymy_yinni_dmg", "xymy_yinni_phase"],
  },
  xymy_yinni_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageBefore" },
    priority: 150,
    forced: true,
    async content(event, trigger, player) {
      trigger.cancel();
      player.removeSkill("xymy_yinni_state");
      game.log(player, "防止了此伤害并解除隐匿登场！");
      const ev = game.createEvent("xymyYinniAppear", false);
      ev.setContent("emptyEvent");
      ev.player = player;
      ev.fromDamage = true;
      await ev;
    },
  },
  xymy_yinni_phase: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseBegin" },
    priority: 150,
    forced: true,
    async content(event, trigger, player) {
      player.removeSkill("xymy_yinni_state");
      game.log(player, "回合开始解除隐匿登场！");
      const ev = game.createEvent("xymyYinniAppear", false);
      ev.setContent("emptyEvent");
      ev.player = player;
      await ev;
    },
  },

  xymy_fengcunjiushi: {
    trigger: { player: "xymyYinniAppear" },
    forced: true,
    async content(event, trigger, player) {
      const res = await player.chooseTarget(
        [1, Infinity],
        "封存旧事：选择任意名角色，令其交给你一张牌（未交基本牌失1体力，未交牌失1点末端体力）"
      ).set("ai", (target) => {
        if (target === player) return -10;
        return get.attitude(player, target) < 0 ? 6 : -3;
      }).forResult();
      if (!res || !res.bool || !res.targets || !res.targets.length) return;
      for (const t of res.targets) {
        if (!t || !t.isIn()) continue;
        let given = null;
        if (t.countCards("he") > 0) {
          const g = await t.chooseCard(
            "he",
            1,
            `封存旧事：是否交给${get.translation(player)}一张牌？（基本牌无惩罚；非基本牌失1体力；不交失1点末端体力）`
          ).set("ai", (c) => {
            if (getPrimaryType(c) === "basic") return 9 - get.value(c, t);
            return t.hp <= 2 ? 4 - get.value(c, t) : 0;
          }).forResult();
          if (g && g.bool && g.cards && g.cards.length) {
            given = g.cards[0];
          }
        }
        if (given) {
          if (t !== player) await t.give([given], player);
          if (getPrimaryType(given) !== "basic" && t.isIn()) {
            await t.loseHp(1);
          }
        } else {
          // 失去1点末端体力：失1体力，且直到下次脱离濒死前有1点空上限不能回血
          t.storage.xymy_moduan_lock = (t.storage.xymy_moduan_lock || 0) + 1;
          t.addSkill("xymy_moduan_lock");
          t.markSkill("xymy_moduan_lock");
          game.log(t, `失去1点末端体力（当前锁定空上限：${t.storage.xymy_moduan_lock}）`);
          await t.loseHp(1);
        }
      }
    },
    group: ["xymy_fengcunjiushi_start"],
  },
  xymy_fengcunjiushi_start: {
    trigger: { global: "gameStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.addSkill("xymy_yinni_state");
    },
  },
  xymy_moduan_lock: {
    charlotte: true,
    superCharlotte: true,
    mark: true,
    marktext: "末",
    intro: {
      content(storage, player) {
        return `末端体力：当前有 ${player.storage.xymy_moduan_lock || 0} 点空体力上限不可回复，直到下次脱离濒死后解除。`;
      },
    },
    group: ["xymy_moduan_lock_recover", "xymy_moduan_lock_dying_after"],
  },
  xymy_moduan_lock_recover: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "recoverBefore" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      return event.num > 0 && (player.storage.xymy_moduan_lock || 0) > 0;
    },
    async content(event, trigger, player) {
      const lock = player.storage.xymy_moduan_lock || 0;
      const effCap = Math.max(player.isDying() ? 1 : 0, player.maxHp - lock);
      const maxAllow = Math.max(0, effCap - player.hp);
      if (trigger.num > maxAllow) {
        trigger.num = maxAllow;
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },
  xymy_moduan_lock_dying_after: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dyingAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return player.isIn() && player.hp > 0 && (player.storage.xymy_moduan_lock || 0) > 0;
    },
    async content(event, trigger, player) {
      delete player.storage.xymy_moduan_lock;
      player.removeSkill("xymy_moduan_lock");
      game.log(player, "脱离濒死，末端体力封锁解除！");
    },
  },

  xymy_nantaoguowang: {
    group: ["xymy_nantaoguowang_dying", "xymy_nantaoguowang_rec"],
  },
  xymy_nantaoguowang_dying: {
    trigger: { global: "dyingAfter" },
    direct: true,
    filter(event) {
      return event.player.isIn() && event.player.hp > 0;
    },
    async content(event, trigger, player) {
      await runTexasNantao(player);
    },
  },
  xymy_nantaoguowang_rec: {
    trigger: { global: "recoverAfter" },
    direct: true,
    filter(event) {
      return event.num > 0;
    },
    async content(event, trigger, player) {
      await runTexasNantao(player);
    },
  },

  /* ========================================================================
   * 3. 子月（xymy_c029）：狩猎时刻 + 伏击之影
   * ======================================================================== */
  xymy_shoulieshike: {
    locked: true,
    group: ["xymy_shoulieshike_noequip", "xymy_shoulieshike_loseskill"],
  },
  xymy_shoulieshike_noequip: {
    trigger: { global: "useCard" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event.targets && event.targets.includes(player));
    },
    async content(event, trigger) {
      for (const t of trigger.targets || []) {
        if (t && t.isIn()) {
          t.addTempSkill("xymy_shoulie_unequip", { global: "useCardAfter" });
        }
      }
    },
  },
  xymy_shoulie_unequip: {
    charlotte: true,
    superCharlotte: true,
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      if (skill === "xymy_shoulie_unequip" || skill === "xymy_jingyinjia_skill" || skill === "xymy_jingyinjia_draw") {
        return false;
      }
      return Boolean(lib.skill[skill] && lib.skill[skill].equipSkill);
    },
    ai: { unequip2: true },
  },
  xymy_shoulieshike_loseskill: {
    trigger: { global: "changeSkillsAfter" },
    forced: true,
    filter(event) {
      return Boolean(event.removeSkill && event.removeSkill.some((sk) => isRealCharacterSkill(sk)));
    },
    async content(event, trigger, player) {
      await player.draw(1);
      if (!player.isIn()) return;
      const vcard = { name: "sha", nature: "stab", isCard: true };
      if (lib.filter.cardEnabled(vcard, player, "forceEnable") && lib.filter.cardUsable(vcard, player) && player.hasUseTarget(vcard, true, false)) {
        await player.chooseUseTarget(vcard, false, "nodistance");
      }
    },
  },

  xymy_fujizhiying: {
    locked: true,
    trigger: { player: "damageBefore" },
    priority: 50,
    forced: true,
    async content(event, trigger, player) {
      trigger.cancel();
      game.log(player, "触发【伏击之影】，防止了此次伤害！");
      const alive = lib.xymyGetSeatRing ? lib.xymyGetSeatRing() : game.filterPlayer();
      const idx = alive.indexOf(player);
      if (idx >= 0 && alive.length >= 2) {
        const prev = alive[(idx - 1 + alive.length) % alive.length];
        const next = alive[(idx + 1) % alive.length];
        game._xymyFujiQueue = game._xymyFujiQueue || [];
        // 仅剩2人时 prev === next，按规则不合并去重，依次获得2次并触发重复获得让子月摸2
        game._xymyFujiQueue.push(prev, next);
      }
      await player.changeSkills([], ["xymy_fujizhiying"]);
    },
  },
  _xymy_fuji_deliver: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseEnd" },
    forced: true,
    silent: true,
    filter() {
      return Array.isArray(game._xymyFujiQueue) && game._xymyFujiQueue.length > 0;
    },
    async content() {
      const queue = game._xymyFujiQueue.splice(0, game._xymyFujiQueue.length);
      for (const t of queue) {
        if (!t || !t.isIn()) continue;
        if (t.hasSkill("xymy_fujizhiying", null, false, false)) {
          game.log(t, "重复获得了【伏击之影】！");
          const ziyues = game.filterPlayer((p) => p.name === "xymy_c029" || p.name2 === "xymy_c029" || p.hasSkill("xymy_shoulieshike"));
          for (const z of ziyues) {
            if (z.isIn()) await z.draw(2);
          }
        } else {
          await t.changeSkills(["xymy_fujizhiying"], []);
          game.log(t, "获得了【伏击之影】！");
        }
      }
    },
  },

  /* ========================================================================
   * 4. 弑君者（xymy_c030）：不尽苦厄 + 硝焰遮目
   * ======================================================================== */
  xymy_bujinkue: {
    locked: true,
    group: ["xymy_bujinkue_deal", "xymy_bujinkue_take_empty", "xymy_bujinkue_take_equip"],
  },
  xymy_bujinkue_deal: {
    trigger: { source: "damageBegin2" },
    forced: true,
    filter(event, player) {
      return player.getVCards("e").length === 0;
    },
    async content(event, trigger) {
      trigger.num = 2;
    },
  },
  xymy_bujinkue_take_empty: {
    trigger: { player: "damageBegin2" },
    forced: true,
    filter(event, player) {
      return player.getVCards("e").length === 0;
    },
    async content(event, trigger) {
      trigger.num = 2;
    },
  },
  xymy_bujinkue_take_equip: {
    trigger: { player: "damageBefore" },
    forced: true,
    filter(event, player) {
      return player.getVCards("e").length > 0;
    },
    async content(event, trigger, player) {
      const es = player.getCards("e");
      if (es.length) await player.discard(es);
      trigger.cancel();
      game.log(player, "发动【不尽苦厄】，弃置装备区所有牌防止了此伤害！");
    },
  },

  xymy_xiaoyanzhemu: {
    enable: "phaseUse",
    filter(event, player) {
      return player.countCards("h") > 0 && getEmptyEquipSlots(player).length > 0;
    },
    filterCard: true,
    position: "h",
    selectCard: 1,
    discard: false,
    lose: false,
    prompt: "硝焰遮目：将一张手牌明置入装备区空置栏，然后可视为使用一张无次数限制的【杀】",
    check(card) {
      return 7 - get.value(card);
    },
    async content(event, trigger, player) {
      const card = event.cards[0];
      const slots = getEmptyEquipSlots(player);
      if (!card || !slots.length) return;
      let chosenSlot = slots[0];
      if (slots.length > 1) {
        const labels = slots.map((s) => EQUIP_SLOT_LABELS[s] || s);
        const pick = await player.chooseControl(labels).set("prompt", "硝焰遮目：选择置入的空置装备栏").set("ai", () => {
          return slots.includes("equip1") ? EQUIP_SLOT_LABELS.equip1 : labels[0];
        }).forResult();
        if (pick && typeof pick.index === "number") chosenSlot = slots[pick.index];
      }

      if (chosenSlot === "equip1") {
        card._xymyVulcanSlot = "equip1";
        const vc = get.autoViewAs({ name: "xymy_xiaoyan_equip_weapon", suit: card.suit, number: card.number }, [card]);
        await player.equip(vc);
      } else {
        card._xymyVulcanSlot = chosenSlot;
        const vc = get.autoViewAs({ name: "xymy_xiaoyan_equip_blank", suit: card.suit, number: card.number }, [card]);
        vc._xymyVulcanSlot = chosenSlot;
        await player.equip(vc);
      }
      if (!player.isIn()) return;

      const shaV = { name: "sha", isCard: true };
      if (lib.filter.cardEnabled(shaV, player, "forceEnable") && player.hasUseTarget(shaV, false, true)) {
        const next = player.chooseUseTarget(shaV, false);
        next.set("addCount", false);
        await next;
      }
    },
    ai: {
      order: 6.5,
      result: { player: 1.5 },
    },
    group: ["xymy_xiaoyanzhemu_clean_slot"],
  },
  xymy_xiaoyanzhemu_clean_slot: {
    trigger: { player: "loseAfter", global: ["loseAsyncAfter", "gainAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      if (event.type === "equip") return false;
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.es && evtl.es.some((c) => c._xymyVulcanSlot));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      for (const c of evtl.es || []) {
        delete c._xymyVulcanSlot;
      }
    },
  },
  xymy_xiaoyan_weapon_skill: {
    equipSkill: true,
    round: 1,
    trigger: { source: "damageSource" },
    forced: true,
    filter(event) {
      return event.num > 0;
    },
    async content(event, trigger, player) {
      await player.draw(1);
    },
  },

  /* ========================================================================
   * 5. 闪击（xymy_c032）：闪光护盾 + 爆破闪盾
   * ======================================================================== */
  xymy_shanguanghudun: {
    locked: true,
    group: ["xymy_shanguanghudun_target", "xymy_shanguanghudun_suit", "xymy_shanguanghudun_dmg"],
  },
  xymy_shanguanghudun_target: {
    trigger: { target: "useCardToTargeted" },
    forced: true,
    filter(event, player) {
      return event.player !== player && isInstantCard(event.card) && player.countCards("he") > 0;
    },
    async content(event, trigger, player) {
      await player.chooseToDiscard("he", 1, true, "闪光护盾：弃置一张牌");
    },
  },
  xymy_shanguanghudun_suit: {
    trigger: { player: "useCard2" },
    forced: true,
    filter(event, player) {
      if (!event.card || !event.targets || !event.targets.length) return false;
      const suit = get.suit(event.card, player);
      if (!["spade", "heart", "club", "diamond"].includes(suit)) return false;
      const pn = game.phaseNumber || 0;
      if (!player.storage.xymy_shanguang_turn || player.storage.xymy_shanguang_turn.phase !== pn) {
        return true;
      }
      return !player.storage.xymy_shanguang_turn.suits.includes(suit);
    },
    async content(event, trigger, player) {
      const suit = get.suit(trigger.card, player);
      const pn = game.phaseNumber || 0;
      if (!player.storage.xymy_shanguang_turn || player.storage.xymy_shanguang_turn.phase !== pn) {
        player.storage.xymy_shanguang_turn = { phase: pn, suits: [] };
      }
      player.storage.xymy_shanguang_turn.suits.push(suit);

      const firstTarget = trigger.targets[0];
      if (!firstTarget || !firstTarget.isIn()) return;
      let choice = "①所有目标各弃置一张牌";
      if (isDamageClassCard(trigger.card)) {
        const res = await firstTarget.chooseControl(
          "①所有目标各弃置一张牌",
          "②令此伤害类牌伤害+1"
        ).set("prompt", `闪光护盾：为【${get.translation(trigger.card)}】选择一项`).set("ai", () => {
          return firstTarget.countCards("he") > 0 && firstTarget.hp <= 2 ? "①所有目标各弃置一张牌" : "②令此伤害类牌伤害+1";
        }).forResult();
        if (res && res.control) choice = res.control;
      }
      if (choice.startsWith("①")) {
        for (const t of trigger.targets) {
          if (t && t.isIn() && t.countCards("he") > 0) {
            await t.chooseToDiscard("he", 1, true, "闪光护盾：弃置一张牌");
          }
        }
      } else {
        trigger._xymyShanguangDmgPlus = true;
      }
    },
  },
  xymy_shanguanghudun_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.getParent("useCard")?._xymyShanguangDmgPlus);
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },

  _xymy_track_turn_discarded: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter" },
    forced: true,
    silent: true,
    filter(event) {
      const pname = event.getParent()?.name || "";
      return event.type === "discard" || pname === "discard" || pname === "chooseToDiscard" || pname === "discardPlayerCard" || pname === "recast";
    },
    async content(event, trigger) {
      const pool = getTurnDiscardedPool(game.phaseNumber || 0);
      for (const c of trigger.cards || []) {
        if (get.itemtype(c) === "card") pool.add(c);
      }
    },
  },
  xymy_baoposhandun: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      const pool = getTurnDiscardedPool(game.phaseNumber || 0).filter((c) => get.position(c) === "d" && get.type(c) !== "delay");
      return pool.length > 0;
    },
    async cost(event, trigger, player) {
      const pool = getTurnDiscardedPool(game.phaseNumber || 0).filter((c) => get.position(c) === "d" && get.type(c) !== "delay");
      const res = await player.chooseCardButton(
        pool,
        [1, Math.min(8, pool.length)],
        `爆破闪盾：选择至多 ${Math.min(8, pool.length)} 张牌依次无视距离次数使用（不能用的每张摸1张）`
      ).set("ai", (btn) => get.value(btn.link, player) + 2).forResult();
      event.result = {
        bool: Boolean(res && res.bool && res.links && res.links.length),
        cost_data: res?.links ? res.links.slice() : [],
      };
    },
    async content(event, trigger, player) {
      const chosen = event.cost_data || [];
      const startSet = player.storage.xymy_baopo_start_cards || new Set();
      let unusable = 0;
      let ownUsed = 0;
      for (const c of chosen) {
        if (!player.isIn()) break;
        if (get.position(c) !== "d") {
          unusable++;
          continue;
        }
        const info = get.info(c);
        const canUse = Boolean(info && info.enable !== false && lib.filter.cardEnabled(c, player, "forceEnable") && player.hasUseTarget(c, false, false));
        if (!canUse) {
          unusable++;
          continue;
        }
        const next = player.chooseUseTarget(c, [c], false, "nodistance");
        next.set("addCount", false);
        const r = await next.forResult();
        if (r && r.bool) {
          if (startSet.has(c)) ownUsed++;
        } else {
          unusable++;
        }
      }
      if (unusable > 0 && player.isIn()) {
        await player.draw(unusable);
      }
      if (ownUsed >= 2 && player.isIn()) {
        await player.changeHujia(1);
      }
    },
    group: ["xymy_baoposhandun_snapshot"],
  },
  xymy_baoposhandun_snapshot: {
    trigger: { global: "phaseBegin" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_baopo_start_cards = new Set(player.getCards("he"));
    },
  },

  /* ========================================================================
   * 6. 双月（xymy_c033）：全知者的战术 + 幻影诡雷
   * ======================================================================== */
  xymy_quanzhizhe: {
    locked: true,
    mod: {
      maxHandcard(player, num) {
        return num + 2;
      },
      attackRange(player, num) {
        return num + 2;
      },
    },
    group: ["xymy_quanzhizhe_dmg"],
  },
  xymy_quanzhizhe_dmg: {
    trigger: { player: "damageBegin" },
    forced: true,
    filter() {
      return game.hasPlayer((p) => (p.storage.xymy_yue || 0) > 0);
    },
    async content(event, trigger, player) {
      for (const cur of game.filterPlayer()) {
        if ((cur.storage.xymy_yue || 0) > 0) {
          delete cur.storage.xymy_yue;
          cur.removeSkill("xymy_yue_mark");
          const yueCards = cur.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_yue_revealed"));
          for (const c of yueCards) {
            if (c.removeGaintag) c.removeGaintag("xymy_yue_revealed");
          }
          if (yueCards.length) lib.xymyConcealHand(cur, yueCards);
        }
      }
      game.log(player, "受到伤害，移去了场上所有“月”标记！");
    },
  },
  xymy_yue_mark: {
    charlotte: true,
    superCharlotte: true,
    mark: true,
    marktext: "月",
    intro: {
      content(storage, player) {
        return `拥有 ${player.storage.xymy_yue || 0} 枚“月”：须始终明置等量手牌，且与其他角色双向计算距离始终为1。`;
      },
    },
    mod: {
      globalFrom() {
        return -999;
      },
      globalTo() {
        return -999;
      },
    },
    group: ["xymy_yue_mark_gain", "xymy_yue_mark_lose"],
  },
  xymy_yue_mark_gain: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "gainAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      await syncYueReveal(player);
    },
  },
  xymy_yue_mark_lose: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter", global: ["loseAsyncAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.hs && evtl.hs.length > 0);
    },
    async content(event, trigger, player) {
      await syncYueReveal(player);
    },
  },

  xymy_huanyingguilei: {
    zhuanhuanji: true,
    mark: true,
    marktext: "☯",
    intro: {
      content(storage) {
        return storage
          ? "当前为②（阴）：连招（即时牌+伤害类牌）→ 摸2张后可令本回合所有技能失效，选获1护甲或本回合黑手牌视为无次数限制雷【杀】。"
          : "当前为①（阳）：连招（即时牌+黑色牌）→ 摸2张后可摸1张并令一名角色获1枚“月”。";
      },
    },
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card);
    },
    async content(event, trigger, player) {
      const wasInstant = Boolean(player.storage.xymy_guilei_prev_instant);
      const curInstant = isInstantCard(trigger.card);
      const isTwo = Boolean(player.storage.xymy_huanyingguilei);
      const matched = wasInstant && (!isTwo
        ? get.color(trigger.card, player) === "black"
        : isDamageClassCard(trigger.card));
      player.storage.xymy_guilei_prev_instant = curInstant;
      if (!matched) return;

      player.logSkill("xymy_huanyingguilei");
      await player.draw(2);
      if (!player.isIn()) return;

      if (!isTwo) {
        const res = await player.chooseTarget("幻影诡雷①：是否摸一张牌并令一名角色获得1枚“月”？").set("ai", (t) => {
          return get.attitude(player, t) < 0 ? 6 : -2;
        }).forResult();
        if (res && res.bool && res.targets && res.targets.length) {
          const t = res.targets[0];
          await player.draw(1);
          if (t.isIn()) {
            t.storage.xymy_yue = (t.storage.xymy_yue || 0) + 1;
            t.addSkill("xymy_yue_mark");
            t.markSkill("xymy_yue_mark");
            await syncYueReveal(t);
          }
          player.changeZhuanhuanji("xymy_huanyingguilei");
        }
      } else {
        const res = await player.chooseControl(
          "获得1点护甲",
          "本回合黑色手牌视为无次数限制雷【杀】",
          "cancel2"
        ).set("prompt", "幻影诡雷②：是否令本回合所有技能失效，并选择一项？").set("ai", () => {
          const blacks = player.countCards("h", { color: "black" });
          return blacks >= 2 ? "本回合黑色手牌视为无次数限制雷【杀】" : "获得1点护甲";
        }).forResult();
        if (res && res.control && res.control !== "cancel2") {
          player.addTempSkill("xymy_guilei_sealed", { global: "phaseAfter" });
          if (res.control === "获得1点护甲") {
            await player.changeHujia(1);
          } else {
            player.addTempSkill("xymy_guilei_thunder_sha", { global: "phaseAfter" });
          }
          player.changeZhuanhuanji("xymy_huanyingguilei");
        }
      }
    },
  },
  xymy_guilei_sealed: {
    charlotte: true,
    superCharlotte: true,
    mark: true,
    marktext: "失效",
    intro: { content: "因【幻影诡雷】②，本回合原有技能失效。" },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill) {
      if (skill === "xymy_guilei_sealed" || skill === "xymy_guilei_thunder_sha") return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte || info.equipSkill) return false;
      return true;
    },
  },
  xymy_guilei_thunder_sha: {
    charlotte: true,
    superCharlotte: true,
    mark: true,
    marktext: "雷杀",
    intro: { content: "本回合黑色手牌均可视为无次数限制的雷【杀】使用或打出。" },
    enable: ["chooseToUse", "chooseToRespond"],
    filterCard(card) {
      return get.color(card) === "black";
    },
    position: "h",
    viewAs: { name: "sha", nature: "thunder", storage: { xymyGuileiThunder: true } },
    viewAsFilter(player) {
      return player.countCards("h", { color: "black" }) > 0;
    },
    mod: {
      cardUsable(card) {
        if (card?.storage?.xymyGuileiThunder) return Infinity;
      },
    },
    prompt: "幻影诡雷：将一张黑色手牌视为无次数限制的雷【杀】使用或打出",
    check(card) {
      return 7 - get.value(card);
    },
    ai: {
      respondSha: true,
      skillTagFilter(player) {
        return player.countCards("h", { color: "black" }) > 0;
      },
    },
  },

  /* ========================================================================
   * 7. 艾拉（xymy_c034）：“博萨克风暴” + 震荡坚守
   * ======================================================================== */
  xymy_bosake: {
    locked: true,
    group: ["xymy_bosake_start", "xymy_bosake_phase", "xymy_bosake_trigger"],
  },
  xymy_bosake_start: {
    trigger: { global: "gameStart" },
    forced: true,
    async content(event, trigger, player) {
      await deployElaMines(player, 2);
    },
  },
  xymy_bosake_phase: {
    trigger: { player: "phaseBegin" },
    forced: true,
    async content(event, trigger, player) {
      await deployElaMines(player, 2);
    },
  },
  xymy_bosake_trigger: {
    trigger: { global: "useCard2" },
    forced: true,
    filter(event, player) {
      if (!event.player || event.player === player || !event.targets || !event.targets.length) return false;
      if (getTotalMines() <= 0) return false;
      return event.targets.some((t) => {
        const paths = lib.xymyGetShortestPaths(event.player, t);
        return paths.some((mid) => [event.player, ...mid, t].some((p) => (p.storage.xymy_mine || 0) > 0));
      });
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      for (const t of (trigger.targets || []).slice()) {
        if (!actor.isIn() || !player.isIn() || !t || !t.isIn()) continue;
        const paths = lib.xymyGetShortestPaths(actor, t);
        const anyMine = paths.some((mid) => [actor, ...mid, t].some((p) => (p.storage.xymy_mine || 0) > 0));
        if (!anyMine) continue;

        const chosenPath = await lib.xymyChooseShortestPath(
          player,
          actor,
          t,
          "“博萨克风暴”",
          (list) => list.reduce((s, p) => s + (p.storage.xymy_mine || 0), 0)
        );
        const x = chosenPath.reduce((s, p) => s + (p.storage.xymy_mine || 0), 0);
        if (x <= 0) continue;

        game.log(actor, "使用", trigger.card, "路径上触发了", x, "个“雷鸣地雷”！");
        for (let step = 0; step < x; step++) {
          if (!actor.isIn() || !player.isIn()) break;
          const totalM = getTotalMines();
          const opts = [];
          if (actor.countCards("he") > 0 && totalM >= 1) opts.push("①弃置一张牌并移去场上1个雷鸣地雷");
          if (totalM >= 1) opts.push("②受到1点伤害并移去场上至多2个雷鸣地雷");
          opts.push(`③令${get.translation(player)}摸一张牌`);

          const pick = await actor.chooseControl(opts).set(
            "prompt",
            `“博萨克风暴”（第 ${step + 1}/${x} 项，可重复）：选择一项执行`
          ).set("ai", () => {
            if (opts.includes("①弃置一张牌并移去场上1个雷鸣地雷") && actor.countCards("he") >= 2) {
              return "①弃置一张牌并移去场上1个雷鸣地雷";
            }
            if (actor.hp >= 3 && totalM >= 2 && opts.includes("②受到1点伤害并移去场上至多2个雷鸣地雷")) {
              return "②受到1点伤害并移去场上至多2个雷鸣地雷";
            }
            return `③令${get.translation(player)}摸一张牌`;
          }).forResult();

          const ch = pick?.control || opts[opts.length - 1];
          if (ch.startsWith("①")) {
            await actor.chooseToDiscard("he", 1, true, "“博萨克风暴”：弃置一张牌");
            await removeMinesByActor(actor, 1);
          } else if (ch.startsWith("②")) {
            await actor.damage(1, player);
            await removeMinesByActor(actor, 2);
          } else {
            await player.draw(1);
          }
        }
      }
    },
  },
  xymy_mine_mark: {
    charlotte: true,
    superCharlotte: true,
    mark: true,
    marktext: "雷",
    intro: {
      content(storage, player) {
        return `当前部署有 ${player.storage.xymy_mine || 0} 个“雷鸣地雷”。`;
      },
    },
  },

  xymy_zhendangjianshou: {
    trigger: { player: "useCardToPlayered" },
    filter(event, player) {
      if (!event.card || !isInstantCard(event.card)) return false;
      const t = event.target;
      if (!t || !t.isIn()) return false;
      const hasArmor = t.getVCards("e").some((v) => get.subtypes(v).includes("equip2"));
      if (!hasArmor) return false;
      const pn = game.phaseNumber || 0;
      if (!player.storage.xymy_zhendang_turn || player.storage.xymy_zhendang_turn.phase !== pn) return true;
      return !player.storage.xymy_zhendang_turn.targets.includes(t);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(
        `震荡坚守：是否对有防具的${get.translation(trigger.target)}发动？`
      ).set("ai", () => get.attitude(player, trigger.target) < 0).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const t = trigger.target;
      const pn = game.phaseNumber || 0;
      if (!player.storage.xymy_zhendang_turn || player.storage.xymy_zhendang_turn.phase !== pn) {
        player.storage.xymy_zhendang_turn = { phase: pn, targets: [] };
      }
      player.storage.xymy_zhendang_turn.targets.push(t);

      const res = await t.chooseControl(
        "①此牌无视防具且不能因此牌使用技能",
        "②令艾拉部署1个雷鸣地雷",
        "不选择（受到1点伤害）"
      ).set("prompt", `震荡坚守：${get.translation(player)}对你使用了【${get.translation(trigger.card)}】，选择一项`).set("ai", () => {
        return t.hp <= 2 ? "②令艾拉部署1个雷鸣地雷" : "①此牌无视防具且不能因此牌使用技能";
      }).forResult();

      const ch = res?.control || "不选择（受到1点伤害）";
      if (ch.startsWith("①")) {
        t.addTempSkill("xymy_zhendang_unequip", { global: "useCardAfter" });
      } else if (ch.startsWith("②")) {
        await deployElaMines(player, 1);
      } else {
        await t.damage(1, player);
      }
    },
  },
  xymy_zhendang_unequip: {
    charlotte: true,
    superCharlotte: true,
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill) {
      if (skill === "xymy_zhendang_unequip" || skill === "xymy_jingyinjia_skill" || skill === "xymy_jingyinjia_draw") {
        return false;
      }
      return isActiveTriggerOrEnableSkill(skill);
    },
    ai: { unequip2: true },
  },

  /* ========================================================================
   * 8. 泰拉大陆调查团（xymy_c035）：老大你猫车了喵 + 老大回复蜜虫喵
   * ======================================================================== */
  xymy_maoche: {
    usable: 1,
    trigger: { global: "damageBegin" },
    filter(event) {
      return Boolean(event.source && event.source.isIn() && event.source.countCards("he") > 0 && event.player.isIn());
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(
        `老大你猫车了喵（回合技）：是否令伤害来源${get.translation(trigger.source)}展示并交给${get.translation(trigger.player)}一张牌？`
      ).set("ai", () => {
        return get.attitude(player, trigger.player) >= 0 || get.attitude(player, trigger.source) < 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const src = trigger.source;
      const victim = trigger.player;
      const pick = await src.chooseCard("he", 1, true, `老大你猫车了喵：展示并交给${get.translation(victim)}一张牌`).set("ai", (c) => 7 - get.value(c, src)).forResult();
      const cs = extractCards(pick);
      if (!cs.length) return;
      const card = cs[0];
      await src.showCards([card], `${get.translation(src)}展示牌`);
      if (src !== victim && victim.isIn()) {
        await src.give([card], victim);
      }
      trigger._xymyMaocheInfo = { owner: player, card, victim };
    },
    group: ["xymy_maoche_after"],
  },
  xymy_maoche_after: {
    trigger: { global: "damageAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event._xymyMaocheInfo && event._xymyMaocheInfo.owner === player);
    },
    async content(event, trigger, player) {
      const { card, victim } = trigger._xymyMaocheInfo;
      const vcard = { name: card.name, nature: get.nature(card) || undefined, isCard: true };
      const info = get.info(vcard);
      const canUse = Boolean(
        info && info.enable !== false
        && lib.filter.cardEnabled(vcard, player, "forceEnable")
        && lib.filter.cardUsable(vcard, player)
        && player.hasUseTarget(vcard, true, true)
      );
      const opts = [];
      if (canUse) opts.push(`视为使用【${get.translation(vcard)}】`);
      opts.push("令自己获得1点护甲");
      if (victim && victim.isIn() && victim !== player) opts.push(`令${get.translation(victim)}获得1点护甲`);
      opts.push("cancel2");

      const res = await player.chooseControl(opts).set("prompt", "老大你猫车了喵（结算后）：选择一项").set("ai", () => {
        if (canUse && get.value(vcard, player) >= 6) return `视为使用【${get.translation(vcard)}】`;
        if (victim && victim.isIn() && victim !== player && get.attitude(player, victim) > 0 && victim.hp <= 2) {
          return `令${get.translation(victim)}获得1点护甲`;
        }
        return "令自己获得1点护甲";
      }).forResult();

      if (!res || !res.control || res.control === "cancel2") return;
      if (res.control.startsWith("视为使用")) {
        await player.chooseUseTarget(vcard, false);
      } else if (res.control === "令自己获得1点护甲") {
        await player.changeHujia(1);
      } else if (victim && victim.isIn()) {
        await victim.changeHujia(1);
      }
    },
  },

  xymy_michong: {
    trigger: { global: "useCardAfter" },
    filter(event) {
      return isVirtualDamageCard(event);
    },
    async cost(event, trigger, player) {
      const opts = [];
      if (game.hasPlayer((p) => p !== player)) opts.push("①令一名其他角色回复1点体力并各摸1张牌");
      opts.push("②你摸一张牌并获得1点护甲", "cancel2");
      const res = await player.chooseControl(opts).set("prompt", "老大回复蜜虫喵：虚拟伤害牌结算后，选择一项").set("ai", () => {
        const hurtAlly = game.findPlayer((p) => p !== player && get.attitude(player, p) > 0 && p.isDamaged());
        if (hurtAlly && opts.includes("①令一名其他角色回复1点体力并各摸1张牌")) {
          return "①令一名其他角色回复1点体力并各摸1张牌";
        }
        return "②你摸一张牌并获得1点护甲";
      }).forResult();
      event.result = { bool: Boolean(res && res.control && res.control !== "cancel2"), cost_data: res?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data && event.cost_data.startsWith("①")) {
        const pick = await player.chooseTarget(
          "老大回复蜜虫喵：选择一名其他角色令其回复1点体力并各摸一张牌",
          true,
          (c, p, t) => t !== player
        ).set("ai", (t) => get.attitude(player, t) * (t.isDamaged() ? 3 : 1)).forResult();
        if (pick && pick.bool && pick.targets && pick.targets.length) {
          const t = pick.targets[0];
          await t.recover(1);
          if (t.isIn()) await t.draw(1);
          if (player.isIn()) await player.draw(1);
        }
      } else {
        await player.draw(1);
        if (player.isIn()) await player.changeHujia(1);
      }
    },
  },

  /* ========================================================================
   * 9. 火龙S黑角（xymy_c036）：居合·气刃斩 + 气刃兜割
   * ======================================================================== */
  xymy_juheqirenzhan: {
    locked: true,
    group: [
      "xymy_juhe_deal",
      "xymy_juhe_take",
      "xymy_juhe_sha_blackonly",
      "xymy_juhe_juedou_blackonly",
    ],
  },
  xymy_juhe_deal: {
    trigger: { source: "damageBefore" },
    forced: true,
    filter(event, player) {
      if (event.getParent("useCard")?.card?.storage?.xymyJuheBlackOnly) return false;
      const pn = game.phaseNumber || 0;
      return player.storage.xymy_juhe_deal_phase !== pn;
    },
    async content(event, trigger, player) {
      player.storage.xymy_juhe_deal_phase = game.phaseNumber || 0;
      const victim = trigger.player;
      trigger.cancel();
      game.log(player, "触发【居合·气刃斩】（首次造成伤害），防止此伤害并转为火【杀】与【决斗】！");
      if (player.isIn() && victim && victim.isIn() && victim !== player) {
        await player.useCard({ name: "sha", nature: "fire", isCard: true, storage: { xymyJuheBlackOnly: true } }, [victim], false);
        if (player.isIn() && victim.isIn()) {
          const next = player.useCard({ name: "juedou", isCard: true, storage: { xymyJuheBlackOnly: true } }, [victim], false);
          next.set("nowuxie", true);
          await next;
        }
      }
    },
  },
  xymy_juhe_take: {
    trigger: { player: "damageBefore" },
    forced: true,
    filter(event, player) {
      if (event.getParent("useCard")?.card?.storage?.xymyJuheBlackOnly) return false;
      const pn = game.phaseNumber || 0;
      return player.storage.xymy_juhe_take_phase !== pn;
    },
    async content(event, trigger, player) {
      player.storage.xymy_juhe_take_phase = game.phaseNumber || 0;
      const src = trigger.source;
      trigger.cancel();
      if (!src || !src.isIn()) {
        game.log(player, "触发【居合·气刃斩】，防止了无来源伤害！");
        return;
      }
      game.log(player, "触发【居合·气刃斩】（首次受到伤害），防止此伤害，伤害来源依次视为使用火【杀】与【决斗】！");
      if (src !== player) {
        await src.useCard({ name: "sha", nature: "fire", isCard: true, storage: { xymyJuheBlackOnly: true } }, [player], false);
        if (src.isIn() && player.isIn()) {
          const next = src.useCard({ name: "juedou", isCard: true, storage: { xymyJuheBlackOnly: true } }, [player], false);
          next.set("nowuxie", true);
          await next;
        }
      }
    },
  },
  xymy_juhe_sha_blackonly: {
    trigger: { global: "shaBefore" },
    priority: 100,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyJuheBlackOnly);
    },
    async content(event, trigger) {
      trigger.cancel();
      const target = trigger.target;
      const src = trigger.player;
      if (!target || !target.isIn()) return;
      let dodged = false;
      if (target.countCards("he", { color: "black" }) > 0) {
        const res = await target.chooseToDiscard(
          "he",
          1,
          { color: "black" },
          "居合·气刃斩（火【杀】）：请弃置一张黑色牌抵消，否则受到火焰伤害"
        ).set("ai", (c) => 8 - get.value(c, target)).forResult();
        if (res && res.bool) dodged = true;
      }
      if (!dodged && target.isIn()) {
        await target.damage(trigger.baseDamage || 1, "fire", src);
      }
    },
  },
  xymy_juhe_juedou_blackonly: {
    trigger: { global: "juedouBefore" },
    priority: 100,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyJuheBlackOnly);
    },
    async content(event, trigger) {
      trigger.cancel();
      const target = trigger.target;
      const src = trigger.player;
      if (!target || !target.isIn() || !src || !src.isIn()) return;
      let turn = 0;
      let safety = 0;
      while (target.isIn() && src.isIn() && safety < 40) {
        safety++;
        const cur = turn % 2 === 0 ? target : src;
        const opp = turn % 2 === 0 ? src : target;
        let ok = false;
        if (cur.countCards("he", { color: "black" }) > 0) {
          const res = await cur.chooseToDiscard(
            "he",
            1,
            { color: "black" },
            "居合·气刃斩（【决斗】）：请弃置一张黑色牌响应，否则受到1点伤害"
          ).set("ai", (c) => 8 - get.value(c, cur)).forResult();
          if (res && res.bool) ok = true;
        }
        if (!ok) {
          await cur.damage(trigger.baseDamage || 1, opp);
          break;
        }
        turn++;
      }
    },
  },

  xymy_qirendouge: {
    trigger: { global: "useCard" },
    filter(event, player) {
      return isVirtualDamageCard(event) && player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseToDiscard(
        "h",
        1,
        `气刃兜割：是否弃置一张手牌并补至体力上限，令虚拟【${get.translation(trigger.card)}】无视距离与护甲，并结算后获至多3张弃置黑色牌？`
      ).set("ai", (c) => 7 - get.value(c, player)).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const need = player.maxHp - player.countCards("h");
      if (need > 0) await player.draw(need);
      trigger._xymyQirenActive = true;
      trigger._xymyQirenOwner = player;
      trigger._xymyQirenBlackPool = trigger._xymyQirenBlackPool || [];
    },
    group: ["xymy_qirendouge_nohujia", "xymy_qirendouge_track", "xymy_qirendouge_after"],
  },
  xymy_qirendouge_nohujia: {
    trigger: { global: "damageBegin4" },
    forced: true,
    silent: true,
    filter(event, player) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc._xymyQirenOwner === player && uc._xymyQirenActive);
    },
    async content(event, trigger) {
      trigger.nohujia = true;
    },
  },
  xymy_qirendouge_track: {
    trigger: { global: "loseAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc._xymyQirenOwner === player && uc._xymyQirenActive && event.cards && event.cards.length);
    },
    async content(event, trigger) {
      const uc = trigger.getParent("useCard");
      if (!uc || !uc._xymyQirenBlackPool) return;
      for (const c of trigger.cards || []) {
        if (get.itemtype(c) === "card" && get.color(c) === "black") {
          uc._xymyQirenBlackPool.add(c);
        }
      }
    },
  },
  xymy_qirendouge_after: {
    trigger: { global: "useCardAfter" },
    forced: true,
    filter(event, player) {
      if (event._xymyQirenOwner !== player) return false;
      const pool = (event._xymyQirenBlackPool || []).filter((c) => get.position(c) === "d" && get.color(c) === "black");
      return pool.length > 0;
    },
    async content(event, trigger, player) {
      const pool = (trigger._xymyQirenBlackPool || []).filter((c) => get.position(c) === "d" && get.color(c) === "black");
      if (!pool.length) return;
      const pick = await player.chooseCardButton(
        pool,
        [1, Math.min(3, pool.length)],
        `气刃兜割：可获得至多 ${Math.min(3, pool.length)} 张结算中进入弃牌堆的黑色牌`
      ).set("ai", (b) => get.value(b.link, player)).forResult();
      if (pick && pick.bool && pick.links && pick.links.length) {
        await player.gain(pick.links, "gain2");
      }
    },
  },

  /* ========================================================================
   * 10. 麒麟R夜刀（xymy_c037）：鬼人化 + 空中回旋乱舞
   * ======================================================================== */
  xymy_guirenhua: {
    group: ["xymy_guirenhua_deal", "xymy_guirenhua_take", "xymy_guirenhua_after"],
  },
  xymy_guirenhua_deal: {
    trigger: { source: "damageBegin1" },
    direct: true,
    filter(event, player) {
      return player.storage.xymy_guirenhua_used_phase !== (game.phaseNumber || 0);
    },
    async content(event, trigger, player) {
      await runYatoGuirenhua(player, trigger);
    },
  },
  xymy_guirenhua_take: {
    trigger: { player: "damageBegin1" },
    direct: true,
    filter(event, player) {
      return player.storage.xymy_guirenhua_used_phase !== (game.phaseNumber || 0);
    },
    async content(event, trigger, player) {
      await runYatoGuirenhua(player, trigger);
    },
  },
  xymy_guirenhua_after: {
    trigger: { global: "damageAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return event._xymyGuirenhuaFollowup === player;
    },
    async content(event, trigger, player) {
      await fireYatoThunderSha(player);
    },
  },

  xymy_kongzhongluanwu: {
    trigger: { global: "useCardAfter" },
    filter(event) {
      return isVirtualDamageCard(event) && event.targets && event.targets.length > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(
        `空中回旋乱舞：虚拟【${get.translation(trigger.card)}】结算后，是否令路径上的角色依次判定（红色受1点无来源雷电伤害）？`
      ).set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      for (const t of trigger.targets || []) {
        if (!player.isIn() || !t || !t.isIn()) continue;
        const path = await lib.xymyChooseShortestPath(
          player,
          trigger.player,
          t,
          "空中回旋乱舞",
          (list) => list.reduce((s, p) => s + (get.attitude(player, p) < 0 ? 2 : -2), 0)
        );
        for (const cur of path) {
          if (!cur || !cur.isIn()) continue;
          const j = await cur.judge((c) => (get.color(c) === "red" ? -4 : 1)).forResult();
          if (j && j.color === "red" && cur.isIn()) {
            await cur.damage(1, "thunder", "nosource");
          }
        }
      }
    },
  },

  /* ========================================================================
   * 11. 战车（xymy_c038）：重火力倾泻 + 爆燃时刻
   * ======================================================================== */
  xymy_zhonghuoli: {
    trigger: { player: "phaseUseBegin" },
    filter(event, player) {
      return player.getCards("h", isHeavyFireCard).length > 0 && game.hasPlayer((p) => p !== player);
    },
    async cost(event, trigger, player) {
      const n = player.getCards("h", isHeavyFireCard).length;
      const res = await player.chooseBool(
        `重火力倾泻：是否熔铸手牌中所有【杀】/武器/进攻马（共 ${n} 张），并视为使用指定目标与结算次数的【南蛮入侵】？`
      ).set("ai", () => n >= 1).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const toMelt = player.getCards("h", isHeavyFireCard);
      const n = toMelt.length;
      if (n <= 0) return;
      await player.discard(toMelt);
      if (player.isIn()) await player.draw(1);
      if (!player.isIn()) return;

      const others = game.filterPlayer((p) => p !== player);
      if (!others.length) return;

      let x = 1;
      if (n >= 2) {
        const y1 = Math.min(n, others.length);
        const y2 = Math.min(n - 1, others.length);
        const pickX = await player.chooseControl(
          `结算1次 · 指定${y1}名目标`,
          `结算2次 · 指定${y2}名目标`
        ).set("prompt", `重火力倾泻（熔铸 ${n} 张）：分配结算次数X与目标数Y`).set("ai", () => {
          return y2 >= 1 ? `结算2次 · 指定${y2}名目标` : `结算1次 · 指定${y1}名目标`;
        }).forResult();
        if (pickX && pickX.control && pickX.control.startsWith("结算2")) x = 2;
      }

      const y = Math.max(1, Math.min(n + 1 - x, others.length));
      const pickT = await player.chooseTarget(
        y,
        true,
        `重火力倾泻：选择 ${y} 名其他角色作为【南蛮入侵】（结算 ${x} 次）的目标`,
        (c, p, t) => t !== player
      ).set("ai", (t) => -get.attitude(player, t)).forResult();
      const targets = (pickT && pickT.bool && pickT.targets && pickT.targets.length) ? pickT.targets : others.slice(0, y);

      const next = player.useCard({ name: "nanman", isCard: true }, targets, false);
      next.effectCount = x;
      await next;
    },
  },

  _xymy_track_sha_discard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.cards && event.cards.some((c) => c.name === "sha"));
    },
    async content(event, trigger) {
      for (const c of trigger.cards || []) {
        if (c.name === "sha" && (get.position(c) === "d" || trigger.to === ui.discardPile)) {
          game._xymyTurnShaDiscarded = game.phaseNumber || 0;
          break;
        }
      }
    },
  },
  _xymy_track_sha_cardsdiscard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.cards && event.cards.some((c) => c.name === "sha" && get.position(c) === "d"));
    },
    async content() {
      game._xymyTurnShaDiscarded = game.phaseNumber || 0;
    },
  },
  xymy_baoranshike: {
    trigger: { global: "phaseEnd" },
    filter() {
      return game._xymyTurnShaDiscarded === (game.phaseNumber || 0);
    },
    async cost(event, trigger, player) {
      const opts = [];
      if (game.hasPlayer((p) => p !== player)) opts.push("①令你与一名其他角色进入连环状态");
      opts.push("②受1点火焰伤害并获弃牌堆至多2张【杀】与所有武器牌", "cancel2");
      const res = await player.chooseControl(opts).set("prompt", "爆燃时刻：本回合有【杀】进入弃牌堆，选择一项").set("ai", () => {
        const allD = Array.from(ui.discardPile.childNodes).filter((c) => get.itemtype(c) === "card");
        const bonus = allD.filter((c) => c.name === "sha" || get.subtype(c) === "equip1").length;
        if (player.hp >= 3 && bonus >= 2) return "②受1点火焰伤害并获弃牌堆至多2张【杀】与所有武器牌";
        return opts.includes("①令你与一名其他角色进入连环状态") ? "①令你与一名其他角色进入连环状态" : "cancel2";
      }).forResult();
      event.result = { bool: Boolean(res && res.control && res.control !== "cancel2"), cost_data: res?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data && event.cost_data.startsWith("①")) {
        const pick = await player.chooseTarget(
          "爆燃时刻：选择一名其他角色与你共同进入连环状态",
          true,
          (c, p, t) => t !== player
        ).set("ai", (t) => (get.attitude(player, t) < 0 && !t.isLinked() ? 6 : 1)).forResult();
        if (!player.isLinked()) await player.link(true);
        if (pick && pick.bool && pick.targets && pick.targets.length) {
          const t = pick.targets[0];
          if (t.isIn() && !t.isLinked()) await t.link(true);
        }
      } else {
        await player.damage(1, "fire", "nosource");
        if (!player.isIn()) return;
        const allD = Array.from(ui.discardPile.childNodes).filter((c) => get.itemtype(c) === "card");
        const shas = allD.filter((c) => c.name === "sha");
        const wpns = allD.filter((c) => get.subtype(c) === "equip1");
        let pickedShas = shas.slice();
        if (shas.length > 2) {
          const r = await player.chooseCardButton(shas, [1, 2], "爆燃时刻：选择获得弃牌堆中至多两张【杀】").set("ai", (b) => get.value(b.link, player)).forResult();
          pickedShas = (r && r.bool && r.links) ? r.links.slice() : shas.slice(0, 2);
        }
        const toGain = [...pickedShas, ...wpns];
        if (toGain.length) await player.gain(toGain, "gain2");
      }
    },
  },

  /* ========================================================================
   * 12. 灰烬（xymy_c039）：致盲弹 + 突击战术
   * ======================================================================== */
  xymy_zhimangdan: {
    trigger: { player: "phaseUseBegin" },
    filter(event, player) {
      return game.hasPlayer((p) => p.hujia > 0) && game.hasPlayer((p) => p !== player && p.countCards("h") > 0);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(
        "致盲弹：是否移去场上1点护甲（优先自己），令一名其他角色调整手牌明暗并封锁其明置/暗置牌？"
      ).set("ai", () => player.hujia >= 1 || game.hasPlayer((p) => p !== player && p.hujia > 0)).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      // 移去场上1点护甲（优先自己）
      if (player.hujia > 0) {
        await player.changeHujia(-1).set("type", "lose");
      } else {
        const pickH = await player.chooseTarget(
          "致盲弹：选择一名有护甲的角色移去其1点护甲",
          true,
          (c, p, t) => t.hujia > 0
        ).set("ai", (t) => -get.attitude(player, t)).forResult();
        if (pickH && pickH.bool && pickH.targets && pickH.targets.length) {
          await pickH.targets[0].changeHujia(-1).set("type", "lose");
        }
      }
      if (!player.isIn()) return;

      const pickT = await player.chooseTarget(
        "致盲弹：选择一名有手牌的其他角色",
        true,
        (c, p, t) => t !== player && t.countCards("h") > 0
      ).set("ai", (t) => (get.attitude(player, t) < 0 ? 5 + t.countCards("h") : -5)).forResult();
      if (!pickT || !pickT.bool || !pickT.targets || !pickT.targets.length) return;
      const target = pickT.targets[0];

      // 目标可切换任意张手牌的明暗状态（允许选0张不变）
      const adj = await target.chooseCard(
        "h",
        [0, target.countCards("h")],
        "致盲弹：可选择任意张手牌切换明置/暗置状态（可不选直接取消/确定）"
      ).set("ai", (c) => {
        const isRev = c.hasGaintag && c.hasGaintag("xymy_mingzhi");
        const revCnt = target.getCards("h", (x) => x.hasGaintag && x.hasGaintag("xymy_mingzhi")).length;
        const half = Math.floor(target.countCards("h") / 2);
        return (!isRev && revCnt + ui.selected.cards.length < half) ? 5 : 0;
      }).forResult();
      if (adj && adj.bool && adj.cards && adj.cards.length) {
        for (const c of adj.cards) {
          if (c.hasGaintag && c.hasGaintag("xymy_mingzhi")) {
            lib.xymyConcealHand(target, [c]);
          } else {
            lib.xymyRevealHand(target, [c]);
          }
        }
      }

      const revCount = target.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")).length;
      const darkCount = target.countCards("h") - revCount;
      const banPick = await player.chooseControl(
        "不能使用或打出明置牌",
        "不能使用或打出暗置牌"
      ).set("prompt", `致盲弹：选择封锁${get.translation(target)}本回合的哪类手牌（明置 ${revCount} / 暗置 ${darkCount}）`).set("ai", () => {
        return revCount >= darkCount ? "不能使用或打出明置牌" : "不能使用或打出暗置牌";
      }).forResult();

      target.storage.xymy_zhimang_mode = banPick?.control === "不能使用或打出明置牌" ? "revealed" : "concealed";
      target.addTempSkill("xymy_zhimang_ban", { global: "phaseAfter" });
      target.markSkill("xymy_zhimang_ban");
    },
  },
  xymy_zhimang_ban: {
    mark: true,
    marktext: "致盲",
    intro: {
      content(storage, player) {
        return player.storage.xymy_zhimang_mode === "revealed"
          ? "本回合内不能使用或打出明置手牌。"
          : "本回合内不能使用或打出暗置手牌。";
      },
    },
    mod: {
      cardEnabled(card, player) {
        const mode = player.storage.xymy_zhimang_mode;
        if (!mode) return;
        const cs = Array.isArray(card.cards) && card.cards.length ? card.cards : (get.itemtype(card) === "card" ? [card] : []);
        for (const c of cs) {
          if (get.position(c) !== "h") continue;
          const isRev = Boolean(c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
          if ((mode === "revealed" && isRev) || (mode === "concealed" && !isRev)) return false;
        }
      },
      cardRespondable(card, player) {
        const mode = player.storage.xymy_zhimang_mode;
        if (!mode) return;
        const cs = Array.isArray(card.cards) && card.cards.length ? card.cards : (get.itemtype(card) === "card" ? [card] : []);
        for (const c of cs) {
          if (get.position(c) !== "h") continue;
          const isRev = Boolean(c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
          if ((mode === "revealed" && isRev) || (mode === "concealed" && !isRev)) return false;
        }
      },
    },
    onremove(player) {
      delete player.storage.xymy_zhimang_mode;
    },
  },

  xymy_tujizhanshu: {
    trigger: { player: "useCard2" },
    filter(event, player) {
      if (!event.card || !isInstantCard(event.card) || !event.targets || !event.targets.length) return false;
      const key = event.card.name; // 普/火/雷/刺杀同为 "sha"
      const pn = game.phaseNumber || 0;
      if (!player.storage.xymy_tuji_turn || player.storage.xymy_tuji_turn.phase !== pn) return true;
      return !player.storage.xymy_tuji_turn.names.includes(key);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(
        `突击战术：使用即时牌【${get.translation(trigger.card)}】指定目标，是否进行判定？`
      ).set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const key = trigger.card.name;
      const pn = game.phaseNumber || 0;
      if (!player.storage.xymy_tuji_turn || player.storage.xymy_tuji_turn.phase !== pn) {
        player.storage.xymy_tuji_turn = { phase: pn, names: [] };
      }
      player.storage.xymy_tuji_turn.names.push(key);

      const j = await player.judge().forResult();
      const suits = new Set();
      if (j && j.suit) suits.add(j.suit);

      // 若目标有明置牌，判定结果可增加其中一个花色
      const revSuits = [];
      for (const t of trigger.targets || []) {
        if (!t || !t.isIn()) continue;
        for (const c of t.getCards("h")) {
          if (c.hasGaintag && c.hasGaintag("xymy_mingzhi")) {
            const s = get.suit(c, t);
            if (s && !revSuits.includes(s)) revSuits.push(s);
          }
        }
      }
      if (revSuits.length > 0) {
        const suitLabels = revSuits.map((s) => `增加${get.translation(s)}花色`);
        const addPick = await player.chooseControl([...suitLabels, "不增加"]).set(
          "prompt",
          `突击战术：目标有明置牌，可为本次判定（${get.translation(j?.suit || "")}）额外增加一个花色`
        ).set("ai", () => {
          if (revSuits.includes("spade") && !suits.has("spade")) return `增加${get.translation("spade")}花色`;
          if (revSuits.includes("club") && !suits.has("club")) return `增加${get.translation("club")}花色`;
          return "不增加";
        }).forResult();
        if (addPick && addPick.control && addPick.control !== "不增加" && typeof addPick.index === "number") {
          suits.add(revSuits[addPick.index]);
        }
      }

      if (suits.has("spade")) {
        trigger.effectCount = (trigger.effectCount || 1) + 1;
        game.log(player, "发动【突击战术】（黑桃），令", trigger.card, "额外结算一次！");
      }
      if (suits.has("club")) {
        for (const t of trigger.targets || []) {
          if (t && t.isIn()) {
            t.addTempSkill("xymy_tuji_noskill", { global: "useCardAfter" });
          }
        }
        game.log(player, "发动【突击战术】（梅花），目标不能因", trigger.card, "使用技能！");
      }
      if (suits.has("diamond")) {
        trigger.targets.length = 0;
        trigger.cancel();
        game.log(player, "发动【突击战术】（方片），取消所有目标！");
        if (player.countCards("h") > 0) {
          const melt = await player.chooseToDiscard(
            "h",
            [1, player.countCards("h")],
            "突击战术（方片）：是否熔铸任意手牌（弃N摸1）并获得等量护甲？"
          ).set("ai", (c) => {
            const room = Math.max(0, 5 - player.hujia);
            return ui.selected.cards.length < room ? 7 - get.value(c, player) : 0;
          }).forResult();
          if (melt && melt.bool && melt.cards && melt.cards.length) {
            const k = melt.cards.length;
            await player.draw(1);
            if (player.isIn()) await player.changeHujia(k);
          }
        }
      }
    },
  },
  xymy_tuji_noskill: {
    charlotte: true,
    superCharlotte: true,
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill) {
      if (skill === "xymy_tuji_noskill" || skill === "xymy_jingyinjia_skill" || skill === "xymy_jingyinjia_draw") {
        return false;
      }
      return isActiveTriggerOrEnableSkill(skill);
    },
  },
};

export const terraAbyssSiracusaCrossoverTranslate = {
  // 斯卡蒂
  xymy_shenhailueshizhe: "深海掠食者",
  xymy_shenhailueshizhe_info: "出牌阶段开始时，你可摸X张牌（X为自己手牌一级类型数），然后令所有手牌于自己下回合开始前仅能视为不计入次数的基本牌（杀/闪/桃/酒）使用或打出；若使用或打出后：全场无体力值变化，你可不受距离限制使用原牌；有体力值变化，则转化失效。",
  xymy_shenhailueshizhe_state: "深海掠食者",
  xymy_shenhailueshizhe_state_backup: "深海掠食者",
  xymy_shenhailueshizhe_track_hp: "深海掠食者",
  xymy_shenhailueshizhe_after_use: "深海掠食者",
  xymy_shenhailueshizhe_after_resp: "深海掠食者",
  xymy_yongchaobeige: "涌潮悲歌",
  xymy_yongchaobeige_info: "你使用或打出牌时，可按该牌及转化底牌包含的所有一级类型同时获得对应效果：基本牌→【杀】【桃】【酒】牌面数值+1；锦囊牌→摸1张牌；装备牌→令该牌不可被响应或于结算后使用该装备牌。",
  xymy_yongchaobeige_use: "涌潮悲歌",
  xymy_yongchaobeige_resp: "涌潮悲歌",
  xymy_yongchaobeige_dmg: "涌潮悲歌",
  xymy_yongchaobeige_rec: "涌潮悲歌",
  xymy_yongchaobeige_equip_after_use: "涌潮悲歌",
  xymy_yongchaobeige_equip_after_resp: "涌潮悲歌",

  // 缄默德克萨斯
  xymy_yinni_state: "隐匿",
  xymy_yinni_state_info: "隐匿状态：受到伤害时防止之并登场，或回合开始时登场。",
  xymy_yinni_dmg: "隐匿",
  xymy_yinni_phase: "隐匿",
  xymy_fengcunjiushi: "封存旧事",
  xymy_fengcunjiushi_info: "隐匿技，你登场时，令任意名角色交给你一张牌；若未交出基本牌，其失去1点体力；若未交出牌，改为失去1点末端体力（失1体力且直到下次脱离濒死前有1点空上限不可回复）。",
  xymy_fengcunjiushi_start: "封存旧事",
  xymy_moduan_lock: "末端体力",
  xymy_moduan_lock_info: "部分空体力上限被锁定不可回复，直到下次脱离濒死后解除。",
  xymy_moduan_lock_recover: "末端体力",
  xymy_moduan_lock_dying_after: "末端体力",
  xymy_nantaoguowang: "难逃过往",
  xymy_nantaoguowang_info: "有角色脱离濒死或恢复体力后，你可弃置X-1张牌并摸X张牌（X为此技能发动次数），然后你可归零此技能发动次数或重新隐匿。",
  xymy_nantaoguowang_dying: "难逃过往",
  xymy_nantaoguowang_rec: "难逃过往",

  // 子月
  xymy_shoulieshike: "狩猎时刻",
  xymy_shoulieshike_info: "锁定技，目标含你的牌结算中所有目标的装备失效；有角色失去技能后，你摸一张牌并视为使用一张无视距离限制的刺【杀】。",
  xymy_shoulieshike_noequip: "狩猎时刻",
  xymy_shoulieshike_loseskill: "狩猎时刻",
  xymy_shoulie_unequip: "狩猎时刻",
  xymy_fujizhiying: "伏击之影",
  xymy_fujizhiying_info: "锁定技，你受到伤害时防止之，并令你的上家和下家于当前回合结束后获得『伏击之影』，然后你失去『伏击之影』；你重复获得此技能时，令“子月”摸两张牌。",
  _xymy_fuji_deliver: "伏击之影",

  // 弑君者
  xymy_bujinkue: "不尽苦厄",
  xymy_bujinkue_info: "锁定技，你装备区里没有牌时造成和受到的伤害变为2；你受到伤害时若装备区里有牌，则全部弃置之后防止该伤害。",
  xymy_bujinkue_deal: "不尽苦厄",
  xymy_bujinkue_take_empty: "不尽苦厄",
  xymy_bujinkue_take_equip: "不尽苦厄",
  xymy_xiaoyanzhemu: "硝焰遮目",
  xymy_xiaoyanzhemu_info: "出牌阶段，你可将一张手牌明置入装备区空置栏（替换原装备效果；置入武器栏时攻击范围2且每轮首次造成伤害后摸一张牌），然后可视为使用一张无次数限制的【杀】。",
  xymy_xiaoyanzhemu_clean_slot: "硝焰遮目",
  xymy_xiaoyan_weapon_skill: "硝焰武器",
  xymy_xiaoyan_weapon_skill_info: "轮次技，每轮首次造成伤害后摸一张牌。",
  xymy_xiaoyan_weapon_skill_roundcount: "硝焰武器（本轮已发动）",
  xymy_xiaoyan_weapon_skill_roundcount_info: "硝焰明置武器本轮首次造伤摸牌已触发。",

  // 闪击
  xymy_shanguanghudun: "闪光护盾",
  xymy_shanguanghudun_info: "锁定技，其他角色指定你为即时牌的目标时，你弃置一张牌；每个花色的牌每回合你首次指定目标时，首个目标令所有目标各弃置一张牌或（伤害类牌）令该牌伤害+1。",
  xymy_shanguanghudun_target: "闪光护盾",
  xymy_shanguanghudun_suit: "闪光护盾",
  xymy_shanguanghudun_dmg: "闪光护盾",
  _xymy_track_turn_discarded: "爆破闪盾",
  xymy_baoposhandun: "爆破闪盾",
  xymy_baoposhandun_info: "每回合结束时，你可选至多8张本回合因弃置进入弃牌堆的延时锦囊以外的牌，依次无视距离次数限制使用之，其中不能使用的每张令你摸1张牌；若你使用了至少2张回合开始时属于你的牌，你获得1点护甲。",
  xymy_baoposhandun_snapshot: "爆破闪盾",

  // 双月
  xymy_quanzhizhe: "全知者的战术",
  xymy_quanzhizhe_info: "锁定技，你的手牌上限与攻击范围+2；受到伤害时移去场上所有“月”（并暗置因此明置的手牌）；有“月”的角色须始终明置X张手牌且与其他角色双向计算距离始终为1（X为其“月”数量）。",
  xymy_quanzhizhe_dmg: "全知者的战术",
  xymy_yue_mark: "月",
  xymy_yue_mark_info: "须始终明置等量手牌，且与其他角色双向计算距离始终为1。",
  xymy_yue_mark_gain: "全知者的战术",
  xymy_yue_mark_lose: "全知者的战术",
  xymy_yue_revealed: "月明置",
  xymy_huanyingguilei: "幻影诡雷",
  xymy_huanyingguilei_info: "转换技，连招技（即时牌+①黑色牌；②伤害类牌），触发时摸两张牌，然后可：①摸一张牌并令一名角色获得1枚“月”；②本回合你原有技能失效，选择获得1点护甲或本回合黑色手牌可视为无次数限制的雷【杀】。",
  xymy_guilei_sealed: "幻影诡雷（技能失效）",
  xymy_guilei_sealed_info: "本回合原有技能失效。",
  xymy_guilei_thunder_sha: "幻影诡雷（雷杀）",
  xymy_guilei_thunder_sha_info: "本回合黑色手牌均可视为无次数限制的雷【杀】使用或打出。",

  // 艾拉
  xymy_bosake: "“博萨克风暴”",
  xymy_bosake_info: "锁定技，游戏开始/你的回合开始时，将至多2个“雷鸣地雷”部署于任意角色上（可无限叠加）；其他角色使用牌指定目标时，若最短路径上有地雷，其须选择执行X项（可重复，X为路径地雷总数）：①弃1牌移去场上1地雷；②受1伤移去场上至多2地雷；③艾拉摸1牌。",
  xymy_bosake_start: "“博萨克风暴”",
  xymy_bosake_phase: "“博萨克风暴”",
  xymy_bosake_trigger: "“博萨克风暴”",
  xymy_mine_mark: "雷鸣地雷",
  xymy_mine_mark_info: "部署的“雷鸣地雷”，他角用牌最短路径经过时触发【“博萨克风暴”】。",
  xymy_zhendangjianshou: "震荡坚守",
  xymy_zhendangjianshou_info: "每回合每名角色限一次，你对有防具的角色使用即时牌时，其可选：①该牌无视防具且不能因此牌使用技能；②你部署1个“雷鸣地雷”；若不选择，你对其造成1点伤害。",
  xymy_zhendang_unequip: "震荡坚守",

  // 泰拉大陆调查团
  xymy_maoche: "老大你猫车了喵",
  xymy_maoche_info: "回合技，有角色受到有来源伤害时，你可令伤害来源展示并交给受伤角色一张牌，然后于结算后可视为使用该展示牌，或令自己/受伤角色获得1点护甲。",
  xymy_maoche_after: "老大你猫车了喵",
  xymy_michong: "老大回复蜜虫喵",
  xymy_michong_info: "有角色使用虚拟伤害牌结算后，你可令一名其他角色回复1点体力并与其各摸一张牌，或你摸一张牌并获得1点护甲。",

  // 火龙S黑角
  xymy_juheqirenzhan: "居合·气刃斩",
  xymy_juheqirenzhan_info: "锁定技，每回合你首次造成和首次受到伤害时各防止之；若有伤害来源，伤害来源依次视为对受伤角色使用一张火【杀】和一张【决斗】，且结算中改为仅能弃置黑色牌（手牌或装备）抵消或响应。",
  xymy_juhe_deal: "居合·气刃斩",
  xymy_juhe_take: "居合·气刃斩",
  xymy_juhe_sha_blackonly: "居合·气刃斩",
  xymy_juhe_juedou_blackonly: "居合·气刃斩",
  xymy_qirendouge: "气刃兜割",
  xymy_qirendouge_info: "有角色使用虚拟伤害牌时，你可弃置一张手牌并将手牌补至体力上限，令该牌无视距离与护甲，且于结算后获得至多3张结算中进入弃牌堆的黑色牌。",
  xymy_qirendouge_nohujia: "气刃兜割",
  xymy_qirendouge_track: "气刃兜割",
  xymy_qirendouge_after: "气刃兜割",

  // 麒麟R夜刀
  xymy_guirenhua: "鬼人化",
  xymy_guirenhua_info: "回合技，你造成/受到伤害时，可摸一张牌令伤害+1或重铸一张牌令伤害-1；若与上次发动选择不同，结算后你可视为使用一张无视距离限制的雷【杀】（计入默认次数）。",
  xymy_guirenhua_deal: "鬼人化",
  xymy_guirenhua_take: "鬼人化",
  xymy_guirenhua_after: "鬼人化",
  xymy_kongzhongluanwu: "空中回旋乱舞",
  xymy_kongzhongluanwu_info: "有角色使用虚拟伤害牌结算后，你可令其到目标最短路径上的角色依次进行判定，结果为红色的角色受到1点无来源雷电伤害。",

  // 战车
  xymy_zhonghuoli: "重火力倾泻",
  xymy_zhonghuoli_info: "出牌阶段开始时，你可熔铸手牌中所有【杀】、武器牌、进攻马，并视为使用一张结算X次、指定Y个目标的【南蛮入侵】（X+Y-1为弃置牌数，X至多为2）。",
  _xymy_track_sha_discard: "爆燃时刻",
  _xymy_track_sha_cardsdiscard: "爆燃时刻",
  xymy_baoranshike: "爆燃时刻",
  xymy_baoranshike_info: "有【杀】进入弃牌堆的回合结束时，你可选择一项：①令你与一名其他角色进入连环状态；②受到1点无来源火焰伤害并获得整个弃牌堆中至多两张【杀】和所有武器牌。",

  // 灰烬
  xymy_zhimangdan: "致盲弹",
  xymy_zhimangdan_info: "出牌阶段开始时，你可移去场上1点护甲（优先自己），令一名其他角色任意调整手牌明置与暗置状态（可不变），然后令其本回合内不能使用或打出明置牌或暗置牌。",
  xymy_zhimang_ban: "致盲",
  xymy_zhimang_ban_info: "本回合内不能使用或打出指定明暗状态的手牌。",
  xymy_tujizhanshu: "突击战术",
  xymy_tujizhanshu_info: "每回合每个牌名限一次，你使用即时牌指定目标时可判定（若目标有明置牌可增加其中一花色）：黑桃额外结算1次；梅花目标不能因此牌使用技能；方片取消所有目标，可熔铸任意手牌并获等量护甲。",
  xymy_tuji_noskill: "突击战术",
};

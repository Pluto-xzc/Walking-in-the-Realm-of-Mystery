import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 跨作品合集（6人）：
 *  - xymy_c107 萤石（初行塔卫）：小惊喜 + 巅峰闹剧
 *  - xymy_c108 宵崎奏（世界计划）：微颤的声弦 + 迷失的世界
 *  - xymy_c109 久远寺有珠（冠位指定）：ワンダースナッチ + 夜の飨宴
 *  - xymy_c110 理查一世（冠位指定）：Excalibur（伪） + 百般骥足
 *  - xymy_c031 结城理（三形态回归）：本态 / 幻形态 / 魔形态
 *  - xymy_c101 三角初华（梦想协奏补全）：隐语繁星 + 无悲之愿
 */

// ============================================================================
// 注册本包韵律技（宵崎奏、三角初华）
// ============================================================================
if (typeof lib !== "undefined") {
  lib.xymyYunlvRegistry = lib.xymyYunlvRegistry || {};
  lib.xymyYunlvRegistry.xymy_weichanshengxian = {
    label: "微颤的声弦",
    getState(p) { return p.storage.xymy_kanade_rhythm ? 1 : 0; },
    async toggle(p) {
      p.storage.xymy_kanade_rhythm = p.storage.xymy_kanade_rhythm ? 0 : 1;
      p.markSkill("xymy_weichanshengxian");
      game.log(p, "【微颤的声弦】转韵至", p.storage.xymy_kanade_rhythm ? "②（结算后一项视为未发动过）" : "①（获牌>1或造伤须重置迷失的世界）");
    },
  };
  lib.xymyYunlvRegistry.xymy_wubeizhiyuan = {
    label: "无悲之愿",
    getState(p) { return p.storage.xymy_uika_rhythm ? 1 : 0; },
    async toggle(p) {
      p.storage.xymy_uika_rhythm = p.storage.xymy_uika_rhythm ? 0 : 1;
      p.markSkill("xymy_wubeizhiyuan");
      game.log(p, "【无悲之愿】转韵至", p.storage.xymy_uika_rhythm ? "②（用牌不受距离次数限制）" : "①（攻击范围始终为全场明置牌数之和）");
    },
  };
}

// ============================================================================
// 萤石辅助
// ============================================================================
function getCardNameCharCount(card, player) {
  if (!card) return 0;
  const nm = get.name(card, player) || card.name || "";
  if (nm === "sha") return 1; // 火/雷/刺杀均按1字算
  const tr = get.translation(nm) || nm;
  return Array.from(tr).length;
}

function getAllFluoCardsOnField() {
  const out = [];
  for (const p of game.filterPlayer((cur) => cur.isIn())) {
    const arr = p.storage.xymy_fluo_cards || [];
    for (const c of arr) {
      if (c && get.itemtype(c) === "card") out.push({ owner: p, card: c });
    }
  }
  return out;
}

// ============================================================================
// 宵崎奏辅助
// ============================================================================
function ensureKanadeOpts(player) {
  if (!player.storage.xymy_kanade_opts) {
    player.storage.xymy_kanade_opts = {
      1: { used: false, deleted: false, ord: 1 },
      2: { used: false, deleted: false, ord: 2 },
      3: { used: false, deleted: false, ord: 3 },
    };
    player.storage._xymyKanadeAllState = "allUnused";
  }
  return player.storage.xymy_kanade_opts;
}

function getKanadeX(player) {
  const opts = ensureKanadeOpts(player);
  let x = 0;
  for (const k of [1, 2, 3]) {
    if (!opts[k].deleted && !opts[k].used) x++;
  }
  return x;
}

async function checkKanadeRhythmShift(player) {
  const opts = ensureKanadeOpts(player);
  const active = [1, 2, 3].filter((k) => !opts[k].deleted);
  if (!active.length) return;
  const allUsed = active.every((k) => opts[k].used);
  const allUnused = active.every((k) => !opts[k].used);
  const prev = player.storage._xymyKanadeAllState || "allUnused";
  const next = allUsed ? "allUsed" : (allUnused ? "allUnused" : "mixed");
  player.storage._xymyKanadeAllState = next;
  player.markSkill("xymy_mishishijie");
  if ((next === "allUsed" && prev !== "allUsed") || (next === "allUnused" && prev !== "allUnused")) {
    await lib.xymyTurnYunlv(player, "xymy_weichanshengxian");
  }
}

async function resetKanadeWorld(player) {
  player.storage.xymy_kanade_opts = {
    1: { used: false, deleted: false, ord: 1 },
    2: { used: false, deleted: false, ord: 2 },
    3: { used: false, deleted: false, ord: 3 },
  };
  game.log(player, "重置了【迷失的世界】全部选项（恢复已删去项、序号与未发动状态）！");
  await checkKanadeRhythmShift(player);
}

// ============================================================================
// 久远寺有珠辅助
// ============================================================================
function countOtherOnField(excludePlayer) {
  return game.filterPlayer((p) => p.isIn() && !p._xymyDiaoli && p !== excludePlayer).length;
}

function getMultiTargetPrintableCards(actor) {
  const all = lib.xymyGetPrintableCards();
  const out = [];
  for (const entry of all) {
    const name = entry[2];
    const nature = entry[3] || "";
    const info = lib.card[name];
    if (!info || info.type === "equip" || info.type === "delay" || info.enable === false || info.notarget) continue;
    const vc = nature ? { name, nature, isCard: true } : { name, isCard: true };
    if (!lib.filter.cardEnabled(vc, actor, "forceEnable")) continue;
    const validTargets = game.filterPlayer((t) => t.isIn() && lib.filter.targetInRange(vc, actor, t) && lib.filter.targetEnabled(vc, actor, t));
    // 多目标牌需能指定至少2名合法目标
    const sel = typeof info.selectTarget === "function" ? info.selectTarget() : info.selectTarget;
    const canMulti = sel === -1 || (Array.isArray(sel) && sel[1] >= 2) || (typeof sel === "number" && sel >= 2);
    if (canMulti && validTargets.length >= 2) {
      out.push({ entry, vc, validTargets });
    }
  }
  return out;
}

// ============================================================================
// 结城理三形态定义与辅助
// ============================================================================
const MAKOTO_FORMS = {
  base: {
    hp: 2,
    maxHp: 2,
    hujia: 0,
    img: "../images/character/结城理.webp",
    skills: ["xymy_rengweizhengjiu", "xymy_persona"],
  },
  huan: {
    hp: 4,
    maxHp: 4,
    hujia: 0,
    img: "../images/excards/结城理（幻形态）.webp",
    skills: ["xymy_qianwanfen", "xymy_thefool"],
  },
  mo: {
    hp: 3,
    maxHp: 5,
    hujia: 1,
    img: "../images/excards/结城理（魔形态）.webp",
    skills: ["xymy_jiujinghechu", "xymy_death"],
  },
};

function allNonEquipDmgInDiscardPile() {
  const needed = lib.xymyGetNonEquipDamageNames();
  if (!needed.size) return false;
  const present = new Set();
  if (ui.discardPile && ui.discardPile.childNodes) {
    for (const c of ui.discardPile.childNodes) {
      if (c && c.name) present.add(c.name);
    }
  }
  for (const nm of needed) {
    if (!present.has(nm)) return false;
  }
  return true;
}

// ============================================================================
// 三角初华辅助
// ============================================================================
function countAllRevealedHandCards() {
  let total = 0;
  for (const p of game.filterPlayer((cur) => cur.isIn())) {
    total += p.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")).length;
  }
  return total;
}

function getFieldVisiblePrimaryTypes() {
  const types = new Set();
  const addCard = (c) => {
    const pt = lib.xymyGetPrimaryType(c);
    if (pt) types.add(pt);
  };
  for (const p of game.filterPlayer((cur) => cur.isIn())) {
    for (const c of p.getVCards("e")) addCard(c);
    for (const c of p.getCards("j")) addCard(c);
    for (const c of p.getCards("h")) {
      if (c.hasGaintag && c.hasGaintag("xymy_mingzhi")) addCard(c);
    }
  }
  for (const c of lib.xymyGetDeckRevealedCards()) addCard(c);
  return types;
}

async function runUikaYinyu(player) {
  if (!player || !player.isIn()) return;
  const hasDeckCard = Boolean(ui.cardPile && ui.cardPile.firstChild);
  const handTargets = game.filterPlayer(
    (t) => t.isIn() && t.countCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) > 0
  );
  if (!hasDeckCard && !handTargets.length) return;

  const opts = [];
  if (hasDeckCard) opts.push("明置牌堆顶一张牌");
  if (handTargets.length) opts.push("明置一名角色的一张手牌");
  opts.push("cancel2");
  const pick = await player.chooseControl(opts)
    .set("prompt", "隐语繁星：是否明置一张牌堆顶的牌或一名角色手牌，然后将一张手牌视为与之同类的牌使用？")
    .set("ai", () => (player.countCards("h") > 0 ? opts[0] : "cancel2")).forResult();
  if (!pick || !pick.control || pick.control === "cancel2") return;

  let revealedCard = null;
  if (pick.control === "明置牌堆顶一张牌") {
    const topCard = ui.cardPile.firstChild;
    if (!topCard) return;
    lib.xymyRevealDeckTop(topCard);
    revealedCard = topCard;
    await player.showCards([topCard], `${get.translation(player)} 明置了牌堆顶的牌（隐语繁星）`);
    game.log(player, "明置了牌堆顶的", topCard, "（留于牌堆顶，被获得时保留明置）");
  } else {
    const tRes = await player.chooseTarget(
      1,
      true,
      "隐语繁星：选择一名有暗置手牌的角色",
      (c, p, t) => handTargets.includes(t)
    ).set("ai", (t) => (t === player ? 5 : 2)).forResult();
    const target = tRes?.targets?.[0] || handTargets[0];
    const unrev = target.getCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
    if (!unrev.length) return;
    let cPick = unrev[0];
    if (target === player) {
      const cr = await player.chooseCard("h", 1, true, (c) => unrev.includes(c), "隐语繁星：选择你的一张手牌明置").forResult();
      if (cr?.cards?.[0]) cPick = cr.cards[0];
    } else {
      const cr = await player.choosePlayerCard(target, "h", true, (c) => unrev.includes(c), `隐语繁星：选择${get.translation(target)}的一张暗置手牌明置`).forResult();
      if (cr?.cards?.[0] || cr?.links?.[0]) cPick = cr.cards?.[0] || cr.links?.[0];
    }
    lib.xymyRevealHand(target, [cPick]);
    await target.showCards([cPick], `${get.translation(target)} 明置了手牌（隐语繁星）`);
    revealedCard = cPick;
  }

  if (!revealedCard || !player.isIn() || player.countCards("h") <= 0) return;
  const wantType = lib.xymyGetPrimaryType(revealedCard);
  if (!wantType) return;

  // 选一张手牌视为与刚被明置牌同类的牌使用（遵循距离与次数限制）
  const candEntries = lib.xymyGetPrintableCards().filter((entry) => {
    const name = entry[2];
    const nature = entry[3] || "";
    if (lib.xymyGetPrimaryType({ name }) !== wantType) return false;
    const vc = nature ? { name, nature } : { name };
    if (!lib.xymyCanUseForce(player, vc, false)) return false;
    if (name === "sha" || name === "jiu") {
      if (_status.currentPhase === player && !lib.filter.cardUsable(vc, player)) return false;
    }
    return true;
  });
  if (!candEntries.length) return;

  const btnRes = await player.chooseButton(
    [`隐语繁星：选择要转化为的「${get.translation(wantType)}」牌（可取消）`, [candEntries, "vcard"]],
    false
  ).set("ai", (b) => {
    const vc = b.link[3] ? { name: b.link[2], nature: b.link[3] } : { name: b.link[2] };
    return player.getUseValue(vc);
  }).forResult();
  if (!btnRes || !btnRes.bool || !btnRes.links || !btnRes.links.length) return;

  const name = btnRes.links[0][2];
  const nature = btnRes.links[0][3] || "";
  const basePick = await player.chooseCard(
    "h",
    1,
    false,
    `隐语繁星：选择一张手牌当作【${get.translation(name)}】使用`
  ).set("ai", (c) => 7 - get.value(c, player)).forResult();
  if (!basePick || !basePick.bool || !basePick.cards || !basePick.cards.length) return;

  const baseCard = basePick.cards[0];
  const vc = nature
    ? { name, nature, suit: get.suit(baseCard, player), number: get.number(baseCard, player) }
    : { name, suit: get.suit(baseCard, player), number: get.number(baseCard, player) };
  await player.chooseUseTarget({
    card: vc,
    cards: [baseCard],
    forced: false,
    addCount: true,
  });
}

export const crossFgoP3EndSkills = {
  /* ========================================================================
   * 1. 萤石（xymy_c107）：小惊喜 + 巅峰闹剧
   * ======================================================================== */
  xymy_fluo_mark: {
    charlotte: true,
    marktext: "喜",
    intro: {
      name: "小惊喜扣置牌",
      content(st, p) {
        const list = p.storage.xymy_fluo_cards || [];
        if (!list.length) return "无";
        const fluo = game.findPlayer((cur) => cur.hasSkill("xymy_xiaojingxi", null, true, false));
        if (!game.me || game.me === fluo) {
          return `共 ${list.length} 张（仅萤石可见）：${list.map((c) => get.translation(c)).join("、")}`;
        }
        return `共 ${list.length} 张（扣置于判定区，仅萤石可见）`;
      },
    },
  },
  _xymy_fluo_die: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dieAfter" },
    forced: true,
    silent: true,
    forceDie: true,
    filter(event, player) {
      return Array.isArray(player.storage.xymy_fluo_cards) && player.storage.xymy_fluo_cards.length > 0;
    },
    async content(event, trigger, player) {
      const cs = player.storage.xymy_fluo_cards.splice(0);
      player.unmarkSkill("xymy_fluo_mark");
      if (cs.length) await game.cardsDiscard(cs);
    },
  },
  xymy_xiaojingxi: {
    trigger: { global: "phaseBegin" },
    filter(event, player) {
      return event.player && event.player !== player && event.player.isIn() && player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard(
        "h",
        [1, player.countCards("h")],
        false,
        `小惊喜：是否扣置任意张手牌于${get.translation(trigger.player)}的判定区（仅你可见）？`
      ).set("ai", (c) => (ui.selected.cards.length < 1 && get.attitude(player, trigger.player) < 0 ? 6 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      const cards = event.cards || [];
      if (!cards.length || !target.isIn()) return;
      await player.lose(cards, ui.special);
      target.storage.xymy_fluo_cards = target.storage.xymy_fluo_cards || [];
      for (const c of cards) target.storage.xymy_fluo_cards.push(c);
      target.addSkill("xymy_fluo_mark");
      target.markSkill("xymy_fluo_mark");
      game.log(player, "扣置了", cards.length, "张牌于", target, "的判定区（小惊喜）");
    },
    group: ["xymy_xiaojingxi_after"],
  },
  xymy_xiaojingxi_after: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      const actor = event.player;
      if (!actor || !actor.isIn() || !event.card) return false;
      const hidden = actor.storage.xymy_fluo_cards || [];
      if (!hidden.length) return false;
      const pt = lib.xymyGetPrimaryType(event.card);
      if (!pt) return false;
      return hidden.some((c) => lib.xymyGetPrimaryType(c) === pt);
    },
    async cost(event, trigger, player) {
      const actor = trigger.player;
      const hidden = actor.storage.xymy_fluo_cards || [];
      const res = await player.chooseButton(
        [`小惊喜：${get.translation(actor)}使用了与扣置牌同类型的【${get.translation(trigger.card)}】，是否弃置其一张扣置牌执行字数效果？`, hidden],
        false
      ).set("ai", () => 6).forResult();
      event.result = { bool: Boolean(res && res.bool && res.links && res.links.length), cost_data: res?.links?.[0] };
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      const card = event.cost_data;
      if (!card || !actor.isIn()) return;
      const hidden = actor.storage.xymy_fluo_cards || [];
      const idx = hidden.indexOf(card);
      if (idx >= 0) hidden.splice(idx, 1);
      if (!hidden.length) actor.unmarkSkill("xymy_fluo_mark");
      else actor.markSkill("xymy_fluo_mark");
      await game.cardsDiscard([card]);
      game.log(player, "弃置了", actor, "判定区的『小惊喜』扣置牌", card);

      const len = getCardNameCharCount(trigger.card, actor);
      // ①②（1~2字）：视为对其不受距离限制使用那张被弃置牌（受次数限制，且须能合法指定对方）
      if ((len === 1 || len === 2) && player.isIn() && actor.isIn()) {
        const vc = card.nature
          ? { name: card.name, nature: card.nature, suit: card.suit, number: card.number, isCard: true }
          : { name: card.name, suit: card.suit, number: card.number, isCard: true };
        const canTimes = _status.currentPhase !== player || lib.filter.cardUsable(vc, player);
        if (canTimes && lib.filter.cardEnabled(vc, player, "forceEnable") && lib.filter.targetEnabled(vc, player, actor)) {
          await player.useCard(vc, actor, true);
        }
      }
      // ②③④⑤（2~5字）：翻面并摸三张牌
      if (len >= 2 && len <= 5 && player.isIn()) {
        await player.turnOver();
        if (player.isIn()) await player.draw(3);
      }
      // ④⑤（4~5字）：将牌堆顶至多2张牌扣置到任意角色判定区
      if ((len === 4 || len === 5) && player.isIn()) {
        const cntRes = await player.chooseControl("扣置2张", "扣置1张", "cancel2")
          .set("prompt", "小惊喜（④⑤）：将牌堆顶至多2张牌扣置为『小惊喜』牌")
          .set("ai", () => "扣置2张").forResult();
        const n = cntRes?.control === "扣置2张" ? 2 : (cntRes?.control === "扣置1张" ? 1 : 0);
        if (n > 0) {
          const tRes = await player.chooseTarget(1, true, "小惊喜：选择要扣置到其判定区的角色")
            .set("ai", (t) => (t === player ? -2 : -get.attitude(player, t))).forResult();
          const dest = tRes?.targets?.[0] || actor;
          const topCards = get.cards(n);
          if (topCards.length && dest.isIn()) {
            for (const tc of topCards) ui.special.appendChild(tc);
            dest.storage.xymy_fluo_cards = dest.storage.xymy_fluo_cards || [];
            for (const tc of topCards) dest.storage.xymy_fluo_cards.push(tc);
            dest.addSkill("xymy_fluo_mark");
            dest.markSkill("xymy_fluo_mark");
            game.log(player, "将牌堆顶", topCards.length, "张牌扣置于", dest, "的判定区（小惊喜）");
          }
        }
      }
    },
  },

  xymy_dianfengnaoju: {
    locked: true,
    mod: {
      globalTo(from, to, dist) {
        if (to.isTurnedOver() && from !== to) return dist + 1;
      },
    },
    trigger: { player: "damageBegin4" },
    forced: true,
    filter(event, player) {
      if (!player.isTurnedOver()) return false;
      if (!event.card || get.color(event.card) !== "black") return false;
      return !player.hasSkill("xymy_dianfeng_black_used", null, true, false);
    },
    async content(event, trigger, player) {
      player.addTempSkill("xymy_dianfeng_black_used", { global: "phaseAfter" });
      trigger.num -= 1;
      game.log(player, "触发【巅峰闹剧】，翻面状态下本回合首次黑色牌伤害-1");
      if (trigger.num <= 0) trigger.cancel();
    },
    group: [
      "xymy_dianfeng_round_reset",
      "xymy_dianfeng_track_judge",
      "xymy_dianfeng_track_draw",
      "xymy_dianfeng_track_use",
      "xymy_dianfeng_track_discard",
      "xymy_dianfeng_round_end",
    ],
  },
  xymy_dianfeng_black_used: {
    charlotte: true,
    superCharlotte: true,
  },
  xymy_dianfeng_round_reset: {
    trigger: { global: "roundStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyFluoPhasesDone = [];
    },
  },
  xymy_dianfeng_track_judge: {
    trigger: { player: "phaseJudgeBegin" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyFluoPhasesDone = player.storage._xymyFluoPhasesDone || [];
      player.storage._xymyFluoPhasesDone.add("phaseJudge");
    },
  },
  xymy_dianfeng_track_draw: {
    trigger: { player: "phaseDrawBegin1" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyFluoPhasesDone = player.storage._xymyFluoPhasesDone || [];
      player.storage._xymyFluoPhasesDone.add("phaseDraw");
    },
  },
  xymy_dianfeng_track_use: {
    trigger: { player: "phaseUseBegin" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyFluoPhasesDone = player.storage._xymyFluoPhasesDone || [];
      player.storage._xymyFluoPhasesDone.add("phaseUse");
    },
  },
  xymy_dianfeng_track_discard: {
    trigger: { player: "phaseDiscardBegin" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyFluoPhasesDone = player.storage._xymyFluoPhasesDone || [];
      player.storage._xymyFluoPhasesDone.add("phaseDiscard");
    },
  },
  xymy_dianfeng_round_end: {
    trigger: { global: "roundEnd" },
    priority: 0,
    forced: true,
    filter(event, player) {
      const done = player.storage._xymyFluoPhasesDone || [];
      return ["phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard"].some((ph) => !done.includes(ph));
    },
    async content(event, trigger, player) {
      const done = player.storage._xymyFluoPhasesDone || [];
      const missing = ["phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard"].filter((ph) => !done.includes(ph));
      if (!missing.length) return;
      await player.turnOver();
      if (!player.isIn()) return;

      const phaseNames = { phaseJudge: "判定阶段", phaseDraw: "摸牌阶段", phaseUse: "出牌阶段", phaseDiscard: "弃牌阶段" };
      const toExec = missing.slice();
      const fieldFluo = getAllFluoCardsOnField();
      if (fieldFluo.length > 0) {
        const maxRecast = Math.min(toExec.length, fieldFluo.length);
        const btnRes = await player.chooseButton(
          [`巅峰闹剧：可重铸至多 ${maxRecast} 张场上『小惊喜』扣置牌，将等量阶段改为任意阶段`, fieldFluo.map((x) => x.card)],
          [1, maxRecast],
          false
        ).set("ai", () => 3).forResult();
        if (btnRes && btnRes.bool && btnRes.links && btnRes.links.length) {
          const picked = btnRes.links;
          for (const pc of picked) {
            const entry = fieldFluo.find((x) => x.card === pc);
            if (entry) {
              entry.owner.storage.xymy_fluo_cards.remove(pc);
              if (!entry.owner.storage.xymy_fluo_cards.length) entry.owner.unmarkSkill("xymy_fluo_mark");
              else entry.owner.markSkill("xymy_fluo_mark");
            }
          }
          await game.cardsDiscard(picked);
          await player.draw(picked.length);
          game.log(player, "重铸了", picked.length, "张『小惊喜』扣置牌");
          const labels = ["判定阶段", "摸牌阶段", "出牌阶段", "弃牌阶段"];
          const mapBack = { 判定阶段: "phaseJudge", 摸牌阶段: "phaseDraw", 出牌阶段: "phaseUse", 弃牌阶段: "phaseDiscard" };
          for (let i = 0; i < picked.length && i < toExec.length; i++) {
            const ch = await player.chooseControl(labels)
              .set("prompt", `巅峰闹剧：将第 ${i + 1} 个阶段（原：${phaseNames[toExec[i]]}）改为哪个阶段？`)
              .set("ai", () => (i === 0 ? "摸牌阶段" : "出牌阶段")).forResult();
            if (ch && ch.control && mapBack[ch.control]) {
              toExec[i] = mapBack[ch.control];
            }
          }
        }
      }
      for (const ph of toExec) {
        if (!player.isIn()) break;
        await player[ph]();
      }
    },
  },

  /* ========================================================================
   * 2. 宵崎奏（xymy_c108）：微颤的声弦 + 迷失的世界
   * ======================================================================== */
  xymy_weichanshengxian: {
    enable: ["chooseToUse", "chooseToRespond"],
    mark: true,
    marktext: "弦",
    intro: {
      content(st, p) {
        const x = getKanadeX(p);
        return p.storage.xymy_kanade_rhythm
          ? `当前韵律：②（结算后『迷失的世界』一项视为未发动过）；当前 X = ${x}`
          : `当前韵律：①（获牌>1或造成伤害须重置『迷失的世界』）；当前 X = ${x}`;
      },
    },
    init(player) {
      ensureKanadeOpts(player);
      if (player.storage.xymy_kanade_rhythm === undefined) player.storage.xymy_kanade_rhythm = 0;
      player.markSkill("xymy_weichanshengxian");
    },
    filter(event, player) {
      const x = getKanadeX(player);
      if (x <= 0 || player.countCards("h") < x) return false;
      const usedNames = _status.xymyTurnUsedNames || new Set();
      for (const entry of lib.xymyGetPrintableCards()) {
        const name = entry[2];
        const nature = entry[3] || "";
        const info = lib.card[name];
        if (!info || (info.type !== "basic" && info.type !== "trick")) continue;
        if (usedNames.has(name)) continue;
        const vc = nature ? { name, nature } : { name };
        if (!event.filterCard(vc, player, event)) continue;
        if (event.name === "chooseToRespond") {
          if (lib.filter.cardRespondable(vc, player, event)) return true;
        } else {
          if (lib.filter.cardEnabled(vc, player, event) && (event.type === "wuxie" || player.hasUseTarget(vc))) return true;
        }
      }
      return false;
    },
    chooseButton: {
      dialog(event, player) {
        const x = getKanadeX(player);
        const usedNames = _status.xymyTurnUsedNames || new Set();
        const list = [];
        for (const entry of lib.xymyGetPrintableCards()) {
          const name = entry[2];
          const nature = entry[3] || "";
          const info = lib.card[name];
          if (!info || (info.type !== "basic" && info.type !== "trick")) continue;
          if (usedNames.has(name)) continue;
          const vc = nature ? { name, nature } : { name };
          if (!event.filterCard(vc, player, event)) continue;
          if (event.name === "chooseToRespond") {
            if (!lib.filter.cardRespondable(vc, player, event)) continue;
          } else {
            if (!lib.filter.cardEnabled(vc, player, event)) continue;
            if (event.type !== "wuxie" && !player.hasUseTarget(vc)) continue;
          }
          list.push(entry);
        }
        return ui.create.dialog(`微颤的声弦（熔铸 ${x} 张手牌）：选择本回合未使用过的即时牌`, [list, "vcard"]);
      },
      check(button) {
        const player = _status.event.player;
        const vc = button.link[3] ? { name: button.link[2], nature: button.link[3] } : { name: button.link[2] };
        return _status.event.name === "chooseToRespond" ? 6 : player.getUseValue(vc);
      },
      backup(links, player) {
        const x = getKanadeX(player);
        const name = links[0][2];
        const nature = links[0][3] || "";
        return {
          filterCard: true,
          position: "h",
          selectCard: x,
          check(card) {
            return 7 - get.value(card);
          },
          viewAs: nature
            ? { name, nature, storage: { xymyKanadeVoice: true } }
            : { name, storage: { xymyKanadeVoice: true } },
        };
      },
      prompt(links, player) {
        return `微颤的声弦：选择 ${getKanadeX(player)} 张手牌熔铸并视为使用或打出【${get.translation(links[0][2])}】`;
      },
    },
    ai: { order: 6.5, result: { player: 1 } },
    group: ["xymy_weichanshengxian_melt", "xymy_weichanshengxian_track_gain", "xymy_weichanshengxian_track_dmg", "xymy_weichanshengxian_after"],
  },
  xymy_weichanshengxian_melt: {
    trigger: { player: ["useCard", "respond"] },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyKanadeVoice && !event._xymyKanadeMelted);
    },
    async content(event, trigger, player) {
      trigger._xymyKanadeMelted = true;
      trigger._xymyKanadeCardGain = 0;
      trigger._xymyKanadeDealtDmg = false;
      const d = player.draw(1);
      d._xymyKanadeMeltDraw = true;
      await d;
    },
  },
  xymy_weichanshengxian_track_gain: {
    trigger: { player: "gainAfter" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      if (event.getParent("draw", true)?._xymyKanadeMeltDraw) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u._xymyKanadeMelted);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u) u._xymyKanadeCardGain = (u._xymyKanadeCardGain || 0) + (trigger.cards?.length || 0);
    },
  },
  xymy_weichanshengxian_track_dmg: {
    trigger: { global: "damageAfter" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u._xymyKanadeMelted);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u) u._xymyKanadeDealtDmg = true;
    },
  },
  xymy_weichanshengxian_after: {
    trigger: { player: ["useCardAfter", "respondAfter"] },
    forced: true,
    filter(event) {
      return Boolean(event._xymyKanadeMelted && !event._xymyKanadeAfterDone);
    },
    async content(event, trigger, player) {
      trigger._xymyKanadeAfterDone = true;
      const state = player.storage.xymy_kanade_rhythm ? 1 : 0;
      if (state === 0) {
        if ((trigger._xymyKanadeCardGain || 0) > 1 || trigger._xymyKanadeDealtDmg) {
          await resetKanadeWorld(player);
        }
      } else {
        const opts = ensureKanadeOpts(player);
        const usedKeys = [1, 2, 3].filter((k) => !opts[k].deleted && opts[k].used);
        if (usedKeys.length) {
          let chosen = usedKeys[0];
          if (usedKeys.length > 1) {
            const labels = usedKeys.map((k) => `第${k}项（当前序号${opts[k].ord}）`);
            const pick = await player.chooseControl(labels)
              .set("prompt", "微颤的声弦②：选择『迷失的世界』一项视为未发动过")
              .set("ai", () => labels[0]).forResult();
            const idx = labels.indexOf(pick?.control);
            chosen = usedKeys[idx >= 0 ? idx : 0];
          }
          opts[chosen].used = false;
          game.log(player, `令【迷失的世界】第 ${chosen} 项视为未发动过`);
          await checkKanadeRhythmShift(player);
        }
      }
    },
  },

  xymy_mishishijie: {
    mark: true,
    marktext: "迷",
    intro: {
      content(st, p) {
        const opts = ensureKanadeOpts(p);
        const parts = [1, 2, 3].map((k) => {
          const o = opts[k];
          if (o.deleted) return `项${k}:已删去`;
          return `项${k}(序${o.ord}):${o.used ? "已发动" : "未发动"}`;
        });
        return `${parts.join(" / ")}（X=${getKanadeX(p)}）`;
      },
    },
    trigger: { global: "damageBegin3" },
    filter(event, player) {
      const opts = ensureKanadeOpts(player);
      const active = [1, 2, 3].filter((k) => !opts[k].deleted);
      if (!active.length) return false;
      const maxOrd = Math.max(...active.map((k) => opts[k].ord));
      if (event.num <= 0 || event.num > maxOrd) return false;
      return active.some((k) => opts[k].ord === event.num);
    },
    async cost(event, trigger, player) {
      const opts = ensureKanadeOpts(player);
      const matches = [1, 2, 3].filter((k) => !opts[k].deleted && opts[k].ord === trigger.num);
      const ok = await player.chooseBool(`迷失的世界：${get.translation(trigger.player)}受到 ${trigger.num} 点伤害，是否令其执行对应项？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool), cost_data: matches };
    },
    async content(event, trigger, player) {
      const victim = trigger.player;
      const opts = ensureKanadeOpts(player);
      const matches = event.cost_data || [1, 2, 3].filter((k) => !opts[k].deleted && opts[k].ord === trigger.num);
      let chosenKey = matches[0];
      if (matches.length > 1) {
        const labels = matches.map((k) => `执行第${k}项`);
        const pick = await player.chooseControl(labels).set("prompt", "迷失的世界：选择执行的匹配项").set("ai", () => labels[0]).forResult();
        const idx = labels.indexOf(pick?.control);
        chosenKey = matches[idx >= 0 ? idx : 0];
      }

      // 受伤角色可令受伤的宵崎奏回复1点体力，改为由宵崎奏另选一个不同的项执行
      const otherActive = [1, 2, 3].filter((k) => !opts[k].deleted && k !== chosenKey);
      if (player.isDamaged() && otherActive.length > 0 && victim.isIn()) {
        const swap = await victim.chooseBool(`迷失的世界：是否令${get.translation(player)}回复1点体力，改为由其选择不同的一项执行？`)
          .set("ai", () => get.attitude(victim, player) > 0).forResult();
        if (swap && swap.bool) {
          await player.recover(1);
          const labels = otherActive.map((k) => `改为执行第${k}项`);
          const pick2 = await player.chooseControl(labels)
            .set("prompt", "迷失的世界：选择不同的一项执行")
            .set("ai", () => labels[0]).forResult();
          const idx2 = labels.indexOf(pick2?.control);
          chosenKey = otherActive[idx2 >= 0 ? idx2 : 0];
        }
      }

      const xBefore = getKanadeX(player);
      opts[chosenKey].used = true;
      await checkKanadeRhythmShift(player);

      if (chosenKey === 1) {
        if (xBefore > 0 && victim.isIn()) {
          const top = get.cards(xBefore);
          await lib.xymyDistributeCards(victim, top);
        }
      } else if (chosenKey === 2) {
        trigger.num -= 1;
        if (trigger.num <= 0) trigger.cancel();
        if (trigger.source && trigger.source.isIn() && trigger.source.countCards("h") > 0 && victim.isIn()) {
          await victim.viewHandcards(trigger.source);
          await victim.discardPlayerCard(trigger.source, "h", true);
        }
      } else if (chosenKey === 3 && victim.isIn()) {
        const o1 = "增加1点实勾玉";
        const o2 = "令【迷失的世界】第③项删去";
        const o3 = "令【迷失的世界】第③项序号数-1";
        const list = [o1, o2];
        if (opts[3].ord > 1) list.push(o3);
        const pick3 = await victim.chooseControl(list)
          .set("prompt", "迷失的世界③：选择一项")
          .set("ai", () => o1).forResult();
        if (pick3?.control === o2) {
          opts[3].deleted = true;
          game.log(victim, "令【迷失的世界】第③项被删去");
          await checkKanadeRhythmShift(player);
        } else if (pick3?.control === o3) {
          opts[3].ord = Math.max(1, opts[3].ord - 1);
          player.markSkill("xymy_mishishijie");
          game.log(victim, `令【迷失的世界】第③项序号数降至 ${opts[3].ord}`);
        } else {
          await lib.xymyRealGouyu(victim, 1);
        }
      }
    },
  },

  /* ========================================================================
   * 3. 久远寺有珠（xymy_c109）：ワンダースナッチ + 夜の飨宴
   * ======================================================================== */
  xymy_wondersnatch: {
    usable: 1,
    trigger: { global: "useCardToTargeted" },
    filter(event) {
      return Boolean(event.target && event.target.isIn() && Array.isArray(event.targets) && event.targets.length >= 2 && event.target.countCards("he") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`ワンダースナッチ：是否令${get.translation(trigger.target)}选择是否弃置一张牌并取消此多目标牌对其的目标？`)
        .set("ai", () => get.attitude(player, trigger.target) > 0 || get.effect(trigger.target, trigger.card, trigger.player, player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const target = trigger.target;
      if (!target.isIn() || target.countCards("he") <= 0) return;
      const d = await target.chooseToDiscard("he", 1, false, `ワンダースナッチ：是否弃置一张牌，取消${get.translation(trigger.card)}对你的目标并进入调离守护状态？`)
        .set("ai", (c) => (get.effect(target, trigger.card, trigger.player, target) < 0 ? 9 - get.value(c, target) : 0)).forResult();
      if (!d || !d.bool) return;
      trigger.getParent().excluded.add(target);
      game.log(target, "弃置了一张牌，取消了", trigger.card, "对其的目标");
      if (!target.isIn()) return;
      target.addSkill("xymy_wondersnatch_watch");
      // 存活且在场人数 > 2 时调离
      if (countOtherOnField(target) >= 2) {
        lib.xymyDiaoli(target, false);
      }
    },
  },
  xymy_wondersnatch_watch: {
    charlotte: true,
    mark: true,
    marktext: "掠",
    intro: { content: "ワンダースナッチ：直到下个回合开始，存活并在场人数>2时始终调离；有伤害被造成时可于本回合调回并防止之。" },
    group: [
      "xymy_ws_prevent_dmg",
      "xymy_ws_phase_after",
      "xymy_ws_own_phase",
      "xymy_ws_population_check",
    ],
  },
  xymy_ws_prevent_dmg: {
    charlotte: true,
    superCharlotte: true,
    forceOut: true,
    trigger: { global: "damageBefore" },
    priority: 120,
    filter(event, player) {
      return Boolean(player._xymyDiaoli && player.hasSkill("xymy_wondersnatch_watch", null, true, false));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`ワンダースナッチ：是否于本回合调回并防止对${get.translation(trigger.player)}造成的 ${trigger.num} 点伤害？`)
        .set("includeOut", true)
        .set("ai", () => get.attitude(player, trigger.player) > 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      trigger.cancel();
      player.storage._xymyWsReturnedThisTurn = true;
      await lib.xymyDiaoliReturn(player);
      game.log(player, "于本回合调回并防止了此伤害！");
    },
  },
  xymy_ws_phase_after: {
    charlotte: true,
    superCharlotte: true,
    forceOut: true,
    trigger: { global: "phaseAfter" },
    priority: -15,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(player.hasSkill("xymy_wondersnatch_watch", null, true, false) && player.storage._xymyWsReturnedThisTurn);
    },
    async content(event, trigger, player) {
      delete player.storage._xymyWsReturnedThisTurn;
      if (player.isIn() && !player._xymyDiaoli && countOtherOnField(player) >= 2) {
        lib.xymyDiaoli(player, false);
      }
    },
  },
  xymy_ws_own_phase: {
    charlotte: true,
    superCharlotte: true,
    forceOut: true,
    trigger: { player: ["phaseBeforeStart", "phaseBeginStart"] },
    priority: 180,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(player.hasSkill("xymy_wondersnatch_watch", null, true, false));
    },
    async content(event, trigger, player) {
      delete player.storage._xymyWsReturnedThisTurn;
      player.removeSkill("xymy_wondersnatch_watch");
      if (player._xymyDiaoli) {
        await lib.xymyDiaoliReturn(player);
      }
    },
  },
  xymy_ws_population_check: {
    charlotte: true,
    superCharlotte: true,
    forceOut: true,
    trigger: { global: ["dieAfter", "xymyDiaoliReturn"] },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(player._xymyDiaoli && player.hasSkill("xymy_wondersnatch_watch", null, true, false) && countOtherOnField(player) < 2);
    },
    async content(event, trigger, player) {
      await lib.xymyDiaoliReturn(player);
    },
  },

  xymy_yorunokyouen: {
    trigger: { global: ["xymyYinniAppear", "xymyDiaoliReturn"] },
    filter(event) {
      return Boolean(event.player && event.player.isIn());
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`夜の飨宴：${get.translation(trigger.player)}登场了，是否令其失去1点体力并视为使用1张目标数大于1的牌？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      await actor.loseHp(1);
      if (!actor.isIn()) return;
      const cands = getMultiTargetPrintableCards(actor);
      if (!cands.length) return;
      const btn = await actor.chooseButton(
        ["夜の飨宴：选择一张目标数大于1的牌视为使用", [cands.map((x) => x.entry), "vcard"]],
        true
      ).set("ai", (b) => {
        const vc = b.link[3] ? { name: b.link[2], nature: b.link[3], isCard: true } : { name: b.link[2], isCard: true };
        return actor.getUseValue(vc);
      }).forResult();
      const pickedLink = btn?.links?.[0] || cands[0].entry;
      const name = pickedLink[2];
      const nature = pickedLink[3] || "";
      const vc = nature
        ? { name, nature, isCard: true, storage: { xymyYoruSource: player.playerid } }
        : { name, isCard: true, storage: { xymyYoruSource: player.playerid } };

      const useTracker = { totalDmg: 0 };
      vc.storage._xymyYoruTracker = useTracker;
      const info = lib.card[name];
      const sel = typeof info.selectTarget === "function" ? info.selectTarget() : info.selectTarget;
      if (sel === -1) {
        const targets = game.filterPlayer((t) => t.isIn() && lib.filter.targetInRange(vc, actor, t) && lib.filter.targetEnabled(vc, actor, t)).sortBySeat(actor);
        if (targets.length >= 2) {
          await actor.useCard(vc, targets, false);
        }
      } else {
        await actor.chooseUseTarget({ card: vc, forced: true, addCount: false });
      }
      if (player.isIn() && useTracker.totalDmg > 0) {
        await player.draw(useTracker.totalDmg);
      }
    },
  },
  _xymy_yoru_dmg_track: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageAfter" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.card?.storage?._xymyYoruTracker);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u && u.card?.storage?._xymyYoruTracker) {
        u.card.storage._xymyYoruTracker.totalDmg += trigger.num || 0;
      }
    },
  },

  /* ========================================================================
   * 4. 理查一世（xymy_c110）：Excalibur（伪） + 百般骥足
   * ======================================================================== */
  xymy_excalibur: {
    locked: true,
    mod: {
      attackRange(player, num) {
        return num + 1;
      },
      cardEnabled(card, player) {
        if (card && get.subtype(card) === "equip1") return false;
      },
      targetEnabled(card, player, target) {
        if (target === player && card && get.subtype(card) === "equip1") return false;
      },
      targetInRange(card, player) {
        if (!card || !lib.xymyIsDamageClassCard(card)) return;
        const usedCardCnt = Array.isArray(card.cards) ? card.cards.filter((c) => get.position(c) === "h").length : 1;
        if (player.countCards("h") - usedCardCnt >= 1) return true;
      },
      cardUsable(card, player) {
        if (!card || !lib.xymyIsDamageClassCard(card)) return;
        const usedCardCnt = Array.isArray(card.cards) ? card.cards.filter((c) => get.position(c) === "h").length : 1;
        if (player.countCards("h") - usedCardCnt >= 1) return Infinity;
      },
    },
    trigger: { player: "useCard2" },
    priority: 120,
    filter(event, player) {
      if (!event.card || !lib.xymyIsDamageClassCard(event.card)) return false;
      return player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      // 检查是否因超距离或超次数而强制熔铸选②
      const isSha = trigger.card.name === "sha";
      const normalUsed = player.getCardUsable(trigger.card) - (player.countCards("h") >= 1 ? Infinity : 0);
      const outOfRange = isSha && (trigger.targets || []).some((t) => {
        const d = get.distance(player, t);
        return d > player.getAttackRange();
      });
      const shaCountThisPhase = isSha && _status.currentPhase === player
        ? player.getHistory("useCard", (e) => e !== trigger && e.card?.name === "sha" && e.addCount !== false).length
        : 0;
      const overTimes = isSha && _status.currentPhase === player && shaCountThisPhase >= 1;
      const mustPick2 = Boolean(outOfRange || overTimes);

      const res = await player.chooseCard(
        "h",
        [1, 4],
        mustPick2,
        (card) => {
          const s = get.suit(card, player);
          return !(ui.selected.cards || []).some((c) => get.suit(c, player) === s);
        },
        `Excalibur（伪）：${mustPick2 ? "超出距离或次数，须" : "是否"}熔铸任意张花色不同的手牌并重复选择等量项？`
      ).set("ai", (c) => (mustPick2 || ui.selected.cards.length < 1 ? 6.5 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards, cost_data: { mustPick2 } };
    },
    async content(event, trigger, player) {
      const cards = event.cards || [];
      if (!cards.length) return;
      const mustPick2 = Boolean(event.cost_data?.mustPick2);
      const disc = player.discard(cards);
      disc._xymyIsRecastOrRongzhu = true;
      await disc;
      if (player.isIn()) await player.draw(1);

      let rem = cards.length;
      if (mustPick2) {
        rem -= 1;
        trigger.addCount = false;
        game.log(player, "【Excalibur（伪）】选择②：令此牌无距离次数限制");
      }
      for (let i = 0; i < rem; i++) {
        if (!player.isIn()) break;
        const extraCands = game.filterPlayer(
          (t) => t.isIn() && !(trigger.targets || []).includes(t) && lib.filter.targetEnabled(trigger.card, player, t)
        );
        const opts = ["①伤害+1"];
        if (extraCands.length > 0) opts.push("①目标+1");
        opts.push("②无距离次数限制", "③不可响应");
        const pick = await player.chooseControl(opts)
          .set("prompt", `Excalibur（伪）：第 ${i + 1}/${rem} 项选择`)
          .set("ai", () => (i === 0 ? "①伤害+1" : "③不可响应")).forResult();
        const ctrl = pick?.control || "①伤害+1";
        if (ctrl === "①伤害+1") {
          trigger._xymyExcalDmgPlus = (trigger._xymyExcalDmgPlus || 0) + 1;
          game.log(player, "【Excalibur（伪）】选择①：此牌伤害+1");
        } else if (ctrl === "①目标+1" && extraCands.length > 0) {
          const tRes = await player.chooseTarget(1, true, "选择1个额外目标", (c, p, t) => extraCands.includes(t))
            .set("ai", (t) => get.effect(t, trigger.card, player, player)).forResult();
          if (tRes?.targets?.[0]) {
            trigger.targets.add(tRes.targets[0]);
            trigger.targets.sortBySeat(player);
            game.log(player, "【Excalibur（伪）】选择①：额外指定", tRes.targets[0], "为目标");
          }
        } else if (ctrl === "②无距离次数限制") {
          trigger.addCount = false;
          game.log(player, "【Excalibur（伪）】选择②：此牌无距离次数限制");
        } else if (ctrl === "③不可响应") {
          trigger.directHit.addArray(game.filterPlayer());
          trigger.nowuxie = true;
          game.log(player, "【Excalibur（伪）】选择③：此牌不可响应");
        }
      }
    },
  },
  _xymy_excal_dmg_mod: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageBegin1" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u._xymyExcalDmgPlus);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u && u._xymyExcalDmgPlus) trigger.num += u._xymyExcalDmgPlus;
    },
  },

  xymy_baibanjizu: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      if (!event.card || !lib.xymyIsInstantCard(event.card)) return false;
      if (event.card.name === "shan" || event.card.name === "wuxie" || event.card.name === "xymy_shanshan" || event.card.name === "xymy_jinchan") return false;
      return player.countCards("he") > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseToDiscard(
        "he",
        1,
        false,
        `百般骥足：是否弃置一张牌并声明花色判定，若相同则视为使用【${get.translation(trigger.card.name)}】？`
      ).set("ai", (c) => (player.countCards("h") >= 2 ? 7 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      const discCard = event.cards[0];
      const suitPick = await player.chooseControl("♠ 黑桃", "♥ 红桃", "♣ 梅花", "♦ 方块")
        .set("prompt", "百般骥足：声明一种花色并进行判定")
        .set("ai", () => "♥ 红桃").forResult();
      const map = { "♠ 黑桃": "spade", "♥ 红桃": "heart", "♣ 梅花": "club", "♦ 方块": "diamond" };
      const declared = map[suitPick?.control] || "heart";
      const j = await player.judge().forResult();
      if (j && j.suit === declared) {
        const vc = trigger.card.nature
          ? { name: trigger.card.name, nature: trigger.card.nature, suit: get.suit(discCard), number: get.number(discCard) }
          : { name: trigger.card.name, suit: get.suit(discCard), number: get.number(discCard) };
        const canTimes = _status.currentPhase !== player || lib.filter.cardUsable(vc, player);
        if (canTimes && lib.xymyCanUseForce(player, vc, false)) {
          await player.chooseUseTarget({ card: vc, cards: [discCard], forced: false, addCount: true });
        }
      } else if (player.isIn()) {
        game.log(player, "【百般骥足】判定花色不符，失去此技能直至下个回合开始！");
        player.addSkill("xymy_baibanjizu_restore");
        await player.changeSkills([], ["xymy_baibanjizu"]);
      }
    },
  },
  xymy_baibanjizu_restore: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseBeginStart" },
    priority: 150,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.removeSkill("xymy_baibanjizu_restore");
      if (player.isIn() && !player.hasSkill("xymy_baibanjizu", null, true, false)) {
        await player.changeSkills(["xymy_baibanjizu"], []);
        game.log(player, "下个回合开始，重新获得了【百般骥足】");
      }
    },
  },

  /* ========================================================================
   * 5. 结城理（xymy_c031，三形态：本态 / 幻态 / 魔态）
   * ======================================================================== */
  // -------- 本态：仍未拯救的-- + Persona! --------
  xymy_rengweizhengjiu: {
    trigger: { global: "roundEnd" },
    priority: 20,
    forced: true,
    filter(event, player) {
      return (player.storage._xymyCurForm || "base") === "base";
    },
    async content(event, trigger, player) {
      for (let i = 0; i < 2; i++) {
        if (!player.isIn()) break;
        let target = null;
        if (player.hp > 0) {
          // 优先令你濒死
          target = player;
        } else {
          const tRes = await player.chooseTarget(1, true, `仍未拯救的--：分配第 ${i + 1}/2 点伤害`)
            .set("ai", (t) => (t === player ? -10 : -get.attitude(player, t))).forResult();
          target = tRes?.targets?.[0] || game.findPlayer((p) => p !== player && p.isIn()) || player;
        }
        if (target && target.isIn()) {
          await target.damage(1, player);
        }
      }
      if (!player.isIn()) return;
      const sumMaxHp = game.filterPlayer((p) => p.isIn()).reduce((acc, p) => acc + p.maxHp, 0);
      await lib.xymyAdjustHand(player, sumMaxHp);
      if (player.isIn()) {
        player.storage._xymyQwfUsedCount = 0;
        await lib.xymyEnterForm(player, "huan", MAKOTO_FORMS);
      }
    },
  },
  xymy_persona: {
    locked: true,
    mod: {
      maxHandcard(player, num) {
        if (_status._xymyPersonaCalcGuard) return num;
        _status._xymyPersonaCalcGuard = true;
        try {
          let extra = 0;
          for (const p of game.filterPlayer((cur) => cur !== player && cur.isIn())) {
            extra += Math.max(0, p.getHandcardLimit() - p.countCards("h"));
          }
          return num + extra;
        } finally {
          _status._xymyPersonaCalcGuard = false;
        }
      },
    },
    trigger: { player: "damageEnd" },
    forced: true,
    async content(event, trigger, player) {
      if (trigger.num > 0) {
        lib.xymyGrantFateTurn(player, trigger.num);
      }
    },
    group: ["xymy_persona_defer_dying"],
  },
  xymy_persona_defer_dying: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dyingBefore" },
    priority: 220,
    forced: true,
    filter(event, player) {
      return (player.storage._xymyCurForm || "base") === "base" && !player.storage._xymyPersonaResolvingDying;
    },
    async content(event, trigger, player) {
      player.storage._xymyPersonaDeferredDying = true;
      if (Array.isArray(_status.dying)) {
        _status.dying.remove(player);
        game.broadcast((list) => { _status.dying = list; }, _status.dying);
      }
      trigger.nodying = true;
      trigger.cancel();
      game.log(player, "触发【Persona!】，濒死结算延迟至退幻时！");
    },
  },
  _xymy_makoto_exit_huan_after: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "xymyExitFormAfter" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      return event.exitedForm === "huan";
    },
    async content(event, trigger, player) {
      const needDraw = player.getHandcardLimit() - player.countCards("h");
      if (needDraw > 0) await player.draw(needDraw);
      const healCnt = player.storage._xymyQwfUsedCount || 0;
      player.storage._xymyQwfUsedCount = 0;
      if (healCnt > 0 && player.isIn() && player.isDamaged()) {
        await player.recover(healCnt);
      }
      if (player.storage._xymyPersonaDeferredDying && player.isIn()) {
        player.storage._xymyPersonaDeferredDying = false;
        if (player.hp <= 0) {
          player.storage._xymyPersonaResolvingDying = true;
          try {
            await player.dying();
          } finally {
            player.storage._xymyPersonaResolvingDying = false;
          }
        }
      }
    },
  },
  _xymy_makoto_kill_mission: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "dieAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return event.source === player && (player.storage._xymyFormSpecs === MAKOTO_FORMS || player.name === "xymy_c031" || player.hasSkill("xymy_qianwanfen", null, true, false) || player.hasSkill("xymy_rengweizhengjiu", null, true, false));
    },
    async content(event, trigger, player) {
      if (!player.storage._xymyMakotoMissionSuccess) {
        player.storage._xymyMakotoMissionSuccess = true;
        game.log(player, "达成结城理使命成功条件（杀死角色）：入魔后将恢复所有体力且首张伤害类牌不可响应！");
      }
    },
  },
  _xymy_makoto_enter_mo_bonus: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "xymyEnterFormAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return event.form === "mo" && Boolean(player.storage._xymyMakotoMissionSuccess);
    },
    async content(event, trigger, player) {
      if (player.hp < player.maxHp) {
        player.hp = player.maxHp;
        player.update();
        game.log(player, "使命成功入魔，体力恢复至上限", player.maxHp);
      }
      player.addSkill("xymy_makoto_mo_first_unresp");
    },
  },
  xymy_makoto_mo_first_unresp: {
    charlotte: true,
    mark: true,
    marktext: "绝",
    intro: { content: "使命成功入魔奖励：使用的首张伤害类牌不可被响应。" },
    trigger: { player: "useCard2" },
    forced: true,
    filter(event) {
      return Boolean(event.card && lib.xymyIsDamageClassCard(event.card));
    },
    async content(event, trigger, player) {
      player.removeSkill("xymy_makoto_mo_first_unresp");
      trigger.directHit.addArray(game.filterPlayer());
      trigger.nowuxie = true;
      game.log(player, "使命成功奖励生效，", trigger.card, "不可被响应！");
    },
  },
  _xymy_makoto_track_dmg_sources: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event.source && (player.name === "xymy_c031" || player.storage._xymyFormSpecs === MAKOTO_FORMS));
    },
    async content(event, trigger, player) {
      player.storage._xymyMakotoDmgSources = player.storage._xymyMakotoDmgSources || [];
      player.storage._xymyMakotoDmgSources.add(trigger.source);
    },
  },

  // -------- 幻态：--千万分的思念-- + The Fool --------
  xymy_qianwanfen: {
    trigger: { global: "phaseEnd" },
    forced: true,
    async content(event, trigger, player) {
      const cz = lib.xymyGetCentralZone();
      const haveSuits = new Set(cz.map((c) => get.suit(c)).filter((s) => s && s !== "none"));
      const miss = ["spade", "heart", "club", "diamond"].filter((s) => !haveSuits.has(s));
      const canFill = cz.length > 0 && miss.length > 0 && miss.every((s) => player.countCards("he", (c) => get.suit(c, player) === s) > 0);
      if (canFill) {
        const ok = await player.chooseBool(`--千万分的思念--：是否弃置缺失花色（${miss.map((s) => get.translation(s)).join("、")}）各一张牌，视为使用中央区一张牌？`)
          .set("ai", () => true).forResult();
        if (ok && ok.bool) {
          const toDisc = [];
          let aborted = false;
          for (const s of miss) {
            const pick = await player.chooseCard("he", 1, true, (c) => get.suit(c, player) === s && !toDisc.includes(c), `选择一张${get.translation(s)}牌弃置以补齐中央区花色`).forResult();
            if (pick?.cards?.[0]) toDisc.push(pick.cards[0]);
            else { aborted = true; break; }
          }
          if (!aborted && toDisc.length === miss.length) {
            await player.discard(toDisc);
            const usableCz = cz.filter((c) => {
              const vc = c.nature ? { name: c.name, nature: c.nature, isCard: true } : { name: c.name, isCard: true };
              const canTimes = _status.currentPhase !== player || lib.filter.cardUsable(vc, player);
              return canTimes && lib.xymyCanUseForce(player, vc, false);
            });
            if (usableCz.length && player.isIn()) {
              const bRes = await player.chooseButton(["--千万分的思念--：选择中央区一张牌视为使用", usableCz], true).forResult();
              const chosen = bRes?.links?.[0] || usableCz[0];
              const vc = chosen.nature ? { name: chosen.name, nature: chosen.nature, isCard: true } : { name: chosen.name, isCard: true };
              const uRes = await player.chooseUseTarget({ card: vc, forced: false, addCount: true }).forResult();
              if (uRes && uRes.bool) {
                player.storage._xymyQwfUsedCount = (player.storage._xymyQwfUsedCount || 0) + 1;
              }
            }
          }
        }
      }
      // 若为你的命运回合结束，退幻（摸牌至上限、每因此技能用1牌回1血、结算延迟濒死）
      if (trigger.player === player && trigger.getParent("phase", true)?._xymyIsFateTurn && player.isIn()) {
        await lib.xymyExitForm(player, "huan");
      }
    },
  },
  xymy_thefool: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      return player.countCards("h", (c) => lib.xymyIsDamageClassCard(c)) > 0 && game.hasPlayer((p) => p !== player && p.isIn());
    },
    filterTarget(card, player, target) {
      return target !== player;
    },
    selectTarget: 1,
    async content(event, trigger, player) {
      const other = event.targets[0];
      const dmgCards = player.getCards("h", (c) => lib.xymyIsDamageClassCard(c));
      if (!dmgCards.length || !other.isIn()) return;
      await player.discard(dmgCards);

      const o1 = "①令对方无次数限制视为对你使用其中半数牌（向下取整），然后你入魔";
      const o2 = "②对对方以外的角色使用那些牌，每有1张未能使用，你失去1点体力";
      const p1Res = await player.chooseControl(o1, o2).set("prompt", `The Fool：你与${get.translation(other)}各选一项`).set("ai", () => o1).forResult();
      const p2Res = await other.chooseControl(o1, o2).set("prompt", `The Fool：你与${get.translation(player)}各选一项`).set("ai", () => o2).forResult();
      const choices = [
        { actor: player, opp: other, pick: p1Res?.control === o2 ? 2 : 1 },
        { actor: other, opp: player, pick: p2Res?.control === o2 ? 2 : 1 },
      ];

      for (const { actor, opp, pick } of choices) {
        if (!actor.isIn()) continue;
        if (pick === 1) {
          const half = Math.floor(dmgCards.length / 2);
          if (half > 0 && opp.isIn() && actor.isIn()) {
            let toUse = dmgCards.slice(0, half);
            if (dmgCards.length > half) {
              const b = await actor.chooseButton([`The Fool①：选择 ${half} 张牌令${get.translation(opp)}视为对你使用`, dmgCards], half, true).forResult();
              if (b?.links?.length) toUse = b.links;
            }
            for (const dc of toUse) {
              if (!opp.isIn() || !actor.isIn()) break;
              const vc = dc.nature ? { name: dc.name, nature: dc.nature, isCard: true } : { name: dc.name, isCard: true };
              if (lib.filter.targetEnabled(vc, opp, actor)) {
                await opp.useCard(vc, actor, false);
              }
            }
          }
          if (actor.isIn() && (actor === player || actor.storage._xymyFormSpecs === MAKOTO_FORMS)) {
            await lib.xymyEnterForm(actor, "mo", MAKOTO_FORMS);
          }
        } else {
          let unused = 0;
          for (const dc of dmgCards) {
            if (!actor.isIn()) break;
            const vc = dc.nature ? { name: dc.name, nature: dc.nature, isCard: true } : { name: dc.name, isCard: true };
            const validTargets = game.filterPlayer(
              (t) => t.isIn() && t !== opp && lib.filter.targetInRange(vc, actor, t) && lib.filter.targetEnabled(vc, actor, t)
            );
            if (!validTargets.length || !lib.filter.cardEnabled(vc, actor, "forceEnable")) {
              unused++;
              continue;
            }
            const info = lib.card[vc.name];
            const sel = info ? (typeof info.selectTarget === "function" ? info.selectTarget() : info.selectTarget) : 1;
            if (sel === -1) {
              const ok = await actor.chooseBool(`The Fool②：是否对${get.translation(opp)}以外的目标使用【${get.translation(vc)}】？`)
                .set("ai", () => true).forResult();
              if (ok && ok.bool) {
                await actor.useCard(vc, validTargets.sortBySeat(actor), false);
              } else {
                unused++;
              }
            } else {
              const tPick = await actor.chooseTarget(
                1,
                `The Fool②：对${get.translation(opp)}以外的角色使用【${get.translation(vc)}】（取消则视为未能使用并失1体力）`,
                (c, p, t) => validTargets.includes(t)
              ).set("ai", (t) => get.effect(t, vc, actor, actor)).forResult();
              if (tPick && tPick.bool && tPick.targets && tPick.targets.length) {
                await actor.useCard(vc, tPick.targets[0], false);
              } else {
                unused++;
              }
            }
          }
          if (unused > 0 && actor.isIn()) {
            await actor.loseHp(unused);
          }
        }
      }
    },
    ai: { order: 7, result: { target: -1 } },
  },

  // -------- 魔态：--究竟在何处呢 + Death --------
  xymy_jiujinghechu: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      const cands = lib.xymyGetPrintableCards().filter((entry) => {
        const vc = entry[3] ? { name: entry[2], nature: entry[3], isCard: true } : { name: entry[2], isCard: true };
        return lib.xymyCanUseForce(player, vc, true);
      });
      if (!cands.length) return;
      const btn = await player.chooseButton(
        ["--究竟在何处呢：选择任意一张牌不受距离次数限制视为使用", [cands, "vcard"]],
        true
      ).set("ai", (b) => {
        const vc = b.link[3] ? { name: b.link[2], nature: b.link[3], isCard: true } : { name: b.link[2], isCard: true };
        return player.getUseValue(vc);
      }).forResult();
      const link = btn?.links?.[0] || cands[0];
      const name = link[2];
      const nature = link[3] || "";
      const vc = nature ? { name, nature, isCard: true } : { name, isCard: true };
      const uRes = await player.chooseUseTarget({ card: vc, forced: true, addCount: false, filterTarget(card, p, t) { return lib.filter.targetEnabled(card, p, t); } }).forResult();
      if (!uRes || !uRes.bool || !player.isIn()) return;

      // 结算后翻开牌堆顶置入弃牌堆直到翻到同名牌（空牌堆洗牌继续；一旦所有非装备伤害类牌名均存于弃牌堆则立刻死亡！）
      let guard = 0;
      let matched = false;
      while (player.isIn() && guard < 300) {
        guard++;
        if (!ui.cardPile.firstChild) {
          game.washCard();
          if (!ui.cardPile.firstChild) break;
        }
        const top = get.cards(1);
        if (!top || !top.length) break;
        const c = top[0];
        await game.cardsDiscard([c]);
        if (allNonEquipDmgInDiscardPile()) {
          game.log(player, "【--究竟在何处呢】使命失败：所有伤害类牌均已存在于弃牌堆，结城理死亡！");
          await player.die();
          return;
        }
        if (c.name === name) {
          matched = true;
          break;
        }
      }
      if (matched && player.isIn()) {
        await player.draw(2);
      }
    },
    ai: { order: 8, result: { player: 1.5 } },
    group: ["xymy_jiujinghechu_fail_watch"],
  },
  xymy_jiujinghechu_fail_watch: {
    trigger: { global: ["loseAfter", "cardsDiscardAfter"] },
    forced: true,
    filter(event, player) {
      return player.isIn() && player.storage._xymyCurForm === "mo" && allNonEquipDmgInDiscardPile();
    },
    async content(event, trigger, player) {
      game.log(player, "【--究竟在何处呢】使命失败：所有伤害类牌均已存在于弃牌堆，结城理死亡！");
      await player.die();
    },
  },
  xymy_death: {
    locked: true,
    trigger: { source: "damageSource" },
    forced: true,
    filter(event) {
      return Boolean(event.card && get.color(event.card) === "black" && event.player && event.player.isIn() && event.player.countEmptySlot ? true : Boolean(event.card && get.color(event.card) === "black" && event.player && event.player.isIn()));
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      const enabledSlots = [1, 2, 3, 4, 5].filter((n) => !target.isDisabled(n));
      if (!enabledSlots.length) return;
      const slotLabels = { 1: "武器栏", 2: "防具栏", 3: "+1马栏", 4: "-1马栏", 5: "宝物栏" };
      const opts = enabledSlots.map((n) => slotLabels[n]);
      const pick = await target.chooseControl(opts)
        .set("prompt", "Death：选择废除你的一个装备栏（直至结城理退魔）")
        .set("ai", () => opts[opts.length - 1]).forResult();
      const idx = opts.indexOf(pick?.control);
      const slotNum = enabledSlots[idx >= 0 ? idx : 0];
      await target.disableEquip(slotNum);
      player.storage._xymyDeathAbolished = player.storage._xymyDeathAbolished || [];
      player.storage._xymyDeathAbolished.push({ target, slot: slotNum });
    },
    group: ["xymy_death_exit_dmg", "xymy_death_on_die"],
  },
  xymy_death_exit_dmg: {
    trigger: { player: "damageEnd" },
    forced: true,
    filter(event, player) {
      return player.storage._xymyCurForm === "mo";
    },
    async content(event, trigger, player) {
      player.storage._xymyDeathDmgCnt = (player.storage._xymyDeathDmgCnt || 0) + 1;
      if (player.storage._xymyDeathDmgCnt >= 2 && player.isIn()) {
        player.storage._xymyDeathDmgCnt = 0;
        await lib.xymyExitForm(player, "mo");
      }
    },
  },
  _xymy_death_restore_on_exit: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "xymyExitFormAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return event.exitedForm === "mo" && Array.isArray(player.storage._xymyDeathAbolished) && player.storage._xymyDeathAbolished.length > 0;
    },
    async content(event, trigger, player) {
      const list = player.storage._xymyDeathAbolished.splice(0);
      for (const { target, slot } of list) {
        if (target && target.isIn() && target.isDisabled(slot)) {
          await target.enableEquip(slot);
        }
      }
    },
  },
  xymy_death_on_die: {
    trigger: { player: "die" },
    forced: true,
    forceDie: true,
    filter(event, player) {
      return (player.storage._xymyMakotoDmgSources || []).some((p) => p && p.isIn());
    },
    async content(event, trigger, player) {
      const cands = (player.storage._xymyMakotoDmgSources || []).filter((p) => p && p.isIn());
      if (!cands.length) return;
      let target = cands[0];
      if (cands.length > 1) {
        const tRes = await player.chooseTarget(1, true, "Death：选择一名对你造成过伤害的角色，令其跳过之后的所有询问", (c, p, t) => cands.includes(t))
          .set("ai", (t) => -get.attitude(player, t)).forResult();
        if (tRes?.targets?.[0]) target = tRes.targets[0];
      }
      target.addSkill("xymy_skip_all_prompts");
      game.log(player, "发动【Death】，令", target, "永久跳过之后的所有询问！");
    },
  },

  /* ========================================================================
   * 6. 三角初华（xymy_c101）：隐语繁星 + 无悲之愿
   * ======================================================================== */
  xymy_yinyufanxing: {
    trigger: { global: "useCard" },
    filter(event) {
      return Boolean(event._xymyFromMingzhi && !event._xymyUikaYinyuUsed);
    },
    async cost(event, trigger, player) {
      trigger._xymyUikaYinyuUsed = true;
      event.result = { bool: true };
    },
    async content(event, trigger, player) {
      await runUikaYinyu(player);
    },
    group: ["xymy_yinyufanxing_visible_eff", "xymy_yinyufanxing_judge_eff"],
  },
  xymy_yinyufanxing_visible_eff: {
    trigger: { global: "useSkillAfter" },
    filter(event) {
      const sk = event.skill;
      return Boolean(sk && lib.skill[sk]?.equipSkill && !event._xymyUikaYinyuUsed);
    },
    async cost(event, trigger) {
      trigger._xymyUikaYinyuUsed = true;
      event.result = { bool: true };
    },
    async content(event, trigger, player) {
      await runUikaYinyu(player);
    },
  },
  xymy_yinyufanxing_judge_eff: {
    trigger: { global: "phaseJudgeAfter" },
    filter(event) {
      return Boolean(event.card && !event.cancelled && !event._xymyUikaYinyuUsed);
    },
    async cost(event, trigger) {
      trigger._xymyUikaYinyuUsed = true;
      event.result = { bool: true };
    },
    async content(event, trigger, player) {
      await runUikaYinyu(player);
    },
  },

  xymy_wubeizhiyuan: {
    locked: true,
    mark: true,
    marktext: "愿",
    intro: {
      content(st, p) {
        return p.storage.xymy_uika_rhythm
          ? "当前韵律：②（使用牌不受距离次数限制；转韵条件：有角色濒死）"
          : `当前韵律：①（攻击范围始终为全场明置牌数之和=${countAllRevealedHandCards()}；转韵条件：场上可见牌有3种类型）`;
      },
    },
    init(player) {
      if (player.storage.xymy_uika_rhythm === undefined) player.storage.xymy_uika_rhythm = 0;
      player.markSkill("xymy_wubeizhiyuan");
    },
    mod: {
      attackRange(player) {
        if (!player.storage.xymy_uika_rhythm) {
          return countAllRevealedHandCards();
        }
      },
      targetInRange(card, player) {
        if (player.storage.xymy_uika_rhythm) return true;
      },
      cardUsable(card, player) {
        if (player.storage.xymy_uika_rhythm) return Infinity;
      },
    },
    trigger: { global: "phaseBeginStart" },
    forced: true,
    async content(event, trigger, player) {
      const j = await player.judge().forResult();
      if (!j || !j.card || !player.isIn()) return;
      const jColor = j.color || get.color(j.card);
      const ok = await player.chooseBool(`无悲之愿：是否获得判定牌${get.translation(j.card)}并明置之？`)
        .set("ai", () => true).forResult();
      if (ok && ok.bool && player.isIn()) {
        await player.gain(j.card, "gain2");
        if (player.getCards("h").includes(j.card)) {
          lib.xymyRevealHand(player, [j.card]);
        }
      }
      if (!player.isIn() || !jColor) return;
      const sameColorUnrev = player.getCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")) && lib.xymyMatchColor(c, jColor, player));
      if (sameColorUnrev.length > 0) {
        const mRes = await player.chooseCard(
          "h",
          1,
          false,
          (c) => sameColorUnrev.includes(c),
          `无悲之愿：是否明置一张${get.translation(jColor)}手牌？`
        ).set("ai", (c) => 7 - get.value(c, player)).forResult();
        if (mRes && mRes.bool && mRes.cards && mRes.cards.length) {
          lib.xymyRevealHand(player, mRes.cards);
          await player.showCards(mRes.cards, `${get.translation(player)} 明置了同颜色手牌（无悲之愿）`);
        }
      }
    },
    group: [
      "xymy_wubeizhiyuan_suit_reset",
      "xymy_wubeizhiyuan_suit_track",
      "xymy_wubeizhiyuan_suit_conceal",
      "xymy_wubeizhiyuan_turn_1to2",
      "xymy_wubeizhiyuan_turn_2to1",
    ],
  },
  xymy_wubeizhiyuan_suit_reset: {
    trigger: { global: "phaseBeginStart" },
    priority: 200,
    forced: true,
    silent: true,
    async content() {
      _status._xymyUikaTurnSuits = {};
    },
  },
  xymy_wubeizhiyuan_suit_track: {
    trigger: { global: "useCard" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && !event._xymyUikaSuitTracked);
    },
    async content(event, trigger) {
      trigger._xymyUikaSuitTracked = true;
      const s = get.suit(trigger.card, trigger.player);
      if (!s || s === "none") return;
      _status._xymyUikaTurnSuits = _status._xymyUikaTurnSuits || {};
      const cnt = (_status._xymyUikaTurnSuits[s] || 0) + 1;
      _status._xymyUikaTurnSuits[s] = cnt;
      trigger._xymyUikaSuitCount = cnt;
    },
  },
  xymy_wubeizhiyuan_suit_conceal: {
    trigger: { global: "useCard" },
    priority: 80,
    forced: true,
    filter(event, player) {
      if ((event._xymyUikaSuitCount || 0) < 2) return false;
      return player.countCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")) > 0;
    },
    async content(event, trigger, player) {
      const rev = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
      if (!rev.length) return;
      const pick = await player.chooseCard(
        "h",
        1,
        true,
        (c) => rev.includes(c),
        "无悲之愿：本回合该花色非首次使用，须暗置你的一张明置手牌"
      ).set("ai", (c) => get.value(c, player)).forResult();
      if (pick?.cards?.length) {
        await lib.xymyConcealHand(player, pick.cards);
      }
    },
  },
  xymy_wubeizhiyuan_turn_1to2: {
    trigger: { global: ["equipAfter", "addJudgeAfter", "showCardsAfter", "useCardAfter", "gainAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      if (player.storage.xymy_uika_rhythm) return false;
      return getFieldVisiblePrimaryTypes().size >= 3;
    },
    async content(event, trigger, player) {
      await lib.xymyTurnYunlv(player, "xymy_wubeizhiyuan");
    },
  },
  xymy_wubeizhiyuan_turn_2to1: {
    trigger: { global: "dying" },
    forced: true,
    filter(event, player) {
      return Boolean(player.storage.xymy_uika_rhythm);
    },
    async content(event, trigger, player) {
      await lib.xymyTurnYunlv(player, "xymy_wubeizhiyuan");
    },
  },
};

export const crossFgoP3EndTranslate = {
  // 萤石
  xymy_fluo_mark: "小惊喜",
  xymy_xiaojingxi: "小惊喜",
  xymy_xiaojingxi_after: "小惊喜",
  xymy_xiaojingxi_info: "其他角色的回合开始时，你可扣置任意张手牌于其判定区（仅你可见）；有这些牌的角色使用牌结算后，若类型与其扣置牌有相同，你可弃置其一张扣置牌并依次执行使用牌牌名字数对应项：①②视为对其不受距离限制使用那张被弃置牌；②③④⑤翻面并摸三张牌；④⑤将牌堆顶至多2张牌扣置。",
  xymy_dianfengnaoju: "巅峰闹剧",
  xymy_dianfeng_black_used: "巅峰闹剧",
  xymy_dianfeng_round_reset: "巅峰闹剧",
  xymy_dianfeng_track_judge: "巅峰闹剧",
  xymy_dianfeng_track_draw: "巅峰闹剧",
  xymy_dianfeng_track_use: "巅峰闹剧",
  xymy_dianfeng_track_discard: "巅峰闹剧",
  xymy_dianfeng_round_end: "巅峰闹剧",
  xymy_dianfengnaoju_info: "锁定技，你翻面时防御距离+1，且每回合首次受到黑色牌的伤害-1；轮次结束时若你本轮有阶段未执行，你须翻面并执行之，且你可重铸场上『小惊喜』扣置的牌将等量阶段改为任意阶段。",

  // 宵崎奏
  xymy_weichanshengxian: "微颤的声弦",
  xymy_weichanshengxian_melt: "微颤的声弦",
  xymy_weichanshengxian_track_gain: "微颤的声弦",
  xymy_weichanshengxian_track_dmg: "微颤的声弦",
  xymy_weichanshengxian_after: "微颤的声弦",
  xymy_weichanshengxian_info: "韵律技，你可以熔铸X张手牌以视为使用或打出一张本回合未使用过的即时牌：①若此牌令你获得牌数大于1或造成伤害，须重置『迷失的世界』；②结算后『迷失的世界』一项视为未发动过。（X为『迷失的世界』未发动过的项数）",
  xymy_mishishijie: "迷失的世界",
  xymy_mishishijie_info: "有角色受到伤害时，你可令其执行第伤害值项：①分发牌堆顶X张牌；②该伤害-1，观看并弃置伤害来源一张手牌；③其增加1点实勾玉或令此项删去/序号数-1；其可令你恢复1点体力以令你执行不同的一项。转韵：所有选项状态全部变为“发动过”或全部变为“未发动过”。",

  // 久远寺有珠
  xymy_wondersnatch: "ワンダースナッチ",
  xymy_wondersnatch_watch: "ワンダースナッチ",
  xymy_ws_prevent_dmg: "ワンダースナッチ",
  xymy_ws_phase_after: "ワンダースナッチ",
  xymy_ws_own_phase: "ワンダースナッチ",
  xymy_ws_population_check: "ワンダースナッチ",
  xymy_wondersnatch_info: "回合技，有角色被目标数不唯一的牌指定时，你可令其选择是否弃置一张牌并取消对其的目标。然后直到其的下个回合开始：若存活并在场的人数大于2，其始终调离；有伤害被造成时，其可于本回合调回并防止之。",
  xymy_yorunokyouen: "夜の飨宴",
  xymy_yorunokyouen_info: "有角色登场后，你可以令其中一名登场角色失去1点体力并视为使用1张目标数大于1的牌。结算后你摸造成伤害值张牌。",

  // 理查一世
  xymy_excalibur: "Excalibur（伪）",
  xymy_excalibur_info: "锁定技，你的武器栏变为攻击范围+1（不可装备武器）；你使用伤害类牌时，可熔铸任意数量花色不同的手牌并可重复的选择X项：①伤害或目标+1；②令这张牌无距离次数限制；③令之不可响应。（X为弃置的花色种类数）",
  xymy_baibanjizu: "百般骥足",
  xymy_baibanjizu_restore: "百般骥足",
  xymy_baibanjizu_info: "有即时牌结算后，你可弃置一张牌，然后声明一种花色并进行一次判定，若二者相同，你可将那张弃置牌视为那张即时牌使用，否则你须直至下个回合开始时失去此技能。",

  // 结城理（三形态）
  xymy_rengweizhengjiu: "仍未拯救的--",
  xymy_rengweizhengjiu_info: "使命技，每轮最后一个额定回合结束时，你分配2点伤害（优先令你濒死），然后你将手牌调整至全场体力上限之和后入幻。",
  xymy_persona: "Persona!",
  xymy_persona_defer_dying: "Persona!",
  xymy_persona_info: "锁定技，你可使用其他角色未满的手牌上限，濒死结算延迟至你退幻，你每受到1点伤害，于本轮获得1个命运回合。",
  xymy_qianwanfen: "--千万分的思念--",
  xymy_qianwanfen_info: "每回合结束时，你可补齐中央区缺失的花色以视为使用中央区一张牌。若为你的命运回合，你退幻并摸牌至手牌上限。你每因此技能使用一张牌则于退幻时恢复1点体力。成功：你杀死角色，你入魔后恢复所有体力，使用的首张伤害类牌不能被响应。",
  xymy_thefool: "The Fool",
  xymy_thefool_info: "出牌阶段限一次，你可弃置手牌中所有伤害类牌，然后与一名其他角色各选1项：①令对方不受次数限制的视为对你使用其中半数牌（向下取整），然后你入魔；②对对方以外的角色使用那些牌，每有1张未能使用，你失去1点体力。",
  xymy_jiujinghechu: "--究竟在何处呢",
  xymy_jiujinghechu_fail_watch: "--究竟在何处呢",
  xymy_jiujinghechu_info: "出牌阶段限一次，你可不受距离次数限制的视为使用1张牌。结算后，你从牌堆顶翻开牌并置入弃牌堆，直到你以此法使用的牌名被置入弃牌堆，然后你摸两张牌。失败：所有非装备伤害类牌名均存在于弃牌堆，你死亡。",
  xymy_death: "Death",
  xymy_death_exit_dmg: "Death",
  xymy_death_on_die: "Death",
  xymy_makoto_mo_first_unresp: "使命成功·不可响应",
  xymy_death_info: "锁定技，你的黑色牌造成伤害后，目标须废除其1个装备栏直到你退魔；你受到2次伤害后退魔；你死亡时，令一名对你造成过伤害的角色跳过其之后的所有询问。",

  // 三角初华
  xymy_yinyufanxing: "隐语繁星",
  xymy_yinyufanxing_visible_eff: "隐语繁星",
  xymy_yinyufanxing_judge_eff: "隐语繁星",
  xymy_yinyufanxing_info: "一张明置牌被使用或可见牌的效果触发时，你可明置一张牌堆顶的牌（留于牌堆顶，被获得时保留明置）或一名角色手牌后，将一张手牌视为与之同类的牌使用之。",
  xymy_wubeizhiyuan: "无悲之愿",
  xymy_wubeizhiyuan_suit_reset: "无悲之愿",
  xymy_wubeizhiyuan_suit_track: "无悲之愿",
  xymy_wubeizhiyuan_suit_conceal: "无悲之愿",
  xymy_wubeizhiyuan_turn_1to2: "无悲之愿",
  xymy_wubeizhiyuan_turn_2to1: "无悲之愿",
  xymy_wubeizhiyuan_info: "锁定技，韵律技，每种花色每回合非第一次使用时，你暗置一张牌；①你的攻击范围始终为所有角色明置牌数之和；②你使用牌不受距离次数限制；一个回合开始时你进行一次判定，可获得判定牌并明置之，然后你可明置一张同颜色牌。转韵：①场上可见牌有3种类型；②有角色濒死。",
};

import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 星际开拓 · 第二分包（10名实装 + 黄泉暂隐藏）
 *  - xymy_c123 阿格莱雅：盈虚无常的金线 + 漆黑苦难的织者
 *  - xymy_c124 星期日：荆棘的静修所 + 群星喧哗之始
 *  - xymy_c125 乱破：忍术·七转八起 + 忍道·极·爱死天流
 *  - xymy_c126 知更鸟：孤星的眼泪 + 倒悬的弦宫
 *  - xymy_c127 花火：叙述性诡计 + 游戏人间（隐匿技）
 *  - xymy_c128 波提欧：扬尘孤星 + 绝命对峙
 *  - xymy_c129 黄泉：3/3 暂隐藏（待“残梦”牌池补全）
 *  - xymy_c130 银枝：纯粹高洁宣言 + 驻「我」华庭，授予至勋
 *  - xymy_c131 真理医生：精神助产术 + 三段悖论
 *  - xymy_c132 翡翠：恣肆吞并的担保 + 堕此欲渊，立此狱契
 *  - xymy_c133 砂金：囚徒博弈 + 轮盘勋爵
 */

const FIB_SET = new Set([1, 2, 3, 5, 8, 13]);

function sameGeneralState(a, b) {
  if (!a || !b) return false;
  return a.isLinked() === b.isLinked() && a.isTurnedOver() === b.isTurnedOver();
}

function checkTripleSameAround(target) {
  const ring = lib.xymyGetSeatRing();
  if (ring.length < 3) return false;
  const idx = ring.indexOf(target);
  if (idx < 0) return false;
  const n = ring.length;
  const checkAt = (i) => {
    const cur = ring[(i + n) % n];
    const prev = ring[(i - 1 + n) % n];
    const next = ring[(i + 1) % n];
    return sameGeneralState(cur, prev) && sameGeneralState(cur, next);
  };
  return checkAt(idx) || checkAt(idx - 1) || checkAt(idx + 1);
}

// ============================================================================
// 翡翠暂时替换手牌区共享工具
// ============================================================================
async function startJadeContract(jade, target, expireMode) {
  if (!jade || !jade.isIn() || !target || !target.isIn()) return false;
  if (target.storage._xymyJadeContract) {
    await endJadeContract(target);
  }

  const prevBlack = lib.xymyGetPrevCentralZone().filter((c) => get.color(c) === "black");
  const jadeHand = jade.getCards("h").slice();
  const top1 = ui.cardPile && ui.cardPile.firstChild ? [ui.cardPile.firstChild] : [];
  const bot3 = ui.cardPile ? Array.from(ui.cardPile.childNodes).slice(-3).filter((c) => !top1.includes(c)) : [];

  const zoneOpts = [
    ["1", `①上回合中央区黑牌（${prevBlack.length}张）`],
    ["2", `②翡翠的手牌区（${jadeHand.length}张）`],
    ["3", `③牌堆顶1张牌（${top1.length}张）`],
    ["4", `④牌堆底3张牌（${bot3.length}张）`],
  ];
  const chooser = expireMode === "turnEnd" ? target : jade;
  const pick = await chooser.chooseButton(
    ["恣肆吞并的担保：选择两个区域暂时替换手牌区", [zoneOpts, "textbutton"]],
    2,
    true
  ).set("ai", (b) => {
    if (b.link === "4") return 4;
    if (b.link === "2") return 3;
    if (b.link === "1") return prevBlack.length;
    return 2;
  }).forResult();
  const chosenZones = pick?.links?.length === 2 ? pick.links.slice() : ["3", "4"];

  // 1. 将目标原手牌暂存至 ui.special（原手牌区）
  const origHand = target.getCards("h").slice();
  if (origHand.length) {
    const loseOrig = target.lose(origHand, ui.special);
    loseOrig._xymyJadeSwap = true;
    await loseOrig;
  }

  // 2. 收集所选两个区域的牌置入目标临时手牌区
  const borrowed = [];
  const addBorrowed = async (cards, fromZone, origOwner = null) => {
    for (const c of cards) {
      if (!c || get.itemtype(c) !== "card") continue;
      if (origOwner && origOwner.isIn() && origOwner.getCards("h").includes(c)) {
        const l = origOwner.lose([c], ui.special);
        l._xymyJadeSwap = true;
        await l;
      }
      c._xymyJadeBorrowMeta = { jade, target, fromZone, origOwner };
      borrowed.push(c);
    }
  };

  if (chosenZones.includes("1")) await addBorrowed(prevBlack, 1, null);
  if (chosenZones.includes("2") && jade !== target) await addBorrowed(jadeHand, 2, jade);
  else if (chosenZones.includes("2") && jade === target) {
    // 翡翠选自己且选②：将原手牌放回作为自己手牌区的一部分
    for (const c of origHand.splice(0)) {
      c._xymyJadeBorrowMeta = { jade, target, fromZone: 2, origOwner: jade };
      borrowed.push(c);
    }
  }
  if (chosenZones.includes("3")) {
    const tCards = get.cards(1);
    await addBorrowed(tCards, 3, null);
  }
  if (chosenZones.includes("4")) {
    const bCards = get.bottomCards(3);
    await addBorrowed(bCards, 4, null);
  }

  target.storage._xymyJadeContract = {
    jade,
    zones: chosenZones,
    origHand,
    expireMode, // "turnEnd" | "targetNextTurnEnd"
    seenTargetTurn: false,
  };
  target.addSkill("xymy_jade_contract_state");
  target.markSkill("xymy_jade_contract_state");

  if (borrowed.length) {
    const g = target.gain(borrowed, "gain2");
    g._xymyJadeSwap = true;
    await g;
    for (const c of borrowed) {
      if (c.addGaintag) c.addGaintag("xymy_jade_borrowed");
    }
  }
  game.log(target, "进入了翡翠【恣肆吞并的担保】暂时替换手牌区状态（暂存原手牌", origHand.length, "张，借用", borrowed.length, "张）");
  return true;
}

async function endJadeContract(target) {
  if (!target || !target.storage._xymyJadeContract) return;
  const ct = target.storage._xymyJadeContract;
  delete target.storage._xymyJadeContract;
  target.removeSkill("xymy_jade_contract_state");

  // 1. 将目标手牌中未使用的借用牌归还各自原区域
  const curHand = target.getCards("h").slice();
  const stillBorrowed = curHand.filter((c) => c._xymyJadeBorrowMeta && c._xymyJadeBorrowMeta.target === target);
  if (stillBorrowed.length) {
    const l = target.lose(stillBorrowed, ui.special);
    l._xymyJadeSwap = true;
    await l;
    const toJade = [];
    const toTop = [];
    const toBot = [];
    const toDisc = [];
    for (const c of stillBorrowed) {
      const meta = c._xymyJadeBorrowMeta;
      delete c._xymyJadeBorrowMeta;
      if (c.removeGaintag) c.removeGaintag("xymy_jade_borrowed");
      if (meta.fromZone === 2 && meta.origOwner && meta.origOwner.isIn()) toJade.push(c);
      else if (meta.fromZone === 3) toTop.push(c);
      else if (meta.fromZone === 4) toBot.push(c);
      else toDisc.push(c);
    }
    if (toJade.length && ct.jade && ct.jade.isIn()) {
      const gj = ct.jade.gain(toJade, "gain2");
      gj._xymyJadeSwap = true;
      await gj;
    }
    for (let i = toTop.length - 1; i >= 0; i--) ui.cardPile.insertBefore(toTop[i], ui.cardPile.firstChild);
    for (const bc of toBot) ui.cardPile.appendChild(bc);
    if (toDisc.length) await game.cardsDiscard(toDisc);
  }

  // 2. 归还原手牌区所有牌
  const orig = (ct.origHand || []).filter((c) => c && get.itemtype(c) === "card");
  if (orig.length && target.isIn()) {
    const gr = target.gain(orig, "gain2");
    gr._xymyJadeSwap = true;
    await gr;
  } else if (orig.length) {
    await game.cardsDiscard(orig);
  }
  game.log(target, "结束了【恣肆吞并的担保】，恢复原手牌区");
}

export const hsrPenaconyTravelersIpcSkills = {
  /* ========================================================================
   * 1. 阿格莱雅（xymy_c123）：盈虚无常的金线 + 漆黑苦难的织者
   * ======================================================================== */
  xymy_yingxuwuchang: {
    enable: "phaseUse",
    position: "h",
    selectCard: 1,
    filterCard(card) {
      return !lib.xymyIsLinkedCard(card);
    },
    selectTarget: 1,
    filterTarget(card, player, target) {
      return lib.filter.targetEnabled({ name: "tiesuo", isCard: true }, player, target);
    },
    filter(event, player) {
      return player.getCards("h").some((c) => !lib.xymyIsLinkedCard(c));
    },
    check(card) {
      return 6 - get.value(card);
    },
    async content(event, trigger, player) {
      const card = event.cards[0];
      const target = event.targets[0];
      if (!card || !target || !target.isIn()) return;
      lib.xymyLinkHandCards(player, [card]);
      const wasLinked = target.isLinked();
      await player.useCard({ name: "tiesuo", isCard: true }, [target], false);
      if (!player.isIn()) return;
      if (wasLinked && !target.isLinked()) {
        player.addSkill("xymy_aglaea_next_unresp");
        game.log(player, "重置了", target, "的连环状态，下张使用的横置牌不可被响应！");
      }
      if (target.isIn() && checkTripleSameAround(target)) {
        player.addSkill("xymy_aglaea_next_thunder");
        game.log(player, "令武将牌状态与上下家相同，下一次造成的伤害变为雷属性伤害！");
      }
    },
    ai: { order: 7.5, result: { target: -0.5 } },
  },
  xymy_aglaea_next_unresp: {
    charlotte: true,
    mark: true,
    marktext: "线",
    intro: { content: "盈虚无常的金线：你使用的下一张横置牌不可被响应。" },
    trigger: { player: "useCard2" },
    forced: true,
    filter(event) {
      return Boolean(event._xymyFromHengzhi);
    },
    async content(event, trigger, player) {
      player.removeSkill("xymy_aglaea_next_unresp");
      trigger.directHit.addArray(game.filterPlayer());
      trigger.nowuxie = true;
      game.log(player, "【盈虚无常的金线】生效，此横置牌不可被响应！");
    },
  },
  xymy_aglaea_next_thunder: {
    charlotte: true,
    mark: true,
    marktext: "雷",
    intro: { content: "盈虚无常的金线：你下一次造成的伤害变为雷属性伤害。" },
    trigger: { source: "damageBegin1" },
    priority: 150,
    forced: true,
    async content(event, trigger, player) {
      player.removeSkill("xymy_aglaea_next_thunder");
      game.setNature(trigger, "thunder");
      game.log(player, "【盈虚无常的金线】生效，此伤害变为雷属性伤害！");
    },
  },

  xymy_qiheikunan: {
    locked: true,
    trigger: { player: "useCardBefore" },
    priority: 250,
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.some((c) => lib.xymyIsLinkedCard(c));
    },
    async content(event, trigger) {
      trigger._xymyFromHengzhi = true;
    },
    group: ["xymy_qiheikunan_linked", "xymy_qiheikunan_unlinked", "xymy_qiheikunan_dmg"],
  },
  xymy_qiheikunan_linked: {
    locked: true,
    trigger: { player: "useCardToPlayered" },
    forced: true,
    filter(event) {
      return Boolean(event.getParent()._xymyFromHengzhi && event.target && event.target.isIn() && event.target.isLinked());
    },
    async content(event, trigger, player) {
      const target = trigger.target;
      const o1 = `令${get.translation(player)}摸一张牌`;
      const o2 = "该牌造成的属性伤害对你+1";
      const pick = await target.chooseControl(o1, o2)
        .set("prompt", "漆黑苦难的织者：你处于横置状态，选择一项")
        .set("ai", () => (lib.xymyIsDamageClassCard(trigger.card) ? o1 : o2)).forResult();
      if (pick?.control === o1) {
        await player.draw(1);
      } else {
        const u = trigger.getParent();
        u._xymyAglaeaElemPlus = u._xymyAglaeaElemPlus || [];
        u._xymyAglaeaElemPlus.add(target);
      }
    },
  },
  xymy_qiheikunan_unlinked: {
    locked: true,
    trigger: { player: "useCard2" },
    priority: 50,
    forced: true,
    filter(event, player) {
      if (!event._xymyFromHengzhi) return false;
      return game.hasPlayer((t) => t.isIn() && !t.isLinked() && !(event.targets || []).includes(t) && lib.filter.targetEnabled(event.card, player, t));
    },
    async content(event, trigger, player) {
      const cands = game.filterPlayer((t) => t.isIn() && !t.isLinked() && !(trigger.targets || []).includes(t) && lib.filter.targetEnabled(trigger.card, player, t)).sortBySeat(player);
      for (const t of cands) {
        if (!player.isIn() || !t.isIn()) break;
        if (player.isDamaged()) {
          const o1 = `令${get.translation(player)}回复1点体力`;
          const o2 = "成为此牌的额外目标";
          const pick = await t.chooseControl(o1, o2)
            .set("prompt", `漆黑苦难的织者：是否令${get.translation(player)}回复1点体力，否则成为【${get.translation(trigger.card)}】的额外目标？`)
            .set("ai", () => (get.effect(t, trigger.card, player, t) < 0 ? o1 : o2)).forResult();
          if (pick?.control === o1) {
            await player.recover(1);
            continue;
          }
        }
        // 阿格莱雅满血时不可选回复，强制成为额外目标（Q13）
        trigger.targets.add(t);
        game.log(t, "因【漆黑苦难的织者】成为", trigger.card, "的额外目标！");
      }
      trigger.targets.sortBySeat(player);
    },
  },
  xymy_qiheikunan_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && Array.isArray(u._xymyAglaeaElemPlus) && u._xymyAglaeaElemPlus.includes(event.player) && lib.xymyIsElementalDamage(event));
    },
    async content(event, trigger) { trigger.num += 1; },
  },

  /* ========================================================================
   * 2. 星期日（xymy_c124）：荆棘的静修所 + 群星喧哗之始
   * ======================================================================== */
  xymy_jingjijingxiusuo: {
    trigger: { global: "useCard2" },
    priority: 80,
    filter(event, player) {
      if (!event.card || !Array.isArray(event.targets) || !event.targets.length) return false;
      const aw = Boolean(player.storage._xymySundayAwakened);
      const u1 = player.storage._xymySundayU1 || 0;
      const u2 = player.storage._xymySundayU2 || 0;
      const can1 = lib.xymyIsInstantCard(event.card) && (aw ? u1 + u2 < 2 : u1 < 1);
      const can2 = lib.xymyIsDamageClassCard(event.card) && (aw ? u1 + u2 < 2 : u2 < 1);
      if (!can1 && !can2) return false;
      return event.targets.some((t) => t.isIn() && (aw || t.isDamaged()));
    },
    async cost(event, trigger, player) {
      const aw = Boolean(player.storage._xymySundayAwakened);
      const u1 = player.storage._xymySundayU1 || 0;
      const u2 = player.storage._xymySundayU2 || 0;
      const can1 = lib.xymyIsInstantCard(trigger.card) && (aw ? u1 + u2 < 2 : u1 < 1);
      const can2 = lib.xymyIsDamageClassCard(trigger.card) && (aw ? u1 + u2 < 2 : u2 < 1);
      const tgts = trigger.targets.filter((t) => t.isIn() && (aw || t.isDamaged()));

      const opts = [];
      if (can1) opts.push("即时牌项：目标手牌调至与使用者相同，目标数+1");
      if (can2) opts.push("伤害牌项：目标手牌调至全场最大，伤害-1");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts)
        .set("prompt", `荆棘的静修所：对【${get.translation(trigger.card)}】选择一项`)
        .set("ai", () => (can2 && tgts.some((t) => get.attitude(player, t) > 0) ? opts.find((o) => o.startsWith("伤害牌项")) : "cancel2")).forResult();
      if (!pick || !pick.control || pick.control === "cancel2") {
        event.result = { bool: false };
        return;
      }
      let target = tgts[0];
      if (tgts.length > 1) {
        const tRes = await player.chooseTarget(1, true, "荆棘的静修所：选择要调整手牌的目标", (c, p, t) => tgts.includes(t))
          .set("ai", (t) => get.attitude(player, t)).forResult();
        if (tRes?.targets?.[0]) target = tRes.targets[0];
      }
      event.result = { bool: true, cost_data: { branch: pick.control.startsWith("即时牌项") ? 1 : 2, target } };
    },
    async content(event, trigger, player) {
      const { branch, target } = event.cost_data || {};
      if (!target || !target.isIn()) return;
      if (branch === 1) {
        player.storage._xymySundayU1 = (player.storage._xymySundayU1 || 0) + 1;
        await lib.xymyAdjustHand(target, trigger.player.countCards("h"));
        // 使用者额外选1个合法目标（无视距离，Q14）
        const extraCands = game.filterPlayer(
          (t) => t.isIn() && !(trigger.targets || []).includes(t) && lib.filter.targetEnabled(trigger.card, trigger.player, t)
        );
        if (extraCands.length && trigger.player.isIn()) {
          const ePick = await trigger.player.chooseTarget(
            1,
            true,
            `荆棘的静修所：为【${get.translation(trigger.card)}】额外指定一个目标（无视距离）`,
            (c, p, t) => extraCands.includes(t)
          ).set("ai", (t) => get.effect(t, trigger.card, trigger.player, trigger.player)).forResult();
          if (ePick?.targets?.[0]) {
            trigger.targets.add(ePick.targets[0]);
            trigger.targets.sortBySeat(trigger.player);
          }
        }
      } else {
        player.storage._xymySundayU2 = (player.storage._xymySundayU2 || 0) + 1;
        const maxH = Math.max(...game.filterPlayer((p) => p.isIn()).map((p) => p.countCards("h")));
        await lib.xymyAdjustHand(target, maxH);
        trigger._xymySundayDmgMinus = (trigger._xymySundayDmgMinus || 0) + 1;
      }
    },
    group: ["xymy_sunday_dmg_minus", "xymy_sunday_reset"],
  },
  xymy_sunday_dmg_minus: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event, player) {
      return player === game.players[0] && Boolean(event.getParent("useCard", true)?._xymySundayDmgMinus);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u && u._xymySundayDmgMinus) {
        trigger.num -= u._xymySundayDmgMinus;
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },
  xymy_sunday_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymySundayU1 = 0;
      player.storage._xymySundayU2 = 0;
    },
  },

  xymy_qunxingxuanhua: {
    juexingji: true,
    skillAnimation: true,
    trigger: { player: "dying" },
    forced: true,
    filter(event, player) {
      return !player.storage._xymySundayAwakened;
    },
    async content(event, trigger, player) {
      player.storage._xymySundayAwakened = true;
      player.awakenSkill("xymy_qunxingxuanhua");
      if (player.hp < player.maxHp) {
        await player.recover(player.maxHp - player.hp);
      }
      game.log(player, "觉醒【群星喧哗之始】，恢复所有体力！");
    },
    group: ["xymy_qunxing_hand1_gain", "xymy_qunxing_hand1_lose"],
  },
  xymy_qunxing_hand1_gain: {
    trigger: { player: "gainAfter" },
    filter(event, player) {
      if (!player.storage._xymySundayAwakened || event._xymySundayHand1Guard) return false;
      return player.countCards("h") === 1 && (event.cards?.length || 0) > 0;
    },
    async cost(event, trigger, player) {
      const used = _status.xymyGameUsedNames || new Set();
      const cands = lib.xymyGetPrintableCards({ onlyNormalTricks: true }).filter((entry) => {
        if (used.has(entry[2])) return false;
        const vc = entry[3] ? { name: entry[2], nature: entry[3], isCard: true } : { name: entry[2], isCard: true };
        return lib.xymyCanUseForce(player, vc, false);
      });
      if (!cands.length) { event.result = { bool: false }; return; }
      const btn = await player.chooseButton(
        ["群星喧哗之始：手牌数变为1，可视为使用一张本局全场未使用过的普通锦囊牌", [cands, "vcard"]],
        false
      ).set("ai", (b) => {
        const vc = { name: b.link[2], isCard: true };
        return player.getUseValue(vc);
      }).forResult();
      event.result = { bool: Boolean(btn && btn.bool && btn.links?.length), cost_data: btn?.links?.[0] };
    },
    async content(event, trigger, player) {
      const link = event.cost_data;
      if (!link) return;
      const vc = link[3] ? { name: link[2], nature: link[3], isCard: true } : { name: link[2], isCard: true };
      const u = player.chooseUseTarget({ card: vc, forced: false, addCount: false });
      u._xymySundayHand1Guard = true;
      await u;
    },
  },
  xymy_qunxing_hand1_lose: {
    trigger: { player: "loseAfter", global: ["loseAsyncAfter", "gainAfter"] },
    filter(event, player) {
      if (!player.storage._xymySundayAwakened || event._xymySundayHand1Guard) return false;
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.hs && evtl.hs.length > 0 && player.countCards("h") === 1);
    },
    async cost(event, trigger, player) {
      const used = _status.xymyGameUsedNames || new Set();
      const cands = lib.xymyGetPrintableCards({ onlyNormalTricks: true }).filter((entry) => {
        if (used.has(entry[2])) return false;
        const vc = entry[3] ? { name: entry[2], nature: entry[3], isCard: true } : { name: entry[2], isCard: true };
        return lib.xymyCanUseForce(player, vc, false);
      });
      if (!cands.length) { event.result = { bool: false }; return; }
      const btn = await player.chooseButton(
        ["群星喧哗之始：手牌数变为1，可视为使用一张本局全场未使用过的普通锦囊牌", [cands, "vcard"]],
        false
      ).set("ai", (b) => {
        const vc = { name: b.link[2], isCard: true };
        return player.getUseValue(vc);
      }).forResult();
      event.result = { bool: Boolean(btn && btn.bool && btn.links?.length), cost_data: btn?.links?.[0] };
    },
    async content(event, trigger, player) {
      const link = event.cost_data;
      if (!link) return;
      const vc = link[3] ? { name: link[2], nature: link[3], isCard: true } : { name: link[2], isCard: true };
      const u = player.chooseUseTarget({ card: vc, forced: false, addCount: false });
      u._xymySundayHand1Guard = true;
      await u;
    },
  },

  /* ========================================================================
   * 3. 乱破（xymy_c125）：忍术·七转八起 + 忍道·极·爱死天流
   * ======================================================================== */
  xymy_qizhuanbaqi: {
    trigger: { global: "useCard2" },
    priority: 70,
    filter(event, player) {
      if (!event.card || !lib.xymyIsInstantCard(event.card) || !Array.isArray(event.targets) || !event.targets.length) return false;
      const isUser = event.player === player;
      const isTarget = event.targets.includes(player);
      if (!isUser && !isTarget) return false;
      if (event.targets.length === 1) return !player.storage._xymyRappaOpt1Used;
      return !player.storage._xymyRappaOpt2Used;
    },
    async cost(event, trigger, player) {
      if (trigger.targets.length === 1) {
        const ok = await player.chooseBool(`忍术·七转八起①：唯一目标，是否令【${get.translation(trigger.card)}】伤害-1、使用者摸1牌并额外选1目标？`)
          .set("ai", () => trigger.player === player || get.effect(player, trigger.card, trigger.player, player) < 0).forResult();
        event.result = { bool: Boolean(ok && ok.bool), cost_data: 1 };
      } else {
        const isUser = trigger.player === player;
        const ok = await player.chooseBool(
          `忍术·七转八起②：非唯一目标，是否将所有目标改为${isUser ? "其中一名角色" : "你"}并额外结算一次？`
        ).set("ai", () => isUser).forResult();
        event.result = { bool: Boolean(ok && ok.bool), cost_data: 2 };
      }
    },
    async content(event, trigger, player) {
      trigger._xymyRappaModified = true;
      if (event.cost_data === 1) {
        player.storage._xymyRappaOpt1Used = true;
        trigger._xymyRappaDmgMinus = (trigger._xymyRappaDmgMinus || 0) + 1;
        await trigger.player.draw(1);
        const extraCands = game.filterPlayer(
          (t) => t.isIn() && !(trigger.targets || []).includes(t) && lib.filter.targetEnabled(trigger.card, trigger.player, t)
        );
        if (extraCands.length && trigger.player.isIn()) {
          const ePick = await trigger.player.chooseTarget(
            1,
            true,
            `忍术·七转八起①：为【${get.translation(trigger.card)}】额外选择一个目标（无视距离）`,
            (c, p, t) => extraCands.includes(t)
          ).set("ai", (t) => get.effect(t, trigger.card, trigger.player, trigger.player)).forResult();
          if (ePick?.targets?.[0]) {
            trigger.targets.add(ePick.targets[0]);
            trigger.targets.sortBySeat(trigger.player);
          }
        }
      } else {
        player.storage._xymyRappaOpt2Used = true;
        let chosen = player;
        if (trigger.player === player) {
          const cPick = await player.chooseTarget(
            1,
            true,
            "忍术·七转八起②：选择其中一名目标（其余目标取消，对此目标额外结算一次）",
            (c, p, t) => trigger.targets.includes(t)
          ).set("ai", (t) => get.effect(t, trigger.card, player, player)).forResult();
          if (cPick?.targets?.[0]) chosen = cPick.targets[0];
        }
        trigger.targets = [chosen];
        trigger.effectCount = (trigger.effectCount || 1) + 1;
        game.log(player, "发动【忍术·七转八起】②，将目标改为", chosen, "并额外结算一次！");
      }
    },
    group: ["xymy_rappa_dmg_minus", "xymy_rappa_reset"],
  },
  xymy_rappa_dmg_minus: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event, player) {
      return player === game.players[0] && Boolean(event.getParent("useCard", true)?._xymyRappaDmgMinus);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u && u._xymyRappaDmgMinus) {
        trigger.num -= u._xymyRappaDmgMinus;
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },
  xymy_rappa_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyRappaOpt1Used = false;
      player.storage._xymyRappaOpt2Used = false;
    },
  },

  xymy_aisitianliu: {
    usable: 1,
    trigger: { player: "useCardAfter" },
    filter(event, player) {
      return Boolean(event._xymyRappaComboReady);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("忍道·极·爱死天流：连招达成！是否摸牌至体力上限+1且本回合用牌无距离次数限制？")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const need = player.maxHp + 1 - player.countCards("h");
      if (need > 0) await player.draw(need);
      if (player.isIn()) {
        player.addTempSkill("xymy_rappa_unlimited", { global: "phaseAfter" });
        if (trigger._xymyRappaComboPure) {
          player.storage._xymyRappaNextTurnBonus = true;
          game.log(player, "连招未经目标数量修改，下个回合开始时可再次触发此效果！");
        }
      }
    },
    group: ["xymy_rappa_combo_track", "xymy_rappa_next_turn_bonus"],
  },
  xymy_rappa_combo_track: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCard2" },
    priority: 10,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && lib.xymyIsInstantCard(event.card));
    },
    async content(event, trigger, player) {
      const finalCnt = (trigger.targets || []).length;
      const mod = Boolean(trigger._xymyRappaModified);
      const prev = player.storage._xymyRappaLastInstant || null;
      if (prev && prev.finalCnt >= 2 && finalCnt === 1) {
        trigger._xymyRappaComboReady = true;
        trigger._xymyRappaComboPure = !prev.mod && !mod;
      }
      player.storage._xymyRappaLastInstant = { finalCnt, mod };
    },
  },
  xymy_rappa_next_turn_bonus: {
    trigger: { player: "phaseBeginStart" },
    filter(event, player) {
      return Boolean(player.storage._xymyRappaNextTurnBonus);
    },
    async cost(event, trigger, player) {
      delete player.storage._xymyRappaNextTurnBonus;
      const ok = await player.chooseBool("忍道·极·爱死天流（纯粹连招奖励）：是否摸牌至体力上限+1且本回合用牌无距离次数限制？（不消耗本回合技能次数）")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const need = player.maxHp + 1 - player.countCards("h");
      if (need > 0) await player.draw(need);
      if (player.isIn()) player.addTempSkill("xymy_rappa_unlimited", { global: "phaseAfter" });
    },
  },
  xymy_rappa_unlimited: {
    charlotte: true,
    mark: true,
    marktext: "忍",
    intro: { content: "忍道·极·爱死天流：本回合使用牌无距离和次数限制。" },
    mod: {
      targetInRange() { return true; },
      cardUsable() { return Infinity; },
    },
  },

  /* ========================================================================
   * 4. 知更鸟（xymy_c126）：孤星的眼泪 + 倒悬的弦宫
   * ======================================================================== */
  xymy_guxingdeyanlei: {
    enable: "phaseUse",
    usable: 1,
    selectTarget: 2,
    filterTarget: true,
    async content(event, trigger, player) {
      const tgts = (event.targets || []).filter((t) => t.isIn());
      if (tgts.length < 2) return;
      const allH = game.filterPlayer((p) => p.isIn()).map((p) => p.countCards("h"));
      const fMax = Math.max(...allH);
      const fMin = Math.min(...allH);
      const pMax = Math.max(tgts[0].countCards("h"), tgts[1].countCards("h"));
      const pMin = Math.min(tgts[0].countCards("h"), tgts[1].countCards("h"));

      const opts = [
        `全场最大（${fMax}）`,
        `全场最小（${fMin}）`,
        `二者最大（${pMax}）`,
        `二者最小（${pMin}）`,
      ];
      const map = { [opts[0]]: fMax, [opts[1]]: fMin, [opts[2]]: pMax, [opts[3]]: pMin };
      const pick = await player.chooseControl(opts)
        .set("prompt", "孤星的眼泪：选择两名角色手牌数调整的目标值")
        .set("ai", () => opts[0]).forResult();
      const targetCnt = map[pick?.control] ?? fMax;

      for (const t of tgts) {
        if (!t.isIn()) continue;
        const adj = await lib.xymyAdjustHand(t, targetCnt);
        if (adj.drew > 1 && t.isIn() && t.countCards("he") > 0) {
          await t.chooseToDiscard("he", Math.min(2, t.countCards("he")), true, "孤星的眼泪：因调整获得超过1张牌，须弃置两张牌");
        } else if (adj.discarded > 1 && t.isIn()) {
          await t.changeHujia(1);
        }
      }
    },
    ai: { order: 8, result: { target: 0.5 } },
  },

  xymy_daoxuanxiangong: {
    locked: true,
    trigger: { global: "gainAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.player && event.player.isIn() && event.player !== _status.currentPhase && lib.xymyGetGainedCards(event, event.player).length > 0);
    },
    async content(event, trigger) {
      const actor = trigger.player;
      actor.storage._xymyRobinMinusStack = (actor.storage._xymyRobinMinusStack || 0) + 1;
      actor.addSkill("xymy_robin_outgain_debuff");
      actor.markSkill("xymy_robin_outgain_debuff");
    },
    group: [
      "xymy_robin_dmg_snap",
      "xymy_robin_dmg_react_3",
      "xymy_robin_dmg_react",
      "xymy_robin_dmg_finalize",
      "xymy_robin_dmg_zero_react",
      "xymy_robin_dmg_cancel_react",
    ],
  },
  xymy_robin_outgain_debuff: {
    charlotte: true,
    mark: true,
    marktext: "弦",
    intro: {
      content(st, p) {
        return `倒悬的弦宫：下次造成的伤害 -${p.storage._xymyRobinMinusStack || 0}`;
      },
    },
    trigger: { source: "damageBegin3" },
    priority: 100,
    forced: true,
    filter(event, player) {
      return (player.storage._xymyRobinMinusStack || 0) > 0;
    },
    async content(event, trigger, player) {
      const dec = player.storage._xymyRobinMinusStack || 0;
      player.storage._xymyRobinMinusStack = 0;
      player.removeSkill("xymy_robin_outgain_debuff");
      trigger.num -= dec;
      trigger._xymyRobinNonCardMod = trigger._xymyRobinNonCardMod || "dec";
      game.log(player, "触发知更鸟【倒悬的弦宫】，本次伤害-", dec);
    },
  },
  xymy_robin_dmg_snap: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "damageBegin1" },
    priority: 999,
    forced: true,
    silent: true,
    filter(event) {
      return event._xymyRobinBaseNum === undefined;
    },
    async content(event, trigger) {
      trigger._xymyRobinBaseNum = trigger.num;
      if (typeof trigger.filterStop === "function" && !trigger._xymyRobinFSWrapped) {
        trigger._xymyRobinFSWrapped = true;
        trigger.filterStop = function () {
          if (this.source && this.source.isDead()) {
            delete this.source;
          }
          let num = this.original_num;
          for (const i of this.change_history) {
            num += i;
          }
          if (num != this.num) {
            this.change_history.push(this.num - num);
          }
          if (this.num <= 0) {
            const robinWaiting =
              !this._xymyRobinReacted &&
              !this._xymyRobinFinalized &&
              game.hasPlayer((p) => p.isIn() && p.hasSkill("xymy_daoxuanxiangong"));
            if (robinWaiting) {
              return false;
            }
            delete this.filterStop;
            this.trigger("damageZero");
            this.finish();
            this._triggered = null;
            return true;
          }
          return false;
        };
      }
    },
  },
  xymy_robin_dmg_react_3: {
    locked: true,
    trigger: { global: "damageBegin3" },
    priority: -90,
    forced: true,
    filter(event) {
      if (event._xymyRobinReacted) return false;
      if (event._xymyRobinNonCardMod) return true;
      if (typeof event._xymyRobinBaseNum !== "number") return false;
      let cardDelta = 0;
      if (event.xymyTengjiaFired) cardDelta += 1;
      if (event.card?.storage?.xymyZhangbaBonus) cardDelta += 1;
      const diff = event.num - event._xymyRobinBaseNum - cardDelta;
      return diff !== 0;
    },
    async content(event, trigger, player) {
      trigger._xymyRobinReacted = true;
      let cardDelta = 0;
      if (trigger.xymyTengjiaFired) cardDelta += 1;
      if (trigger.card?.storage?.xymyZhangbaBonus) cardDelta += 1;
      const diff = trigger.num - (trigger._xymyRobinBaseNum ?? trigger.num) - cardDelta;
      const mode = trigger._xymyRobinNonCardMod || (diff > 0 ? "inc" : "dec");

      await player.draw(1);
      if (player.isIn()) {
        if (mode === "inc") {
          const ok = await player.chooseBool(`倒悬的弦宫：伤害被技能增加，是否令此次伤害-1？`)
            .set("ai", () => get.attitude(player, trigger.player) > 0).forResult();
          if (ok?.bool) trigger.num -= 1;
        } else {
          const ok = await player.chooseBool(`倒悬的弦宫：伤害被技能减少，是否令此次伤害+2？`)
            .set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
          if (ok?.bool) trigger.num += 2;
        }
      }
    },
  },
  xymy_robin_dmg_react: {
    locked: true,
    trigger: { global: "damageBegin4" },
    priority: -90,
    forced: true,
    filter(event) {
      if (event._xymyRobinReacted) return false;
      if (event._xymyRobinNonCardMod) return true;
      if (typeof event._xymyRobinBaseNum !== "number") return false;
      // 扣除已知牌面装备增减伤（古锭刀、藤甲、丈八、白银狮子）后的净变动
      let cardDelta = 0;
      if (event.xymyTengjiaFired) cardDelta += 1;
      if (event.card?.storage?.xymyZhangbaBonus) cardDelta += 1;
      const diff = event.num - event._xymyRobinBaseNum - cardDelta;
      return diff !== 0;
    },
    async content(event, trigger, player) {
      trigger._xymyRobinReacted = true;
      let cardDelta = 0;
      if (trigger.xymyTengjiaFired) cardDelta += 1;
      if (trigger.card?.storage?.xymyZhangbaBonus) cardDelta += 1;
      const diff = trigger.num - (trigger._xymyRobinBaseNum ?? trigger.num) - cardDelta;
      const mode = trigger._xymyRobinNonCardMod || (diff > 0 ? "inc" : "dec");

      await player.draw(1);
      if (player.isIn()) {
        if (mode === "inc") {
          const ok = await player.chooseBool(`倒悬的弦宫：伤害被技能增加，是否令此次伤害-1？`)
            .set("ai", () => get.attitude(player, trigger.player) > 0).forResult();
          if (ok?.bool) trigger.num -= 1;
        } else {
          const ok = await player.chooseBool(`倒悬的弦宫：伤害被技能减少，是否令此次伤害+2？`)
            .set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
          if (ok?.bool) trigger.num += 2;
        }
      }
    },
  },
  xymy_robin_dmg_finalize: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "damageBegin4" },
    priority: -999,
    forced: true,
    silent: true,
    filter(event) {
      return !event._xymyRobinFinalized;
    },
    async content(event, trigger) {
      trigger._xymyRobinFinalized = true;
    },
  },
  xymy_robin_dmg_zero_react: {
    locked: true,
    trigger: { global: "damageZero" },
    forced: true,
    filter(event) {
      if (event._xymyRobinReacted) return false;
      if (event._xymyRobinNonCardMod === "dec") return true;
      if (typeof event._xymyRobinBaseNum !== "number" || event._xymyRobinBaseNum <= 0) return false;
      let cardDelta = 0;
      if (event.xymyTengjiaFired) cardDelta += 1;
      if (event.card?.storage?.xymyZhangbaBonus) cardDelta += 1;
      return event.num - event._xymyRobinBaseNum - cardDelta < 0;
    },
    async content(event, trigger, player) {
      trigger._xymyRobinReacted = true;
      await player.draw(1);
      if (player.isIn()) {
        const ok = await player.chooseBool("倒悬的弦宫：伤害被技能减至归零，是否令此次伤害+2？")
          .set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
        const newDmg = trigger.num + 2;
        if (ok?.bool && newDmg > 0 && trigger.player && trigger.player.isIn()) {
          const d = trigger.player.damage(newDmg, trigger.source || "nosource", trigger.nature);
          if (trigger.card) d.card = trigger.card;
          if (trigger.cards) d.cards = trigger.cards;
          if (trigger.nohujia) d.nohujia = true;
          d._xymyRobinReacted = true;
          d._xymyRobinBaseNum = newDmg;
          await d;
        }
      }
    },
  },
  xymy_robin_dmg_cancel_react: {
    locked: true,
    trigger: { global: "damageCancel" },
    forced: true,
    filter(event) {
      return !event._xymyRobinReacted && typeof event._xymyRobinBaseNum === "number" && event._xymyRobinBaseNum > 0 && event.num <= 0;
    },
    async content(event, trigger, player) {
      trigger._xymyRobinReacted = true;
      await player.draw(1);
      if (player.isIn()) {
        const ok = await player.chooseBool("倒悬的弦宫：伤害被技能减至取消，是否令此次伤害+2？")
          .set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
        const newDmg = trigger.num + 2;
        if (ok?.bool && newDmg > 0 && trigger.player && trigger.player.isIn()) {
          const d = trigger.player.damage(newDmg, trigger.source || "nosource", trigger.nature);
          if (trigger.card) d.card = trigger.card;
          if (trigger.cards) d.cards = trigger.cards;
          if (trigger.nohujia) d.nohujia = true;
          d._xymyRobinReacted = true;
          d._xymyRobinBaseNum = newDmg;
          await d;
        }
      }
    },
  },

  /* ========================================================================
   * 5. 花火（xymy_c127）：叙述性诡计 + 游戏人间（隐匿技）
   * ======================================================================== */
  xymy_xushuxingguiji: {
    trigger: { player: "phaseEnd" },
    filter(event, player) {
      return game.hasPlayer((p) => p !== player && p.isIn());
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("叙述性诡计：是否令其他角色依次选择是否摸一张牌？")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const others = game.filterPlayer((p) => p !== player && p.isIn()).sortBySeat(player);
      let prevChoice = null;
      for (const t of others) {
        if (!t.isIn() || !player.isIn()) break;
        const oYes = "是：摸一张牌（花火展示你两张手牌）";
        const oNo = "否：弃置一张牌或令花火重新隐匿";
        const pick = await t.chooseControl(oYes, oNo)
          .set("prompt", "叙述性诡计：选择是否摸一张牌")
          .set("ai", () => (t.countCards("h") <= 2 ? oYes : oNo)).forResult();
        const curChoice = pick?.control === oNo ? "no" : "yes";

        if (curChoice === "yes") {
          await t.draw(1);
          if (t.isIn() && player.isIn() && t.countCards("h") > 0) {
            const showN = Math.min(2, t.countCards("h"));
            const cPick = await player.choosePlayerCard(t, "h", showN, true, `叙述性诡计：选择展示${get.translation(t)}的 ${showN} 张手牌`).forResult();
            const shown = cPick?.cards || t.getCards("h").slice(0, showN);
            if (shown.length) {
              await t.showCards(shown, `${get.translation(player)} 展示了 ${get.translation(t)} 的手牌`);
              if (shown.length === 2) {
                const sameCol = lib.xymySameColor(shown[0], shown[1], t);
                const diffSuit = get.suit(shown[0], t) !== get.suit(shown[1], t);
                if (sameCol && t.isIn()) {
                  await t.damage(1, "fire", player);
                }
                if (diffSuit && t.isIn() && player.isIn()) {
                  const aliveShown = shown.filter((c) => t.getCards("h").includes(c));
                  if (aliveShown.length) {
                    let gainC = aliveShown[0];
                    if (aliveShown.length > 1) {
                      const b = await player.chooseButton(["叙述性诡计：花色不同，选择获得其中一张", aliveShown], true)
                        .set("ai", (btn) => get.value(btn.link, player)).forResult();
                      if (b?.links?.[0]) gainC = b.links[0];
                    }
                    await player.gain([gainC], t, "giveAuto");
                  }
                }
              }
            }
          }
        } else {
          const subOpts = [];
          if (t.countCards("he") > 0) subOpts.push("弃置一张牌");
          if (!player.hasSkill("xymy_yinni_state", null, true, false)) subOpts.push("令花火重新隐匿");
          if (subOpts.length) {
            let subPick = subOpts[0];
            if (subOpts.length > 1) {
              const sr = await t.chooseControl(subOpts)
                .set("prompt", "叙述性诡计（选否）：选择一项")
                .set("ai", () => (get.attitude(t, player) > 0 ? "令花火重新隐匿" : "弃置一张牌")).forResult();
              if (sr?.control) subPick = sr.control;
            }
            if (subPick === "弃置一张牌") {
              await t.chooseToDiscard("he", 1, true);
            } else {
              player.addSkill("xymy_yinni_state");
              game.log(t, "令", player, "重新进入隐匿状态！");
            }
          }
        }

        if (prevChoice !== null && curChoice === prevChoice && player.isIn()) {
          game.log(t, "与上家选择相同，令", player, "摸两张牌！");
          await player.draw(2);
        }
        prevChoice = curChoice;
      }
    },
  },

  xymy_youxirenjian: {
    trigger: { player: "xymyYinniAppear" },
    filter(event, player) {
      return game.hasPlayer((p) => p !== player && p.isIn());
    },
    async cost(event, trigger, player) {
      const res = await player.chooseTarget(
        1,
        "游戏人间（隐匿技）：是否与一名其他角色各进行一次判定？",
        (c, p, t) => t !== p
      ).set("ai", (t) => -get.attitude(player, t)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.targets?.length), targets: res?.targets };
    },
    async content(event, trigger, player) {
      const target = event.targets[0];
      if (!target || !target.isIn()) return;
      const jSelf = await player.judge().forResult();
      const jOther = target.isIn() ? await target.judge().forResult() : null;
      if (!jSelf || !jOther) return;

      const swapRes = await player.chooseBool("游戏人间：是否获得双方判定牌，并改为你代替其摸牌、其代替你弃牌？")
        .set("ai", () => true).forResult();
      const swapped = Boolean(swapRes && swapRes.bool);
      if (swapped) {
        const gainable = [jSelf.card, jOther.card].filter((c) => c && get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
        if (gainable.length && player.isIn()) await player.gain(gainable, "gain2");
      }

      // 执行正面项（红→摸1）与负面项（黑→弃1）
      if (jSelf.color === "red") {
        if (player.isIn()) await player.draw(1);
      } else if (jSelf.color === "black") {
        const victim = swapped ? target : player;
        if (victim.isIn() && victim.countCards("he") > 0) await victim.chooseToDiscard("he", 1, true);
      }
      if (jOther.color === "red") {
        const drawer = swapped ? player : target;
        if (drawer.isIn()) await drawer.draw(1);
      } else if (jOther.color === "black") {
        if (target.isIn() && target.countCards("he") > 0) await target.chooseToDiscard("he", 1, true);
      }
    },
    group: ["xymy_youxirenjian_init"],
  },
  xymy_youxirenjian_init: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "gameStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.addSkill("xymy_yinni_state");
    },
  },

  /* ========================================================================
   * 6. 波提欧（xymy_c128，5/5）：扬尘孤星 + 绝命对峙
   * ======================================================================== */
  xymy_yangchenguxing: {
    trigger: { global: "phaseBegin" },
    filter(event) {
      if (!event.player || !event.player.isIn()) return false;
      const hasRev = event.player.getCards("h").some((c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
      if (hasRev) return false;
      return game.hasPlayer((p) => p.isIn() && p.getCards("h").some((c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))));
    },
    async cost(event, trigger, player) {
      const cands = game.filterPlayer((p) => p.isIn() && p.getCards("h").some((c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))));
      const tPick = await player.chooseTarget(
        1,
        "扬尘孤星：是否明置一名角色的一张暗置手牌？",
        (c, p, t) => cands.includes(t)
      ).set("ai", (t) => (t === player ? 2 : 1)).forResult();
      event.result = { bool: Boolean(tPick && tPick.bool && tPick.targets?.length), targets: tPick?.targets };
    },
    async content(event, trigger, player) {
      const owner = event.targets[0];
      const unrev = owner.getCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
      if (!unrev.length) return;
      let chosen = unrev[0];
      if (owner === player && unrev.length > 1) {
        const cPick = await player.chooseCard("h", 1, true, (c) => unrev.includes(c), "扬尘孤星：选择明置自己的一张暗置手牌").forResult();
        if (cPick?.cards?.[0]) chosen = cPick.cards[0];
      } else if (unrev.length > 1) {
        const cPick = await player.choosePlayerCard(owner, "h", 1, true, (c) => unrev.includes(c), "扬尘孤星：选择明置其一张暗置手牌").forResult();
        if (cPick?.cards?.[0]) chosen = cPick.cards[0];
      }
      lib.xymyRevealHand(owner, [chosen]);
      await owner.showCards([chosen], `${get.translation(player)} 明置了 ${get.translation(owner)} 的手牌（扬尘孤星）`);

      const suit = get.suit(chosen, owner);
      const color = get.color(chosen, owner);
      const turnPlayer = trigger.player;
      _status._xymyBoothillTurnMark = { turnPlayer, suit, color };
      turnPlayer.addTempSkill("xymy_boothill_turn_buff", { global: "phaseAfter" });
      for (const other of game.filterPlayer((p) => p !== turnPlayer && p.isIn())) {
        other.addTempSkill("xymy_boothill_nonturn_cost", { global: "phaseAfter" });
      }
    },
  },
  xymy_boothill_turn_buff: {
    charlotte: true,
    mark: true,
    marktext: "孤",
    intro: {
      content() {
        const m = _status._xymyBoothillTurnMark;
        return m ? `扬尘孤星：本回合使用${get.translation(m.suit)}牌不可被响应且伤害+1` : "无";
      },
    },
    onremove() { delete _status._xymyBoothillTurnMark; },
    trigger: { player: "useCard2" },
    forced: true,
    silent: true,
    filter(event, player) {
      const m = _status._xymyBoothillTurnMark;
      return Boolean(m && m.turnPlayer === player && m.suit && get.suit(event.card, player) === m.suit);
    },
    async content(event, trigger) {
      trigger.directHit.addArray(game.filterPlayer());
      trigger.nowuxie = true;
      trigger._xymyBoothillDmgPlus = true;
    },
    group: ["xymy_boothill_turn_dmg"],
  },
  xymy_boothill_turn_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) { return Boolean(event.getParent("useCard", true)?._xymyBoothillDmgPlus); },
    async content(event, trigger) { trigger.num += 1; },
  },
  xymy_boothill_nonturn_cost: {
    charlotte: true,
    mark: true,
    marktext: "尘",
    intro: {
      content() {
        const m = _status._xymyBoothillTurnMark;
        return m ? `扬尘孤星：使用或打出非${get.translation(m.color)}牌须弃置一张牌（无牌可弃则不能使用/打出）` : "无";
      },
    },
    mod: {
      cardEnabled(card, player) {
        const m = _status._xymyBoothillTurnMark;
        if (!m || !card) return;
        const col = get.color(card, player);
        if (col && col !== m.color) {
          const used = Array.isArray(card.cards) ? card.cards : [card];
          if (player.countCards("he", (c) => !used.includes(c)) <= 0) return false;
        }
      },
      cardRespondable(card, player) {
        const m = _status._xymyBoothillTurnMark;
        if (!m || !card) return;
        const col = get.color(card, player);
        if (col && col !== m.color) {
          const used = Array.isArray(card.cards) ? card.cards : [card];
          if (player.countCards("he", (c) => !used.includes(c)) <= 0) return false;
        }
      },
    },
    trigger: { player: ["useCardBefore", "respondBefore"] },
    priority: 120,
    forced: true,
    filter(event, player) {
      const m = _status._xymyBoothillTurnMark;
      if (!m || event._xymyBoothillPaid) return false;
      const col = get.color(event.card, player);
      return Boolean(col && col !== m.color);
    },
    async content(event, trigger, player) {
      const used = trigger.cards || [];
      if (player.countCards("he", (c) => !used.includes(c)) <= 0) {
        trigger.cancel();
        return;
      }
      const d = await player.chooseToDiscard("he", 1, true, (c) => !used.includes(c), "扬尘孤星：使用或打出异色牌须弃置一张牌").forResult();
      if (d && d.bool) trigger._xymyBoothillPaid = true;
      else trigger.cancel();
    },
  },

  xymy_juemingduizhi: {
    round: 1,
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      return Boolean(event.player && event.player !== player && lib.xymyIsDamageClassCard(event.card) && Array.isArray(event.targets) && event.targets.length === 1);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`绝命对峙（轮次技）：是否摸有明置牌角色数张牌，令【${get.translation(trigger.card)}】变为【决斗】？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const revCnt = game.filterPlayer((p) => p.isIn() && p.getCards("h").some((c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"))).length;
      if (revCnt > 0) await player.draw(revCnt);
      const user = trigger.player;
      trigger.getParent().excluded.add(player);

      let turn = player; // 目标波提欧先出杀
      let tookDmg = false;
      let guard = 0;
      while (player.isIn() && user.isIn() && guard < 40) {
        guard++;
        if (turn === player) {
          // 波提欧：正常打【杀】或把任意黑色手牌当【杀】打出（Q18）
          const cands = player.getCards("h", (c) => c.name === "sha" || get.color(c, player) === "black");
          if (!cands.length) {
            const d = player.damage(1, user);
            await d;
            if (d.num > 0) tookDmg = true;
            break;
          }
          const pick = await player.chooseCard(
            "h",
            1,
            false,
            (c) => cands.includes(c),
            "绝命对峙：请打出一张【杀】或黑色手牌当作【杀】，否则受到1点伤害"
          ).set("ai", (c) => 8 - get.value(c, player)).forResult();
          if (!pick || !pick.bool || !pick.cards?.length) {
            const d = player.damage(1, user);
            await d;
            if (d.num > 0) tookDmg = true;
            break;
          }
          await player.respond({ name: "sha", suit: get.suit(pick.cards[0], player), number: get.number(pick.cards[0], player) }, pick.cards);
          turn = user;
        } else {
          // 对方：只能把黑色手牌当作【杀】打出（红杀不能打！Q18）
          const cands = user.getCards("h", (c) => get.color(c, user) === "black");
          if (!cands.length) {
            await user.damage(1, player);
            break;
          }
          const pick = await user.chooseCard(
            "h",
            1,
            false,
            (c) => cands.includes(c),
            "绝命对峙：你仅能将一张黑色手牌当作【杀】打出，否则受到1点伤害"
          ).set("ai", (c) => 8 - get.value(c, user)).forResult();
          if (!pick || !pick.bool || !pick.cards?.length) {
            await user.damage(1, player);
            break;
          }
          await user.respond({ name: "sha", suit: get.suit(pick.cards[0], user), number: get.number(pick.cards[0], user) }, pick.cards);
          turn = player;
        }
      }
      if (!tookDmg && player.isIn()) {
        player.storage._xymyBoothillResetRound = true;
        player.addSkill("xymy_boothill_reset_duel");
      }
    },
  },
  xymy_boothill_reset_duel: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    filter(event, player) { return Boolean(player.storage._xymyBoothillResetRound); },
    async content(event, trigger, player) {
      delete player.storage._xymyBoothillResetRound;
      player.removeSkill("xymy_boothill_reset_duel");
      delete player.storage.xymy_juemingduizhi_roundcount;
      player.unmarkSkill("xymy_juemingduizhi_roundcount");
      game.log(player, "未因【绝命对峙】受伤，回合结束后重置此技能！");
    },
  },

  /* ========================================================================
   * 7. 银枝（xymy_c130，4/4，1甲）：纯粹高洁宣言 + 驻「我」华庭，授予至勋
   * ======================================================================== */
  xymy_chuncuigaojie: {
    trigger: { global: "phaseEnd" },
    filter() {
      const cz = lib.xymyGetCentralZone();
      const fibNums = new Set(cz.map((c) => Number(get.number(c))).filter((n) => FIB_SET.has(n)));
      return fibNums.size >= 2;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("纯粹高洁宣言：中央区满足至少2个不同斐波那契点数，是否发动？")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const cz = lib.xymyGetCentralZone();
      const reds = cz.filter((c) => get.color(c) === "red");
      const equips = cz.filter((c) => lib.xymyGetPrimaryType(c) === "equip");
      const toGain = [];
      if (reds.length > 0) {
        let pickRed = reds[0];
        if (reds.length > 1) {
          const b = await player.chooseButton(["纯粹高洁宣言：选择获得中央区一张红色牌", reds], true)
            .set("ai", (btn) => get.value(btn.link, player)).forResult();
          if (b?.links?.[0]) pickRed = b.links[0];
        }
        toGain.add(pickRed);
      }
      for (const eq of equips) toGain.add(eq);
      if (toGain.length && player.isIn()) {
        await player.gain(toGain, "gain2");
      }
      if (player.isIn() && trigger.player && trigger.player !== player && trigger.player.isIn()) {
        const vc = { name: "juedou", isCard: true };
        if (lib.filter.targetEnabled(vc, player, trigger.player)) {
          const ok = await player.chooseBool(`纯粹高洁宣言：是否视为对${get.translation(trigger.player)}使用一张【决斗】？`)
            .set("ai", () => get.effect(trigger.player, vc, player, player) > 0).forResult();
          if (ok?.bool) await player.useCard(vc, trigger.player, false);
        }
      }
    },
  },

  xymy_zhuhuating: {
    enable: ["chooseToUse", "chooseToRespond"],
    filter(event, player) {
      if (!player.getCards("he").some((c) => lib.xymyGetPrimaryType(c) === "equip")) return false;
      for (const entry of lib.xymyGetPrintableCards()) {
        const name = entry[2];
        const nature = entry[3] || "";
        const info = lib.card[name];
        if (!info || info.type === "equip") continue;
        const vc = nature ? { name, nature } : { name };
        if (!lib.xymyIsDamageClassCard(vc)) continue;
        if (!event.filterCard(vc, player, event)) continue;
        if (event.name === "chooseToRespond") {
          if (lib.filter.cardRespondable(vc, player, event)) return true;
        } else {
          if (lib.filter.cardEnabled(vc, player, event) && player.hasUseTarget(vc)) return true;
        }
      }
      return false;
    },
    chooseButton: {
      dialog(event, player) {
        const list = [];
        for (const entry of lib.xymyGetPrintableCards()) {
          const name = entry[2];
          const nature = entry[3] || "";
          const info = lib.card[name];
          if (!info || info.type === "equip") continue;
          const vc = nature ? { name, nature } : { name };
          if (!lib.xymyIsDamageClassCard(vc)) continue;
          if (!event.filterCard(vc, player, event)) continue;
          if (event.name === "chooseToRespond") {
            if (!lib.filter.cardRespondable(vc, player, event)) continue;
          } else {
            if (!lib.filter.cardEnabled(vc, player, event) || !player.hasUseTarget(vc)) continue;
          }
          list.push(entry);
        }
        return ui.create.dialog("驻「我」华庭，授予至勋：选择要转化的伤害类牌", [list, "vcard"]);
      },
      check(button) {
        const player = _status.event.player;
        const vc = button.link[3] ? { name: button.link[2], nature: button.link[3] } : { name: button.link[2] };
        return _status.event.name === "chooseToRespond" ? 6 : player.getUseValue(vc);
      },
      backup(links, player) {
        const name = links[0][2];
        const nature = links[0][3] || "";
        return {
          position: "he",
          selectCard: [1, Infinity],
          filterCard(card) {
            return lib.xymyGetPrimaryType(card) === "equip";
          },
          check(card) {
            if ((ui.selected.cards || []).length >= 1) return 0;
            return 7 - get.value(card);
          },
          viewAs: nature
            ? { name, nature, storage: { xymyArgentiFromEquip: true } }
            : { name, storage: { xymyArgentiFromEquip: true } },
          onuse(result) {
            result.card.storage = result.card.storage || {};
            result.card.storage.xymyArgentiSubtypes = (result.cards || []).map((c) => get.subtype(c));
          },
        };
      },
      prompt(links) {
        return `驻「我」华庭，授予至勋：选择任意张装备牌视为【${get.translation(links[0][2])}】使用或打出`;
      },
    },
    ai: { order: 6.5, result: { player: 1 } },
    group: ["xymy_zhuhuating_dmg"],
  },
  xymy_zhuhuating_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageSource" },
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.card?.storage?.xymyArgentiFromEquip && !u._xymyArgentiRewarded);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      u._xymyArgentiRewarded = true;
      await player.draw(2);
      const subs = u.card.storage.xymyArgentiSubtypes || (u.cards || []).map((c) => get.subtype(c));
      for (const sub of subs) {
        if (!player.isIn()) break;
        if (sub === "equip1" || sub === "equip4" || sub === "equip5") {
          player.storage._xymyArgentiDmgPlus = (player.storage._xymyArgentiDmgPlus || 0) + 1;
          player.addSkill("xymy_argenti_dmg_plus");
          player.markSkill("xymy_argenti_dmg_plus");
        }
        if (sub === "equip2" || sub === "equip3" || sub === "equip5") {
          await player.changeHujia(1);
        }
      }
    },
  },
  xymy_argenti_dmg_plus: {
    charlotte: true,
    mark: true,
    marktext: "勋",
    intro: { content(st, p) { return `驻「我」华庭，授予至勋：下次造成的伤害 +${p.storage._xymyArgentiDmgPlus || 0}`; } },
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event, player) { return (player.storage._xymyArgentiDmgPlus || 0) > 0; },
    async content(event, trigger, player) {
      const add = player.storage._xymyArgentiDmgPlus || 0;
      player.storage._xymyArgentiDmgPlus = 0;
      player.removeSkill("xymy_argenti_dmg_plus");
      trigger.num += add;
    },
  },

  /* ========================================================================
   * 8. 真理医生（xymy_c131，4/4）：精神助产术 + 三段悖论
   * ======================================================================== */
  xymy_jingshenzhuchanshu: {
    trigger: { player: "phaseUseBegin" },
    filter(event, player) {
      return player.countCards("he") >= 2;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseToDiscard("he", 2, false, "精神助产术：是否弃置两张牌后摸一张牌并展示之？")
        .set("ai", (c) => 6.5 - get.value(c, player)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards?.length === 2), cards: res?.cards };
    },
    async content(event, trigger, player) {
      const suits = new Set((event.cards || []).map((c) => get.suit(c, player)).filter((s) => s && s !== "none"));
      const dr = await player.draw(1).forResult();
      const got = Array.isArray(dr) ? dr : (dr?.cards || []);
      const shown = got[0] || null;
      let num = 0;
      if (shown) {
        await player.showCards([shown], `${get.translation(player)} 展示了【精神助产术】摸到的牌`);
        num = Number(get.number(shown, player)) || 0;
      }
      player.storage._xymyRatioBuff = { suits, num, drawn: 0 };
      player.addTempSkill("xymy_ratio_turn_buff", { player: "phaseAfter" });
    },
  },
  xymy_ratio_turn_buff: {
    charlotte: true,
    mark: true,
    marktext: "理",
    intro: {
      content(st, p) {
        const b = p.storage._xymyRatioBuff;
        if (!b) return "无";
        return `不受限制花色：${[...b.suits].map((s) => get.translation(s)).join("、") || "无"}；基准点数：${b.num}（已摸 ${b.drawn}/6）`;
      },
    },
    onremove(player) { delete player.storage._xymyRatioBuff; },
    mod: {
      targetInRange(card, player) {
        const b = player.storage._xymyRatioBuff;
        if (b && card && b.suits.has(get.suit(card, player))) return true;
      },
      cardUsable(card, player) {
        const b = player.storage._xymyRatioBuff;
        if (b && card && b.suits.has(get.suit(card, player))) return Infinity;
      },
    },
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      const b = player.storage._xymyRatioBuff;
      if (!b || b.drawn >= 6 || !b.num) return false;
      const n = Number(get.number(event.card, player)) || 0;
      if (n <= 0) return false;
      return n % b.num === 0 || b.num % n === 0;
    },
    async content(event, trigger, player) {
      const b = player.storage._xymyRatioBuff;
      b.drawn += 1;
      player.markSkill("xymy_ratio_turn_buff");
      await player.draw(1);
    },
  },

  xymy_sanduanbeilun: {
    trigger: { global: "judge" },
    filter(event, player) {
      return !event._xymyRatioReplaced && (player.storage._xymyRatioParadoxUsed || 0) < 3 && player.countCards("he") > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard("he", 1, false, `三段悖论：是否用一张牌替换${get.translation(trigger.player)}的判定牌【${get.translation(trigger.player.judging[0])}】？`)
        .set("ai", () => 0).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards?.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      trigger._xymyRatioReplaced = true;
      player.storage._xymyRatioParadoxUsed = (player.storage._xymyRatioParadoxUsed || 0) + 1;
      const rep = event.cards[0];
      const orig = trigger.player.judging[0];
      const sameSuit = get.suit(rep, player) === get.suit(orig);
      const sameType = lib.xymyGetPrimaryType(rep) === lib.xymyGetPrimaryType(orig);
      await player.lose([rep], ui.special);
      trigger.player.judging[0] = rep;
      trigger.orderingCards.add(rep);
      await player.gain([orig], "gain2");
      const drawN = (sameSuit ? 1 : 0) + (sameType ? 1 : 0);
      if (drawN > 0 && player.isIn()) await player.draw(drawN);
    },
    group: ["xymy_sanduanbeilun_compare", "xymy_sanduanbeilun_show", "xymy_sanduanbeilun_reset"],
  },
  xymy_sanduanbeilun_compare: {
    trigger: { global: "compare" },
    filter(event, player) {
      return !event._xymyRatioReplaced && (player.storage._xymyRatioParadoxUsed || 0) < 3 && player.countCards("he") > 0 && Boolean(event.card1 || event.card2);
    },
    async cost(event, trigger, player) {
      const opts = [];
      if (trigger.card1) opts.push(`替换拼点牌1：${get.translation(trigger.card1)}`);
      if (trigger.card2) opts.push(`替换拼点牌2：${get.translation(trigger.card2)}`);
      opts.push("cancel2");
      const pick = await player.chooseControl(opts).set("prompt", "三段悖论：是否替换一张拼点牌？").set("ai", () => "cancel2").forResult();
      if (!pick || !pick.control || pick.control === "cancel2") { event.result = { bool: false }; return; }
      const cPick = await player.chooseCard("he", 1, true, "三段悖论：选择用于替换的牌").forResult();
      event.result = { bool: Boolean(cPick?.cards?.length), cards: cPick?.cards, cost_data: pick.control.includes("拼点牌1") ? 1 : 2 };
    },
    async content(event, trigger, player) {
      trigger._xymyRatioReplaced = true;
      player.storage._xymyRatioParadoxUsed = (player.storage._xymyRatioParadoxUsed || 0) + 1;
      const rep = event.cards[0];
      const slot = event.cost_data;
      const orig = slot === 1 ? trigger.card1 : trigger.card2;
      const sameSuit = get.suit(rep, player) === get.suit(orig);
      const sameType = lib.xymyGetPrimaryType(rep) === lib.xymyGetPrimaryType(orig);
      await player.lose([rep], ui.special);
      if (slot === 1) {
        trigger.card1 = rep;
        trigger.num1 = get.number(rep, player);
        if (trigger.result) { trigger.result.card1 = rep; trigger.result.player = rep; }
      } else {
        trigger.card2 = rep;
        trigger.num2 = get.number(rep, player);
        if (trigger.result) { trigger.result.card2 = rep; trigger.result.target = rep; }
      }
      await player.gain([orig], "gain2");
      const drawN = (sameSuit ? 1 : 0) + (sameType ? 1 : 0);
      if (drawN > 0 && player.isIn()) await player.draw(drawN);
    },
  },
  xymy_sanduanbeilun_show: {
    trigger: { global: "showCardsAfter" },
    filter(event, player) {
      return !event._xymyRatioReplaced && (player.storage._xymyRatioParadoxUsed || 0) < 3 && player.countCards("he") > 0 && Array.isArray(event.cards) && event.cards.length > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard("he", 1, false, `三段悖论：是否用一张牌替换展示牌【${get.translation(trigger.cards[0])}】？`)
        .set("ai", () => 0).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards?.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      trigger._xymyRatioReplaced = true;
      player.storage._xymyRatioParadoxUsed = (player.storage._xymyRatioParadoxUsed || 0) + 1;
      const rep = event.cards[0];
      const orig = trigger.cards[0];
      const owner = get.owner(orig);
      const sameSuit = get.suit(rep, player) === get.suit(orig);
      const sameType = lib.xymyGetPrimaryType(rep) === lib.xymyGetPrimaryType(orig);
      await player.lose([rep], ui.special);
      if (owner && owner.isIn() && owner !== player) {
        await owner.gain([rep], "gain2");
        await player.gain([orig], owner, "giveAuto");
      } else {
        await player.gain([orig], "gain2");
      }
      trigger.cards[0] = rep;
      const drawN = (sameSuit ? 1 : 0) + (sameType ? 1 : 0);
      if (drawN > 0 && player.isIn()) await player.draw(drawN);
    },
  },
  xymy_sanduanbeilun_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyRatioParadoxUsed = 0;
    },
  },

  /* ========================================================================
   * 9. 翡翠（xymy_c132，3/3）：恣肆吞并的担保 + 堕此欲渊，立此狱契
   * ======================================================================== */
  xymy_zisitanbing: {
    enable: "phaseUse",
    usable: 1,
    selectTarget: 1,
    filterTarget: true,
    async content(event, trigger, player) {
      const target = event.targets[0];
      if (!target || !target.isIn()) return;
      await startJadeContract(player, target, "targetNextTurnEnd");
    },
    ai: { order: 8, result: { target: 0.5 } },
    global: "xymy_zisitanbing_other",
    group: ["xymy_jade_on_die"],
  },
  xymy_zisitanbing_other: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      return !player.hasSkill("xymy_zisitanbing") && game.hasPlayer((p) => p !== player && p.isIn() && p.hasSkill("xymy_zisitanbing"));
    },
    async content(event, trigger, player) {
      const jade = game.findPlayer((p) => p !== player && p.isIn() && p.hasSkill("xymy_zisitanbing"));
      if (!jade) return;
      await startJadeContract(jade, player, "turnEnd");
    },
    ai: { order: 6, result: { player: 0.5 } },
  },
  xymy_jade_on_die: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "die" },
    forced: true,
    forceDie: true,
    silent: true,
    async content(event, trigger, player) {
      for (const p of game.filterPlayer((cur) => cur.storage._xymyJadeContract?.jade === player)) {
        await endJadeContract(p);
      }
    },
  },
  xymy_jade_contract_state: {
    charlotte: true,
    mark: true,
    marktext: "契",
    intro: {
      content(st, p) {
        const ct = p.storage._xymyJadeContract;
        if (!ct) return "无";
        return `恣肆吞并的担保：暂存原手牌 ${ct.origHand.length} 张；每造1伤翡翠选一方失1血`;
      },
    },
    group: [
      "xymy_jade_contract_dmg",
      "xymy_jade_contract_route_gain",
      "xymy_jade_contract_flag_use",
      "xymy_jade_contract_own_turn",
      "xymy_jade_contract_expire",
    ],
  },
  xymy_jade_contract_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageSource" },
    forced: true,
    filter(event, player) {
      return Boolean(player.storage._xymyJadeContract && event.num > 0);
    },
    async content(event, trigger, player) {
      const ct = player.storage._xymyJadeContract;
      const jade = ct?.jade;
      if (!jade || !jade.isIn()) return;
      for (let i = 0; i < trigger.num; i++) {
        if (!jade.isIn() || !player.isIn()) break;
        if (jade === player) {
          await jade.loseHp(1);
        } else {
          const oSelf = `翡翠（自己）失去1点体力`;
          const oTgt = `${get.translation(player)}失去1点体力`;
          const pick = await jade.chooseControl(oTgt, oSelf)
            .set("prompt", `恣肆吞并的担保（第 ${i + 1}/${trigger.num} 点伤害）：选择失去1点体力的角色`)
            .set("ai", () => (get.attitude(jade, player) < 0 || jade.hp <= 1 ? oTgt : oSelf)).forResult();
          if (pick?.control === oSelf) await jade.loseHp(1);
          else await player.loseHp(1);
        }
      }
    },
  },
  xymy_jade_contract_route_gain: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "gainAfter" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event, player) {
      if (event._xymyJadeSwap || event._xymyJadeTaxDraw) return false;
      return Boolean(player.storage._xymyJadeContract && Array.isArray(event.cards) && event.cards.length > 0);
    },
    async content(event, trigger, player) {
      // 替换期间新获得的牌进入原手牌区（Q22）
      const ct = player.storage._xymyJadeContract;
      const toOrig = trigger.cards.filter((c) => player.getCards("h").includes(c) && !c._xymyJadeBorrowMeta);
      if (toOrig.length) {
        const l = player.lose(toOrig, ui.special);
        l._xymyJadeSwap = true;
        await l;
        for (const c of toOrig) ct.origHand.push(c);
        player.markSkill("xymy_jade_contract_state");
      }
    },
  },
  xymy_jade_contract_flag_use: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["useCardBefore", "respondBefore"] },
    priority: 220,
    forced: true,
    silent: true,
    filter(event, player) {
      return Array.isArray(event.cards) && event.cards.some((c) => c && c._xymyJadeBorrowMeta && c._xymyJadeBorrowMeta.origOwner !== player);
    },
    async content(event, trigger) {
      trigger._xymyJadeForeignUse = true;
    },
  },
  xymy_jade_contract_own_turn: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseBeginStart" },
    forced: true,
    silent: true,
    filter(event, player) { return Boolean(player.storage._xymyJadeContract); },
    async content(event, trigger, player) {
      player.storage._xymyJadeContract.seenTargetTurn = true;
    },
  },
  xymy_jade_contract_expire: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseAfter" },
    priority: -30,
    forced: true,
    silent: true,
    filter(event, player) {
      const ct = player.storage._xymyJadeContract;
      if (!ct) return false;
      if (ct.expireMode === "turnEnd") return true;
      return event.player === player && ct.seenTargetTurn;
    },
    async content(event, trigger, player) {
      await endJadeContract(player);
    },
  },

  xymy_duociyuyuan: {
    usable: 2,
    trigger: { global: ["useCardAfter", "respondAfter"] },
    filter(event) {
      return Boolean(event._xymyJadeForeignUse && event.player && event.player.isIn());
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`堕此欲渊，立此狱契：${get.translation(trigger.player)}使用了非自身手牌，是否令其摸1牌并交出同类型牌？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      const wantType = lib.xymyGetPrimaryType(trigger.card);
      const dr = actor.draw(1);
      dr._xymyJadeTaxDraw = true;
      const drRes = await dr.forResult();
      const gained = Array.isArray(drRes) ? drRes : (drRes?.cards || []);
      const ct = actor.storage._xymyJadeContract;
      const origHand = ct ? ct.origHand : actor.getCards("h");
      const pool = [...new Set([...gained, ...origHand])].filter((c) => c && get.itemtype(c) === "card");
      const matching = pool.filter((c) => lib.xymyGetPrimaryType(c) === wantType);

      let paid = false;
      if (matching.length > 0 && actor.isIn() && player.isIn()) {
        const b = await actor.chooseButton(
          [`堕此欲渊，立此狱契：可交出1张${get.translation(wantType)}牌给${get.translation(player)}（否则弃2张原手牌或令翡翠+1甲）`, matching],
          false
        ).set("ai", (btn) => 7 - get.value(btn.link, actor)).forResult();
        if (b && b.bool && b.links?.[0]) {
          const chosen = b.links[0];
          if (ct) ct.origHand.remove(chosen);
          if (actor.getCards("h").includes(chosen)) await actor.give([chosen], player);
          else await player.gain([chosen], "gain2");
          paid = true;
        }
      }
      // 将本次摸到且未交出的牌归入原手牌区（若仍在契约内）
      if (ct) {
        for (const gc of gained) {
          if (actor.getCards("h").includes(gc)) {
            const l = actor.lose([gc], ui.special);
            l._xymyJadeSwap = true;
            await l;
            ct.origHand.push(gc);
          }
        }
      }
      if (!paid && actor.isIn() && player.isIn()) {
        const curOrig = ct ? ct.origHand : actor.getCards("h");
        const o1 = "弃置两张原手牌区的牌";
        const o2 = `令${get.translation(player)}获得1点护甲`;
        const opts = curOrig.length >= 2 ? [o1, o2] : [o2];
        let pick = opts[0];
        if (opts.length > 1) {
          const r = await actor.chooseControl(opts).set("prompt", "堕此欲渊，立此狱契：未交同类型牌，选择一项").set("ai", () => o2).forResult();
          if (r?.control) pick = r.control;
        }
        if (pick === o1 && curOrig.length >= 2) {
          const db = await actor.chooseButton(["选择弃置两张原手牌区的牌", curOrig], 2, true).forResult();
          const toDisc = db?.links?.length === 2 ? db.links : curOrig.slice(0, 2);
          if (ct) {
            for (const c of toDisc) ct.origHand.remove(c);
            await game.cardsDiscard(toDisc);
          } else {
            await actor.discard(toDisc);
          }
        } else {
          await player.changeHujia(1);
        }
      }
    },
  },

  /* ========================================================================
   * 10. 砂金（xymy_c133，3/3，1甲）：囚徒博弈 + 轮盘勋爵
   * ======================================================================== */
  xymy_qiutuboyi: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      return Boolean(event.player && event.player !== player && event.player.isIn() && lib.xymyIsInstantCard(event.card));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`囚徒博弈：成为${get.translation(trigger.player)}的【${get.translation(trigger.card)}】目标，是否各摸1牌并拼点？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const other = trigger.player;
      await player.draw(1);
      if (other.isIn()) await other.draw(1);
      if (!player.isIn() || !other.isIn() || !player.canCompare(other)) return;
      const cmp = await player.chooseToCompare(other).forResult();
      if (!cmp) return;
      if (cmp.bool) {
        const ok = await player.chooseBool("囚徒博弈（你赢）：是否获得双方拼点牌并获得1点护甲？").set("ai", () => true).forResult();
        if (ok?.bool) {
          const cs = [cmp.card1, cmp.card2].filter((c) => c && get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
          if (cs.length) await player.gain(cs, "gain2");
          if (player.isIn()) await player.changeHujia(1);
        }
      } else if (cmp.num2 > cmp.num1) {
        const o1 = "获得1点护甲";
        const o2 = `令【${get.translation(trigger.card)}】对${get.translation(player)}结算次数+1`;
        const pick = await other.chooseControl(o1, o2)
          .set("prompt", "囚徒博弈（对方赢）：选择一项")
          .set("ai", () => (lib.xymyIsDamageClassCard(trigger.card) ? o2 : o1)).forResult();
        if (pick?.control === o2) {
          const u = trigger.getParent();
          if (u.targets.length === 1) u.effectCount = (u.effectCount || 1) + 1;
          else u.targets.push(player);
          game.log(other, "令", trigger.card, "对", player, "结算次数+1！");
        } else {
          await other.changeHujia(1);
        }
      }
    },
  },

  xymy_lunpanxunjue: {
    locked: true,
    marktext: "盲",
    intro: {
      name: "盲注",
      content: "expansion",
      markcount: "expansion",
    },
    mod: {
      cardDiscardable(card, player) {
        if (player.getExpansions("xymy_lunpanxunjue").length > 3) return false;
      },
      ignoredHandcard(card, player) {
        if (card && card.hasGaintag && card.hasGaintag("xymy_aventurine_nolimit")) return true;
      },
      cardDiscardableBy(card, player, target) {
        if (target && target.getExpansions("xymy_lunpanxunjue").length > 3) return false;
      },
    },
    trigger: { player: "changeHpAfter" },
    forced: true,
    filter(event, player) {
      return event.num < 0 && player.countCards("he") > 0;
    },
    async content(event, trigger, player) {
      const pick = await player.chooseCard("he", [1, player.countCards("he")], true, "轮盘勋爵：请将至少一张牌置于武将牌上作为“盲注”")
        .set("ai", (c) => (ui.selected.cards.length < 1 ? 7 - get.value(c, player) : 0)).forResult();
      if (pick?.cards?.length) {
        const next = player.addToExpansion(pick.cards, "gain2");
        next.gaintag.add("xymy_lunpanxunjue");
        await next;
      }
      if (player.isIn() && player.getExpansions("xymy_lunpanxunjue").length > 9) {
        const all = player.getExpansions("xymy_lunpanxunjue").slice();
        await player.gain(all, "gain2");
        lib.xymyRevealHand(player, all);
        for (const c of all) if (c.addGaintag) c.addGaintag("xymy_aventurine_nolimit");
        await player.showCards(all, `${get.translation(player)} 收回全部“盲注”并明置！`);
      }
    },
    group: [
      "xymy_lunpanxunjue_hujia",
      "xymy_lunpanxunjue_protect_discard",
      "xymy_lunpanxunjue_protect_gain",
      "xymy_lunpanxunjue_dmg_cap",
      "xymy_lunpanxunjue_dmg_reset",
    ],
  },
  xymy_lunpanxunjue_hujia: {
    locked: true,
    trigger: { player: "changeHujiaAfter" },
    forced: true,
    filter(event, player) {
      return event.num < 0 && player.countCards("he") > 0;
    },
    async content(event, trigger, player) {
      const pick = await player.chooseCard("he", [1, player.countCards("he")], true, "轮盘勋爵：护甲减少，请将至少一张牌置于武将牌上作为“盲注”")
        .set("ai", (c) => (ui.selected.cards.length < 1 ? 7 - get.value(c, player) : 0)).forResult();
      if (pick?.cards?.length) {
        const next = player.addToExpansion(pick.cards, "gain2");
        next.gaintag.add("xymy_lunpanxunjue");
        await next;
      }
      if (player.isIn() && player.getExpansions("xymy_lunpanxunjue").length > 9) {
        const all = player.getExpansions("xymy_lunpanxunjue").slice();
        await player.gain(all, "gain2");
        lib.xymyRevealHand(player, all);
        for (const c of all) if (c.addGaintag) c.addGaintag("xymy_aventurine_nolimit");
        await player.showCards(all, `${get.translation(player)} 收回全部“盲注”并明置！`);
      }
    },
  },
  xymy_lunpanxunjue_protect_discard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseDiscardBefore", global: "discardPlayerCardBefore" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      if (player.getExpansions("xymy_lunpanxunjue").length <= 3) return false;
      if (event.name === "phaseDiscard") return event.player === player;
      return event.target === player;
    },
    async content(event, trigger) {
      trigger.cancel();
    },
  },
  xymy_lunpanxunjue_protect_gain: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "gainPlayerCardBefore" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      return event.target === player && player.getExpansions("xymy_lunpanxunjue").length > 3;
    },
    async content(event, trigger) {
      trigger.cancel();
    },
  },
  xymy_lunpanxunjue_dmg_cap: {
    locked: true,
    trigger: { player: "damageBegin4" },
    priority: -20,
    forced: true,
    filter(event, player) {
      if (player.getExpansions("xymy_lunpanxunjue").length <= 6) return false;
      const taken = player.storage._xymyAventurineTurnDmg || 0;
      return taken + event.num > 1;
    },
    async content(event, trigger, player) {
      const taken = player.storage._xymyAventurineTurnDmg || 0;
      const allow = Math.max(0, 1 - taken);
      trigger.num = allow;
      if (trigger.num <= 0) trigger.cancel();
    },
  },
  xymy_lunpanxunjue_dmg_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageAfter", global: "phaseBeginStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      if (trigger.name === "damage") {
        player.storage._xymyAventurineTurnDmg = (player.storage._xymyAventurineTurnDmg || 0) + (trigger.num || 0);
      } else {
        player.storage._xymyAventurineTurnDmg = 0;
      }
    },
  },
};

export const hsrPenaconyTravelersIpcTranslate = {
  // 阿格莱雅
  xymy_yingxuwuchang: "盈虚无常的金线",
  xymy_aglaea_next_unresp: "金线·绝响",
  xymy_aglaea_next_thunder: "金线·雷伤",
  xymy_yingxuwuchang_info: "出牌阶段，你可视为对一名角色使用【铁索连环】并横置一张手牌。若因此重置其连环状态，你使用的下一张横置牌不可被响应；若因此令一名角色武将牌状态与其上下家状态相同，你下一次造成的伤害变为雷属性伤害。",
  xymy_qiheikunan: "漆黑苦难的织者",
  xymy_qiheikunan_linked: "漆黑苦难的织者",
  xymy_qiheikunan_unlinked: "漆黑苦难的织者",
  xymy_qiheikunan_info: "锁定技，你使用横置牌指定横置角色时，其须令你摸一张牌，否则该牌造成的属性伤害对其+1；你的横置牌指定目标后，未被指定的未横置角色须令你恢复1点体力，否则成为额外目标。",

  // 星期日
  xymy_jingjijingxiusuo: "荆棘的静修所",
  xymy_jingjijingxiusuo_info: "每项每回合各限一次，有角色指定受伤角色为即时/伤害类牌的目标时，你可令目标手牌数调整至与其相同/全场最大，然后令那张牌的目标数+1/那张牌造成的伤害-1。",
  xymy_qunxingxuanhua: "群星喧哗之始",
  xymy_qunxing_hand1_gain: "群星喧哗之始",
  xymy_qunxing_hand1_lose: "群星喧哗之始",
  xymy_qunxingxuanhua_info: "觉醒技，你进入濒死状态时恢复所有体力，『荆棘的静修所』条件变为“每回合共限两次”并删去“受伤”，本局内你每次手牌数变化后为1时，可以视为使用一张本局全场未使用过的普通锦囊牌。",

  // 乱破
  xymy_qizhuanbaqi: "忍术·七转八起",
  xymy_qizhuanbaqi_info: "每回合每项限一次，你使用即时牌指定/成为即时牌的：①唯一目标时，可令之伤害-1，使用者摸一张牌并为之额外选择一个目标；②非唯一目标时，你可令使用者将目标改为其中一名角色/你，并额外结算一次。",
  xymy_aisitianliu: "忍道·极·爱死天流",
  xymy_rappa_next_turn_bonus: "忍道·极·爱死天流",
  xymy_rappa_unlimited: "爱死天流",
  xymy_aisitianliu_info: "回合技，连招技（指定两个以上目标的即时牌+仅指定一个目标的即时牌），你摸牌至体力上限+1值，本回合使用牌无距离次数限制。若触发连招的牌未经目标数量修改，你的下个回合开始时可再次触发此效果。",

  // 知更鸟
  xymy_guxingdeyanlei: "孤星的眼泪",
  xymy_guxingdeyanlei_info: "出牌阶段限一次，你可令两名角色将手牌数向全场或二者中最大值/最小值调整，因此获得/弃置大于一张牌的角色弃置两张牌/获得一点护甲。",
  xymy_daoxuanxiangong: "倒悬的弦宫",
  xymy_robin_outgain_debuff: "倒悬的弦宫",
  xymy_robin_dmg_snap: "倒悬的弦宫",
  xymy_robin_dmg_react_3: "倒悬的弦宫",
  xymy_robin_dmg_react: "倒悬的弦宫",
  xymy_robin_dmg_finalize: "倒悬的弦宫",
  xymy_robin_dmg_zero_react: "倒悬的弦宫",
  xymy_robin_dmg_cancel_react: "倒悬的弦宫",
  xymy_daoxuanxiangong_info: "锁定技，不在自己回合获得牌的角色下次造成的伤害-1（可叠加）；有伤害不因牌首次被增加/减少时，你摸一张牌后，可令之-1/+2。",

  // 花火
  xymy_xushuxingguiji: "叙述性诡计",
  xymy_xushuxingguiji_info: "你的回合结束时，可令其他角色依次选择是否摸一张牌，选是，你展示其两张手牌：颜色相同，其受到一点火焰伤害；花色不同，你获得展示牌中一张；选否，其弃置一张牌或令你重新隐匿；与其上家选择相同的角色须令你摸两张牌。",
  xymy_youxirenjian: "游戏人间",
  xymy_youxirenjian_info: "隐匿技，你登场时，可与一名其他角色各进行一次判定，为红的角色摸一张牌，为黑的角色弃置一张牌；然后你可以获得双方判定牌，且你代替其执行正面项（摸1牌），其代替你执行负面项（弃1牌）。",

  // 波提欧
  xymy_yangchenguxing: "扬尘孤星",
  xymy_boothill_turn_buff: "扬尘孤星",
  xymy_boothill_nonturn_cost: "扬尘孤星·弃牌限",
  xymy_yangchenguxing_info: "没有明置手牌的角色回合开始时，你可明置一名角色一张手牌；这个回合，回合角色使用的与那张牌花色相同的牌不可被响应且伤害+1；非回合角色使用或打出与那张牌颜色不同的牌时须弃置一张牌。",
  xymy_juemingduizhi: "绝命对峙",
  xymy_juemingduizhi_roundcount: "绝命对峙（本轮已发动）",
  xymy_juemingduizhi_roundcount_info: "本轮已发动过【绝命对峙】。",
  xymy_juemingduizhi_info: "轮次技，你成为伤害类牌的唯一目标时，可摸有明置牌角色数张牌，令那张牌变为【决斗】，结算中对方仅能/你可将黑色手牌当作【杀】打出；若你未因此受到伤害，回合结束后重置此技能。",

  // 银枝
  xymy_chuncuigaojie: "纯粹高洁宣言",
  xymy_chuncuigaojie_info: "每个角色的回合结束时，若中央区的牌的点数至少符合斐波那契数列（1、2、3、5、8、13）中的两个不同点数，你可获得中央区一张红色牌和所有装备牌，然后可视为对当前回合角色使用一张【决斗】。",
  xymy_zhuhuating: "驻「我」华庭，授予至勋",
  xymy_argenti_dmg_plus: "至勋·增伤",
  xymy_zhuhuating_info: "你可将任意张装备牌视为任意伤害类牌使用或打出，若因此造成伤害，你摸两张牌并按每张原牌类型获得效果：武器、进攻马、宝物：下次造成的伤害+1；防具、防御马、宝物：获得一点护甲。",

  // 真理医生
  xymy_jingshenzhuchanshu: "精神助产术",
  xymy_ratio_turn_buff: "精神助产术",
  xymy_jingshenzhuchanshu_info: "出牌阶段开始时，你可弃置两张牌后摸一张牌并展示之，然后你于本回合内使用：与弃置牌同花色的牌不受限制；与展示牌点数存在倍数关系的牌后，摸一张牌。（至多摸六张）",
  xymy_sanduanbeilun: "三段悖论",
  xymy_sanduanbeilun_compare: "三段悖论",
  xymy_sanduanbeilun_show: "三段悖论",
  xymy_sanduanbeilun_info: "每回合限三次，同一次亮出结算中限一次，有角色的判定牌、拼点牌、展示牌亮出时，你可用一张牌替换之并获得原牌，若两牌的花色和类别每有一个相同，则你摸一张牌。",

  // 翡翠
  xymy_zisitanbing: "恣肆吞并的担保",
  xymy_zisitanbing_other: "恣肆吞并的担保",
  xymy_zisitanbing_other_info: "出牌阶段限一次，向翡翠签署担保：选择两个区域于本回合内暂时替换你的手牌区，你每造成1点伤害翡翠选择一方失去1点体力。",
  xymy_jade_contract_state: "恣肆吞并的担保",
  xymy_jade_borrowed: "担保借用",
  xymy_zisitanbing_info: "其他角色/你的出牌阶段限一次，其/你可令以下区域中的两个于本回合内/其下回合结束前暂时替换其手牌区，且其每造成1点伤害由你选择一方失去1点体力（你死亡该技能效果失效）：①上回合中央区的黑色牌；②你的手牌区；③牌堆顶1张牌；④牌堆底3张牌。",
  xymy_duociyuyuan: "堕此欲渊，立此狱契",
  xymy_duociyuyuan_info: "每回合限两次，有角色使用或打出本不属于其的手牌结算后，你可令其摸一张牌，其须从获得牌和原手牌区中将一张与使用或打出的牌类型相同的牌交给你，否则其须弃置两张原手牌区的牌或者令你获得1点护甲。",

  // 砂金
  xymy_qiutuboyi: "囚徒博弈",
  xymy_qiutuboyi_info: "你成为其他角色即时牌的目标后，可与其各摸一张牌并拼点：你赢，可获得双方拼点牌和一点护甲；其赢，其可获得一点护甲或令该牌对你结算次数+1。",
  xymy_lunpanxunjue: "轮盘勋爵",
  xymy_lunpanxunjue_hujia: "轮盘勋爵",
  xymy_lunpanxunjue_dmg_cap: "轮盘勋爵",
  xymy_aventurine_nolimit: "盲注",
  xymy_lunpanxunjue_info: "锁定技，你体力值或护甲减少时，须将至少一张牌置于武将牌上称为“盲注”；当前“盲注”数大于：3，你的牌不能被获得或弃置；6，每回合至多受到一点伤害；9，获得所有“盲注”，这些牌明置且不计入手牌上限。",
};

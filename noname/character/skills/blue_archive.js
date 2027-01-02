import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 空匣之庭（8人）：
 *  - xymy_c143 枣伊吕波：大家要好好表现 + 主炮瞄准，发射！
 *  - xymy_c144 锭前纱织：et omnia vanitas! + 即时射击
 *  - xymy_c145 花冈柚子：连续Combo! + 竭尽全力的勇气
 *  - xymy_c146 生盐诺亚：从容不迫的少女 + ”冷酷“的计算使
 *  - xymy_c147 伊洛玛丽：净化的洗礼 + 坚决的想法
 *  - xymy_c148 柚鸟夏：为了此刻的珍藏 + 嘴里装满满的幸福
 *  - xymy_c149 下江小春：神圣手榴弹 + 真的有在好好努力！
 *  - xymy_c150 古关忧：古籍专家 + 专家的锐敏
 */

// 衍生无效果装备牌（下江小春【真的有在好好努力！】）
if (typeof lib !== "undefined" && Array.isArray(lib.arenaReady)) {
  lib.arenaReady.push(function () {
    if (lib.card && !lib.card.xymy_koharu_blank_equip) {
      lib.card.xymy_koharu_blank_equip = {
        fullskin: true,
        type: "equip",
        subtype: "equip5",
        skills: [],
        ai: { basic: { equipValue: 1 } },
      };
    }
    if (lib.translate) {
      lib.translate.xymy_koharu_blank_equip = "置入装备";
      lib.translate.xymy_koharu_blank_equip_info = "由【真的有在好好努力！】置入装备区的手牌（无任何装备效果）。";
    }
  });
}

// ---------------- 公共工具 ----------------
function gcd(a, b) {
  let x = Math.abs(Math.floor(a || 0));
  let y = Math.abs(Math.floor(b || 0));
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function getYuzuCardNumbers(card, player) {
  const nums = new Set();
  const base = get.number(card, player);
  if (typeof base === "number" && base > 0) nums.add(base);
  if (card && card.hasGaintag && card.hasGaintag("xymy_yuzu_wildnum") && card.hasGaintag("xymy_mingzhi")) {
    for (const c of player.getCards("h")) {
      if (c !== card && c.hasGaintag && c.hasGaintag("xymy_mingzhi")) {
        const n = get.number(c, player);
        if (typeof n === "number" && n > 0) nums.add(n);
      }
    }
  }
  return [...nums];
}

function hasMultipleOrFactorPair(numsA, numsB) {
  for (const a of numsA || []) {
    if (!a || a <= 0) continue;
    for (const b of numsB || []) {
      if (!b || b <= 0) continue;
      if (a % b === 0 || b % a === 0) return true;
    }
  }
  return false;
}

function otherHasRevealedSuit(player, suit) {
  if (!suit || suit === "none") return false;
  return game.hasPlayer(
    (p) => p !== player && p.isIn() && p.getCards("h").some((c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi") && get.suit(c, p) === suit)
  );
}

function getAllOtherRevealedColorCards(player, color) {
  if (!color || color === "none") return [];
  const out = [];
  for (const p of game.filterPlayer((cur) => cur !== player && cur.isIn())) {
    for (const c of p.getCards("h")) {
      if (c.hasGaintag && c.hasGaintag("xymy_mingzhi") && lib.xymyMatchColor(c, color, p)) {
        out.push({ owner: p, card: c });
      }
    }
  }
  return out;
}

function getEmptyEquipSlots(target) {
  if (!target || !target.isIn()) return [];
  const out = [];
  for (let i = 1; i <= 5; i++) {
    if (!target.isDisabled(i) && target.getEquips(i).length === 0) {
      out.push(`equip${i}`);
    }
  }
  return out;
}

export const blueArchiveSkills = {
  /* ========================================================================
   * 1. 枣伊吕波（xymy_c143）：大家要好好表现 + 主炮瞄准，发射！
   * ======================================================================== */
  xymy_dajiahaohaobiaoxian: {
    trigger: { global: "phaseBegin" },
    filter(event, player) {
      return event.player && event.player !== player && event.player.isIn() && event.player.countCards("h") > player.countCards("h");
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`大家要好好表现：是否摸一张牌，令${get.translation(trigger.player)}本回合首次对你造成伤害-1？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      await player.draw(1);
      if (!actor.isIn() || !player.isIn()) return;
      let boost2nd = false;
      if (actor.countCards("he") > 0) {
        const d = await actor.chooseToDiscard(
          "he",
          1,
          false,
          `大家要好好表现：是否弃置一张牌，令你本回合对${get.translation(player)}造成的第二次伤害+1？`
        ).set("ai", (c) => (get.attitude(actor, player) < 0 ? 7 - get.value(c, actor) : 0)).forResult();
        if (d && d.bool) boost2nd = true;
      }
      actor.storage.xymy_iroha_watch = actor.storage.xymy_iroha_watch || [];
      actor.storage.xymy_iroha_watch.push({ iroha: player, count: 0, boost2nd });
      actor.addTempSkill("xymy_iroha_dmg_mod", { global: "phaseAfter" });
    },
  },
  xymy_iroha_dmg_mod: {
    charlotte: true,
    onremove(player) {
      delete player.storage.xymy_iroha_watch;
    },
    trigger: { source: "damageBegin4" },
    priority: 100,
    forced: true,
    filter(event, player) {
      const list = player.storage.xymy_iroha_watch || [];
      return list.some((w) => w.iroha === event.player);
    },
    async content(event, trigger, player) {
      const list = (player.storage.xymy_iroha_watch || []).filter((w) => w.iroha === trigger.player);
      for (const w of list) {
        w.count += 1;
        if (w.count === 1) {
          trigger.num -= 1;
          game.log(w.iroha, "触发【大家要好好表现】，本回合首次伤害-1");
        } else if (w.count === 2 && w.boost2nd) {
          trigger.num += 1;
          game.log(player, "触发【大家要好好表现】弃牌效果，本回合第二次伤害+1");
        }
      }
      if (trigger.num <= 0) trigger.cancel();
    },
  },

  xymy_zhupao: {
    enable: "phaseUse",
    usable: 1,
    position: "h",
    selectCard: [1, Infinity],
    filterCard: true,
    filter(event, player) {
      return player.countCards("h") > 0;
    },
    viewAs: { name: "juedou", storage: { xymyIrohaCannon: true } },
    prompt: "主炮瞄准，发射！：将任意张手牌当作【决斗】使用（对方须打出等量【杀】且受等量伤害）",
    check(card) {
      if ((ui.selected.cards || []).length >= 2) return 0;
      return 6.5 - get.value(card);
    },
    ai: { order: 7, result: { target: -2 } },
  },
  _xymy_zhupao_juedou: {
    charlotte: true,
    superCharlotte: true,
    trigger: { target: "juedouBefore" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyIrohaCannon && Array.isArray(event.cards) && event.cards.length > 0);
    },
    async content(event, trigger, player) {
      // 替换标准决斗：目标每次须打 K 张杀、受 K 点伤害；伊吕波仍为 1 张杀、1 点伤害
      trigger.cancel();
      const user = trigger.player;
      const target = player;
      const baseCards = trigger.cards.slice();
      const k = baseCards.length;
      let turn = target;
      let guard = 0;
      while (user.isIn() && target.isIn() && guard < 40) {
        guard++;
        if (turn === target) {
          const resp = await target.chooseToRespond(
            `主炮瞄准，发射！：请打出 ${k} 张【杀】，否则受到 ${k} 点伤害`,
            k,
            { name: "sha" }
          ).set("ai", (c) => 8 - get.value(c, target)).forResult();
          if (!resp || !resp.bool || !resp.cards || resp.cards.length < k) {
            const dmgEvt = target.damage(k, user);
            await dmgEvt;
            if (target.isIn() && dmgEvt.num > 0) {
              const gainable = baseCards.filter((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o" || !get.owner(c)));
              if (gainable.length) {
                await target.gain(gainable, "gain2");
                target.storage.xymy_iroha_locked_cards = target.storage.xymy_iroha_locked_cards || [];
                for (const gc of gainable) target.storage.xymy_iroha_locked_cards.add(gc);
                target.addSkill("xymy_iroha_card_lock");
                target.markSkill("xymy_iroha_card_lock");
                game.log(target, "获得了", gainable, "，且直到其下个回合结束前不能使用、打出和弃置这些牌");
              }
            }
            break;
          }
          turn = user;
        } else {
          const resp = await user.chooseToRespond("主炮瞄准，发射！：请打出一张【杀】，否则受到1点伤害", { name: "sha" })
            .set("ai", (c) => 8 - get.value(c, user)).forResult();
          if (!resp || !resp.bool) {
            await user.damage(1, target);
            break;
          }
          turn = target;
        }
      }
    },
  },
  xymy_iroha_card_lock: {
    charlotte: true,
    mark: true,
    marktext: "炮",
    intro: {
      content(st, p) {
        const list = (p.storage.xymy_iroha_locked_cards || []).filter((c) => p.getCards("h").includes(c));
        return list.length ? `下个回合结束前不可使用、打出或弃置的牌（共 ${list.length} 张）` : "无";
      },
    },
    mod: {
      cardEnabled(card, player) {
        const locked = player.storage.xymy_iroha_locked_cards || [];
        if (locked.includes(card) || (Array.isArray(card.cards) && card.cards.some((c) => locked.includes(c)))) return false;
      },
      cardRespondable(card, player) {
        const locked = player.storage.xymy_iroha_locked_cards || [];
        if (locked.includes(card) || (Array.isArray(card.cards) && card.cards.some((c) => locked.includes(c)))) return false;
      },
      cardDiscardable(card, player) {
        const locked = player.storage.xymy_iroha_locked_cards || [];
        if (locked.includes(card) || (Array.isArray(card.cards) && card.cards.some((c) => locked.includes(c)))) return false;
      },
    },
    trigger: { player: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      delete player.storage.xymy_iroha_locked_cards;
      player.removeSkill("xymy_iroha_card_lock");
    },
  },

  /* ========================================================================
   * 2. 锭前纱织（xymy_c144）：et omnia vanitas! + 即时射击
   * ======================================================================== */
  xymy_vanitas: {
    marktext: "虚",
    intro: {
      name: "et omnia vanitas!",
      content: "expansion",
      markcount: "expansion",
    },
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      if (!event.card || !lib.xymyIsDamageClassCard(event.card)) return false;
      if (!Array.isArray(event.cards) || !event.cards.length) return false;
      const inPile = event.cards.filter((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
      if (!inPile.length) return false;
      const existingNames = new Set(player.getExpansions("xymy_vanitas").map((c) => c.name));
      if (existingNames.has(event.card.name)) return false;
      if (event._xymyDealtDamage) {
        return player.hp >= 1;
      }
      // 未造成伤害：弃置自己和一名角色各一张牌（可含自己）
      if (player.countCards("he") <= 0) return false;
      return game.hasPlayer((t) => t.isIn() && (t === player ? t.countCards("he") >= 2 : t.countCards("he") >= 1));
    },
    async cost(event, trigger, player) {
      if (trigger._xymyDealtDamage) {
        const ok = await player.chooseBool(`et omnia vanitas!：是否将1点体力转化为1点护甲，并将【${get.translation(trigger.card)}】扣置于武将牌上？`)
          .set("ai", () => player.hp > 1 || !player.hasSkill("xymy_jishisheji_used")).forResult();
        event.result = { bool: Boolean(ok && ok.bool), cost_data: "damaged" };
      } else {
        const ok = await player.chooseBool(`et omnia vanitas!：此伤害牌未造成伤害，是否弃置自己和一名角色各一张牌，并将【${get.translation(trigger.card)}】扣置于武将牌上？`)
          .set("ai", () => true).forResult();
        event.result = { bool: Boolean(ok && ok.bool), cost_data: "undamaged" };
      }
    },
    async content(event, trigger, player) {
      const toStore = (trigger.cards || []).filter((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
      if (event.cost_data === "damaged") {
        await player.changeHp(-1, false);
        await player.changeHujia(1);
        if (toStore.length && player.isIn()) {
          const next = player.addToExpansion(toStore, "gain2");
          next.gaintag.add("xymy_vanitas");
          await next;
        }
        if (player.hp <= 0 && player.isIn()) {
          await player.dying();
        }
      } else {
        const d1 = await player.chooseToDiscard("he", 1, true, "et omnia vanitas!：弃置你自己的一张牌").forResult();
        if (!d1 || !d1.bool || !player.isIn()) return;
        const cands = game.filterPlayer((t) => t.isIn() && t.countCards("he") > 0);
        if (!cands.length) return;
        const tRes = await player.chooseTarget(1, true, "et omnia vanitas!：选择一名角色弃置其一张牌（可含自己）", (c, p, t) => cands.includes(t))
          .set("ai", (t) => (t === player ? -5 : -get.attitude(player, t))).forResult();
        const tgt = tRes?.targets?.[0] || cands[0];
        if (tgt === player) {
          await player.chooseToDiscard("he", 1, true);
        } else {
          await player.discardPlayerCard(tgt, "he", true);
        }
        if (toStore.length && player.isIn()) {
          const next = player.addToExpansion(toStore, "gain2");
          next.gaintag.add("xymy_vanitas");
          await next;
        }
      }
    },
  },
  xymy_jishisheji: {
    trigger: { player: "dying" },
    usable: 1,
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("即时射击：是否恢复所有体力并使用任意张武将牌上扣置的牌？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      if (player.hp < player.maxHp) {
        await player.recover(player.maxHp - player.hp);
      }
      const allTargets = new Set();
      let guard = 0;
      while (player.isIn() && guard < 30) {
        guard++;
        const exps = player.getExpansions("xymy_vanitas");
        const usable = exps.filter((c) => {
          const canTimes = _status.currentPhase !== player || lib.filter.cardUsable(c, player);
          return canTimes && lib.xymyCanUseForce(player, c, false);
        });
        if (!usable.length) break;
        const btn = await player.chooseButton(["即时射击：选择一张扣置牌使用（取消则结束使用并收入剩余牌）", usable], false)
          .set("ai", (b) => player.getUseValue(b.link)).forResult();
        if (!btn || !btn.bool || !btn.links || !btn.links.length) break;
        const chosen = btn.links[0];
        const uRes = await player.chooseUseTarget({ card: chosen, cards: [chosen], forced: false, addCount: true }).forResult();
        if (!uRes || !uRes.bool) break;
        for (const t of uRes.targets || []) {
          if (t) allTargets.add(t);
        }
      }
      // 获得未使用的牌
      const leftover = player.getExpansions("xymy_vanitas");
      if (leftover.length && player.isIn()) {
        await player.gain(leftover, "gain2");
      }
      // 若使用过牌且指定过目标：将体力调整至结算中体力值最小的目标（死亡角色按0算）
      if (allTargets.size > 0 && player.isIn()) {
        const minHp = Math.min(...[...allTargets].map((t) => (t.isDead() ? 0 : Math.max(0, t.hp))));
        await lib.xymyAdjustHp(player, minHp);
      }
    },
  },

  /* ========================================================================
   * 3. 花冈柚子（xymy_c145）：连续Combo! + 竭尽全力的勇气
   * ======================================================================== */
  xymy_yuzu_track_pre: {
    trigger: { player: "useCardBefore" },
    priority: 180,
    forced: true,
    silent: true,
    filter(event) {
      return !event._xymyYuzuTracked;
    },
    async content(event, trigger, player) {
      trigger._xymyYuzuTracked = true;
      const prev = player.storage._xymyYuzuLastCard || null;
      const curIsInstant = lib.xymyIsInstantCard(trigger.card);
      const curIsDmg = lib.xymyIsDamageClassCard(trigger.card);
      const curNums = new Set();
      const baseN = get.number(trigger.card, player);
      if (typeof baseN === "number" && baseN > 0) curNums.add(baseN);
      for (const c of trigger.cards || []) {
        for (const n of getYuzuCardNumbers(c, player)) curNums.add(n);
      }
      const curInfo = { isInstant: curIsInstant, isDmg: curIsDmg, nums: [...curNums] };
      if (prev) {
        if (prev.isInstant && hasMultipleOrFactorPair(prev.nums, curInfo.nums)) {
          trigger._xymyYuzuCombo1 = true;
        }
        if (prev.isDmg && !curInfo.isDmg) {
          trigger._xymyYuzuCombo2 = true;
        }
      }
      player.storage._xymyYuzuLastCard = curInfo;
    },
  },
  xymy_lianxucombo: {
    trigger: { player: "useCardAfter" },
    filter(event) {
      return Boolean(event._xymyYuzuCombo1);
    },
    async cost(event, trigger, player) {
      const maxH = Math.max(...game.filterPlayer((p) => p.isIn()).map((p) => p.countCards("h")));
      const ok = await player.chooseBool(`连续Combo!：是否将手牌数向全场最大（${maxH}）调整，并可明置因此获得的牌？`)
        .set("ai", () => maxH > player.countCards("h")).forResult();
      event.result = { bool: Boolean(ok && ok.bool), cost_data: maxH };
    },
    async content(event, trigger, player) {
      const before = new Set(player.getCards("h"));
      const maxH = Math.max(...game.filterPlayer((p) => p.isIn()).map((p) => p.countCards("h")));
      await lib.xymyAdjustHand(player, maxH);
      const gained = player.getCards("h").filter((c) => !before.has(c));
      if (gained.length && player.isIn()) {
        const ok = await player.chooseBool(`连续Combo!：是否明置因此获得的 ${gained.length} 张牌（这些牌可视为与其余明置手牌点数相同）？`)
          .set("ai", () => true).forResult();
        if (ok && ok.bool) {
          lib.xymyRevealHand(player, gained);
          for (const c of gained) {
            if (c.addGaintag) c.addGaintag("xymy_yuzu_wildnum");
          }
          await player.showCards(gained, `${get.translation(player)} 明置了连续Combo!获得的牌`);
        }
      }
    },
    group: ["xymy_yuzu_track_pre"],
  },
  xymy_jiejinquanli: {
    trigger: { player: "useCardAfter" },
    filter(event) {
      return Boolean(event._xymyYuzuCombo2);
    },
    async cost(event, trigger, player) {
      const pick = await player.chooseControl("下一次造成的伤害+1", "下一次受到的伤害-1", "cancel2")
        .set("prompt", "竭尽全力的勇气：选择一项")
        .set("ai", () => (player.hp <= 2 ? "下一次受到的伤害-1" : "下一次造成的伤害+1")).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data === "下一次造成的伤害+1") {
        player.storage._xymyYuzuPlus = (player.storage._xymyYuzuPlus || 0) + 1;
        player.addSkill("xymy_yuzu_dmg_plus");
        player.markSkill("xymy_yuzu_dmg_plus");
      } else {
        player.storage._xymyYuzuMinus = (player.storage._xymyYuzuMinus || 0) + 1;
        player.addSkill("xymy_yuzu_dmg_minus");
        player.markSkill("xymy_yuzu_dmg_minus");
      }
    },
    group: ["xymy_yuzu_track_pre", "xymy_yuzu_after_dmg"],
  },
  xymy_yuzu_dmg_plus: {
    charlotte: true,
    mark: true,
    marktext: "勇+",
    intro: { content(st, p) { return `下一次造成的伤害 +1（剩余 ${p.storage._xymyYuzuPlus || 0} 次）`; } },
    trigger: { source: "damageBegin3" },
    forced: true,
    filter(event, player) {
      return (player.storage._xymyYuzuPlus || 0) > 0;
    },
    async content(event, trigger, player) {
      player.storage._xymyYuzuPlus -= 1;
      if (player.storage._xymyYuzuPlus <= 0) player.removeSkill("xymy_yuzu_dmg_plus");
      else player.markSkill("xymy_yuzu_dmg_plus");
      trigger.num += 1;
      trigger._xymyYuzuTriggeredBy = player;
    },
  },
  xymy_yuzu_dmg_minus: {
    charlotte: true,
    mark: true,
    marktext: "勇-",
    intro: { content(st, p) { return `下一次受到的伤害 -1（剩余 ${p.storage._xymyYuzuMinus || 0} 次）`; } },
    trigger: { player: "damageBegin4" },
    forced: true,
    filter(event, player) {
      return (player.storage._xymyYuzuMinus || 0) > 0;
    },
    async content(event, trigger, player) {
      player.storage._xymyYuzuMinus -= 1;
      if (player.storage._xymyYuzuMinus <= 0) player.removeSkill("xymy_yuzu_dmg_minus");
      else player.markSkill("xymy_yuzu_dmg_minus");
      trigger.num -= 1;
      trigger._xymyYuzuTriggeredBy = player;
      if (trigger.num <= 0) {
        trigger.cancel();
        // 即使伤害减至0也检视明置牌追击？按卡面“若造成伤害的牌为明置牌”在伤害事件后检视
      }
    },
  },
  xymy_yuzu_after_dmg: {
    trigger: { global: "damageEnd" },
    filter(event, player) {
      if (event._xymyYuzuTriggeredBy !== player) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u._xymyFromMingzhi);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("竭尽全力的勇气：造成伤害的牌为明置牌，是否获得之并可对其使用者使用一张无距离次数限制的即时牌？")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const user = u?.player;
      const cards = (u?.cards || []).filter((c) => get.itemtype(c) === "card");
      if (cards.length && player.isIn()) {
        await player.gain(cards, "gain2");
      }
      if (!player.isIn() || !user || !user.isIn()) return;
      const usableInstants = player.getCards("h").filter((c) => {
        if (!lib.xymyIsInstantCard(c)) return false;
        if (!lib.filter.cardEnabled(c, player, "forceEnable")) return false;
        return Boolean(lib.filter.targetEnabled(c, player, user));
      });
      if (!usableInstants.length) return;
      const pick = await player.chooseCard(
        "h",
        1,
        false,
        (c) => usableInstants.includes(c),
        `竭尽全力的勇气：是否对${get.translation(user)}使用一张无距离次数限制的即时牌？`
      ).set("ai", (c) => get.effect(user, c, player, player)).forResult();
      if (pick && pick.bool && pick.cards && pick.cards.length) {
        await player.useCard(pick.cards[0], user, false);
      }
    },
  },

  /* ========================================================================
   * 4. 生盐诺亚（xymy_c146）：从容不迫的少女 + ”冷酷“的计算使
   * ======================================================================== */
  xymy_congrongbupo: {
    mod: {
      targetInRange(card, player) {
        if (!card) return;
        const s = get.suit(card, player);
        if (otherHasRevealedSuit(player, s)) return true;
      },
      cardUsable(card, player) {
        if (!card) return;
        const s = get.suit(card, player);
        if (otherHasRevealedSuit(player, s)) return Infinity;
      },
    },
    trigger: { player: ["useCard", "respond"] },
    priority: 120,
    filter(event, player) {
      if (!event.card || event._xymyNoaMatched) return false;
      return otherHasRevealedSuit(player, get.suit(event.card, player));
    },
    async cost(event, trigger, player) {
      const pick = await player.chooseControl("不计入次数限制", "不受距离限制", "cancel2")
        .set("prompt", "从容不迫的少女：其他角色有同花色明置牌，选择一项（结算后未造伤可获全部同色明置牌）")
        .set("ai", () => "不计入次数限制").forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      trigger._xymyNoaMatched = true;
      trigger._xymyNoaColor = get.color(trigger.card, player);
      if (event.cost_data === "不计入次数限制") {
        trigger.addCount = false;
      }
    },
    group: ["xymy_congrongbupo_after"],
  },
  xymy_congrongbupo_after: {
    trigger: { player: ["useCardAfter", "respondAfter"] },
    filter(event, player) {
      if (!event._xymyNoaMatched || event._xymyDealtDamage) return false;
      return getAllOtherRevealedColorCards(player, event._xymyNoaColor).length > 0;
    },
    async cost(event, trigger, player) {
      const list = getAllOtherRevealedColorCards(player, trigger._xymyNoaColor);
      const ok = await player.chooseBool(`从容不迫的少女：此牌未造成伤害，是否获得其他角色全部 ${list.length} 张${get.translation(trigger._xymyNoaColor)}明置牌？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const list = getAllOtherRevealedColorCards(player, trigger._xymyNoaColor);
      const cards = list.map((x) => x.card).filter((c) => get.owner(c) && get.owner(c) !== player);
      if (cards.length && player.isIn()) {
        await player.gain(cards, "gain2");
      }
    },
  },

  xymy_lengku: {
    usable: 1,
    trigger: { player: "damageBegin4" },
    filter(event, player) {
      return Boolean(event.source && event.source.isIn());
    },
    async cost(event, trigger, player) {
      const src = trigger.source;
      const srcRevNums = src.getCards("h")
        .filter((c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"))
        .map((c) => get.number(c, src))
        .filter((n) => typeof n === "number" && n > 1);
      const gcdCards = srcRevNums.length
        ? player.getCards("h", (c) => {
          const n = get.number(c, player);
          return typeof n === "number" && n > 1 && srcRevNums.some((rn) => gcd(n, rn) > 1);
        })
        : [];
      const opts = [];
      if (player.countCards("he") > 0) opts.push("交给伤害来源一张牌");
      opts.push("令伤害来源摸一张牌");
      if (gcdCards.length > 0) opts.push("展示一张存在非1公因数的手牌");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts)
        .set("prompt", `”冷酷“的计算使：是否发动令${get.translation(src)}明置至少两张手牌且此伤害-1？`)
        .set("ai", () => (gcdCards.length > 0 ? "展示一张存在非1公因数的手牌" : "令伤害来源摸一张牌")).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: { choice: pick?.control, gcdCards } };
    },
    async content(event, trigger, player) {
      const src = trigger.source;
      const { choice, gcdCards } = event.cost_data || {};
      if (choice === "交给伤害来源一张牌") {
        const res = await player.chooseCard("he", 1, true, `选择一张牌交给${get.translation(src)}`).forResult();
        if (res?.cards?.length && src !== player) await player.give(res.cards, src);
      } else if (choice === "令伤害来源摸一张牌") {
        await src.draw(1);
      } else if (choice === "展示一张存在非1公因数的手牌") {
        const res = await player.chooseCard("h", 1, true, (c) => gcdCards.includes(c), "选择一张与伤害来源明置牌存在非1公因数的手牌展示").forResult();
        if (res?.cards?.length) {
          await player.showCards(res.cards, `${get.translation(player)} 展示了手牌（”冷酷“的计算使）`);
        }
      }
      if (src.isIn()) {
        const unrev = src.getCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
        if (unrev.length > 0) {
          if (unrev.length <= 2) {
            lib.xymyRevealHand(src, unrev);
            await src.showCards(unrev, `${get.translation(src)} 明置了全部暗置手牌`);
          } else {
            const pick = await src.chooseCard("h", [2, unrev.length], true, (c) => unrev.includes(c), "”冷酷“的计算使：请明置至少两张手牌")
              .set("ai", (c) => (ui.selected.cards.length < 2 ? 7 - get.value(c, src) : 0)).forResult();
            if (pick?.cards?.length) {
              lib.xymyRevealHand(src, pick.cards);
              await src.showCards(pick.cards, `${get.translation(src)} 明置了手牌`);
            }
          }
        }
      }
      trigger.num -= 1;
      game.log(player, "发动【”冷酷“的计算使】，此伤害-1");
      if (trigger.num <= 0) trigger.cancel();
    },
  },

  /* ========================================================================
   * 5. 伊洛玛丽（xymy_c147）：净化的洗礼 + 坚决的想法
   * ======================================================================== */
  xymy_jinghuaxili: {
    trigger: { global: "damageBefore" },
    filter(event, player) {
      if (!event.card) return false;
      const suit = get.suit(event.card);
      const color = get.color(event.card);
      if (!color || color === "none") return false;
      const hasSameSuitRev = player.getCards("h").some(
        (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi") && suit && suit !== "none" && get.suit(c, player) === suit
      );
      if (hasSameSuitRev) return false;
      return player.getCards("h").some(
        (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")) && lib.xymyMatchColor(c, color, player)
      );
    },
    async cost(event, trigger, player) {
      const color = get.color(trigger.card);
      const res = await player.chooseCard(
        "h",
        1,
        false,
        (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")) && lib.xymyMatchColor(c, color, player),
        `净化的洗礼：是否明置一张${get.translation(color)}手牌，防止${get.translation(trigger.player)}受到的此牌伤害？`
      ).set("ai", (c) => (get.attitude(player, trigger.player) > 0 ? 7 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      if (event.cards && event.cards.length) {
        lib.xymyRevealHand(player, event.cards);
        await player.showCards(event.cards, `${get.translation(player)} 明置手牌防止了伤害（净化的洗礼）`);
      }
      trigger.cancel();
      const src = trigger.source;
      if (src && src.isIn() && player.isIn()) {
        const ok = await src.chooseBool(`净化的洗礼：是否与${get.translation(player)}各摸一张牌？`)
          .set("ai", () => true).forResult();
        if (ok && ok.bool) {
          await src.draw(1);
          if (player.isIn()) await player.draw(1);
        }
      }
    },
  },
  xymy_jianjuexiangfa: {
    locked: true,
    trigger: { source: "damageBegin3" },
    forced: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyFromMingzhi);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const pick = await player.chooseControl("伤害+1", "伤害-1")
        .set("prompt", `坚决的想法：明置牌对${get.translation(trigger.player)}的伤害须增减1`)
        .set("ai", () => (get.attitude(player, trigger.player) < 0 ? "伤害+1" : "伤害-1")).forResult();
      if (u) u._xymyMariModified = true;
      if (pick?.control === "伤害-1") {
        trigger.num -= 1;
        if (trigger.num <= 0) trigger.cancel();
      } else {
        trigger.num += 1;
      }
    },
    group: ["xymy_jianjue_draw", "xymy_jianjue_discard", "xymy_jianjue_gaincard", "xymy_jianjue_discardcard", "xymy_jianjue_penalty_dying", "xymy_jianjue_penalty_empty"],
  },
  xymy_jianjue_draw: {
    locked: true,
    trigger: { global: "drawBegin" },
    forced: true,
    filter(event, player) {
      if (event.getParent()?.skill) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyFromMingzhi && !event._xymyMariDrawMod);
    },
    async content(event, trigger, player) {
      trigger._xymyMariDrawMod = true;
      const u = trigger.getParent("useCard", true);
      const pick = await player.chooseControl("摸牌数+1", "摸牌数-1")
        .set("prompt", `坚决的想法：明置牌令${get.translation(trigger.player)}摸牌数须增减1`)
        .set("ai", () => (get.attitude(player, trigger.player) > 0 ? "摸牌数+1" : "摸牌数-1")).forResult();
      if (u) u._xymyMariModified = true;
      if (pick?.control === "摸牌数-1") {
        trigger.num = Math.max(0, (trigger.num || 1) - 1);
      } else {
        trigger.num = (trigger.num || 1) + 1;
      }
    },
  },
  xymy_jianjue_discard: {
    locked: true,
    trigger: { global: "chooseToDiscardBegin" },
    forced: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyFromMingzhi && !event._xymyMariDiscMod);
    },
    async content(event, trigger, player) {
      trigger._xymyMariDiscMod = true;
      const u = trigger.getParent("useCard", true);
      const pick = await player.chooseControl("弃牌数+1", "弃牌数-1")
        .set("prompt", `坚决的想法：明置牌令${get.translation(trigger.player)}弃牌数须增减1`)
        .set("ai", () => (get.attitude(player, trigger.player) < 0 ? "弃牌数+1" : "弃牌数-1")).forResult();
      if (u) u._xymyMariModified = true;
      const delta = pick?.control === "弃牌数-1" ? -1 : 1;
      if (Array.isArray(trigger.selectCard)) {
        trigger.selectCard = [Math.max(0, trigger.selectCard[0] + delta), Math.max(0, trigger.selectCard[1] + delta)];
      } else if (typeof trigger.selectCard === "number") {
        trigger.selectCard = Math.max(0, trigger.selectCard + delta);
      }
    },
  },
  xymy_jianjue_gaincard: {
    locked: true,
    trigger: { player: "gainPlayerCardBegin" },
    forced: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyFromMingzhi && !event._xymyMariGainCardMod);
    },
    async content(event, trigger, player) {
      trigger._xymyMariGainCardMod = true;
      const u = trigger.getParent("useCard", true);
      const pick = await player.chooseControl("获得牌数+1", "获得牌数-1")
        .set("prompt", `坚决的想法：明置牌获得${get.translation(trigger.target)}的牌数须增减1`)
        .set("ai", () => "获得牌数+1").forResult();
      if (u) u._xymyMariModified = true;
      const delta = pick?.control === "获得牌数-1" ? -1 : 1;
      const base = typeof trigger.selectButton === "number" ? trigger.selectButton : (Array.isArray(trigger.selectButton) ? trigger.selectButton[0] : 1);
      const nextN = Math.max(0, base + delta);
      if (nextN <= 0) trigger.cancel();
      else trigger.selectButton = [nextN, nextN];
    },
  },
  xymy_jianjue_discardcard: {
    locked: true,
    trigger: { player: "discardPlayerCardBegin" },
    forced: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyFromMingzhi && !event._xymyMariDiscCardMod);
    },
    async content(event, trigger, player) {
      trigger._xymyMariDiscCardMod = true;
      const u = trigger.getParent("useCard", true);
      const pick = await player.chooseControl("弃置牌数+1", "弃置牌数-1")
        .set("prompt", `坚决的想法：明置牌弃置${get.translation(trigger.target)}的牌数须增减1`)
        .set("ai", () => "弃置牌数+1").forResult();
      if (u) u._xymyMariModified = true;
      const delta = pick?.control === "弃置牌数-1" ? -1 : 1;
      const base = typeof trigger.selectButton === "number" ? trigger.selectButton : (Array.isArray(trigger.selectButton) ? trigger.selectButton[0] : 1);
      const nextN = Math.max(0, base + delta);
      if (nextN <= 0) trigger.cancel();
      else trigger.selectButton = [nextN, nextN];
    },
  },
  xymy_jianjue_penalty_dying: {
    locked: true,
    trigger: { global: "dying" },
    forced: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyMariModified && !u._xymyMariLostHp);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      if (u) u._xymyMariLostHp = true;
      await player.loseHp(1);
    },
  },
  xymy_jianjue_penalty_empty: {
    locked: true,
    trigger: { global: "loseAfter" },
    forced: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      if (!u || u.player !== player || !u._xymyMariModified || u._xymyMariLostHp) return false;
      const evtl = event.getl ? event.getl(event.player) : null;
      return Boolean(evtl && evtl.hs && evtl.hs.length > 0 && event.player.countCards("h") === 0);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      if (u) u._xymyMariLostHp = true;
      await player.loseHp(1);
    },
  },

  /* ========================================================================
   * 6. 柚鸟夏（xymy_c148）：为了此刻的珍藏 + 嘴里装满满的幸福
   * ======================================================================== */
  xymy_zhencang: {
    enable: "phaseUse",
    filter() {
      return game.hasPlayer((t) => t.isIn() && t.isDamaged());
    },
    filterTarget(card, player, target) {
      return target.isDamaged();
    },
    selectTarget: 1,
    async content(event, trigger, player) {
      const target = event.targets[0];
      await target.recover(1);
      if (!target.isIn()) return;
      const usable = target.getCards("h").filter((c) => {
        const isOkType = c.name === "sha" || lib.xymyGetPrimaryType(c) === "trick";
        return isOkType && lib.xymyCanUseForce(target, c, false);
      });
      let used = false;
      if (usable.length > 0) {
        const pick = await target.chooseCard(
          "h",
          1,
          false,
          (c) => usable.includes(c),
          "为了此刻的珍藏：请使用一张无次数限制的【杀】或锦囊牌（否则柚鸟夏摸2牌且此技能本回合失效）"
        ).set("ai", (c) => target.getUseValue(c)).forResult();
        if (pick && pick.bool && pick.cards && pick.cards.length) {
          const uRes = await target.chooseUseTarget({ card: pick.cards[0], cards: [pick.cards[0]], forced: false, addCount: false }).forResult();
          if (uRes && uRes.bool) used = true;
        }
      }
      if (!used && player.isIn()) {
        await player.draw(2);
        if (player.isIn()) {
          await lib.xymyDisableSkillTemp(player, "xymy_zhencang");
        }
      }
    },
    ai: {
      order: 7,
      result: {
        target(player, target) {
          return get.attitude(player, target) > 0 ? 2 : 0;
        },
      },
    },
  },

  xymy_natsu_mark: {
    charlotte: true,
    marktext: "甜",
    intro: {
      name: "嘴里装满满的幸福",
      content(st, p) {
        const cnt = (p.storage.xymy_natsu_cards || []).length;
        return cnt ? `扣置牌 ${cnt} 张：回合开始时须交给柚鸟夏，或弃置之并本回合至多使用 ${cnt} 种类型的牌` : "无";
      },
    },
  },
  xymy_natsu_type_limit: {
    charlotte: true,
    mark: true,
    marktext: "限",
    intro: {
      content(st, p) {
        const used = p.storage._xymyNatsuUsedTypes || [];
        const lim = p.storage._xymyNatsuTypeLim || 1;
        return `本回合至多使用 ${lim} 种一级类型的牌（已用：${used.map((t) => get.translation(t)).join("、") || "无"}）`;
      },
    },
    onremove(player) {
      delete player.storage._xymyNatsuUsedTypes;
      delete player.storage._xymyNatsuTypeLim;
    },
    mod: {
      cardEnabled(card, player) {
        const pt = lib.xymyGetPrimaryType(card);
        if (!pt) return;
        const used = player.storage._xymyNatsuUsedTypes || [];
        const lim = player.storage._xymyNatsuTypeLim || 1;
        if (!used.includes(pt) && used.length >= lim) return false;
      },
    },
    trigger: { player: "useCard" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      const pt = lib.xymyGetPrimaryType(trigger.card);
      if (!pt) return;
      player.storage._xymyNatsuUsedTypes = player.storage._xymyNatsuUsedTypes || [];
      player.storage._xymyNatsuUsedTypes.add(pt);
      player.markSkill("xymy_natsu_type_limit");
    },
  },
  xymy_xingfu: {
    locked: true,
    trigger: { global: "recoverAfter" },
    forced: true,
    filter(event) {
      if (!event.player || !event.player.isIn()) return false;
      if (event.card || event.getParent("useCard", true)) return false;
      return true;
    },
    async content(event, trigger) {
      const target = trigger.player;
      const top = get.cards(1);
      if (!top || !top.length) return;
      ui.special.appendChild(top[0]);
      target.storage.xymy_natsu_cards = target.storage.xymy_natsu_cards || [];
      target.storage.xymy_natsu_cards.push(top[0]);
      target.addSkill("xymy_natsu_mark");
      target.markSkill("xymy_natsu_mark");
      game.log(target, "因【嘴里装满满的幸福】将牌堆顶1张牌扣置于武将牌上");
    },
    group: ["xymy_xingfu_turn_start"],
  },
  xymy_xingfu_turn_start: {
    locked: true,
    trigger: { global: "phaseBeginStart" },
    forced: true,
    filter(event) {
      return Boolean(event.player && event.player.isIn() && Array.isArray(event.player.storage.xymy_natsu_cards) && event.player.storage.xymy_natsu_cards.length > 0);
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      const cards = actor.storage.xymy_natsu_cards.splice(0);
      actor.unmarkSkill("xymy_natsu_mark");
      actor.removeSkill("xymy_natsu_mark");
      if (!cards.length) return;
      const o1 = `①令${get.translation(player)}获得这 ${cards.length} 张扣置牌`;
      const o2 = `②弃置这 ${cards.length} 张扣置牌，本回合至多使用 ${cards.length} 种类型的牌`;
      const pick = await actor.chooseControl(o1, o2)
        .set("prompt", "嘴里装满满的幸福：回合开始，选择一项")
        .set("ai", () => (cards.length >= 2 || get.attitude(actor, player) < 0 ? o2 : o1)).forResult();
      if (pick?.control === o1 && player.isIn()) {
        await player.gain(cards, "gain2");
      } else {
        await game.cardsDiscard(cards);
        actor.storage._xymyNatsuTypeLim = cards.length;
        actor.storage._xymyNatsuUsedTypes = [];
        actor.addTempSkill("xymy_natsu_type_limit", { player: "phaseAfter" });
      }
    },
  },

  /* ========================================================================
   * 7. 下江小春（xymy_c149）：神圣手榴弹 + 真的有在好好努力！
   * ======================================================================== */
  xymy_shouliudan: {
    enable: "phaseUse",
    usable: 2,
    async content(event, trigger, player) {
      const order = game.filterPlayer((p) => p.isIn()).sortBySeat(player);
      for (const cur of order) {
        if (!cur.isIn()) continue;
        const eqCnt = cur.countCards("e");
        const need = Math.max(0, 2 - Math.floor(eqCnt / 2));
        if (need <= 0) {
          game.log(cur, `装备了 ${eqCnt} 张装备牌，免疫【神圣手榴弹】！`);
          continue;
        }
        const cands = cur.getCards("h", (c) => (c.name === "sha" || c.name === "shan") && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
        let safe = false;
        if (cands.length >= need) {
          const pick = await cur.chooseCard(
            "h",
            need,
            false,
            (c) => cands.includes(c),
            `神圣手榴弹：是否明置 ${need} 张暗置【杀】或【闪】以避免受到1点无来源伤害？`
          ).set("ai", (c) => 7 - get.value(c, cur)).forResult();
          if (pick && pick.bool && pick.cards && pick.cards.length === need) {
            lib.xymyRevealHand(cur, pick.cards);
            await cur.showCards(pick.cards, `${get.translation(cur)} 明置了【杀】/【闪】（神圣手榴弹）`);
            safe = true;
          }
        }
        if (!safe && cur.isIn()) {
          await cur.damage(1, "nosource");
        }
      }
    },
    ai: { order: 6.5, result: { player: 1 } },
  },
  xymy_haohaonuli: {
    enable: "phaseUse",
    filter(event, player) {
      const used = player.storage._xymyKoharuUsed || [];
      return game.hasPlayer((t) => {
        if (!t.isIn() || used.includes(t)) return false;
        const empty = getEmptyEquipSlots(t);
        const x = Math.min(3, empty.length);
        const can1 = player.countCards("h") > 0 && empty.length > 0;
        const can2 = t.getCards("e").length > 0 && player.countCards("he") >= x;
        return can1 || can2;
      });
    },
    filterTarget(card, player, target) {
      const used = player.storage._xymyKoharuUsed || [];
      if (used.includes(target)) return false;
      const empty = getEmptyEquipSlots(target);
      const x = Math.min(3, empty.length);
      const can1 = player.countCards("h") > 0 && empty.length > 0;
      const can2 = target.getCards("e").length > 0 && player.countCards("he") >= x;
      return can1 || can2;
    },
    selectTarget: 1,
    async content(event, trigger, player) {
      const target = event.targets[0];
      player.storage._xymyKoharuUsed = player.storage._xymyKoharuUsed || [];
      player.storage._xymyKoharuUsed.add(target);
      const empty = getEmptyEquipSlots(target);
      const x = Math.min(3, empty.length);
      const can1 = player.countCards("h") > 0 && empty.length > 0;
      const can2 = target.getCards("e").length > 0 && player.countCards("he") >= x;
      const opts = [];
      if (can1) opts.push(`将一张手牌置入其装备区并摸${x}张牌`);
      if (can2) opts.push(`重铸${x}张牌并将一张装备回其手牌`);
      if (!opts.length) return;
      let choice = opts[0];
      if (opts.length > 1) {
        const res = await player.chooseControl(opts)
          .set("prompt", `真的有在好好努力！（X=${x}）：选择一项`)
          .set("ai", () => (x >= 2 ? opts[0] : opts[1])).forResult();
        if (res?.control) choice = res.control;
      }
      if (choice.startsWith("将一张手牌")) {
        const cRes = await player.chooseCard("h", 1, true, "选择一张手牌置入目标装备区（无效果）").forResult();
        if (!cRes?.cards?.length) return;
        const card = cRes.cards[0];
        const slotLabels = { equip1: "武器栏", equip2: "防具栏", equip3: "+1马栏", equip4: "-1马栏", equip5: "宝物栏" };
        let slot = empty[0];
        if (empty.length > 1) {
          const sLabels = empty.map((s) => slotLabels[s]);
          const sPick = await player.chooseControl(sLabels).set("prompt", "选择置入的空置装备栏").set("ai", () => sLabels[0]).forResult();
          const idx = sLabels.indexOf(sPick?.control);
          slot = empty[idx >= 0 ? idx : 0];
        }
        card._xymyVulcanSlot = slot;
        const vc = get.autoViewAs({ name: "xymy_koharu_blank_equip", suit: card.suit, number: card.number }, [card]);
        vc._xymyVulcanSlot = slot;
        await target.equip(vc);
        if (player.isIn() && x > 0) await player.draw(x);
      } else {
        if (x > 0) {
          const rRes = await player.chooseCard("he", x, true, `重铸 ${x} 张牌以收回${get.translation(target)}一张装备`).forResult();
          if (rRes?.cards?.length) await player.recast(rRes.cards);
        }
        const eqs = target.getCards("e");
        if (eqs.length && target.isIn()) {
          let chosenEq = eqs[0];
          if (eqs.length > 1) {
            const b = await player.chooseButton([`选择${get.translation(target)}的一张装备回到其手牌`, eqs], true).forResult();
            if (b?.links?.[0]) chosenEq = b.links[0];
          }
          delete chosenEq._xymyVulcanSlot;
          await target.gain([chosenEq], "gain2");
        }
      }
    },
    ai: { order: 8, result: { target: 1 } },
    group: ["xymy_haohaonuli_reset"],
  },
  xymy_haohaonuli_reset: {
    trigger: { player: ["phaseUseBegin", "phaseUseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyKoharuUsed = [];
    },
  },
  _xymy_koharu_blank_cleanup: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      if (event.type === "equip") return false;
      return Array.isArray(event.cards) && event.cards.some((c) => c && c._xymyVulcanSlot && get.position(c) !== "e");
    },
    async content(event, trigger) {
      for (const c of trigger.cards || []) {
        if (c && c._xymyVulcanSlot && get.position(c) !== "e") {
          if (c.classList) c.classList.remove(c._xymyVulcanSlot);
          delete c._xymyVulcanSlot;
        }
      }
    },
  },

  /* ========================================================================
   * 8. 古关忧（xymy_c150）：古籍专家 + 专家的锐敏
   * ======================================================================== */
  xymy_gujizhuanjia: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      if (!event.player || event.player === player || !lib.xymyIsInstantCard(event.card)) return false;
      const wantName = get.name(event.card, event.player);
      const hasSame = player.getCards("h").some((c) => get.name(c, player) === wantName);
      if (hasSame) return !player.hasSkill("xymy_ui_opt1_used", null, true, false);
      return !player.hasSkill("xymy_ui_opt2_used", null, true, false);
    },
    async cost(event, trigger, player) {
      const wantName = get.name(trigger.card, trigger.player);
      const sameCards = player.getCards("h").filter((c) => get.name(c, player) === wantName);
      if (sameCards.length > 0) {
        const res = await player.chooseCard(
          "h",
          1,
          false,
          (c) => sameCards.includes(c),
          `古籍专家：是否展示手牌中的【${get.translation(wantName)}】取消此目标，并与${get.translation(trigger.player)}各摸一张牌？`
        ).set("ai", () => (get.effect(player, trigger.card, trigger.player, player) < 0 ? 8 : 0)).forResult();
        event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards, cost_data: "same" };
      } else {
        const ok = await player.chooseBool(`古籍专家：你手牌中无【${get.translation(wantName)}】，是否展示所有手牌并在结算后获得此牌？`)
          .set("ai", () => true).forResult();
        event.result = { bool: Boolean(ok && ok.bool), cost_data: "diff" };
      }
    },
    async content(event, trigger, player) {
      if (event.cost_data === "same") {
        player.addTempSkill("xymy_ui_opt1_used", { global: "phaseAfter" });
        if (event.cards?.length) {
          await player.showCards(event.cards, `${get.translation(player)} 展示了同名手牌（古籍专家）`);
        }
        trigger.getParent().excluded.add(player);
        await player.draw(1);
        if (trigger.player && trigger.player.isIn()) await trigger.player.draw(1);
      } else {
        player.addTempSkill("xymy_ui_opt2_used", { global: "phaseAfter" });
        const allH = player.getCards("h");
        if (allH.length) {
          await player.showCards(allH, `${get.translation(player)} 展示了所有手牌（古籍专家）`);
        }
        const useEvt = trigger.getParent();
        useEvt._xymyUiGainList = useEvt._xymyUiGainList || [];
        useEvt._xymyUiGainList.add(player);
      }
    },
    group: ["xymy_gujizhuanjia_gain"],
  },
  xymy_ui_opt1_used: { charlotte: true, superCharlotte: true },
  xymy_ui_opt2_used: { charlotte: true, superCharlotte: true },
  xymy_gujizhuanjia_gain: {
    trigger: { global: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(Array.isArray(event._xymyUiGainList) && event._xymyUiGainList.includes(player) && Array.isArray(event.cards) && event.cards.length > 0);
    },
    async content(event, trigger, player) {
      const cards = (trigger.cards || []).filter((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
      if (cards.length && player.isIn()) {
        await player.gain(cards, "gain2");
      }
    },
  },

  xymy_zhuanjiaruimin: {
    locked: true,
    trigger: { player: "gainAfter" },
    forced: true,
    filter(event, player) {
      if (!Array.isArray(event.cards) || !event.cards.length) return false;
      if (event.getParent("gameDraw", true) || event.getParent("phaseDraw", true) || event.getParent("draw", true)) return false;
      if (event.animate === "draw") return false;
      return true;
    },
    async content(event, trigger, player) {
      await player.changeHujia(1);
      if (player.isIn() && player.hujia > 2) {
        const res = await player.chooseTarget(1, "专家的锐敏：当前护甲大于2，是否对一名角色造成1点伤害？")
          .set("ai", (t) => (t === player ? -10 : -get.attitude(player, t))).forResult();
        if (res && res.bool && res.targets && res.targets.length) {
          await res.targets[0].damage(1, player);
        }
      }
    },
  },
};

export const blueArchiveTranslate = {
  // 枣伊吕波
  xymy_dajiahaohaobiaoxian: "大家要好好表现",
  xymy_iroha_dmg_mod: "大家要好好表现",
  xymy_dajiahaohaobiaoxian_info: "手牌数比你多的其他角色的回合开始时，你可摸一张牌，令其本回合首次对你造成的伤害-1；其可弃置一张牌，本回合对你造成的第二次伤害+1。",
  xymy_zhupao: "主炮瞄准，发射！",
  xymy_iroha_card_lock: "主炮锁定牌",
  xymy_zhupao_info: "出牌阶段限一次，你可将任意张手牌视为一张【决斗】使用，对方响应时打出【杀】数和受到伤害值改为你以此法转化牌数；若对目标造成伤害，其获得被转化的牌且于其下个回合结束前不能使用、打出和弃置那些牌。",

  // 锭前纱织
  xymy_vanitas: "et omnia vanitas!",
  xymy_vanitas_info: "牌名未以此法扣置于你武将牌上的伤害牌被使用后，若造成/未造成伤害，你可将一点体力转化为护甲/弃置自己和一名角色各一张牌，然后将那张伤害牌扣置于你武将牌上。",
  xymy_jishisheji: "即时射击",
  xymy_jishisheji_info: "回合技，你进入濒死状态时，恢复所有体力，然后可使用任意张武将牌上扣置的牌；结算后你获得未使用的牌，将体力值调整至与结算中体力值最小的目标相同。",

  // 花冈柚子
  xymy_yuzu_track_pre: "连招追踪",
  xymy_lianxucombo: "连续Combo!",
  xymy_lianxucombo_info: "连招技（即时牌+点数为前一张使用牌点数倍数/因数的牌），你可将手牌数向全场最大调整，然后可明置因此获得的牌，且这些牌可视为与自己其余明置手牌点数相同。",
  xymy_jiejinquanli: "竭尽全力的勇气",
  xymy_yuzu_dmg_plus: "竭尽全力的勇气（增伤）",
  xymy_yuzu_dmg_minus: "竭尽全力的勇气（减伤）",
  xymy_yuzu_after_dmg: "竭尽全力的勇气",
  xymy_jiejinquanli_info: "连招技（伤害类牌+非伤害类牌），你选择令下一次你造成的伤害+1或受到的伤害-1；若该次造成伤害的牌为明置牌，你可获得之，然后可以对那张牌的使用者使用一张无距离次数限制的即时牌。",

  // 生盐诺亚
  xymy_congrongbupo: "从容不迫的少女",
  xymy_congrongbupo_after: "从容不迫的少女",
  xymy_congrongbupo_info: "你使用或打出牌时，若有其他角色明置牌与之花色相同，你可令之不计入次数限制或不受距离限制，然后结算后若未造成伤害，你可获得所有其他角色与之颜色相同的明置牌。",
  xymy_lengku: "”冷酷“的计算使",
  xymy_lengku_info: "回合技，你受到伤害时，可以交给伤害来源一张牌或令其摸一张牌（若其已有明置牌，可改为展示一张与之存在非1公因数的手牌），然后其明置至少两张手牌并令该伤害-1。",

  // 伊洛玛丽
  xymy_jinghuaxili: "净化的洗礼",
  xymy_jinghuaxili_info: "有角色受到牌的伤害时，若你的手牌中没有与造成伤害的牌花色相同的明置牌，你可明置一张颜色相同的牌并防止那次伤害，然后伤害来源可与你各摸一张牌。",
  xymy_jianjuexiangfa: "坚决的想法",
  xymy_jianjue_draw: "坚决的想法",
  xymy_jianjue_discard: "坚决的想法",
  xymy_jianjue_gaincard: "坚决的想法",
  xymy_jianjue_discardcard: "坚决的想法",
  xymy_jianjue_penalty_dying: "坚决的想法",
  xymy_jianjue_penalty_empty: "坚决的想法",
  xymy_jianjuexiangfa_info: "锁定技，你的明置牌造成的伤害、获得的牌数、弃置的牌数均须增减1；若因此令角色进入濒死状态或失去最后的手牌，你失去一点体力。",

  // 柚鸟夏
  xymy_zhencang: "为了此刻的珍藏",
  xymy_zhencang_info: "出牌阶段，你可令一名体力值未满的角色恢复一点体力并使用一张无次数限制的【杀】或锦囊牌，若其不能使用，你摸两张牌后此技能本回合失效。",
  xymy_xingfu: "嘴里装满满的幸福",
  xymy_xingfu_turn_start: "嘴里装满满的幸福",
  xymy_natsu_mark: "嘴里装满满的幸福",
  xymy_natsu_type_limit: "幸福·类型限制",
  xymy_xingfu_info: "锁定技，有角色不因牌恢复体力后，其将牌堆顶一张牌扣置于其武将牌上；因此扣置牌的角色回合开始时须：①令你获得扣置牌；②弃置扣置牌，本回合至多使用弃置牌数种类型的牌。",

  // 下江小春
  xymy_shouliudan: "神圣手榴弹",
  xymy_shouliudan_info: "出牌阶段限两次，从你开始的所有角色，须依次明置两张【杀】或【闪】，否则受到1点无来源伤害；每装备两张装备牌则可少明置一张。",
  xymy_haohaonuli: "真的有在好好努力！",
  xymy_haohaonuli_reset: "真的有在好好努力！",
  xymy_haohaonuli_info: "出牌阶段每名角色限一次，你可将一张手牌置入一名角色装备区并摸X张牌，或重铸X张牌后将一张装备回到持有者手牌。（X为目标空置装备区数，至多为3，置入牌无效果）",

  // 古关忧
  xymy_gujizhuanjia: "古籍专家",
  xymy_ui_opt1_used: "古籍专家",
  xymy_ui_opt2_used: "古籍专家",
  xymy_gujizhuanjia_gain: "古籍专家",
  xymy_gujizhuanjia_info: "每项每回合各限一次，你成为其他角色即时牌的目标时，若手牌中：有同名牌，可展示并取消目标，然后你和来源各摸一张牌；没有同名牌，可展示所有手牌并在结算后获得之。",
  xymy_zhuanjiaruimin: "专家的锐敏",
  xymy_zhuanjiaruimin_info: "锁定技，你不从牌堆中获得牌后，获得一点护甲，若此时护甲值大于2，则可对一名角色造成一点伤害。",
};

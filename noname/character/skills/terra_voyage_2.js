/**
 * 再探泰拉 · 无休航行（下）：11 名武将技能实现
 * 泥岩(c074)、史尔特尔(c075)、守林人(c076)、魔王(c077)、特克诺(c078)、
 * 地灵(c079)、卡达(c080)、格雷伊(c081)、电弧(c082)、烛煌(c083)、异客(c084)
 */
import { lib, game, ui, get, ai, _status } from "noname";

function getRevealedHand(p) {
  if (!p || !p.isIn()) return [];
  return p.getCards("h").filter((c) => c && c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
}

function getUnrevealedHand(p) {
  if (!p || !p.isIn()) return [];
  return p.getCards("h").filter((c) => c && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
}

function getCardSuits(card, player) {
  const out = new Set();
  if (!card) return out;
  if (Array.isArray(card.cards) && card.cards.length) {
    for (const c of card.cards) {
      const s = get.suit(c, player);
      if (s && s !== "none") out.add(s);
    }
  } else {
    const s = get.suit(card, player);
    if (s && s !== "none") out.add(s);
  }
  return out;
}

function ensureGuzuSlots(player) {
  if (!Array.isArray(player.storage.xymy_guzu_slots) || !player.storage.xymy_guzu_slots.length) {
    player.storage.xymy_guzu_slots = [
      { id: "opt1_0", kind: 1, used: false },
      { id: "opt2_0", kind: 2, used: false },
    ];
  }
  return player.storage.xymy_guzu_slots;
}

function checkResetGuzuSlots(player) {
  const slots = ensureGuzuSlots(player);
  if (slots.every((s) => s.used)) {
    for (const s of slots) s.used = false;
    game.log(player, "的否极技【孤卒】全部选项已重置！");
  }
}

async function execElectroCard(user, target, cardKey) {
  if (!user || !target || !user.isIn() || !target.isIn()) return;
  if (cardKey === "xymy_zhijizhibi") {
    game.log(user, "视为对", target, "使用了【知己知彼】");
    if (target.countCards("h") > 0) user.viewHandcards(target);
    await user.draw(1);
    return;
  }
  if (cardKey === "xymy_yuanjiao_arc") {
    game.log(user, "视为对", target, "使用了【远交近攻】");
    await target.draw(1);
    if (user.isIn()) await user.draw(3);
    return;
  }
  if (cardKey === "xymy_tuixinzhifu") {
    game.log(user, "视为对", target, "使用了【推心置腹】");
    const cnt = Math.min(2, target.countCards("hej"));
    let got = 0;
    if (cnt > 0) {
      const r = await user.gainPlayerCard(target, "hej", [1, cnt], true).set("prompt", "推心置腹：获得目标区域内至多两张牌").forResult();
      got = r && r.cards ? r.cards.length : 0;
    }
    if (got > 0 && user.isIn() && target.isIn() && user.countCards("h") > 0) {
      const giveCnt = Math.min(got, user.countCards("h"));
      const gr = await user.chooseCard("h", giveCnt, true, `推心置腹：交给${get.translation(target)}${giveCnt}张手牌`).forResult();
      if (gr && gr.bool && gr.cards?.length) {
        await user.give(gr.cards, target);
      }
    }
    return;
  }
  // 额外填入的普通/基本/锦囊牌名：对 target 单体使用（若为南蛮/万箭等群体牌则仅以 target 为目标）
  const vcard = { name: cardKey, isCard: true };
  await user.useCard(vcard, [target], false);
}

export const terraVoyage2Skills = {
  /* ========================================================================
   * 12. 泥岩（xymy_c074）：源于磐岩 + 归于沃土
   * ======================================================================== */
  xymy_yuanyupanyan: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      return game.hasPlayer((t) => t.isIn() && t.hujia < (typeof t.storage._xymyMaxHujia === "number" ? t.storage._xymyMaxHujia : 5));
    },
    filterTarget(card, player, target) {
      const cap = typeof target.storage._xymyMaxHujia === "number" ? target.storage._xymyMaxHujia : 5;
      return target.hujia < cap;
    },
    async content(event, trigger, player) {
      const t = event.target;
      await t.changeHujia(1);
      if (!t.isIn()) return;
      const opt1 = "直到失去所有护甲前，造成和受到的伤害+1";
      const opt2 = "直到造成伤害前，所有红色手牌均视为黑色刺【杀】";
      const res = await t.chooseControl([opt1, opt2]).set("prompt", "源于磐岩：选择一项").set("ai", () => {
        if (t.hujia >= 2 && t.hp >= 2) return opt1;
        return opt2;
      }).forResult();
      if (res && res.control === opt1) {
        t.addSkill("xymy_py_dmgplus");
        t.addMark("xymy_py_dmgplus", 1);
      } else {
        t.addSkill("xymy_py_redstab");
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
  xymy_py_dmgplus: {
    charlotte: true,
    mark: true,
    marktext: "磐",
    intro: { content: "直到失去所有护甲前，你造成和受到的伤害+#。" },
    group: ["xymy_py_dmgplus_src", "xymy_py_dmgplus_got", "xymy_py_dmgplus_clear"],
  },
  xymy_py_dmgplus_src: {
    trigger: { source: "damageBegin2" },
    forced: true,
    filter(event, player) {
      return player.hujia > 0 && player.countMark("xymy_py_dmgplus") > 0;
    },
    async content(event, trigger, player) {
      trigger.num += player.countMark("xymy_py_dmgplus");
    },
  },
  xymy_py_dmgplus_got: {
    trigger: { player: "damageBegin2" },
    forced: true,
    filter(event, player) {
      return player.hujia > 0 && player.countMark("xymy_py_dmgplus") > 0;
    },
    async content(event, trigger, player) {
      trigger.num += player.countMark("xymy_py_dmgplus");
    },
  },
  xymy_py_dmgplus_clear: {
    trigger: { player: "changeHujiaAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return player.hujia <= 0;
    },
    async content(event, trigger, player) {
      player.clearMark("xymy_py_dmgplus");
      player.removeSkill("xymy_py_dmgplus");
    },
  },
  xymy_py_redstab: {
    charlotte: true,
    mark: true,
    marktext: "岩",
    intro: { content: "直到你造成伤害前，所有红色手牌均视为黑色刺【杀】。" },
    mod: {
      cardname(card, player) {
        if (!card || get.position(card) !== "h") return;
        const rawSuit = card.suit;
        if (rawSuit === "heart" || rawSuit === "diamond" || lib.xymyHasFullColor(player)) return "sha";
      },
      cardnature(card, player) {
        if (!card || get.position(card) !== "h") return;
        const rawSuit = card.suit;
        if (rawSuit === "heart" || rawSuit === "diamond" || lib.xymyHasFullColor(player)) return "stab";
      },
      cardsuit(card, player) {
        if (!card || get.position(card) !== "h") return;
        const rawSuit = card.suit;
        if (rawSuit === "heart" || rawSuit === "diamond" || lib.xymyHasFullColor(player)) return "spade";
      },
    },
    trigger: { source: "damageSource" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.removeSkill("xymy_py_redstab");
    },
  },
  xymy_guiyuwotu: {
    locked: true,
    group: ["xymy_gywt_losearmor", "xymy_gywt_delay", "xymy_gywt_resolve"],
  },
  xymy_gywt_losearmor: {
    trigger: { player: "changeHujiaAfter" },
    forced: true,
    filter(event) {
      return event.num < 0;
    },
    async content(event, trigger, player) {
      await player.draw(1);
    },
  },
  xymy_gywt_delay: {
    trigger: { player: "damageBegin4" },
    priority: -100,
    forced: true,
    filter(event, player) {
      return !event._xymyGywtDelayed && event.num >= player.hp + player.hujia;
    },
    async content(event, trigger, player) {
      trigger.cancel();
      player.storage.xymy_gywt_delayed_list = player.storage.xymy_gywt_delayed_list || [];
      player.storage.xymy_gywt_delayed_list.push({
        num: trigger.num,
        nature: trigger.nature,
        source: trigger.source,
        card: trigger.card,
        cards: trigger.cards,
      });
      game.log(player, "触发【归于沃土】，将致命伤害延迟至当前回合结束时结算！");

      const inOwnPhaseUse = _status.currentPhase === player && Boolean(trigger.getParent("phaseUse", true));
      player.addSkill("xymy_gywt_burst");
      try {
        let guard = 0;
        while (player.isIn() && guard < 20) {
          guard++;
          const blackHands = player.getCards("h").filter((c) => {
            if (!lib.xymyMatchColor(c, "black", player)) return false;
            return inOwnPhaseUse
              ? (lib.filter.cardEnabled(c, player) && lib.filter.cardUsable(c, player) && player.hasUseTarget(c))
              : (lib.filter.cardEnabled(c, player, "forceEnable") && player.hasUseTarget(c, false));
          });
          if (!blackHands.length) break;
          const res = await player.chooseToUse(
            "归于沃土：尽可能使用黑色手牌（无距离限制，每造成1点伤害获得1点护甲）",
            (card, p, ev) => {
              if (get.position(card) !== "h") return false;
              if (!lib.xymyMatchColor(card, "black", p)) return false;
              return inOwnPhaseUse
                ? (lib.filter.cardEnabled(card, p) && lib.filter.cardUsable(card, p) && lib.filter.filterCard(card, p, ev))
                : (lib.filter.cardEnabled(card, p, "forceEnable") && lib.filter.filterCard(card, p, ev));
            }
          ).set("addCount", inOwnPhaseUse).forResult();
          if (!res || !res.bool) break;
        }
      } finally {
        player.removeSkill("xymy_gywt_burst");
      }
    },
  },
  xymy_gywt_burst: {
    charlotte: true,
    mod: {
      targetInRange() {
        return true;
      },
    },
    trigger: { source: "damageSource" },
    forced: true,
    async content(event, trigger, player) {
      if (trigger.num > 0 && player.isIn()) {
        await player.changeHujia(trigger.num);
      }
    },
  },
  xymy_gywt_resolve: {
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return Array.isArray(player.storage.xymy_gywt_delayed_list) && player.storage.xymy_gywt_delayed_list.length > 0;
    },
    async content(event, trigger, player) {
      const list = player.storage.xymy_gywt_delayed_list.splice(0);
      for (const item of list) {
        if (!player.isIn()) break;
        const next = player.damage(item.num, item.nature, item.source || "nosource");
        next._xymyGywtDelayed = true;
        if (item.card) next.card = item.card;
        await next;
      }
    },
  },

  /* ========================================================================
   * 13. 史尔特尔（xymy_c075）：熔毁之忆 + 不息魔焰
   * ======================================================================== */
  xymy_ronghuizhiyi: {
    locked: true,
    group: ["xymy_rhzy_mod", "xymy_rhzy_use", "xymy_rhzy_targeted", "xymy_rhzy_nohujia"],
  },
  xymy_rhzy_mod: {
    mod: {
      targetInRange(card, player) {
        const used = _status.xymyTurnUsedSuits || new Set();
        const suits = getCardSuits(card, player);
        for (const s of suits) {
          if (!used.has(s)) return true;
        }
      },
      cardUsable(card, player) {
        const used = _status.xymyTurnUsedSuits || new Set();
        const suits = getCardSuits(card, player);
        for (const s of suits) {
          if (!used.has(s)) return Infinity;
        }
      },
    },
  },
  xymy_rhzy_use: {
    trigger: { player: "useCard" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      const usedBefore = _status.xymyTurnUsedSuits || new Set();
      const suits = getCardSuits(trigger.card, player);
      let hasNew = false;
      let hasOld = false;
      for (const s of suits) {
        if (usedBefore.has(s)) hasOld = true;
        else hasNew = true;
      }
      if (hasNew) {
        trigger.addCount = false;
      }
      if (hasOld) {
        trigger._xymyRhzyOldSuit = true;
      }
    },
  },
  xymy_rhzy_targeted: {
    trigger: { player: "useCardToPlayered" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.getParent()?._xymyRhzyOldSuit);
    },
    async content(event, trigger) {
      const useEvt = trigger.getParent();
      const t = trigger.target;
      // 无视防具（精银甲除外）
      const eq2 = t.getEquip(2);
      if (eq2 && eq2.name !== "xymy_jingyinjia") {
        t.addTempSkill("qinggang2", { global: "useCardAfter" });
      }
      t.storage.xymy_rhzy_ban_use = useEvt;
      t.addTempSkill("xymy_rhzy_banresp", { global: "useCardAfter" });
    },
  },
  xymy_rhzy_banresp: {
    charlotte: true,
    mod: {
      cardEnabled(card, player) {
        const useEvt = player.storage.xymy_rhzy_ban_use;
        if (!useEvt || !card) return;
        const ev = _status.event;
        if (!ev || ev.getParent("useCard", true) !== useEvt) return;
        const used = _status.xymyTurnUsedSuits || new Set();
        const s = get.suit(card, player);
        if (s && used.has(s)) return false;
      },
      cardRespondable(card, player) {
        const useEvt = player.storage.xymy_rhzy_ban_use;
        if (!useEvt || !card) return;
        const ev = _status.event;
        if (!ev || ev.getParent("useCard", true) !== useEvt) return;
        const used = _status.xymyTurnUsedSuits || new Set();
        const s = get.suit(card, player);
        if (s && used.has(s)) return false;
      },
    },
    onremove(player) {
      delete player.storage.xymy_rhzy_ban_use;
    },
  },
  xymy_rhzy_nohujia: {
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u._xymyRhzyOldSuit);
    },
    async content(event, trigger) {
      trigger.nohujia = true;
    },
  },
  xymy_buximoyan: {
    enable: "phaseUse",
    group: ["xymy_bxmy_reset", "xymy_bxmy_dmgplus"],
    filter(event, player) {
      const limit = 2 + (player.storage.xymy_bxmy_extra || 0);
      if ((player.storage.xymy_bxmy_used || 0) >= limit) return false;
      if (!player.countCards("he")) return false;
      const hasOther = game.hasPlayer((p) => p !== player && p.isIn() && p.countCards("he") > 0);
      return hasOther || player.countCards("he") >= 2;
    },
    async content(event, trigger, player) {
      const c1Res = await player.chooseCard("he", 1, true, "不息魔焰：选择自己的一张牌").set("ai", (c) => 6 - get.value(c)).forResult();
      if (!c1Res || !c1Res.bool || !c1Res.cards?.length) return;
      const c1 = c1Res.cards[0];

      const tRes = await player.chooseTarget(
        1,
        "不息魔焰：选择一名角色（可选自己），取其一张牌与你的牌共同转化",
        (card, p, t) => (t === p ? p.countCards("he") >= 2 : t.countCards("he") > 0),
        true
      ).set("ai", (t) => (t === player ? -2 : -get.attitude(player, t))).forResult();
      if (!tRes || !tRes.bool || !tRes.targets?.length) return;
      const t = tRes.targets[0];

      let c2 = null;
      if (t === player) {
        const c2Res = await player.chooseCard("he", 1, true, (c) => c !== c1).set("prompt", "不息魔焰：再选择自己的另一张牌").forResult();
        if (c2Res && c2Res.bool && c2Res.cards?.length) c2 = c2Res.cards[0];
      } else {
        const c2Res = await player.choosePlayerCard(t, "he", 1, true).set("prompt", `不息魔焰：选择${get.translation(t)}的一张牌`).forResult();
        if (c2Res && c2Res.bool && c2Res.cards?.length) c2 = c2Res.cards[0];
      }
      if (!c2) return;

      const cands = [];
      const shaVc = get.autoViewAs({ name: "sha", nature: "fire" }, [c1, c2]);
      const hgVc = get.autoViewAs({ name: "huogong" }, [c1, c2]);
      if (lib.filter.cardEnabled(shaVc, player) && lib.filter.cardUsable(shaVc, player) && player.hasUseTarget(shaVc)) {
        cands.push(["基本", "", "sha", "fire"]);
      }
      if (lib.filter.cardEnabled(hgVc, player) && player.hasUseTarget(hgVc)) {
        cands.push(["锦囊", "", "huogong"]);
      }
      if (!cands.length) return;

      const pick = await player.chooseButton(["不息魔焰：选择当作火【杀】或【火攻】使用", [cands, "vcard"]], true).set("ai", (b) => (b.link[2] === "sha" ? 6 : 5)).forResult();
      if (!pick || !pick.bool || !pick.links?.length) return;

      const vcard = get.autoViewAs({ name: pick.links[0][2], nature: pick.links[0][3] }, [c1, c2]);
      player.storage.xymy_bxmy_used = (player.storage.xymy_bxmy_used || 0) + 1;

      player.storage.xymy_bxmy_suits = player.storage.xymy_bxmy_suits || new Set();
      const s1 = get.suit(c1, player);
      const s2 = get.suit(c2, t);
      const hasNewSuit = (s1 && s1 !== "none" && !player.storage.xymy_bxmy_suits.has(s1)) || (s2 && s2 !== "none" && !player.storage.xymy_bxmy_suits.has(s2));
      if (s1 && s1 !== "none") player.storage.xymy_bxmy_suits.add(s1);
      if (s2 && s2 !== "none") player.storage.xymy_bxmy_suits.add(s2);

      let dmgPlus = false;
      if (hasNewSuit) {
        const bRes = await player.chooseControl(["令此牌伤害+1", "摸一张牌，本回合该技能使用次数+1"]).set(
          "prompt",
          "不息魔焰：使用了本回合此技能未使用过的花色，选择一项"
        ).set("ai", () => "令此牌伤害+1").forResult();
        if (bRes && bRes.control === "令此牌伤害+1") {
          dmgPlus = true;
        } else {
          await player.draw(1);
          player.storage.xymy_bxmy_extra = (player.storage.xymy_bxmy_extra || 0) + 1;
        }
      }

      const next = player.chooseUseTarget(vcard, [c1, c2], true, false);
      if (dmgPlus) vcard._xymyBxmyDmgPlus = true;
      await next;
    },
    ai: { order: 7, result: { player: 1 } },
  },
  xymy_bxmy_reset: {
    trigger: { global: "phaseBeginStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_bxmy_used = 0;
      player.storage.xymy_bxmy_extra = 0;
      player.storage.xymy_bxmy_suits = new Set();
    },
  },
  xymy_bxmy_dmgplus: {
    trigger: { source: "damageBegin2" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && event.card._xymyBxmyDmgPlus);
    },
    async content(event, trigger) {
      trigger.num += 1;
    },
  },

  /* ========================================================================
   * 14. 守林人（xymy_c076）：环境伪装（隐匿技）+ 无声的复仇
   * ======================================================================== */
  xymy_huanjingweizhuang: {
    group: ["xymy_hjwz_init", "xymy_hjwz_appear"],
  },
  xymy_hjwz_init: {
    trigger: { global: "gameStart", player: "enterGame" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      if (!player.hasSkill("xymy_yinni_state")) {
        player.addSkill("xymy_yinni_state");
      }
    },
  },
  xymy_hjwz_appear: {
    trigger: { player: "xymyYinniAppear" },
    filter(event, player) {
      return game.hasPlayer((p) => p !== player && p.isIn() && p.countCards("h") > 0);
    },
    async content(event, trigger, player) {
      const sideRes = await player.chooseControl(["展示牌堆顶", "展示牌堆底", "不发动"]).set("prompt", "环境伪装：是否展示牌堆一侧与至多两名其他角色各一张手牌？").set("ai", () => "展示牌堆顶").forResult();
      if (!sideRes || sideRes.control === "不发动") return;

      const tRes = await player.chooseTarget(
        [1, 2],
        "环境伪装：选择至多两名有手牌的其他角色",
        (c, p, t) => t !== p && t.countCards("h") > 0,
        true
      ).set("ai", (t) => -get.attitude(player, t)).forResult();
      if (!tRes || !tRes.bool || !tRes.targets?.length) return;

      const fromBottom = sideRes.control === "展示牌堆底";
      const pileCard = fromBottom ? get.bottomCards(1)[0] : get.cards(1)[0];
      const shown = [];
      if (pileCard) {
        shown.push(pileCard);
        if (fromBottom) ui.cardPile.appendChild(pileCard);
        else ui.cardPile.insertBefore(pileCard, ui.cardPile.firstChild);
      }

      const targets = tRes.targets.slice().sortBySeat(player);
      for (const t of targets) {
        if (!t.isIn() || !t.countCards("h")) continue;
        const r = await player.choosePlayerCard(t, "h", 1, true).set("prompt", `环境伪装：展示${get.translation(t)}的一张手牌`).forResult();
        if (r && r.bool && r.cards?.length) {
          shown.push(r.cards[0]);
          await t.showCards(r.cards, "环境伪装");
        }
      }
      if (!shown.length) return;

      game.log(player, "【环境伪装】展示了", shown);
      const suits = new Set();
      let hasSameSuit = false;
      for (const c of shown) {
        const s = get.suit(c);
        if (s && s !== "none") {
          if (suits.has(s)) hasSameSuit = true;
          suits.add(s);
        }
      }
      if (hasSameSuit) {
        const x = shown.filter((c) => lib.xymyMatchColor(c, "black", player)).length;
        if (x > 0) {
          for (const t of targets) {
            if (t.isIn()) await t.damage(x, player);
          }
        }
      }

      // 无声的复仇：结算后获得因你展示且来源不为你的牌
      if (player.isIn() && player.hasSkill("xymy_wushengfuchou")) {
        const toGain = shown.filter((c) => c && get.owner(c) !== player);
        if (toGain.length) await player.gain(toGain, "gain2");
      }
    },
  },
  xymy_wushengfuchou: {
    locked: true,
    group: ["xymy_wsfc_gain_show", "xymy_wsfc_gain_disc", "xymy_wsfc_dist", "xymy_wsfc_dmg_watch", "xymy_wsfc_miss", "xymy_wsfc_outrange"],
  },
  xymy_wsfc_gain_show: {
    trigger: { global: "showCardsAfter" },
    forced: true,
    filter(event, player) {
      if (!Array.isArray(event.cards) || !event.cards.length) return false;
      if (event.player === player) return false;
      const p1 = event.getParent();
      if (p1?.name === "xymy_hjwz_appear") return false; // 已在环境伪装结算后处理，防重复
      return Boolean(p1 && p1.player === player);
    },
    async content(event, trigger, player) {
      const toGain = trigger.cards.filter((c) => c && get.owner(c) !== player);
      if (toGain.length) await player.gain(toGain, "gain2");
    },
  },
  xymy_wsfc_gain_disc: {
    trigger: { global: ["loseAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      if (event.type !== "discard" || event.player === player) return false;
      const byMe = event.discarder === player || event.getParent()?.player === player || event.getParent("discardPlayerCard", true)?.player === player;
      if (!byMe) return false;
      return Array.isArray(event.cards) && event.cards.some((c) => get.position(c) === "d");
    },
    async content(event, trigger, player) {
      const toGain = trigger.cards.filter((c) => c && get.position(c) === "d");
      if (toGain.length) await player.gain(toGain, "gain2");
    },
  },
  xymy_wsfc_dist: {
    mod: {
      targetInRange(card) {
        if (get.name(card) === "sha") return true;
      },
    },
  },
  xymy_wsfc_dmg_watch: {
    trigger: { source: "damageAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && get.name(u.card) === "sha");
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u) u._xymyWsfcDealtDmg = true;
    },
  },
  xymy_wsfc_miss: {
    trigger: { player: "useCardAfter" },
    forced: true,
    filter(event, player) {
      return get.name(event.card) === "sha" && !event._xymyWsfcDealtDmg && !player.hasSkill("xymy_yinni_state");
    },
    async content(event, trigger, player) {
      player.addSkill("xymy_yinni_state");
      game.log(player, "的【杀】未造成伤害，重新进入隐匿状态！");
    },
  },
  xymy_wsfc_outrange: {
    trigger: { player: "useCardToPlayered" },
    forced: true,
    filter(event, player) {
      return get.name(event.card) === "sha" && event.target && get.distance(player, event.target) > player.getAttackRange();
    },
    async content(event, trigger) {
      const t = trigger.target;
      const useEvt = trigger.getParent();
      const res = await t.chooseControl(["该【杀】改为刺【杀】", "该【杀】改为酒【杀】（伤害+1）"]).set("prompt", "无声的复仇：你在守林人攻击范围外，选择一项").set("ai", () => (t.countCards("h", "shan") >= 2 ? "该【杀】改为刺【杀】" : "该【杀】改为酒【杀】（伤害+1）")).forResult();
      if (res && res.control === "该【杀】改为刺【杀】") {
        useEvt.card.nature = "stab";
        game.log(useEvt.card, "被改为刺【杀】！");
      } else {
        useEvt.baseDamage = (useEvt.baseDamage || 1) + 1;
        game.log(useEvt.card, "被改为酒【杀】（伤害+1）！");
      }
    },
  },

  /* ========================================================================
   * 15. 魔王（xymy_c077）：为众生献魂 + 寻万世安宁
   * ======================================================================== */
  xymy_weizhongshengxianhun: {
    trigger: { global: "useCardToPlayer" },
    usable: 1,
    group: ["xymy_wzsxh_reduce", "xymy_wzsxh_clear"],
    filter(event) {
      return Boolean(event.isFirstTarget && lib.xymyIsDamageClassCard(event.card) && event.targets?.length > 0);
    },
    check(event, player) {
      return player.hp >= 2 && event.targets.some((t) => get.attitude(player, t) > 0);
    },
    async content(event, trigger, player) {
      const cands = trigger.targets.filter((t) => t.isIn());
      if (!cands.length) return;
      const tRes = await player.chooseTarget(
        [1, cands.length],
        "为众生献魂：失去1点体力并选择其中任意名目标，本回合其受伤前你可明置手牌减伤",
        (c, p, t) => cands.includes(t)
      ).set("ai", (t) => get.attitude(player, t)).forResult();
      if (!tRes || !tRes.bool || !tRes.targets?.length) return;
      await player.loseHp(1);
      if (!player.isIn()) return;
      player.storage.xymy_wzsxh_protected = player.storage.xymy_wzsxh_protected || [];
      player.storage.xymy_wzsxh_protected.addArray(tRes.targets);
      game.log(player, "发动【为众生献魂】，庇护了", tRes.targets);
    },
  },
  xymy_wzsxh_reduce: {
    trigger: { global: "damageBegin4" },
    filter(event, player) {
      return Array.isArray(player.storage.xymy_wzsxh_protected) && player.storage.xymy_wzsxh_protected.includes(event.player) && event.num > 0 && getUnrevealedHand(player).length > 0;
    },
    check(event, player) {
      return get.attitude(player, event.player) > 0;
    },
    async content(event, trigger, player) {
      const unrev = getUnrevealedHand(player);
      const maxPick = Math.min(trigger.num, unrev.length);
      const res = await player.chooseCard("h", [1, maxPick], (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))).set(
        "prompt",
        `为众生献魂：明置 1~${maxPick} 张手牌，令${get.translation(trigger.player)}受到的此伤害等量减少`
      ).set("ai", () => 6).forResult();
      if (!res || !res.bool || !res.cards?.length) return;
      lib.xymyRevealHand(player, res.cards);
      trigger.num -= res.cards.length;
      game.log(player, "明置了", res.cards, "，令此伤害-", res.cards.length);
      if (trigger.num <= 0) trigger.cancel();
    },
  },
  xymy_wzsxh_clear: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_wzsxh_protected = [];
    },
  },
  xymy_xunwanshianning: {
    locked: true,
    forced: true,
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      return getRevealedHand(player).length > 0;
    },
    async content(event, trigger, player) {
      const rev = getRevealedHand(player);
      const cRes = await player.chooseCard("h", [1, rev.length], true, (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")).set(
        "prompt",
        "寻万世安宁：选择任意张明置牌置于牌堆一侧或分发"
      ).set("ai", () => 6).forResult();
      if (!cRes || !cRes.bool || !cRes.cards?.length) return;
      const picked = cRes.cards.slice();

      const opts = ["置于牌堆顶", "置于牌堆底"];
      if (game.hasPlayer((p) => p !== player && p.isIn())) opts.push("分发给其他角色");
      const mRes = await player.chooseControl(opts).set("prompt", "寻万世安宁：选择处理方式").set("ai", () => "置于牌堆顶").forResult();
      const mode = mRes?.control || "置于牌堆顶";

      if (mode === "分发给其他角色") {
        await lib.xymyDistributeCards(player, picked);
      } else {
        await player.lose(picked, ui.cardPile, mode === "置于牌堆底" ? "insert" : "top");
        if (mode === "置于牌堆底") {
          for (const c of picked) ui.cardPile.appendChild(c);
        } else {
          for (let i = picked.length - 1; i >= 0; i--) ui.cardPile.insertBefore(picked[i], ui.cardPile.firstChild);
        }
        game.log(player, "将", picked.length, "张明置牌置于", mode === "置于牌堆底" ? "牌堆底" : "牌堆顶");
      }

      if (player.isIn()) {
        const x = Math.min(4, Math.ceil(picked.length * 1.5));
        await player.draw(x);
        if (player.isIn()) await player.changeHujia(1);
      }
    },
  },

  /* ========================================================================
   * 16. 特克诺（xymy_c078）：关节锁定 + 恣意挥洒
   * ======================================================================== */
  xymy_guanjiesuoding: {
    trigger: { global: "phaseBegin" },
    filter(event, player) {
      return player.countCards("hej") > 0;
    },
    async content(event, trigger, player) {
      const mRes = await player.chooseControl(["不发动", "重铸至多2张牌（封锁同名）", "弃置至多2张牌（封锁同类型）"]).set(
        "prompt",
        "关节锁定：是否重铸或弃置区域内至多两张牌？"
      ).set("ai", () => (get.attitude(player, trigger.player) < 0 ? "重铸至多2张牌（封锁同名）" : "不发动")).forResult();
      if (!mRes || mRes.control === "不发动") return;

      const isRecast = mRes.control === "重铸至多2张牌（封锁同名）";
      const cRes = await player.chooseCard("hej", [1, 2], true).set("prompt", `关节锁定：选择至多两张区域内的牌${isRecast ? "重铸" : "弃置"}`).set("ai", (c) => 6 - get.value(c)).forResult();
      if (!cRes || !cRes.bool || !cRes.cards?.length) return;

      const picked = cRes.cards.slice();
      const banSet = new Set(picked.map((c) => (isRecast ? get.name(c) : lib.xymyGetPrimaryType(c))));
      if (isRecast) await player.recast(picked);
      else await player.discard(picked);

      _status.xymyGjsdBan = { mode: isRecast ? "name" : "type", vals: banSet };
      for (const p of game.filterPlayer((x) => x.isIn())) {
        p.addTempSkill("xymy_gjsd_ban_state", { global: "phaseAfter" });
      }
      game.log(player, "发动【关节锁定】，本回合全场前三张牌不能使用对应", isRecast ? "同名牌" : "同类型牌");
    },
  },
  xymy_gjsd_ban_state: {
    charlotte: true,
    mark: true,
    marktext: "锁",
    intro: { content: "本回合全场前三张牌不能使用特克诺【关节锁定】封锁的同名/同类型牌。" },
    mod: {
      cardEnabled(card) {
        const ban = _status.xymyGjsdBan;
        if (!ban || !card) return;
        if ((_status.xymyTurnCardCount || 0) >= 3) return;
        if (ban.mode === "name" && ban.vals.has(get.name(card))) return false;
        if (ban.mode === "type" && ban.vals.has(lib.xymyGetPrimaryType(card))) return false;
      },
    },
    onremove(player) {
      if (!game.hasPlayer((p) => p !== player && p.isIn() && p.hasSkill("xymy_gjsd_ban_state", null, true, false))) {
        delete _status.xymyGjsdBan;
      }
    },
  },
  xymy_ziyihuisa: {
    group: ["xymy_zyhs_store", "xymy_zyhs_boost"],
  },
  xymy_zyhs_store: {
    trigger: { global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"] },
    filter(event, player) {
      const x = game.countPlayer();
      const curCnt = (player.storage.xymy_xumou || []).length;
      if (curCnt > x) return false;
      if (event.type === "use" || event.getParent("useCard", true)) return false;
      return Array.isArray(event.cards) && event.cards.some((c) => get.position(c) === "d");
    },
    async content(event, trigger, player) {
      const inD = trigger.cards.filter((c) => c && get.position(c) === "d");
      if (!inD.length) return;
      const pick = await player.chooseCardButton(inD, [1, inD.length], "恣意挥洒：选择任意张牌蓄谋").set("ai", (b) => get.value(b.link)).forResult();
      if (!pick || !pick.bool || !pick.links?.length) return;
      for (const c of pick.links) c._xymyFromZyhs = true;
      await lib.xymyXumou(player, pick.links);
    },
  },
  xymy_zyhs_boost: {
    trigger: { player: "useCard" },
    filter(event, player) {
      return Array.isArray(event.cards) && event.cards.some((c) => c && c._xymyFromZyhs);
    },
    async content(event, trigger, player) {
      const x = game.countPlayer();
      const discMax = Math.max(0, x - 3);
      const recastMax = Math.max(0, x - 5);
      const opts = ["不发动"];
      if (discMax === 0 || recastMax === 0) {
        opts.push("免费令此牌结算次数+1");
      }
      if (discMax > 0 && player.countCards("hej") > 0) {
        opts.push(`弃置至多${discMax}张牌令结算次数+1`);
      }
      if (recastMax > 0 && player.countCards("hej") > 0) {
        opts.push(`重铸至多${recastMax}张牌令结算次数+1`);
      }
      if (opts.length <= 1) return;

      const res = await player.chooseControl(opts).set("prompt", "恣意挥洒：是否令此蓄谋牌结算次数+1？").set("ai", () => opts[1]).forResult();
      if (!res || res.control === "不发动") return;

      if (res.control === "免费令此牌结算次数+1") {
        trigger.effectCount = (trigger.effectCount || 1) + 1;
        game.log(player, "发动【恣意挥洒】，令", trigger.card, "结算次数+1");
      } else if (res.control.startsWith("弃置")) {
        const cRes = await player.chooseCard("hej", [1, Math.min(discMax, player.countCards("hej"))], true, `恣意挥洒：弃置 1~${discMax} 张牌`).forResult();
        if (cRes && cRes.bool && cRes.cards?.length) {
          await player.discard(cRes.cards);
          trigger.effectCount = (trigger.effectCount || 1) + 1;
          game.log(player, "发动【恣意挥洒】，令", trigger.card, "结算次数+1");
        }
      } else if (res.control.startsWith("重铸")) {
        const cRes = await player.chooseCard("hej", [1, Math.min(recastMax, player.countCards("hej"))], true, `恣意挥洒：重铸 1~${recastMax} 张牌`).forResult();
        if (cRes && cRes.bool && cRes.cards?.length) {
          await player.recast(cRes.cards);
          trigger.effectCount = (trigger.effectCount || 1) + 1;
          game.log(player, "发动【恣意挥洒】，令", trigger.card, "结算次数+1");
        }
      }
    },
  },

  /* ========================================================================
   * 17. 地灵（xymy_c079）：准时下班 + 额外的工作
   * ======================================================================== */
  xymy_zhunshixiaban: {
    trigger: { global: "useCardAfter" },
    usable: 1,
    group: ["xymy_zsxb_resp_watch"],
    filter(event) {
      return lib.xymyIsDamageClassCard(event.card) && !event._xymyWasResponded;
    },
    async content(event, trigger, player) {
      await player.draw(1);
      if (player.isIn()) await player.gain(lib.xymyCreateYingCard(), "gain2");
      if (!player.isIn()) return;

      const opt1 = "① 直到下次失牌前，造成和受到的伤害-1";
      const opt2 = "② 下次失牌时，摸等量+1张牌";
      const opt3 = "背水（两项均生效，并获1张【影】与中央区点数最小牌）";
      const res = await player.chooseControl([opt1, opt2, opt3]).set("prompt", "准时下班：选择一项或背水").set("ai", () => opt3).forResult();
      const ctrl = res?.control || opt1;

      if (ctrl === opt3) {
        await player.gain(lib.xymyCreateYingCard(), "gain2");
        const cz = lib.xymyGetCentralZone();
        if (cz.length) {
          const minNum = Math.min(...cz.map((c) => get.number(c) || 99));
          const minCards = cz.filter((c) => (get.number(c) || 99) === minNum);
          let chosen = minCards[0];
          if (minCards.length > 1) {
            const pRes = await player.chooseCardButton(minCards, 1, true, "准时下班·背水：选择获得一张中央区点数最小的牌").set("ai", (b) => get.value(b.link)).forResult();
            if (pRes && pRes.bool && pRes.links?.length) chosen = pRes.links[0];
          }
          if (chosen && get.position(chosen) === "d") await player.gain(chosen, "gain2");
        }
        player.addSkill("xymy_zsxb_shield");
        player.addSkill("xymy_zsxb_draw");
      } else if (ctrl === opt1) {
        player.addSkill("xymy_zsxb_shield");
      } else {
        player.addSkill("xymy_zsxb_draw");
      }
    },
  },
  xymy_zsxb_resp_watch: {
    trigger: { global: ["respond", "useCard"] },
    forced: true,
    silent: true,
    filter(event) {
      const pu = event.getParent("useCard", true);
      return Boolean(pu && pu !== event);
    },
    async content(event, trigger) {
      const pu = trigger.getParent("useCard", true);
      if (pu) pu._xymyWasResponded = true;
    },
  },
  xymy_zsxb_shield: {
    charlotte: true,
    mark: true,
    marktext: "班",
    intro: { content: "直到你下次失去牌前，你造成和受到的伤害-1。" },
    group: ["xymy_zsxb_shield_src", "xymy_zsxb_shield_got", "xymy_zsxb_shield_end"],
  },
  xymy_zsxb_shield_src: {
    trigger: { source: "damageBegin4" },
    forced: true,
    async content(event, trigger) {
      trigger.num -= 1;
      if (trigger.num <= 0) trigger.cancel();
    },
  },
  xymy_zsxb_shield_got: {
    trigger: { player: "damageBegin4" },
    forced: true,
    async content(event, trigger) {
      trigger.num -= 1;
      if (trigger.num <= 0) trigger.cancel();
    },
  },
  xymy_zsxb_shield_end: {
    trigger: { player: "loseAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.length > 0;
    },
    async content(event, trigger, player) {
      player.removeSkill("xymy_zsxb_shield");
    },
  },
  xymy_zsxb_draw: {
    charlotte: true,
    mark: true,
    marktext: "休",
    intro: { content: "你下次失去牌时，摸失牌数+1张牌。" },
    trigger: { player: "loseAfter" },
    forced: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.length > 0;
    },
    async content(event, trigger, player) {
      const n = trigger.cards.length + 1;
      player.removeSkill("xymy_zsxb_draw");
      if (player.isIn()) await player.draw(n);
    },
  },
  xymy_ewaidegongzuo: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      return event.player && event.player.isIn() && player.countCards("h") >= 2;
    },
    async content(event, trigger, player) {
      const cur = trigger.player;
      const maxShow = Math.floor(player.countCards("h") / 2);
      if (maxShow <= 0) return;

      const sRes = await cur.choosePlayerCard(player, "h", [1, maxShow]).set(
        "prompt",
        `额外的工作：是否展示${get.translation(player)}至多 ${maxShow} 张手牌并弃置其中至多一半？`
      ).set("ai", () => (get.attitude(cur, player) < 0 ? 5 : 0)).forResult();
      if (!sRes || !sRes.bool || !sRes.cards?.length) return;

      const shown = sRes.cards.slice();
      await player.showCards(shown, "额外的工作");

      const maxDisc = Math.floor(shown.length / 2);
      let discarded = [];
      if (maxDisc > 0) {
        const dRes = await cur.chooseCardButton(shown, [1, maxDisc], `额外的工作：选择弃置展示牌中至多 ${maxDisc} 张牌`).set("ai", (b) => get.value(b.link)).forResult();
        if (dRes && dRes.bool && dRes.links?.length) {
          discarded = dRes.links.slice();
          await player.discard(discarded);
        }
      }
      if (!discarded.length || !player.isIn()) return;

      const usedTypes = _status.xymyTurnUsedTypes || new Set();
      const usedNames = _status.xymyTurnUsedNames || new Set();
      const hasUnusedType = shown.some((c) => !usedTypes.has(lib.xymyGetPrimaryType(c)));
      const nameCounts = {};
      let hasDupName = false;
      for (const c of shown) {
        const nm = get.name(c, player);
        nameCounts[nm] = (nameCounts[nm] || 0) + 1;
        if (nameCounts[nm] >= 2) hasDupName = true;
      }

      if (!hasUnusedType && !hasDupName) return;

      player.addTempSkill("xymy_ewgz_range", { global: "phaseAfter" });
      for (const dc of discarded) {
        if (!player.isIn()) break;
        if (hasDupName) {
          const pool = lib.xymyGetPrintableCards().filter((row) => {
            if (!lib.xymyIsInstantCard({ name: row[2] })) return false;
            if (["shan", "wuxie", "xymy_jinchan"].includes(row[2]) || usedNames.has(row[2])) return false;
            const vc = get.autoViewAs({ name: row[2], nature: row[3] }, [dc]);
            return lib.filter.cardEnabled(vc, player, "forceEnable") && player.hasUseTarget(vc, false);
          });
          if (!pool.length) continue;
          const pick = await player.chooseButton([`额外的工作：将【${get.translation(dc)}】当作任意本回合未使用过的即时牌使用`, [pool, "vcard"]]).set("ai", (b) => (b.link[2] === "wuzhong" ? 8 : 5)).forResult();
          if (pick && pick.bool && pick.links?.length) {
            const vc = get.autoViewAs({ name: pick.links[0][2], nature: pick.links[0][3] }, [dc]);
            await player.chooseUseTarget(vc, [dc], true, false);
          }
        } else if (hasUnusedType) {
          const vc = get.autoViewAs({ name: get.name(dc), nature: dc.nature }, [dc]);
          if (lib.filter.cardEnabled(vc, player, "forceEnable") && player.hasUseTarget(vc, false)) {
            await player.chooseUseTarget(vc, [dc], true, false);
          }
        }
      }
      player.removeSkill("xymy_ewgz_range");
    },
  },
  xymy_ewgz_range: {
    charlotte: true,
    mod: {
      targetInRange() {
        return true;
      },
    },
  },

  /* ========================================================================
   * 18. 卡达（xymy_c080）：剪辑高手 + 同步索敌攻击
   * ======================================================================== */
  xymy_jianjigaoshou: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      return player.countCards("h") > 0 && lib.xymyGetCentralZone().length > 0;
    },
    async content(event, trigger, player) {
      const usedColors = new Set();
      while (player.isIn() && usedColors.size < 2 && player.countCards("h") > 0) {
        const cz = lib.xymyGetCentralZone();
        if (!cz.length) break;

        const availHands = player.getCards("h").filter((c) => {
          if (lib.xymyHasFullColor(player)) return usedColors.size < 2;
          const col = get.color(c, player);
          return !usedColors.has(col);
        });
        if (!availHands.length) break;

        const cRes = await player.chooseCard("h", 1, (c) => availHands.includes(c)).set(
          "prompt",
          "剪辑高手：是否将一张未用过颜色的手牌置入弃牌堆，视为中央区一张牌使用？"
        ).set("ai", (c) => 6 - get.value(c)).forResult();
        if (!cRes || !cRes.bool || !cRes.cards?.length) break;

        const baseCard = cRes.cards[0];
        const col = get.color(baseCard, player);
        if (col === "red" || col === "black") usedColors.add(col);
        else usedColors.add(usedColors.has("red") ? "black" : "red");

        const usableCz = cz.filter((c) => {
          const nm = get.name(c);
          if (nm === "xymy_shanshan" || nm === "xymy_ying" || nm === "xymy_jinchan" || nm === "shan" || nm === "wuxie") return false;
          const vc = get.autoViewAs({ name: nm, nature: c.nature }, [baseCard]);
          return lib.filter.cardEnabled(vc, player, "forceEnable") && player.hasUseTarget(vc, false);
        });
        if (!usableCz.length) break;

        const pick = await player.chooseCardButton(usableCz, 1, true, "剪辑高手：选择中央区一张牌视为使用").set("ai", (b) => get.value(b.link)).forResult();
        if (!pick || !pick.bool || !pick.links?.length) break;

        const czCard = pick.links[0];
        const sameType = lib.xymyGetPrimaryType(baseCard) === lib.xymyGetPrimaryType(czCard);
        const sameSuit = get.suit(baseCard, player) === get.suit(czCard);

        const vc = get.autoViewAs({ name: get.name(czCard), nature: czCard.nature }, [baseCard]);
        vc._xymyJianjiConv = true;
        await player.chooseUseTarget(vc, [baseCard], true, false);

        if (sameSuit && player.isIn()) {
          await player.draw(1);
        }
        if (!sameType) break;
      }
    },
  },
  xymy_tongbusuodi: {
    group: ["xymy_tbsdg_snap", "xymy_tbsdg_conv", "xymy_tbsdg_after", "xymy_tbsdg_mod"],
  },
  xymy_tbsdg_snap: {
    trigger: { player: "useCardBefore" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      const snap = new Map();
      for (const p of game.filterPlayer((x) => x !== player && x.isIn())) {
        snap.set(p, { hp: p.hp, hand: p.countCards("h") });
      }
      trigger._xymyTbsdgSnap = snap;
      // 检查是否将此技能获得的牌转化为了其他牌使用（失牌前快照标记数量）
      if (Array.isArray(trigger.cards) && trigger.cards.length) {
        const isConv = Boolean(
          trigger.card?._xymyJianjiConv ||
          trigger.cards.length !== 1 ||
          get.name(trigger.card) !== trigger.cards[0].name ||
          (trigger.card.nature || "") !== (trigger.cards[0].nature || "")
        );
        if (isConv) {
          const cnt = trigger.cards.filter((c) => c && c.hasGaintag && c.hasGaintag("xymy_tbsdg_card")).length;
          if (cnt > 0) trigger._xymyTbsdgConvDraw = cnt;
        }
      }
    },
  },
  xymy_tbsdg_conv: {
    trigger: { player: "useCard" },
    forced: true,
    filter(event) {
      return (event._xymyTbsdgConvDraw || 0) > 0;
    },
    async content(event, trigger, player) {
      const n = trigger._xymyTbsdgConvDraw;
      delete trigger._xymyTbsdgConvDraw;
      const dr = await player.draw(n).forResult();
      const got = Array.isArray(dr) ? dr : (dr?.cards || []);
      for (const c of got) {
        if (c && c.addGaintag) c.addGaintag("xymy_tbsdg_card");
      }
    },
  },
  xymy_tbsdg_after: {
    trigger: { player: "useCardAfter" },
    forced: true,
    filter(event, player) {
      const snap = event._xymyTbsdgSnap;
      if (!snap) return false;
      for (const [p, st] of snap.entries()) {
        if (p.hp < st.hp || p.countCards("h") < st.hand) return true;
      }
      return false;
    },
    async content(event, trigger, player) {
      const dr = await player.draw(1).forResult();
      const got = Array.isArray(dr) ? dr : (dr?.cards || []);
      for (const c of got) {
        if (c && c.addGaintag) c.addGaintag("xymy_tbsdg_card");
      }
    },
  },
  xymy_tbsdg_mod: {
    mod: {
      ignoredHandcard(card) {
        if (card && card.hasGaintag && card.hasGaintag("xymy_tbsdg_card")) return true;
      },
      cardDiscardable(card, player, name) {
        if (name === "phaseDiscard" && card && card.hasGaintag && card.hasGaintag("xymy_tbsdg_card")) return false;
      },
      targetInRange(card) {
        if (card && card.hasGaintag && card.hasGaintag("xymy_tbsdg_card")) return true;
        if (card && Array.isArray(card.cards) && card.cards.some((c) => c && c.hasGaintag && c.hasGaintag("xymy_tbsdg_card"))) return true;
      },
    },
  },

  /* ========================================================================
   * 19. 格雷伊（xymy_c081）：静电场 + 静电释放
   * ======================================================================== */
  xymy_jingdianchang: {
    group: ["xymy_jdc_reset", "xymy_jdc_src", "xymy_jdc_got"],
  },
  xymy_jdc_reset: {
    trigger: { global: "phaseBeginStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_jdc_used = false;
    },
  },
  xymy_jdc_src: {
    trigger: { source: "damageBegin3" },
    filter(event, player) {
      return !player.storage.xymy_jdc_used && event.player && event.player.isIn();
    },
    async content(event, trigger, player) {
      const victim = trigger.player;
      const opt1 = "防止此伤害并进行1次【闪电】判定";
      const opt2 = "防止此伤害并进行2次【浮雷】判定";
      const res = await victim.chooseControl(["不发动", opt1, opt2]).set("prompt", "静电场：是否防止此伤害并改行判定？").set("ai", () => (trigger.num >= 2 ? opt1 : "不发动")).forResult();
      if (!res || res.control === "不发动") return;

      player.storage.xymy_jdc_used = true;
      trigger.cancel();
      if (res.control === opt1) {
        let red = 0;
        if (victim.countCards("he") > 0) {
          const dOpt = await victim.chooseControl(["不弃牌", "弃置两张红色牌令伤害-1", "弃置一张黑色牌令伤害-1"]).set("prompt", "静电场·闪电判定前：是否弃牌减伤？").set("ai", () => "不弃牌").forResult();
          if (dOpt?.control === "弃置两张红色牌令伤害-1") {
            const dr = await victim.chooseToDiscard("he", 2, (c) => lib.xymyMatchColor(c, "red", victim)).forResult();
            if (dr && dr.bool && dr.cards?.length === 2) red = 1;
          } else if (dOpt?.control === "弃置一张黑色牌令伤害-1") {
            const dr = await victim.chooseToDiscard("he", 1, (c) => lib.xymyMatchColor(c, "black", victim)).forResult();
            if (dr && dr.bool && dr.cards?.length === 1) red = 1;
          }
        }
        const jNext = victim.judge((c) => (get.suit(c) === "spade" && get.number(c) >= 2 && get.number(c) <= 9) ? -4 : 0);
        jNext._xymyJudgeCardName = "shandian";
        const jres = await jNext.forResult();
        if (jres && jres.card && get.suit(jres.card) === "spade" && get.number(jres.card) >= 2 && get.number(jres.card) <= 9) {
          const dmg = Math.max(0, 3 - red);
          if (dmg > 0 && victim.isIn()) await victim.damage(dmg, "thunder", "nosource");
        }
      } else {
        let spadeCnt = 0;
        for (let k = 0; k < 2; k++) {
          if (!victim.isIn()) break;
          let red = 0;
          if (victim.countCards("he") > 0) {
            const dOpt = await victim.chooseControl(["不弃牌", "弃置两张红色牌令伤害-1", "弃置一张黑色牌令伤害-1"]).set("prompt", `静电场·浮雷第 ${k + 1}/2 次判定前：是否弃牌减伤？`).set("ai", () => "不弃牌").forResult();
            if (dOpt?.control === "弃置两张红色牌令伤害-1") {
              const dr = await victim.chooseToDiscard("he", 2, (c) => lib.xymyMatchColor(c, "red", victim)).forResult();
              if (dr && dr.bool && dr.cards?.length === 2) red = 1;
            } else if (dOpt?.control === "弃置一张黑色牌令伤害-1") {
              const dr = await victim.chooseToDiscard("he", 1, (c) => lib.xymyMatchColor(c, "black", victim)).forResult();
              if (dr && dr.bool && dr.cards?.length === 1) red = 1;
            }
          }
          const jNext = victim.judge((c) => (get.suit(c) === "spade" ? -3 : 0));
          jNext._xymyJudgeCardName = "xymy_fulei";
          const jres = await jNext.forResult();
          if (jres && jres.card && get.suit(jres.card) === "spade") {
            spadeCnt++;
            const dmg = Math.max(0, spadeCnt - red);
            if (dmg > 0 && victim.isIn()) await victim.damage(dmg, "thunder", "nosource");
          }
        }
      }
    },
  },
  xymy_jdc_got: {
    trigger: { player: "damageBegin3" },
    filter(event, player) {
      return !player.storage.xymy_jdc_used && event.player === player && player.isIn();
    },
    async content(event, trigger, player) {
      const victim = player;
      const opt1 = "防止此伤害并进行1次【闪电】判定";
      const opt2 = "防止此伤害并进行2次【浮雷】判定";
      const res = await victim.chooseControl(["不发动", opt1, opt2]).set("prompt", "静电场：是否防止此伤害并改行判定？").set("ai", () => (trigger.num >= 2 || victim.hp <= 1 ? opt1 : "不发动")).forResult();
      if (!res || res.control === "不发动") return;

      player.storage.xymy_jdc_used = true;
      trigger.cancel();
      if (res.control === opt1) {
        let red = 0;
        if (victim.countCards("he") > 0) {
          const dOpt = await victim.chooseControl(["不弃牌", "弃置两张红色牌令伤害-1", "弃置一张黑色牌令伤害-1"]).set("prompt", "静电场·闪电判定前：是否弃牌减伤？").set("ai", () => "不弃牌").forResult();
          if (dOpt?.control === "弃置两张红色牌令伤害-1") {
            const dr = await victim.chooseToDiscard("he", 2, (c) => lib.xymyMatchColor(c, "red", victim)).forResult();
            if (dr && dr.bool && dr.cards?.length === 2) red = 1;
          } else if (dOpt?.control === "弃置一张黑色牌令伤害-1") {
            const dr = await victim.chooseToDiscard("he", 1, (c) => lib.xymyMatchColor(c, "black", victim)).forResult();
            if (dr && dr.bool && dr.cards?.length === 1) red = 1;
          }
        }
        const jNext = victim.judge((c) => (get.suit(c) === "spade" && get.number(c) >= 2 && get.number(c) <= 9) ? -4 : 0);
        jNext._xymyJudgeCardName = "shandian";
        const jres = await jNext.forResult();
        if (jres && jres.card && get.suit(jres.card) === "spade" && get.number(jres.card) >= 2 && get.number(jres.card) <= 9) {
          const dmg = Math.max(0, 3 - red);
          if (dmg > 0 && victim.isIn()) await victim.damage(dmg, "thunder", "nosource");
        }
      } else {
        let spadeCnt = 0;
        for (let k = 0; k < 2; k++) {
          if (!victim.isIn()) break;
          let red = 0;
          if (victim.countCards("he") > 0) {
            const dOpt = await victim.chooseControl(["不弃牌", "弃置两张红色牌令伤害-1", "弃置一张黑色牌令伤害-1"]).set("prompt", `静电场·浮雷第 ${k + 1}/2 次判定前：是否弃牌减伤？`).set("ai", () => "不弃牌").forResult();
            if (dOpt?.control === "弃置两张红色牌令伤害-1") {
              const dr = await victim.chooseToDiscard("he", 2, (c) => lib.xymyMatchColor(c, "red", victim)).forResult();
              if (dr && dr.bool && dr.cards?.length === 2) red = 1;
            } else if (dOpt?.control === "弃置一张黑色牌令伤害-1") {
              const dr = await victim.chooseToDiscard("he", 1, (c) => lib.xymyMatchColor(c, "black", victim)).forResult();
              if (dr && dr.bool && dr.cards?.length === 1) red = 1;
            }
          }
          const jNext = victim.judge((c) => (get.suit(c) === "spade" ? -3 : 0));
          jNext._xymyJudgeCardName = "xymy_fulei";
          const jres = await jNext.forResult();
          if (jres && jres.card && get.suit(jres.card) === "spade") {
            spadeCnt++;
            const dmg = Math.max(0, spadeCnt - red);
            if (dmg > 0 && victim.isIn()) await victim.damage(dmg, "thunder", "nosource");
          }
        }
      }
    },
  },
  xymy_jingdianshifang: {
    trigger: { global: "judgeAfter" },
    usable: 1,
    async content(event, trigger, player) {
      await player.draw(1);
      if (!player.isIn()) return;

      const jName = trigger._xymyJudgeCardName || trigger.card?.name || trigger.getParent()?.card?.name || "";
      const isDelay = (lib.card[jName]?.type === "delay") || ["lebu", "bingliang", "shandian", "xymy_fulei", "xymy_rot_zhushenhuanghun"].includes(jName);
      const isLightning = jName === "shandian" || jName === "xymy_fulei";

      if (isDelay && player.countCards("he") > 0) {
        const dRes = await player.chooseToDiscard("he", 1, "静电释放：是否弃置一张牌并横置至多两名角色？").set("ai", (c) => 5 - get.value(c)).forResult();
        if (dRes && dRes.bool && dRes.cards?.length) {
          const tRes = await player.chooseTarget([1, 2], "静电释放：选择至多两名角色横置", (c, p, t) => !t.isLinked()).set("ai", (t) => -get.attitude(player, t)).forResult();
          if (tRes && tRes.bool && tRes.targets?.length) {
            for (const t of tRes.targets) {
              if (t.isIn()) await t.link(true);
            }
          }
        }
      }
      if (isLightning && player.isIn()) {
        const ask = await player.chooseBool("静电释放：判定的是【闪电】或【浮雷】，是否恢复2点溢出体力并摸两张牌？").set("ai", () => true).forResult();
        if (ask && ask.bool) {
          await lib.xymyRecoverOverflow(player, 2);
          if (player.isIn()) await player.draw(2);
        }
      }
    },
  },

  /* ========================================================================
   * 20. 电弧（xymy_c082）：卡带里的灵感 + 电信号显露
   * ======================================================================== */
  xymy_kadailinggan: {
    group: ["xymy_kdlg_use", "xymy_kdlg_phase_reset", "xymy_kdlg_turn_end"],
  },
  xymy_kdlg_phase_reset: {
    trigger: { player: "phaseUseBegin" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_kdlg_used = 0;
    },
  },
  xymy_kdlg_use: {
    enable: "phaseUse",
    filter(event, player) {
      const limit = 1 + (player.storage.xymy_kdlg_bonus || 0);
      if ((player.storage.xymy_kdlg_used || 0) >= limit) return false;
      return game.hasPlayer((p) => p !== player && p.isIn());
    },
    filterTarget(card, player, target) {
      return target !== player;
    },
    async content(event, trigger, player) {
      player.storage.xymy_kdlg_used = (player.storage.xymy_kdlg_used || 0) + 1;
      const t = event.target;
      const extra = Array.isArray(player.storage.xymy_kdlg_extra) ? player.storage.xymy_kdlg_extra.slice() : [];
      const baseList = ["xymy_zhijizhibi", "xymy_yuanjiao_arc", "xymy_tuixinzhifu", ...extra];

      const labelOf = (k) => {
        if (k === "xymy_zhijizhibi") return "知己知彼";
        if (k === "xymy_yuanjiao_arc") return "远交近攻";
        if (k === "xymy_tuixinzhifu") return "推心置腹";
        return get.translation(k);
      };

      const targetAvail = baseList.filter((k) => {
        if (k === "xymy_tuixinzhifu") return get.distance(t, player) === 1;
        return true;
      });
      if (!targetAvail.length) return;

      const pick1 = await t.chooseButton(
        ["卡带里的灵感：选择一张牌视为对电弧使用", [targetAvail.map((k) => [k, labelOf(k)]), "textbutton"]],
        true
      ).set("ai", (b) => (b.link === "xymy_yuanjiao_arc" ? 8 : 5)).forResult();
      const chosenKey = (pick1 && pick1.bool && pick1.links?.length) ? pick1.links[0] : targetAvail[0];

      await execElectroCard(t, player, chosenKey);
      if (!player.isIn() || !t.isIn()) return;

      const remaining = baseList.filter((k) => k !== chosenKey);
      const maxUse = Math.floor(remaining.length / 2);
      if (maxUse <= 0) return;

      const myAvail = remaining.filter((k) => {
        if (k === "xymy_tuixinzhifu") return get.distance(player, t) === 1;
        return true;
      });
      let pool = myAvail.slice();
      for (let i = 0; i < maxUse && pool.length && player.isIn() && t.isIn(); i++) {
        const p2 = await player.chooseButton(
          [`卡带里的灵感：可对${get.translation(t)}使用未选择牌（第 ${i + 1}/${maxUse} 张）`, [pool.map((k) => [k, labelOf(k)]), "textbutton"]]
        ).set("ai", (b) => (b.link === "xymy_yuanjiao_arc" ? 8 : 6)).forResult();
        if (!p2 || !p2.bool || !p2.links?.length) break;
        const k = p2.links[0];
        pool.remove(k);
        await execElectroCard(player, t, k);
      }
    },
    ai: {
      order: 7,
      result: {
        target(player, target) {
          return get.attitude(player, target) > 0 ? 1.5 : 1;
        },
      },
    },
  },
  xymy_kdlg_turn_end: {
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return player.getHistory("sourceDamage").length > 0 || player.getHistory("damage").length > 0;
    },
    async content(event, trigger, player) {
      if (player.getHistory("sourceDamage").length > 0) {
        player.storage.xymy_kdlg_extra = [];
        player.storage.xymy_kdlg_bonus = 0;
        game.log(player, "重置了【卡带里的灵感】（清空填入牌名与额外次数）");
      }
      if (player.getHistory("damage").length > 0) {
        player.storage.xymy_kdlg_bonus = (player.storage.xymy_kdlg_bonus || 0) + 1;
        game.log(player, "的【卡带里的灵感】可用次数+1");
      }
    },
  },
  xymy_dianxinhaoxianlu: {
    trigger: { global: "useCardAfter" },
    usable: 1,
    filter(event, player) {
      return Array.isArray(event.targets) && event.targets.includes(player);
    },
    async content(event, trigger, player) {
      const top2 = get.cards(2);
      if (top2.length) {
        await player.chooseToGuanxing(top2);
      }
      player.storage.xymy_kdlg_extra = player.storage.xymy_kdlg_extra || [];
      const x = player.storage.xymy_kdlg_extra.length;
      if (x > 0 && player.isIn()) {
        await player.draw(x);
      }
      let discName = "";
      if (player.isIn() && player.countCards("he") > 0) {
        const dRes = await player.chooseToDiscard("he", 1, true, "电信号显露：弃置一张牌").forResult();
        if (dRes && dRes.bool && dRes.cards?.length) discName = get.name(dRes.cards[0]);
      }
      const trigName = trigger.card ? get.name(trigger.card) : "";
      const banned = new Set(["shan", "wuxie", "xymy_jinchan", "xymy_shanshan", "xymy_ying", "xymy_yuanjiao", "xymy_rot_tuixinzhifu", "xymy_zhijizhibi", "xymy_tuixinzhifu"]);
      const cands = [];
      for (const nm of [discName, trigName]) {
        if (!nm || banned.has(nm) || cands.includes(nm) || player.storage.xymy_kdlg_extra.includes(nm)) continue;
        const pt = lib.xymyGetPrimaryType({ name: nm });
        if (pt === "equip" || !lib.card[nm] || lib.card[nm].type === "xymy_blessing") continue;
        cands.push(nm);
      }
      if (!cands.length) return;
      let chosen = cands[0];
      if (cands.length > 1) {
        const pick = await player.chooseButton(
          ["电信号显露：选择一个牌名填入『卡带里的灵感』", [cands.map((k) => [k, get.translation(k)]), "textbutton"]],
          true
        ).set("ai", () => 1).forResult();
        if (pick && pick.bool && pick.links?.length) chosen = pick.links[0];
      }
      player.storage.xymy_kdlg_extra.add(chosen);
      game.log(player, "将【", get.translation(chosen), "】填入『卡带里的灵感』");
    },
  },

  /* ========================================================================
   * 21. 烛煌（xymy_c083）：拂尘千年寻旧事 + 点薪一瞬照今朝
   * ======================================================================== */
  xymy_fuchenqiannian: {
    group: ["xymy_fcqn_snap", "xymy_fcqn_after"],
  },
  xymy_fcqn_snap: {
    trigger: { global: "damageBefore" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger) {
      if (trigger.player) {
        trigger._xymyFcqnPre = { hp: trigger.player.hp, hujia: trigger.player.hujia };
      }
    },
  },
  xymy_fcqn_after: {
    trigger: { global: "damageEnd" },
    filter(event) {
      if (!event._xymyFcqnPre || !event.player) return false;
      const hpDmg = Math.max(0, event._xymyFcqnPre.hp - event.player.hp);
      const armorDmg = Math.max(0, event._xymyFcqnPre.hujia - event.player.hujia);
      return (hpDmg > 0 || armorDmg > 0) && game.countPlayer() >= 2;
    },
    async content(event, trigger, player) {
      const pre = trigger._xymyFcqnPre;
      const hpDmg = Math.max(0, pre.hp - trigger.player.hp);
      const armorDmg = Math.max(0, pre.hujia - trigger.player.hujia);
      const x = Math.max(1, trigger.num || 1);

      // 分支一：体力伤害 → 明置并点燃两名角色共 X 张牌，各自获对应点燃数护甲
      if (hpDmg > 0 && player.isIn() && game.countPlayer() >= 2) {
        const tRes = await player.chooseTarget(2, `拂尘千年寻旧事（体力伤害）：选择两名角色，明置并点燃共 ${x} 张手牌并令其获等量护甲`).set("ai", (t) => get.attitude(player, t)).forResult();
        if (tRes && tRes.bool && tRes.targets?.length === 2) {
          const [t1, t2] = tRes.targets;
          let rem = x;
          const cntMap = new Map([[t1, 0], [t2, 0]]);
          for (const t of [t1, t2]) {
            if (rem <= 0) break;
            const avail = t.getCards("h").filter((c) => !lib.xymyIsIgnited(c));
            if (!avail.length) continue;
            const other = t === t1 ? t2 : t1;
            const otherCap = t === t1 ? other.getCards("h").filter((c) => !lib.xymyIsIgnited(c)).length : 0;
            const minPick = Math.max(0, rem - otherCap);
            const maxPick = Math.min(rem, avail.length);
            if (maxPick <= 0) continue;
            let picked = [];
            if (minPick === 0 && maxPick > 0) {
              const r = await player.choosePlayerCard(t, "h", [0, maxPick], false, (c) => avail.includes(c)).set("prompt", `选择${get.translation(t)}的 0~${maxPick} 张手牌明置并点燃（剩余共 ${rem} 张）`).forResult();
              if (r && r.bool && r.cards) picked = r.cards;
            } else if (minPick > 0) {
              const r = await player.choosePlayerCard(t, "h", [minPick, maxPick], true, (c) => avail.includes(c)).set("prompt", `选择${get.translation(t)}的 ${minPick}~${maxPick} 张手牌明置并点燃`).forResult();
              if (r && r.bool && r.cards) picked = r.cards;
            }
            if (picked.length) {
              lib.xymyRevealHand(t, picked);
              lib.xymyIgnite(t, picked);
              cntMap.set(t, picked.length);
              rem -= picked.length;
            }
          }
          for (const [t, c] of cntMap.entries()) {
            if (c > 0 && t.isIn()) await t.changeHujia(c);
          }
        }
      }

      // 分支二：护甲伤害 → 明置并熔铸两名角色共 X 张牌，并令其各失去1点体力
      if (armorDmg > 0 && player.isIn() && game.countPlayer() >= 2) {
        const tRes = await player.chooseTarget(2, `拂尘千年寻旧事（护甲伤害）：选择两名角色，明置并熔铸共 ${x} 张牌并令其各失1点体力`).set("ai", (t) => -get.attitude(player, t)).forResult();
        if (tRes && tRes.bool && tRes.targets?.length === 2) {
          const [t1, t2] = tRes.targets;
          let rem = x;
          for (const t of [t1, t2]) {
            if (rem <= 0) break;
            const avail = t.getCards("he");
            if (!avail.length) continue;
            const other = t === t1 ? t2 : t1;
            const otherCap = t === t1 ? other.countCards("he") : 0;
            const minPick = Math.max(0, rem - otherCap);
            const maxPick = Math.min(rem, avail.length);
            if (maxPick <= 0) continue;
            const r = await player.choosePlayerCard(t, "he", [minPick, maxPick], minPick > 0).set("prompt", `选择${get.translation(t)}的 ${minPick}~${maxPick} 张牌明置并熔铸（剩余共 ${rem} 张）`).forResult();
            if (r && r.bool && r.cards?.length) {
              const hs = r.cards.filter((c) => get.position(c) === "h");
              if (hs.length) lib.xymyRevealHand(t, hs);
              await lib.xymyRongzhuOther(player, t, r.cards);
              rem -= r.cards.length;
            }
          }
          for (const t of [t1, t2]) {
            if (t.isIn()) await t.loseHp(1);
          }
        }
      }
    },
  },
  xymy_dianxinyishun: {
    trigger: { global: "useCardAfter" },
    filter(event) {
      const u = event.player;
      if (!u || !u.isIn()) return false;
      const condA = u.getCards("h").some((c) => c.hasGaintag?.("xymy_mingzhi") && lib.xymyIsIgnited(c));
      const condB = u.hujia > 0;
      return condA || condB;
    },
    async content(event, trigger, player) {
      const u = trigger.player;
      const condA = u.getCards("h").some((c) => c.hasGaintag?.("xymy_mingzhi") && lib.xymyIsIgnited(c));
      const condB = u.hujia > 0;
      const opts = ["不发动"];
      const lblA = "明置点燃牌：保留状态同时交换+熔铸可见牌";
      const lblB = "护甲：依次重铸+熔铸点燃牌";
      const lblBoth = "两项均依次执行";
      if (condA) opts.push(lblA);
      if (condB) opts.push(lblB);
      if (condA && condB) opts.push(lblBoth);

      const res = await player.chooseControl(opts).set("prompt", "点薪一瞬照今朝：选择要执行的分支").set("ai", () => (opts.includes(lblBoth) ? lblBoth : opts[1])).forResult();
      if (!res || res.control === "不发动") return;

      const runA = res.control === lblA || res.control === lblBoth;
      const runB = res.control === lblB || res.control === lblBoth;

      if (runA && player.isIn() && u.isIn()) {
        if (u.countCards("h") > 0 && game.hasPlayer((p) => p !== u && p.isIn() && p.countCards("h") > 0)) {
          const tRes = await player.chooseTarget(1, `点薪一瞬照今朝：选择一名有手牌的其他角色与${get.translation(u)}保留状态同时交换1张手牌`, (c, p, t) => t !== u && t.countCards("h") > 0, true).set("ai", (t) => get.attitude(player, t)).forResult();
          if (tRes && tRes.bool && tRes.targets?.length) {
            const other = tRes.targets[0];
            const r1 = await u.chooseCard("h", 1, true, "点薪一瞬照今朝：选择1张手牌交换（保留明置/点燃状态）").forResult();
            const r2 = await other.chooseCard("h", 1, true, "点薪一瞬照今朝：选择1张手牌交换（保留明置/点燃状态）").forResult();
            if (r1?.cards?.length && r2?.cards?.length) {
              const c1 = r1.cards[0];
              const c2 = r2.cards[0];
              const s1 = { rev: Boolean(c1.hasGaintag?.("xymy_mingzhi")), ign: lib.xymyIsIgnited(c1) };
              const s2 = { rev: Boolean(c2.hasGaintag?.("xymy_mingzhi")), ign: lib.xymyIsIgnited(c2) };
              const l1 = u.lose([c1], ui.special); l1._xymyKeepStateSwap = true; await l1;
              const l2 = other.lose([c2], ui.special); l2._xymyKeepStateSwap = true; await l2;
              await other.gain([c1], "gain2");
              await u.gain([c2], "gain2");
              if (s1.rev) lib.xymyRevealHand(other, [c1]);
              if (s1.ign) lib.xymyIgnite(other, [c1]);
              if (s2.rev) lib.xymyRevealHand(u, [c2]);
              if (s2.ign) lib.xymyIgnite(u, [c2]);
              game.log(u, "与", other, "保留手牌状态交换了1张手牌");
            }
          }
        }
        // 可熔铸一名角色的所有可见牌（明置手牌 + 装备区）并获 1 甲
        const visCands = game.filterPlayer((p) => p.isIn() && (getRevealedHand(p).length > 0 || p.countCards("e") > 0));
        if (visCands.length && player.isIn()) {
          const mRes = await player.chooseTarget(1, "点薪一瞬照今朝：是否熔铸一名角色的所有可见牌并获得1点护甲？", (c, p, t) => visCands.includes(t)).set("ai", (t) => -get.attitude(player, t)).forResult();
          if (mRes && mRes.bool && mRes.targets?.length) {
            const mt = mRes.targets[0];
            const vis = [...getRevealedHand(mt), ...mt.getCards("e")];
            if (vis.length) {
              await lib.xymyRongzhuOther(player, mt, vis);
              if (player.isIn()) await player.changeHujia(1);
            }
          }
        }
      }

      if (runB && player.isIn() && u.isIn()) {
        const otherCands = game.filterPlayer((p) => p !== u && p.isIn() && p.countCards("h") > 0);
        if (otherCands.length) {
          const tRes = await player.chooseTarget(1, `点薪一瞬照今朝：选择一名有手牌的其他角色与${get.translation(u)}依次重铸1张手牌`, (c, p, t) => otherCands.includes(t), true).set("ai", (t) => get.attitude(player, t)).forResult();
          if (tRes && tRes.bool && tRes.targets?.length) {
            const other = tRes.targets[0];
            for (const p of [u, other]) {
              if (!p.isIn() || !p.countCards("h")) continue;
              const rc = await p.chooseCard("h", 1, true, "点薪一瞬照今朝：选择1张手牌重铸").forResult();
              if (rc?.cards?.length) await p.recast(rc.cards);
            }
          }
        }
        // 可熔铸一名角色的所有点燃牌并获 1 甲
        const ignCands = game.filterPlayer((p) => p.isIn() && p.getCards("h").some((c) => lib.xymyIsIgnited(c)));
        if (ignCands.length && player.isIn()) {
          const mRes = await player.chooseTarget(1, "点薪一瞬照今朝：是否熔铸一名角色的所有点燃牌并获得1点护甲？", (c, p, t) => ignCands.includes(t)).set("ai", (t) => -get.attitude(player, t)).forResult();
          if (mRes && mRes.bool && mRes.targets?.length) {
            const mt = mRes.targets[0];
            const igns = mt.getCards("h").filter((c) => lib.xymyIsIgnited(c));
            if (igns.length) {
              await lib.xymyRongzhuOther(player, mt, igns);
              if (player.isIn()) await player.changeHujia(1);
            }
          }
        }
      }
    },
  },

  /* ========================================================================
   * 22. 异客（xymy_c084）：孤卒（否极技）+ 遗尘的末响（限定技）
   * ======================================================================== */
  xymy_guzu: {
    trigger: { player: "changeHpAfter" },
    filter(event) {
      return event.num !== 0 && Boolean(_status.currentPhase && _status.currentPhase.isIn());
    },
    check() {
      return true;
    },
    async content(event, trigger, player) {
      const cur = _status.currentPhase;
      if (!cur || !cur.isIn()) return;
      const slots = ensureGuzuSlots(player);
      const avail = slots.filter((s) => !s.used);
      if (!avail.length) return;

      const xOpts = [`你的已损体力值(${cur.getDamagedHp()})`, `异客的已损体力值(${player.getDamagedHp()})`];
      const xRes = await cur.chooseControl(xOpts).set("prompt", "孤卒：决定 X 的数值").set("ai", () => (cur.getDamagedHp() <= player.getDamagedHp() ? xOpts[0] : xOpts[1])).forResult();
      const x = xRes?.control === xOpts[0] ? cur.getDamagedHp() : player.getDamagedHp();

      const slotButtons = avail.map((s) => [
        s.id,
        s.kind === 1
          ? `项1：摸${x}张牌，异客获得你${x}张牌（${s.id}）`
          : `项2：摸${x}张牌并弃任意张牌，异客获得你手牌或弃置牌，你摸${x}张牌（${s.id}）`,
      ]);
      const pRes = await cur.chooseButton(["孤卒（否极技）：选择一项未达上限的选项", [slotButtons, "textbutton"]], true).set("ai", () => 1).forResult();
      const pickedId = (pRes && pRes.bool && pRes.links?.length) ? pRes.links[0] : avail[0].id;
      const slot = slots.find((s) => s.id === pickedId) || avail[0];
      slot.used = true;
      checkResetGuzuSlots(player);

      if (slot.kind === 1) {
        if (x > 0) await cur.draw(x);
        if (x > 0 && player.isIn() && cur.isIn() && cur.countCards("he") > 0) {
          const cnt = Math.min(x, cur.countCards("he"));
          if (cur === player) {
            // 自己回合时已持有无需重复拿
          } else {
            await player.gainPlayerCard(cur, "he", cnt, true).set("prompt", `孤卒：获得${get.translation(cur)}的 ${cnt} 张牌`);
          }
        }
      } else {
        if (x > 0) await cur.draw(x);
        let discarded = [];
        if (cur.isIn() && cur.countCards("he") > 0) {
          const dRes = await cur.chooseToDiscard("he", [1, cur.countCards("he")], true, "孤卒：弃置任意张牌").set("ai", (c) => (ui.selected.cards.length === 0 ? 6 - get.value(c) : 0)).forResult();
          if (dRes && dRes.bool && dRes.cards) discarded = dRes.cards.slice();
        }
        if (player.isIn() && cur.isIn()) {
          const inD = discarded.filter((c) => get.position(c) === "d");
          const curH = cur.getCards("h").slice();
          const gainOpts = [];
          if (curH.length && cur !== player) gainOpts.push(`获得其全部剩余手牌(${curH.length}张)`);
          if (inD.length) gainOpts.push(`获得其本次弃置的牌(${inD.length}张)`);
          if (gainOpts.length) {
            let pickOpt = gainOpts[0];
            if (gainOpts.length > 1) {
              const gRes = await player.chooseControl(gainOpts).set("prompt", "孤卒：选择获得其手牌或弃置牌").set("ai", () => (curH.length >= inD.length ? gainOpts[0] : gainOpts[1])).forResult();
              if (gRes?.control) pickOpt = gRes.control;
            }
            if (pickOpt.startsWith("获得其全部剩余手牌")) {
              await player.gain(curH, cur, "giveAuto");
            } else {
              await player.gain(inD, "gain2");
            }
          }
        }
        if (x > 0 && cur.isIn()) await cur.draw(x);
      }
    },
  },
  xymy_yichenmoxiang: {
    limited: true,
    enable: "phaseUse",
    filter(event, player) {
      return player.countCards("h") >= 5;
    },
    async content(event, trigger, player) {
      player.awakenSkill("xymy_yichenmoxiang");
      if (typeof player.storage.xymy_ycmx_thresh !== "number") {
        player.storage.xymy_ycmx_thresh = 0;
      }
      let discCnt = 0;
      let matchCnt = 0;
      const toGainJudges = [];

      while (player.isIn() && player.countCards("h") > 0) {
        const mandatory = discCnt < 5;
        const dRes = await player.chooseToDiscard(
          "h",
          1,
          mandatory,
          mandatory ? `遗尘的末响：弃置第 ${discCnt + 1}/5 张手牌并判定` : `遗尘的末响：是否继续弃置手牌并判定（已弃 ${discCnt} 张）？`
        ).set("ai", (c) => (mandatory ? 6 - get.value(c) : 0)).forResult();
        if (!dRes || !dRes.bool || !dRes.cards?.length) break;

        discCnt++;
        const dc = dRes.cards[0];
        const jres = await player.judge().forResult();
        const jc = jres && jres.card;
        if (jc) {
          const sameSuit = get.suit(dc, player) === get.suit(jc);
          const sameColor = lib.xymySameColor(dc, jc, player);
          if (sameSuit || sameColor) matchCnt++;
          if (sameSuit && player.isIn()) {
            const tRes = await player.chooseTarget(1, "遗尘的末响：花色相同，选择一名角色造成1点雷电伤害", true).set("ai", (t) => -get.attitude(player, t)).forResult();
            if (tRes && tRes.bool && tRes.targets?.length) {
              await tRes.targets[0].damage(1, "thunder", player);
            }
          }
          if (sameColor) {
            toGainJudges.push(jc);
          }
        }
      }

      const gainable = toGainJudges.filter((c) => c && get.position(c) === "d");
      if (gainable.length && player.isIn()) {
        await player.gain(gainable, "gain2");
      }

      if (player.isIn() && matchCnt > player.storage.xymy_ycmx_thresh) {
        const opts = [
          "仅执行①：重置【遗尘的末响】，阈值+1",
          "仅执行②：复制【孤卒】内1项，阈值+2",
          "全部执行①与②（阈值+3）",
          "均不执行",
        ];
        const res = await player.chooseControl(opts).set(
          "prompt",
          `遗尘的末响：相同次数(${matchCnt}) > 阈值[${player.storage.xymy_ycmx_thresh}]，选择执行任意项`
        ).set("ai", () => opts[2]).forResult();
        const ctrl = res?.control || opts[3];
        const do1 = ctrl === opts[0] || ctrl === opts[2];
        const do2 = ctrl === opts[1] || ctrl === opts[2];

        if (do1) {
          player.restoreSkill("xymy_yichenmoxiang");
          player.storage.xymy_ycmx_thresh += 1;
        }
        if (do2) {
          const slots = ensureGuzuSlots(player);
          const copyPick = await player.chooseControl(["复制【孤卒】项1", "复制【孤卒】项2"]).set("prompt", "遗尘的末响：选择复制【孤卒】的哪一项").set("ai", () => "复制【孤卒】项1").forResult();
          const k = copyPick?.control === "复制【孤卒】项2" ? 2 : 1;
          slots.push({ id: `opt${k}_${slots.length}`, kind: k, used: false });
          player.storage.xymy_ycmx_thresh += 2;
        }
      }
    },
    ai: { order: 6, result: { player: 1 } },
  },
};

export const terraVoyage2Translate = {
  // 泥岩
  xymy_yuanyupanyan: "源于磐岩",
  xymy_yuanyupanyan_info: "出牌阶段限一次，你可令一名护甲未满的角色获得1点护甲后，令其选择一项：①直到其失去所有护甲前，造成和受到的伤害+1；②直到其造成伤害前，所有红色手牌均视为黑色的刺【杀】。",
  xymy_py_dmgplus: "源于磐岩·磐",
  xymy_py_dmgplus_src: "源于磐岩",
  xymy_py_dmgplus_got: "源于磐岩",
  xymy_py_dmgplus_clear: "源于磐岩",
  xymy_py_redstab: "源于磐岩·岩",
  xymy_guiyuwotu: "归于沃土",
  xymy_guiyuwotu_info: "锁定技，你每次失去护甲后，摸一张牌；你受到致命伤害时，令该伤害延迟至当前回合结束时结算，然后你不受距离限制地尽可能使用黑色手牌，每造成1点伤害你获得1点护甲。",
  xymy_gywt_losearmor: "归于沃土",
  xymy_gywt_delay: "归于沃土",
  xymy_gywt_burst: "归于沃土",
  xymy_gywt_resolve: "归于沃土",

  // 史尔特尔
  xymy_ronghuizhiyi: "熔毁之忆",
  xymy_ronghuizhiyi_info: "锁定技，你使用包含本回合未使用过的花色的牌无距离和次数限制；使用包含本回合使用过的花色的牌无视目标护甲与防具，且其不能用本回合使用过的花色的牌响应。",
  xymy_rhzy_mod: "熔毁之忆",
  xymy_rhzy_use: "熔毁之忆",
  xymy_rhzy_targeted: "熔毁之忆",
  xymy_rhzy_banresp: "熔毁之忆",
  xymy_rhzy_nohujia: "熔毁之忆",
  xymy_buximoyan: "不息魔焰",
  xymy_buximoyan_info: "每回合限两次，你可将自己与一名角色的各一张牌当作火【杀】或【火攻】使用；若因此使用了本回合该技能未使用过的花色，你可：①令之伤害+1；②摸一张牌，本回合该技能使用次数+1。",
  xymy_bxmy_reset: "不息魔焰",
  xymy_bxmy_dmgplus: "不息魔焰",

  // 守林人
  xymy_huanjingweizhuang: "环境伪装",
  xymy_huanjingweizhuang_info: "隐匿技，你登场时可展示牌堆一侧与至多两名其他角色各一张手牌，若有花色相同，你对他们各造成X点伤害。（X为其中黑色牌数量）",
  xymy_hjwz_init: "环境伪装",
  xymy_hjwz_appear: "环境伪装",
  xymy_wushengfuchou: "无声的复仇",
  xymy_wushengfuchou_info: "锁定技，因你展示/弃置且来源不为你的牌，你于结算后获得之；你使用【杀】无视距离，若未造成伤害，你于结算后隐匿；你对攻击范围外的角色使用【杀】时，其选择一项：该【杀】改为①刺【杀】；②酒【杀】。",
  xymy_wsfc_gain_show: "无声的复仇",
  xymy_wsfc_gain_disc: "无声的复仇",
  xymy_wsfc_dist: "无声的复仇",
  xymy_wsfc_dmg_watch: "无声的复仇",
  xymy_wsfc_miss: "无声的复仇",
  xymy_wsfc_outrange: "无声的复仇",

  // 魔王
  xymy_weizhongshengxianhun: "为众生献魂",
  xymy_weizhongshengxianhun_info: "回合技，有角色使用伤害类牌指定角色时，你可以失去1点体力并选择其中任意名目标，这些角色本回合受到伤害前，你每明置一张手牌可令当次伤害-1。",
  xymy_wzsxh_reduce: "为众生献魂",
  xymy_wzsxh_clear: "为众生献魂",
  xymy_xunwanshianning: "寻万世安宁",
  xymy_xunwanshianning_info: "锁定技，每个回合结束时，将自己任意张明置牌置于牌堆一侧或分发，然后你摸X张牌，并获得1点护甲。（X为失去明置牌数的1.5倍，向上取整，至多为4）",

  // 特克诺
  xymy_guanjiesuoding: "关节锁定",
  xymy_guanjiesuoding_info: "有角色的回合开始时，你可重铸/弃置自己区域内至多两张牌，本回合全场前三张牌不能使用与之同名/同类型的牌。",
  xymy_gjsd_ban_state: "关节锁定",
  xymy_ziyihuisa: "恣意挥洒",
  xymy_ziyihuisa_info: "若你的蓄谋牌不多于X，有牌不因使用而进入弃牌堆后，你可蓄谋之；这些牌被使用时，你可至多弃置X-3张或重铸X-5张自己区域内的牌（为0可免费）令之结算次数+1。（X为当前存活人数）",
  xymy_zyhs_store: "恣意挥洒",
  xymy_zyhs_boost: "恣意挥洒",

  // 地灵
  xymy_zhunshixiaban: "准时下班",
  xymy_zhunshixiaban_info: "回合技，有未被响应过的伤害类牌结算后，你可摸一张牌并获得一张【影】，然后直到你下次失去牌时：①你造成和受到的伤害-1；②摸等量+1张牌。背水：获得一张【影】和中央区点数最小的牌。",
  xymy_zsxb_resp_watch: "准时下班",
  xymy_zsxb_shield: "准时下班·减伤",
  xymy_zsxb_shield_src: "准时下班",
  xymy_zsxb_shield_got: "准时下班",
  xymy_zsxb_shield_end: "准时下班",
  xymy_zsxb_draw: "准时下班·补牌",
  xymy_ewaidegongzuo: "额外的工作",
  xymy_ewaidegongzuo_info: "一个回合结束时，当前回合角色可以展示你至多一半手牌并选择展示牌至多一半数量的牌弃置之；若展示牌中有本回合未使用过类型的牌，你可不受距离限制地使用被弃置的牌；若有同名牌，则那些牌可当作任意本回合未使用过牌名的即时牌使用。",
  xymy_ewgz_range: "额外的工作",

  // 卡达
  xymy_jianjigaoshou: "剪辑高手",
  xymy_jianjigaoshou_info: "每种颜色每回合各限一次，每回合结束时，你可将一张手牌置入弃牌堆，视为中央区一张牌使用之，若二者：类型相同，你重复此流程；花色相同，你摸一张牌。",
  xymy_tongbusuodi: "同步索敌攻击",
  xymy_tongbusuodi_info: "你使用的牌结算后若有其他角色体力或手牌数减少，你摸一张牌；此技能获得的牌不计入手牌上限且使用时不受距离限制，若将之转化其他牌使用，你摸一张牌。",
  xymy_tbsdg_snap: "同步索敌攻击",
  xymy_tbsdg_conv: "同步索敌攻击",
  xymy_tbsdg_after: "同步索敌攻击",
  xymy_tbsdg_mod: "同步索敌攻击",

  // 格雷伊
  xymy_jingdianchang: "静电场",
  xymy_jingdianchang_info: "回合技，你造成或受到伤害时，受伤角色可防止该伤害并进行一次【闪电】判定或两次【浮雷】判定，每次判定前其可弃置两张红色牌或一张黑色牌令那次判定造成的伤害-1。",
  xymy_jdc_reset: "静电场",
  xymy_jdc_src: "静电场",
  xymy_jdc_got: "静电场",
  xymy_jingdianshifang: "静电释放",
  xymy_jingdianshifang_info: "回合技，有角色判定后你可摸一张牌，若判定的牌为延时锦囊，则你可弃置一张牌并横置至多两名角色，若判定的是【闪电】或【浮雷】，则你可恢复两点溢出体力并摸两张牌。",

  // 电弧
  xymy_kadailinggan: "卡带里的灵感",
  xymy_kadailinggan_info: "出牌阶段限一次，你可选择一名其他角色，令其视为对你使用一张【知己知彼/远交近攻/推心置腹】，然后你可对其使用未选择牌中至多一半的牌。你造成/受到过伤害的回合结束后，重置此技能/此技能可用次数+1。",
  xymy_kdlg_use: "卡带里的灵感",
  xymy_kdlg_phase_reset: "卡带里的灵感",
  xymy_kdlg_turn_end: "卡带里的灵感",
  xymy_dianxinhaoxianlu: "电信号显露",
  xymy_dianxinhaoxianlu_info: "每回合首次目标含你的牌结算后，你可以卜算2并摸X张牌，然后你弃置1张牌，令弃置牌或那张结算的牌的牌名（不含装备）填入『卡带里的灵感』的可选项中。（X为被填入牌名数）",

  // 烛煌
  xymy_fuchenqiannian: "拂尘千年寻旧事",
  xymy_fuchenqiannian_info: "有[体力/护甲]伤害造成后，你可明置并[点燃/熔铸]两名角色共X张牌并令其[获得/失去]等量护甲/1点体力。（X为那次伤害值）",
  xymy_fcqn_snap: "拂尘千年寻旧事",
  xymy_fcqn_after: "拂尘千年寻旧事",
  xymy_dianxinyishun: "点薪一瞬照今朝",
  xymy_dianxinyishun_info: "有[明置点燃牌/护甲]的角色使用牌结算后，你可令其保留手牌状态地与其他角色[同时交换/依次重铸]1张手牌。然后你可熔铸一名角色的所有[可见/点燃]牌并获得1点护甲。",

  // 异客
  xymy_guzu: "孤卒",
  xymy_guzu_info: "否极技，你的体力变化后，可令当前回合角色选择一项：1.摸X张牌，你获得其X张牌；2.摸X张牌并弃置任意张牌，你获得其手牌或弃置牌，其摸X张牌。（X为你或其已损体力值，由其决定）",
  xymy_yichenmoxiang: "遗尘的末响",
  xymy_yichenmoxiang_info: "限定技，出牌阶段，你可依次弃置至少5张手牌，每次弃置后进行一次判定，若两牌：花色相同，你对一名角色造成1点雷电伤害；颜色相同，技能结算后你获得此次判定牌。若判定任一内容相同次数大于[0]次，你可以执行任意项：1.重置此技能，[]内数字+1；2.复制『孤卒』内1项，[]内数字+2。",
};

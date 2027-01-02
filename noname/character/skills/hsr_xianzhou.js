import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 星际开拓 · 第三分包（9人：曜青仙舟 2 + 罗浮仙舟 7）
 *  - xymy_c134 貊泽：伸天卑飞，折翅为芒 + 锋入幽渺，影出凌厉
 *  - xymy_c135 飞霄：钺贯天狼 + 擢登霄汉
 *  - xymy_c136 素裳：云骑剑经·叩阵 + 太虚形蕴·烛夜
 *  - xymy_c137 驭空：箭彻七札 + 天阙鸣弦（昂扬技）
 *  - xymy_c138 寒鸦：录事 + 罚恶
 *  - xymy_c139 桂乃芬：古来君子养艺人 + 给您来段看家戏
 *  - xymy_c140 停云：和气生财，泽盈四方 + 鸣火机变，度时察势
 *  - xymy_c141 青雀：散勇化晓摸幺鱼 + 帝垣翔鳞和绝张
 *  - xymy_c142 藿藿：灵符·保命护身 + 凶煞·弹劾鬼物
 */

function getCardNameCharCountHsr(card, player) {
  if (!card) return 0;
  const nm = get.name(card, player) || card.name || "";
  if (nm === "sha") return 1;
  const tr = get.translation(nm) || nm;
  return Array.from(tr).length;
}

async function checkHuohuoXumou(player) {
  if (!player || !player.isIn() || !player.hasSkill("xymy_lingfubaoming")) return;
  const stack = player.storage.xymy_xumou || [];
  if (stack.length >= game.countPlayer()) {
    const all = stack.splice(0);
    player.unmarkSkill("xymy_xumou_zone");
    player.removeSkill("xymy_xumou_zone");
    await player.gain(all, "gain2");
    game.log(player, "蓄谋牌数不小于存活人数，触发【灵符·保命护身】获得全部蓄谋牌（", all.length, "张）！");
  }
}

async function runHuohuoTanhe(player, other, useEvt, isTargetBranch) {
  player.storage._xymyHuohuoTanheUsed = true;
  if (ui.cardPile && ui.cardPile.firstChild) {
    const top = get.cards(1);
    if (top.length) {
      await lib.xymyXumou(player, top);
      await checkHuohuoXumou(player);
    }
  }
  if (!player.isIn() || !other.isIn()) return;

  let huohuoNotLose = true; // 对方拒绝或不能拼点时按藿藿没输处理（Q32）
  if (other.canCompare(player)) {
    const ok = await other.chooseBool(`凶煞·弹劾鬼物：是否与${get.translation(player)}拼点？（不拼点或拼点未赢则该牌${isTargetBranch ? "伤害-1" : "不可响应"}）`)
      .set("ai", () => other.countCards("h") >= 2).forResult();
    if (ok && ok.bool) {
      const cmp = await other.chooseToCompare(player).forResult();
      if (cmp && cmp.bool) {
        // other 赢了 => 藿藿输了
        huohuoNotLose = false;
      }
    }
  }
  if (huohuoNotLose) {
    if (isTargetBranch) {
      useEvt._xymyHuohuoDmgMinus = (useEvt._xymyHuohuoDmgMinus || 0) + 1;
      game.log(player, "【凶煞·弹劾鬼物】生效，", useEvt.card, "伤害-1！");
    } else {
      useEvt.directHit.add(other);
      useEvt.nowuxie = true;
      game.log(player, "【凶煞·弹劾鬼物】生效，", useEvt.card, "对", other, "不可被响应！");
    }
  }
}

async function runHanyaLushiDraw(player) {
  const dr = await player.draw(1).forResult();
  const got = Array.isArray(dr) ? dr : (dr?.cards || []);
  for (const c of got) {
    if (c && c.addGaintag) c.addGaintag("xymy_hanya_lushi");
  }
}

export const hsrXianzhouSkills = {
  /* ========================================================================
   * 1. 貊泽（xymy_c134，3/3，1甲）：伸天卑飞，折翅为芒 + 锋入幽渺，影出凌厉
   * ======================================================================== */
  xymy_moze_feng: {
    charlotte: true,
    marktext: "锋",
    intro: {
      name: "锋",
      content: "expansion",
      markcount: "expansion",
    },
  },
  xymy_shentianbeifei: {
    locked: true,
    mod: {
      globalFrom(from, to, dist) {
        if (from === to || !to) return dist;
        const cnt = to.getExpansions ? to.getExpansions("xymy_moze_feng").length : 0;
        return dist - cnt;
      },
    },
    trigger: { player: "damageBegin4" },
    forced: true,
    filter(event, player) {
      if (player.hasSkill("xymy_moze_first_dmg_used", null, true, false)) return false;
      const u = event.getParent("useCard", true);
      const isRev = Boolean(u && u._xymyFromMingzhi);
      const isBlack = Boolean(event.card && get.color(event.card) === "black");
      return isRev || isBlack;
    },
    async content(event, trigger, player) {
      player.addTempSkill("xymy_moze_first_dmg_used", { global: "phaseAfter" });
      trigger.num -= 1;
      game.log(player, "触发【伸天卑飞，折翅为芒】，本回合首次明置牌/黑牌伤害-1");
      if (trigger.num <= 0) trigger.cancel();
    },
    group: ["xymy_moze_put_feng", "xymy_moze_discard_feng", "xymy_moze_next_skill_draw"],
  },
  xymy_moze_first_dmg_used: { charlotte: true, superCharlotte: true },
  xymy_moze_put_feng: {
    trigger: { global: "phaseBegin" },
    filter(event, player) {
      if (!event.player || !event.player.isIn() || player.countCards("h") <= 0) return false;
      return event.player.getExpansions("xymy_moze_feng").length < 5;
    },
    async cost(event, trigger, player) {
      const cap = 5 - trigger.player.getExpansions("xymy_moze_feng").length;
      const res = await player.chooseCard(
        "h",
        [1, Math.min(cap, player.countCards("h"))],
        false,
        `伸天卑飞，折翅为芒：是否将至多 ${cap} 张手牌置于${get.translation(trigger.player)}武将牌旁作为“锋”？`
      ).set("ai", (c) => (get.attitude(player, trigger.player) < 0 && ui.selected.cards.length < 1 ? 6 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards?.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      if (!event.cards?.length || !target.isIn()) return;
      target.addSkill("xymy_moze_feng");
      const next = target.addToExpansion(event.cards, player, "giveAuto");
      next.gaintag.add("xymy_moze_feng");
      await next;
      target.markSkill("xymy_moze_feng");
    },
  },
  xymy_moze_discard_feng: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.player && event.player.isIn() && event.player.getExpansions("xymy_moze_feng").length > 0);
    },
    async content(event, trigger) {
      const actor = trigger.player;
      const fengs = actor.getExpansions("xymy_moze_feng");
      const unrev = actor.getCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
      const maxN = Math.min(fengs.length, unrev.length);
      if (maxN <= 0) return;
      const b = await actor.chooseButton(
        [`伸天卑飞，折翅为芒：可弃置至多 ${maxN} 张“锋”并明置等量暗置手牌（可不弃）`, fengs],
        [1, maxN],
        false
      ).set("ai", () => 1).forResult();
      if (!b || !b.bool || !b.links?.length) return;
      const k = b.links.length;
      await actor.loseToDiscardpile(b.links);
      if (actor.getExpansions("xymy_moze_feng").length === 0) actor.unmarkSkill("xymy_moze_feng");
      if (actor.isIn()) {
        const curUnrev = actor.getCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
        const revN = Math.min(k, curUnrev.length);
        if (revN > 0) {
          const pick = await actor.chooseCard("h", revN, true, (c) => curUnrev.includes(c), `请明置 ${revN} 张暗置手牌`).forResult();
          if (pick?.cards?.length) {
            lib.xymyRevealHand(actor, pick.cards);
            await actor.showCards(pick.cards, `${get.translation(actor)} 弃置“锋”并明置了手牌`);
          }
        }
      }
    },
  },
  xymy_moze_next_skill_draw: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useSkillBefore" },
    forced: true,
    silent: true,
    filter(event, player) {
      if ((player.storage._xymyMozeNextDraw || 0) <= 0) return false;
      const sk = event.skill;
      if (!sk || sk.startsWith("_")) return false;
      const info = lib.skill[sk];
      if (!info || info.charlotte || info.superCharlotte || info.silent) return false;
      return true;
    },
    async content(event, trigger, player) {
      const n = player.storage._xymyMozeNextDraw || 0;
      player.storage._xymyMozeNextDraw = 0;
      if (n > 0) await player.draw(n);
    },
  },

  xymy_fengruyoumiao: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      if (!event.card || get.color(event.card, event.player) !== "black") return false;
      const hasHand = player.countCards("h") > 0;
      const hasFeng = game.hasPlayer((p) => p.isIn() && p.getExpansions("xymy_moze_feng").length > 0);
      if (!hasHand && !hasFeng) return false;
      const vc = { name: "sha", isCard: true };
      return game.hasPlayer((t) => t !== player && t.isIn() && lib.filter.targetInRange(vc, player, t) && lib.filter.targetEnabled(vc, player, t));
    },
    async cost(event, trigger, player) {
      const hasHand = player.countCards("h") > 0;
      const allFeng = [];
      for (const p of game.filterPlayer((cur) => cur.isIn())) {
        for (const f of p.getExpansions("xymy_moze_feng")) allFeng.push({ owner: p, card: f });
      }
      const opts = [];
      if (hasHand) opts.push("弃置一张手牌");
      if (allFeng.length > 0) opts.push("弃置场上一张“锋”");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts)
        .set("prompt", "锋入幽渺，影出凌厉：黑色牌结算后，是否弃置一张手牌或“锋”视为使用【杀】？")
        .set("ai", () => (allFeng.length > 0 ? "弃置场上一张“锋”" : (player.countCards("h") >= 2 ? "弃置一张手牌" : "cancel2"))).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: { mode: pick?.control, allFeng } };
    },
    async content(event, trigger, player) {
      // 兑现之前积攒的“下次发动技能摸2张牌”（即使本技能不走 useSkill 事件流）
      if ((player.storage._xymyMozeNextDraw || 0) > 0) {
        const bonus = player.storage._xymyMozeNextDraw;
        player.storage._xymyMozeNextDraw = 0;
        await player.draw(bonus);
      }
      const { mode, allFeng } = event.cost_data || {};
      if (mode === "弃置一张手牌") {
        const d = await player.chooseToDiscard("h", 1, true, "锋入幽渺，影出凌厉：弃置一张手牌").forResult();
        if (!d || !d.bool) return;
      } else if (allFeng?.length) {
        let entry = allFeng[0];
        if (allFeng.length > 1) {
          const b = await player.chooseButton(["选择弃置场上一张“锋”", allFeng.map((x) => x.card)], true).forResult();
          if (b?.links?.[0]) entry = allFeng.find((x) => x.card === b.links[0]) || entry;
        }
        await entry.owner.loseToDiscardpile([entry.card]);
        if (entry.owner.getExpansions("xymy_moze_feng").length === 0) entry.owner.unmarkSkill("xymy_moze_feng");
      }
      if (!player.isIn()) return;
      const vcProbe = { name: "sha", isCard: true };
      const cands = game.filterPlayer((t) => t !== player && t.isIn() && lib.filter.targetInRange(vcProbe, player, t) && lib.filter.targetEnabled(vcProbe, player, t));
      if (!cands.length) return;
      const tPick = await player.chooseTarget(
        1,
        true,
        "锋入幽渺，影出凌厉：选择【杀】的目标（指定当前回合角色改为刺【杀】且下次发动技能摸2牌）",
        (c, p, t) => cands.includes(t)
      ).set("ai", (t) => get.effect(t, vcProbe, player, player) + (t === _status.currentPhase ? 2 : 0)).forResult();
      const target = tPick?.targets?.[0];
      if (!target || !target.isIn()) return;
      const isTurnPlayer = target === _status.currentPhase;
      const vc = isTurnPlayer ? { name: "sha", nature: "stab", isCard: true } : { name: "sha", isCard: true };
      if (isTurnPlayer) {
        player.storage._xymyMozeNextDraw = (player.storage._xymyMozeNextDraw || 0) + 2;
        game.log(player, "目标为当前回合角色，改为刺【杀】且下次发动技能时摸2张牌（当前累计+", player.storage._xymyMozeNextDraw, "）！");
      }
      await player.useCard(vc, [target], false);
    },
  },

  /* ========================================================================
   * 2. 飞霄（xymy_c135，3/3，1甲）：钺贯天狼 + 擢登霄汉
   * ======================================================================== */
  xymy_yueguantianlang: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      const quota = player.storage._xymyFeixiaoQuota ?? 1;
      if (quota <= 0) return false;
      if (!event.card || !lib.xymyIsInstantCard(event.card)) return false;
      const anyCol = Boolean(player.storage._xymyFeixiaoAnyCol);
      if (!anyCol && get.color(event.card, event.player) !== "black") return false;
      const origTgts = (event.targets || []).filter((t) => t && t.isIn());
      if (!origTgts.length) return false;
      return player.getCards("h").some((c) => {
        if (!lib.filter.cardEnabled(c, player, "forceEnable")) return false;
        return origTgts.some((t) => lib.filter.targetEnabled(c, player, t));
      });
    },
    async cost(event, trigger, player) {
      const origTgts = (trigger.targets || []).filter((t) => t && t.isIn());
      const validHand = player.getCards("h").filter((c) => {
        if (!lib.filter.cardEnabled(c, player, "forceEnable")) return false;
        return origTgts.some((t) => lib.filter.targetEnabled(c, player, t));
      });
      const cPick = await player.chooseCard(
        "h",
        1,
        false,
        (c) => validHand.includes(c),
        `钺贯天狼（本回合余 ${player.storage._xymyFeixiaoQuota ?? 1} 次）：是否对相同目标使用一张无距离次数限制的手牌？`
      ).set("ai", (c) => (lib.xymyIsDamageClassCard(c) ? 7 : 3)).forResult();
      event.result = { bool: Boolean(cPick && cPick.bool && cPick.cards?.length), cards: cPick?.cards };
    },
    async content(event, trigger, player) {
      const card = event.cards[0];
      if (!card) return;
      player.storage._xymyFeixiaoQuota = Math.max(0, (player.storage._xymyFeixiaoQuota ?? 1) - 1);
      const origTgts = (trigger.targets || []).filter((t) => t && t.isIn() && lib.filter.targetEnabled(card, player, t));
      if (!origTgts.length) return;
      const info = lib.card[card.name];
      const sel = info ? (typeof info.selectTarget === "function" ? info.selectTarget() : info.selectTarget) : 1;
      let chosenTgts = origTgts;
      if (sel !== -1 && origTgts.length > 1) {
        const tPick = await player.chooseTarget(
          1,
          true,
          `钺贯天狼：从原目标中选择【${get.translation(card)}】的目标`,
          (c, p, t) => origTgts.includes(t)
        ).set("ai", (t) => get.effect(t, card, player, player)).forResult();
        chosenTgts = tPick?.targets || [origTgts[0]];
      }
      if (lib.xymyGetPrimaryType(card) === lib.xymyGetPrimaryType(trigger.card)) {
        player.storage._xymyFeixiaoAnyCol = true;
        player.storage._xymyFeixiaoQuota = (player.storage._xymyFeixiaoQuota ?? 0) + 1;
        game.log(player, "【钺贯天狼】两牌类型相同：本回合不再受颜色限制且可用次数+1！");
      }
      await player.useCard(card, chosenTgts.sortBySeat(player), false);
    },
    group: ["xymy_yueguantianlang_reset"],
  },
  xymy_yueguantianlang_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyFeixiaoQuota = 1;
      player.storage._xymyFeixiaoAnyCol = false;
    },
  },

  xymy_zhuodengxiaohan: {
    trigger: { global: "phaseAfter" },
    filter() {
      const runs = (_status.xymyTurnSuitRuns || []).filter((r) => r.count >= 2);
      return runs.length > 0;
    },
    async cost(event, trigger, player) {
      const runs = (_status.xymyTurnSuitRuns || []).filter((r) => r.count >= 2);
      const maxLen = Math.max(...runs.map((r) => r.count));
      const hasSelf = runs.some((r) => r.count === maxLen && r.players.has(player));
      const prompt = hasSelf
        ? `擢登霄汉（最长连续同花色 X=${maxLen}，含你用牌）：是否失去1点体力，摸 ${2 * maxLen} 张牌并明置任意张？`
        : `擢登霄汉（最长连续同花色 X=${maxLen}）：是否摸 ${maxLen} 张牌？`;
      const ok = await player.chooseBool(prompt).set("ai", () => !hasSelf || player.hp > 1).forResult();
      event.result = { bool: Boolean(ok && ok.bool), cost_data: { maxLen, hasSelf } };
    },
    async content(event, trigger, player) {
      const { maxLen, hasSelf } = event.cost_data || {};
      if (!hasSelf) {
        await player.draw(maxLen);
      } else {
        await player.loseHp(1);
        if (!player.isIn()) return;
        const dr = await player.draw(2 * maxLen).forResult();
        const got = Array.isArray(dr) ? dr : (dr?.cards || []);
        const inHand = got.filter((c) => player.getCards("h").includes(c));
        if (inHand.length && player.isIn()) {
          const pick = await player.chooseCard(
            "h",
            [1, inHand.length],
            false,
            (c) => inHand.includes(c),
            "擢登霄汉：选择任意张因此摸到的牌明置（明置期间可视为任意目标数雷【杀】使用）"
          ).set("ai", (c) => 7 - get.value(c, player)).forResult();
          if (pick && pick.bool && pick.cards?.length) {
            lib.xymyRevealHand(player, pick.cards);
            for (const c of pick.cards) if (c.addGaintag) c.addGaintag("xymy_feixiao_leisha");
            await player.showCards(pick.cards, `${get.translation(player)} 明置了【擢登霄汉】牌`);
          }
        }
      }
    },
    group: ["xymy_feixiao_leisha_use"],
  },
  xymy_feixiao_leisha_use: {
    enable: "phaseUse",
    filter(event, player) {
      const vc = { name: "sha", nature: "thunder", isCard: true };
      if (!lib.filter.cardUsable(vc, player)) return false;
      const cands = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi") && c.hasGaintag("xymy_feixiao_leisha"));
      if (!cands.length) return false;
      return game.hasPlayer((t) => t !== player && t.isIn() && lib.filter.targetInRange(vc, player, t) && lib.filter.targetEnabled(vc, player, t));
    },
    position: "h",
    selectCard: 1,
    filterCard(card) {
      return Boolean(card.hasGaintag && card.hasGaintag("xymy_mingzhi") && card.hasGaintag("xymy_feixiao_leisha"));
    },
    selectTarget: [1, Infinity],
    filterTarget(card, player, target) {
      const vc = { name: "sha", nature: "thunder", isCard: true };
      return target !== player && lib.filter.targetInRange(vc, player, target) && lib.filter.targetEnabled(vc, player, target);
    },
    check(card) { return 7 - get.value(card); },
    async content(event, trigger, player) {
      const c = event.cards[0];
      const vc = { name: "sha", nature: "thunder", suit: get.suit(c, player), number: get.number(c, player) };
      await player.useCard(vc, [c], event.targets.sortBySeat(player), true);
    },
    ai: { order: 6, result: { target: -1.5 } },
  },

  /* ========================================================================
   * 3. 素裳（xymy_c136，3/3）：云骑剑经·叩阵 + 太虚形蕴·烛夜
   * ======================================================================== */
  xymy_yunqijianjing: {
    locked: true,
    mod: {
      ignoredHandcard(card) {
        if (lib.xymyGetPrimaryType(card) === "trick") return true;
      },
    },
    trigger: { target: "useCardToTarget" },
    forced: true,
    filter(event, player) {
      return player.isDamaged() && lib.xymyGetPrimaryType(event.card) === "trick";
    },
    async content(event, trigger, player) {
      trigger.excluded.add(player);
      game.log(player, "触发【云骑剑经·叩阵】，未满血取消锦囊牌", trigger.card, "对其的目标！");
    },
    group: ["xymy_yunqi_trick_lost"],
  },
  xymy_yunqi_trick_lost: {
    locked: true,
    trigger: { player: "loseAfter", global: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      if (event._xymySushangTrickRewarded) return false;
      const evtl = event.getl ? event.getl(player) : null;
      if (!evtl) return false;
      const lost = [...(evtl.hs || []), ...(evtl.js || [])];
      if (!lost.some((c) => lib.xymyGetPrimaryType(c) === "trick")) return false;
      const pname = event.getParent()?.name || "";
      const isDisc = event.type === "discard" || pname === "discard" || pname === "chooseToDiscard" || pname === "discardPlayerCard";
      const isGainedByOther = (event.name === "gain" && event.player !== player) || (event.name === "loseAsync" && event.type === "gain");
      return isDisc || isGainedByOther;
    },
    async content(event, trigger, player) {
      trigger._xymySushangTrickRewarded = true;
      await player.draw(2);
      if (player.isIn()) await player.changeHujia(1);
    },
  },

  xymy_taixuxingyun: {
    enable: "phaseUse",
    position: "h",
    selectCard: [1, Infinity],
    filterCard: true,
    filter(event, player) {
      if ((player.storage._xymySushangUsed || 0) >= 2) return false;
      if (player.countCards("h") <= 0) return false;
      const vc = { name: "sha", isCard: true };
      return lib.filter.cardUsable(vc, player) && game.hasPlayer((t) => t !== player && t.isIn() && lib.filter.targetEnabled(vc, player, t));
    },
    selectTarget: 1,
    filterTarget(card, player, target) {
      return target !== player && lib.filter.targetEnabled({ name: "sha", isCard: true }, player, target);
    },
    check(card) {
      if ((ui.selected.cards || []).length >= 1) return 0;
      return 6 - get.value(card);
    },
    async content(event, trigger, player) {
      player.storage._xymySushangUsed = (player.storage._xymySushangUsed || 0) + 1;
      const vc = { name: "sha", storage: { xymySushangSha: true } };
      await player.useCard(vc, event.cards, event.targets, true);
    },
    ai: { order: 6, result: { target: -1.5 } },
    group: ["xymy_taixuxingyun_dmg", "xymy_taixuxingyun_trick_follow", "xymy_taixuxingyun_reset"],
  },
  xymy_taixuxingyun_dmg: {
    trigger: { source: "damageSource" },
    filter(event) {
      return Boolean(event.getParent("useCard", true)?.card?.storage?.xymySushangSha && event.player && event.player.isIn() && event.player.countCards("e") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`太虚形蕴·烛夜：是否弃置${get.translation(trigger.player)}装备区任意张牌？`)
        .set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const eqs = trigger.player.getCards("e");
      if (!eqs.length) return;
      const b = await player.chooseButton([`选择弃置${get.translation(trigger.player)}装备区任意张牌`, eqs], [1, eqs.length], true)
        .set("ai", () => 3).forResult();
      if (b?.links?.length) await trigger.player.discard(b.links);
    },
  },
  xymy_taixuxingyun_trick_follow: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      if ((player.storage._xymySushangUsed || 0) >= 2) return false;
      if (!event.card || lib.xymyGetPrimaryType(event.card) !== "trick") return false;
      if (!event.player || event.player === player || !event.player.isIn()) return false;
      return player.getCards("h").some((c) => lib.xymyGetPrimaryType(c) === "trick") && lib.filter.targetEnabled({ name: "sha", isCard: true }, player, event.player);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard(
        "h",
        1,
        false,
        (c) => lib.xymyGetPrimaryType(c) === "trick",
        `太虚形蕴·烛夜：是否交给${get.translation(trigger.player)}一张锦囊牌并视为对其使用一张无距离限制的【杀】？`
      ).set("ai", (c) => (get.attitude(player, trigger.player) < 0 ? 7 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards?.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      player.storage._xymySushangUsed = (player.storage._xymySushangUsed || 0) + 1;
      await player.give(event.cards, trigger.player);
      if (player.isIn() && trigger.player.isIn()) {
        await player.useCard({ name: "sha", isCard: true }, [trigger.player], false);
      }
    },
  },
  xymy_taixuxingyun_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymySushangUsed = 0;
    },
  },

  /* ========================================================================
   * 4. 驭空（xymy_c137，4/4）：箭彻七札 + 天阙鸣弦（昂扬技）
   * ======================================================================== */
  xymy_jiancheqizha: {
    trigger: { global: "phaseUseBegin" },
    filter(event) {
      return Boolean(event.player && event.player.isIn() && event.player.countCards("he") > 0);
    },
    async cost(event, trigger, player) {
      const actor = trigger.player;
      const res = await actor.chooseCard(
        "he",
        [1, actor.countCards("he")],
        false,
        `箭彻七札：是否重铸任意张牌，令你本回合首次造成的伤害+1？（同时解锁${get.translation(player)}本回合受伤后二选一）`
      ).set("ai", (c) => (ui.selected.cards.length < 1 ? 6 - get.value(c, actor) : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards?.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      await actor.recast(event.cards);
      if (actor.isIn()) actor.addTempSkill("xymy_yukong_first_dmg_plus", { global: "phaseAfter" });
      if (player.isIn()) player.addTempSkill("xymy_yukong_hurt_react", { global: "phaseAfter" });
    },
  },
  xymy_yukong_first_dmg_plus: {
    charlotte: true,
    mark: true,
    marktext: "箭",
    intro: { content: "箭彻七札：本回合首次造成的伤害+1。" },
    trigger: { source: "damageBegin1" },
    forced: true,
    async content(event, trigger, player) {
      player.removeSkill("xymy_yukong_first_dmg_plus");
      trigger.num += 1;
    },
  },
  xymy_yukong_hurt_react: {
    charlotte: true,
    trigger: { player: "damageEnd" },
    filter(event, player) {
      return player.isDamaged();
    },
    async cost(event, trigger, player) {
      const opts = ["①恢复1点体力"];
      if (game.hasPlayer((p) => p !== player && p.isIn())) opts.push("②对一名其他角色发动『英魂』");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts)
        .set("prompt", "箭彻七札：你受到了伤害，选择一项")
        .set("ai", () => (player.hp <= 2 ? opts[0] : opts[opts.length > 2 ? 1 : 0])).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data === "①恢复1点体力") {
        await player.recover(1);
      } else {
        const x = player.getDamagedHp();
        if (x <= 0) return;
        const tPick = await player.chooseTarget(1, true, `英魂（X=${x}）：选择一名其他角色`, (c, p, t) => t !== p)
          .set("ai", (t) => Math.abs(get.attitude(player, t))).forResult();
        const target = tPick?.targets?.[0];
        if (!target || !target.isIn()) return;
        const oDraw = `令其摸 ${x} 张牌并弃置 1 张牌`;
        const oDisc = `令其摸 1 张牌并弃置 ${x} 张牌`;
        const cPick = await player.chooseControl(oDraw, oDisc)
          .set("prompt", `英魂：对${get.translation(target)}选择一项`)
          .set("ai", () => (get.attitude(player, target) > 0 ? oDraw : oDisc)).forResult();
        if (cPick?.control === oDisc) {
          await target.draw(1);
          if (target.isIn() && target.countCards("he") > 0) await target.chooseToDiscard("he", Math.min(x, target.countCards("he")), true);
        } else {
          await target.draw(x);
          if (target.isIn() && target.countCards("he") > 0) await target.chooseToDiscard("he", 1, true);
        }
      }
    },
  },

  xymy_tianquemingxuan: {
    limited: true,
    skillAnimation: true,
    trigger: { global: "phaseAfter" },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("天阙鸣弦（昂扬技）：是否令一名角色执行一个额外的主要阶段？（若其未获牌，你也可执行之）")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      player.awakenSkill("xymy_tianquemingxuan");
      const tPick = await player.chooseTarget(1, true, "天阙鸣弦：选择执行额外主要阶段的角色")
        .set("ai", (t) => get.attitude(player, t)).forResult();
      const target = tPick?.targets?.[0];
      if (!target || !target.isIn()) return;
      const pPick = await player.chooseControl("摸牌阶段", "出牌阶段", "弃牌阶段")
        .set("prompt", `天阙鸣弦：为${get.translation(target)}选择额外的主要阶段`)
        .set("ai", () => (get.attitude(player, target) > 0 ? "出牌阶段" : "弃牌阶段")).forResult();
      const map = { 摸牌阶段: "phaseDraw", 出牌阶段: "phaseUse", 弃牌阶段: "phaseDiscard" };
      const ph = map[pPick?.control] || "phaseUse";

      const gainBefore = target.getHistory("gain", (e) => e.cards && e.cards.length > 0).length;
      await target[ph]();
      const gainAfter = target.getHistory("gain", (e) => e.cards && e.cards.length > 0).length;
      if (gainAfter === gainBefore && player.isIn()) {
        const ok2 = await player.chooseBool(`天阙鸣弦：${get.translation(target)}未获得牌，是否也执行一个额外的${pPick?.control || "出牌阶段"}？`)
          .set("ai", () => ph !== "phaseDiscard").forResult();
        if (ok2?.bool) await player[ph]();
      }
    },
  },
  _xymy_tianquemingxuan_jiyang: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "loseAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (!player.awakenedSkills?.includes("xymy_tianquemingxuan")) return false;
      return event.type === "discard" && Array.isArray(event.cards) && event.cards.length >= 3;
    },
    async content(event, trigger, player) {
      player.restoreSkill("xymy_tianquemingxuan");
      game.log(player, "触发【天阙鸣弦】激昂条件（同时弃置3张牌），重置了【天阙鸣弦】！");
    },
  },

  /* ========================================================================
   * 5. 寒鸦（xymy_c138，3/3，1甲）：录事 + 罚恶
   * ======================================================================== */
  xymy_lushi: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      return _status.currentPhase !== player && Boolean(event.card && lib.xymyIsInstantCard(event.card));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("录事：你在回合外成为即时牌的目标，是否摸一张牌？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runHanyaLushiDraw(player);
    },
    group: ["xymy_lushi_skill_target", "xymy_lushi_phase_end"],
  },
  xymy_lushi_skill_target: {
    trigger: { global: "useSkill" },
    filter(event, player) {
      if (_status.currentPhase === player || !event.player || event.player === player) return false;
      return Array.isArray(event.targets) && event.targets.includes(player);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("录事：你在回合外成为技能的目标，是否摸一张牌？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runHanyaLushiDraw(player);
    },
  },
  xymy_lushi_phase_end: {
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return player.getCards("h").some((c) => c.hasGaintag && c.hasGaintag("xymy_hanya_lushi"));
    },
    async content(event, trigger, player) {
      let guard = 0;
      while (player.isIn() && guard < 30) {
        guard++;
        const lushi = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_hanya_lushi"));
        if (!lushi.length) break;
        const usable = lushi.filter((c) => lib.xymyCanUseForce(player, c, false));
        const hasOthers = game.hasPlayer((p) => p !== player && p.isIn());
        const opts = [];
        if (usable.length > 0) opts.push("使用其中一张录事牌");
        if (hasOthers) opts.push("分发其中任意张录事牌");
        opts.push("结束并弃置剩余录事牌");
        const pick = await player.chooseControl(opts)
          .set("prompt", `录事（剩余 ${lushi.length} 张）：可先使用或分发任意张，最后弃置剩余牌`)
          .set("ai", () => (usable.length > 0 ? "使用其中一张录事牌" : "结束并弃置剩余录事牌")).forResult();
        if (!pick || pick.control === "结束并弃置剩余录事牌") break;
        if (pick.control === "使用其中一张录事牌") {
          const cPick = await player.chooseCard("h", 1, false, (c) => usable.includes(c), "选择要使用的录事牌").forResult();
          if (cPick?.bool && cPick.cards?.[0]) {
            const card = cPick.cards[0];
            await player.chooseUseTarget({ card, cards: [card], forced: false, addCount: false });
          } else break;
        } else if (pick.control === "分发其中任意张录事牌") {
          const cPick = await player.chooseCard("h", [1, lushi.length], false, (c) => lushi.includes(c), "选择要分发的录事牌").forResult();
          if (cPick?.bool && cPick.cards?.length) {
            for (const c of cPick.cards) c.removeGaintag("xymy_hanya_lushi");
            await lib.xymyDistributeCards(player, cPick.cards);
          } else break;
        }
      }
      const leftover = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_hanya_lushi"));
      if (leftover.length && player.isIn()) {
        for (const c of leftover) c.removeGaintag("xymy_hanya_lushi");
        await player.discard(leftover);
      }
    },
  },

  xymy_fae: {
    locked: true,
    mod: {
      targetInRange(card, player, target) {
        if (target && target.isDamaged()) return true;
      },
      cardUsable(card, player) {
        if (card && game.hasPlayer((t) => t !== player && t.isIn() && t.isHealthy())) return Infinity;
      },
      targetEnabled(card, player, target) {
        if (!card || !target) return;
        if (card.name === "sha" && _status.currentPhase === player && player.countUsed(card) >= 1 && target.isDamaged()) {
          // 超过常规次数后仅对满血角色无限次
          return false;
        }
      },
    },
    trigger: { player: "useCard2" },
    forced: true,
    silent: true,
    filter(event, player) {
      const rev = player.storage._xymyHanyaRevenge || [];
      return Boolean(event.card && lib.xymyIsDamageClassCard(event.card) && Array.isArray(event.targets) && event.targets.some((t) => rev.includes(t)));
    },
    async content(event, trigger, player) {
      const rev = player.storage._xymyHanyaRevenge || [];
      for (const t of trigger.targets) {
        if (rev.includes(t)) trigger.directHit.add(t);
      }
      if (trigger.targets.every((t) => rev.includes(t))) trigger.nowuxie = true;
      game.log(player, "触发【罚恶】，仇敌不可响应此伤害类牌！");
    },
    group: ["xymy_fae_track_dmg", "xymy_fae_reset"],
  },
  xymy_fae_track_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageEnd" },
    forced: true,
    silent: true,
    filter(event) { return Boolean(event.source && event.source.isIn()); },
    async content(event, trigger, player) {
      player.storage._xymyHanyaRevenge = player.storage._xymyHanyaRevenge || [];
      player.storage._xymyHanyaRevenge.add(trigger.source);
    },
  },
  xymy_fae_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyHanyaRevenge = [];
    },
  },

  /* ========================================================================
   * 6. 桂乃芬（xymy_c139，4/4）：古来君子养艺人 + 给您来段看家戏
   * ======================================================================== */
  xymy_gulaijunzi: {
    locked: true,
    trigger: { source: "damageSource" },
    forced: true,
    async content(event, trigger, player) {
      await player.draw(1);
      if (player.isIn()) await player.link();
    },
    group: ["xymy_gulaijunzi_damaged", "xymy_gulaijunzi_state_change"],
  },
  xymy_gulaijunzi_damaged: {
    locked: true,
    trigger: { player: "damageEnd" },
    forced: true,
    filter(event, player) {
      return Boolean(event.source && event.source !== player && event.source.isIn());
    },
    async content(event, trigger) {
      await trigger.source.draw(1);
      if (trigger.source.isIn()) await trigger.source.link();
    },
  },
  xymy_gulaijunzi_state_change: {
    locked: true,
    trigger: { global: ["linkAfter", "turnOverAfter"] },
    forced: true,
    async content(event, trigger, player) {
      await player.draw(1);
    },
  },

  xymy_geininlaiduan: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      if (!player.isLinked()) return player.getDamagedHp() >= 1;
      return game.hasPlayer((p) => p.isIn() && p.isLinked() && p.countCards("h") > 0);
    },
    async cost(event, trigger, player) {
      if (!player.isLinked()) {
        const x = player.getDamagedHp();
        const ok = await player.chooseBool(`给您来段看家戏（未横置，X=${x}）：是否横置至多 ${x} 名角色（可0名）并恢复 ${Math.max(0, x - 1)} 点体力？`)
          .set("ai", () => x >= 2 || game.hasPlayer((p) => p !== player && !p.isLinked())).forResult();
        event.result = { bool: Boolean(ok && ok.bool), cost_data: { linked: false, x } };
      } else {
        const ok = await player.chooseBool("给您来段看家戏（已横置）：是否令所有横置角色各展示一张手牌并进行公共判定，同花色者各受1点火焰伤害？")
          .set("ai", () => true).forResult();
        event.result = { bool: Boolean(ok && ok.bool), cost_data: { linked: true } };
      }
    },
    async content(event, trigger, player) {
      const { linked, x } = event.cost_data || {};
      if (!linked) {
        const unlinked = game.filterPlayer((p) => p.isIn() && !p.isLinked());
        if (unlinked.length > 0 && x > 0) {
          const tPick = await player.chooseTarget(
            [1, Math.min(x, unlinked.length)],
            `给您来段看家戏：选择至多 ${x} 名未横置角色横置（取消则横置0名）`,
            (c, p, t) => unlinked.includes(t)
          ).set("ai", (t) => -get.attitude(player, t)).forResult();
          if (tPick?.bool && tPick.targets?.length) {
            for (const t of tPick.targets.sortBySeat(player)) {
              if (t.isIn()) await t.link(true);
            }
          }
        }
        if (x - 1 > 0 && player.isIn() && player.isDamaged()) {
          await player.recover(x - 1);
        }
      } else {
        const linkedPlayers = game.filterPlayer((p) => p.isIn() && p.isLinked() && p.countCards("h") > 0).sortBySeat(player);
        if (!linkedPlayers.length) return;
        const shownMap = new Map();
        for (const lp of linkedPlayers) {
          const cPick = await lp.chooseCard("h", 1, true, "给您来段看家戏：请展示一张手牌").forResult();
          const card = cPick?.cards?.[0] || lp.getCards("h")[0];
          if (card) {
            await lp.showCards([card], `${get.translation(lp)} 展示了手牌（给您来段看家戏）`);
            shownMap.set(lp, get.suit(card, lp));
          }
        }
        const j = await player.judge().forResult();
        if (j && j.suit) {
          for (const [lp, suit] of shownMap.entries()) {
            if (lp.isIn() && suit === j.suit) {
              await lp.damage(1, "fire", player);
            }
          }
        }
      }
    },
  },

  /* ========================================================================
   * 7. 停云（xymy_c140，4/4）：和气生财，泽盈四方 + 鸣火机变，度时察势
   * ======================================================================== */
  xymy_heqishengcai: {
    trigger: { global: "phaseBegin" },
    filter(event, player) {
      return Boolean(event.player && event.player !== player && event.player.isIn() && event.player.countCards("hej") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`和气生财，泽盈四方：是否获得${get.translation(trigger.player)}区域内一张牌，并令其择机摸牌名字数张牌明置？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      const g = await player.gainPlayerCard(target, "hej", true, "和气生财，泽盈四方：选择获得其区域内一张牌").forResult();
      const card = g?.cards?.[0];
      if (!card || !target.isIn()) return;
      const x = getCardNameCharCountHsr(card, player);
      if (x <= 0) return;
      const oUse = "出牌阶段开始时";
      const oEnd = "当前回合结束后";
      const pick = await player.chooseControl(oUse, oEnd)
        .set("prompt", `和气生财，泽盈四方：选择${get.translation(target)}摸 ${x} 张牌并明置的时机`)
        .set("ai", () => (get.attitude(player, target) > 0 ? oUse : oEnd)).forResult();
      target.storage._xymyTingyunPlan = { count: x, timing: pick?.control === oEnd ? "phaseAfter" : "phaseUseBegin" };
      target.addSkill("xymy_tingyun_draw_reveal");
    },
  },
  xymy_tingyun_draw_reveal: {
    charlotte: true,
    onremove(player) { delete player.storage._xymyTingyunPlan; },
    trigger: { player: "phaseUseBegin" },
    forced: true,
    filter(event, player) {
      return player.storage._xymyTingyunPlan?.timing === "phaseUseBegin";
    },
    async content(event, trigger, player) {
      const n = player.storage._xymyTingyunPlan.count || 0;
      delete player.storage._xymyTingyunPlan;
      player.removeSkill("xymy_tingyun_draw_reveal");
      if (n > 0) {
        const dr = await player.draw(n).forResult();
        const got = Array.isArray(dr) ? dr : (dr?.cards || []);
        const inH = got.filter((c) => player.getCards("h").includes(c));
        if (inH.length) {
          lib.xymyRevealHand(player, inH);
          await player.showCards(inH, `${get.translation(player)} 明置了【和气生财】摸到的牌`);
        }
      }
    },
    group: ["xymy_tingyun_draw_reveal_end"],
  },
  xymy_tingyun_draw_reveal_end: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseAfter" },
    priority: 50,
    forced: true,
    filter(event, player) {
      return Boolean(player.storage._xymyTingyunPlan);
    },
    async content(event, trigger, player) {
      const plan = player.storage._xymyTingyunPlan;
      delete player.storage._xymyTingyunPlan;
      player.removeSkill("xymy_tingyun_draw_reveal");
      if (plan?.timing === "phaseAfter" && plan.count > 0 && player.isIn()) {
        const dr = await player.draw(plan.count).forResult();
        const got = Array.isArray(dr) ? dr : (dr?.cards || []);
        const inH = got.filter((c) => player.getCards("h").includes(c));
        if (inH.length) {
          lib.xymyRevealHand(player, inH);
          await player.showCards(inH, `${get.translation(player)} 明置了【和气生财】摸到的牌`);
        }
      }
    },
  },

  xymy_minghuojibian: {
    usable: 1,
    trigger: { global: "gainAfter" },
    filter(event, player) {
      if (!event.player || event.player === player || !event.player.isIn()) return false;
      if (event.getParent("phaseDraw", true)) return false;
      return lib.xymyGetGainedCards(event, event.player).length >= 2;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`鸣火机变，度时察势：${get.translation(trigger.player)}非摸牌阶段一次获≥2牌，是否令其三选一？`)
        .set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      const skills = target.getSkills(null, false, false).filter((s) => {
        const info = lib.skill[s];
        return info && !info.charlotte && !info.superCharlotte && !info.equipSkill && !get.is.blocked(s, target);
      });
      const o1 = "①失去一点体力";
      const o2 = `②令${get.translation(player)}获得你一张牌`;
      const o3 = "③你选择一个技能本回合失效";
      const opts = [o1];
      if (target.countCards("he") > 0) opts.push(o2);
      if (skills.length > 0) opts.push(o3);
      const pick = await target.chooseControl(opts)
        .set("prompt", "鸣火机变，度时察势：选择一项")
        .set("ai", () => (opts.includes(o3) ? o3 : (opts.includes(o2) ? o2 : o1))).forResult();
      const ctrl = pick?.control || o1;
      if (ctrl === o1) {
        await target.loseHp(1);
      } else if (ctrl === o2 && target.countCards("he") > 0) {
        await player.gainPlayerCard(target, "he", true);
      } else if (ctrl === o3 && skills.length > 0) {
        let sk = skills[0];
        if (skills.length > 1) {
          const btns = skills.map((s) => [s, get.translation(s)]);
          const b = await target.chooseButton(["选择你本回合失效的一个技能", [btns, "textbutton"]], true).forResult();
          if (b?.links?.[0]) sk = b.links[0];
        }
        await lib.xymyDisableSkillTemp(target, sk);
      }
    },
  },

  /* ========================================================================
   * 8. 青雀（xymy_c141，4/4）：散勇化晓摸幺鱼 + 帝垣翔鳞和绝张
   * ======================================================================== */
  xymy_sanyonghuaxiao: {
    enable: "phaseUse",
    filter(event, player) {
      return player.getHandcardLimit() > 0;
    },
    async content(event, trigger, player) {
      player.storage._xymyQqHandMinus = (player.storage._xymyQqHandMinus || 0) + 1;
      player.addTempSkill("xymy_qq_handminus", { global: "phaseAfter" });
      await player.draw(1);
    },
    ai: {
      order: 8.5,
      result: {
        player(player) {
          return player.getHandcardLimit() > player.countCards("h") ? 1 : 0;
        },
      },
    },
    group: ["xymy_sanyonghuaxiao_damaged"],
  },
  xymy_sanyonghuaxiao_damaged: {
    trigger: { player: "damageEnd" },
    filter(event, player) {
      return player.getHandcardLimit() > 0;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("散勇化晓摸幺鱼：是否令本回合手牌上限-1并摸一张牌？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      player.storage._xymyQqHandMinus = (player.storage._xymyQqHandMinus || 0) + 1;
      player.addTempSkill("xymy_qq_handminus", { global: "phaseAfter" });
      await player.draw(1);
    },
  },
  xymy_qq_handminus: {
    charlotte: true,
    onremove(player) { delete player.storage._xymyQqHandMinus; },
    mod: {
      maxHandcard(player, num) {
        return Math.max(0, num - (player.storage._xymyQqHandMinus || 0));
      },
    },
  },

  xymy_diyuanxianglin: {
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return Boolean(
        player.storage._xymyQqLost ||
        player.storage._xymyQqGained ||
        player.storage._xymyQqDealtDmg ||
        player.storage._xymyQqRecovered
      );
    },
    async content(event, trigger, player) {
      // 依次动态检查 1→2→3→4，允许前项连锁触发后项（Q31）
      if (player.storage._xymyQqLost && player.isIn()) {
        await player.draw(1);
        player.storage._xymyQqGained = true;
      }
      if (player.storage._xymyQqGained && player.isIn()) {
        const vc = { name: "sha", isCard: true };
        const cands = game.filterPlayer((t) => t !== player && t.isIn() && lib.filter.targetEnabled(vc, player, t));
        if (cands.length) {
          const tPick = await player.chooseTarget(
            1,
            "帝垣翔鳞和绝张：本回合获得过牌，可视为使用一张无距离次数限制的【杀】",
            (c, p, t) => cands.includes(t)
          ).set("ai", (t) => get.effect(t, vc, player, player)).forResult();
          if (tPick?.bool && tPick.targets?.length) {
            await player.useCard(vc, tPick.targets, false);
          }
        }
      }
      if (player.storage._xymyQqDealtDmg && player.isIn() && player.isDamaged()) {
        await player.recover(1);
        player.storage._xymyQqRecovered = true;
      }
      if (player.storage._xymyQqRecovered && player.isIn()) {
        const cands = game.filterPlayer((t) => t.isIn() && t.countCards("he") > 0);
        if (cands.length) {
          const tPick = await player.chooseTarget(
            1,
            true,
            "帝垣翔鳞和绝张：本回合恢复过体力，弃置一名角色一张牌",
            (c, p, t) => cands.includes(t)
          ).set("ai", (t) => (t === player ? -5 : -get.attitude(player, t))).forResult();
          const tgt = tPick?.targets?.[0];
          if (tgt && tgt.isIn() && tgt.countCards("he") > 0) {
            if (tgt === player) await player.chooseToDiscard("he", 1, true);
            else await player.discardPlayerCard(tgt, "he", true);
          }
        }
      }
    },
    group: ["xymy_qq_track_lose", "xymy_qq_track_gain", "xymy_qq_track_dmg", "xymy_qq_track_rec", "xymy_qq_reset"],
  },
  xymy_qq_track_lose: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter", global: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.cards && evtl.cards.length > 0);
    },
    async content(event, trigger, player) { player.storage._xymyQqLost = true; },
  },
  xymy_qq_track_gain: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "gainAfter" },
    forced: true,
    silent: true,
    filter(event, player) { return lib.xymyGetGainedCards(event, player).length > 0; },
    async content(event, trigger, player) { player.storage._xymyQqGained = true; },
  },
  xymy_qq_track_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageSource" },
    forced: true,
    silent: true,
    filter(event) { return event.num > 0; },
    async content(event, trigger, player) { player.storage._xymyQqDealtDmg = true; },
  },
  xymy_qq_track_rec: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "recoverAfter" },
    forced: true,
    silent: true,
    filter(event) { return event.num > 0; },
    async content(event, trigger, player) { player.storage._xymyQqRecovered = true; },
  },
  xymy_qq_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    priority: -150,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyQqLost = false;
      player.storage._xymyQqGained = false;
      player.storage._xymyQqDealtDmg = false;
      player.storage._xymyQqRecovered = false;
    },
  },

  /* ========================================================================
   * 9. 藿藿（xymy_c142，4/4）：灵符·保命护身 + 凶煞·弹劾鬼物
   * ======================================================================== */
  xymy_lingfubaoming: {
    locked: true,
    trigger: { global: "phaseAfter" },
    filter(event, player) {
      return player.isDamaged();
    },
    async cost(event, trigger, player) {
      const opts = ["①蓄谋牌堆顶一张牌", "②摸一张牌并蓄谋一张手牌", "cancel2"];
      const pick = await player.chooseControl(opts)
        .set("prompt", "灵符·保命护身：你体力值未满，选择一项")
        .set("ai", () => opts[1]).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data?.startsWith("①")) {
        const top = get.cards(1);
        if (top.length) await lib.xymyXumou(player, top);
      } else {
        await player.draw(1);
        if (player.isIn() && player.countCards("h") > 0) {
          const cPick = await player.chooseCard("h", 1, true, "灵符·保命护身：选择一张手牌蓄谋").forResult();
          if (cPick?.cards?.length) await lib.xymyXumou(player, cPick.cards);
        }
      }
      await checkHuohuoXumou(player);
    },
    group: ["xymy_lingfubaoming_die_check"],
  },
  xymy_lingfubaoming_die_check: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "dieAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      await checkHuohuoXumou(player);
    },
  },

  xymy_xiongshatanhe: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      if (player.storage._xymyHuohuoTanheUsed) return false;
      return Boolean(event.player && event.player !== player && event.player.isIn() && lib.xymyIsInstantCard(event.card));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`凶煞·弹劾鬼物（成为目标）：是否蓄谋牌堆顶1张牌并与${get.translation(trigger.player)}拼点（没输则伤害-1）？`)
        .set("ai", () => lib.xymyIsDamageClassCard(trigger.card)).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runHuohuoTanhe(player, trigger.player, trigger.getParent(), true);
    },
    group: ["xymy_xiongshatanhe_targeting", "xymy_xiongshatanhe_dmg", "xymy_xiongshatanhe_reset"],
  },
  xymy_xiongshatanhe_targeting: {
    trigger: { player: "useCardToPlayered" },
    filter(event, player) {
      if (player.storage._xymyHuohuoTanheUsed) return false;
      return Boolean(event.target && event.target !== player && event.target.isIn() && lib.xymyIsInstantCard(event.card));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`凶煞·弹劾鬼物（指定目标）：是否蓄谋牌堆顶1张牌并与${get.translation(trigger.target)}拼点（没输则不可响应）？`)
        .set("ai", () => lib.xymyIsDamageClassCard(trigger.card)).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runHuohuoTanhe(player, trigger.target, trigger.getParent(), false);
    },
  },
  xymy_xiongshatanhe_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event, player) {
      return player === game.players[0] && Boolean(event.getParent("useCard", true)?._xymyHuohuoDmgMinus);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u && u._xymyHuohuoDmgMinus) {
        trigger.num -= u._xymyHuohuoDmgMinus;
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },
  xymy_xiongshatanhe_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyHuohuoTanheUsed = false;
    },
  },
};

export const hsrXianzhouTranslate = {
  // 貊泽
  xymy_moze_feng: "锋",
  xymy_shentianbeifei: "伸天卑飞，折翅为芒",
  xymy_moze_put_feng: "伸天卑飞，折翅为芒",
  xymy_shentianbeifei_info: "锁定技，你每回合首次受到明置牌或黑色牌的伤害-1；一名角色的回合开始时，你可将任意张手牌置于其武将牌旁称为“锋”（每名至多五张，你计算与其的距离减少等量值），其回合结束后可弃置任意张“锋”并明置等量牌。",
  xymy_fengruyoumiao: "锋入幽渺，影出凌厉",
  xymy_fengruyoumiao_info: "一张黑色牌结算后，你可弃置一张手牌或场上一张“锋”以视为使用一张【杀】；若目标为当前回合角色，则改为刺【杀】且你下次发动技能时摸两张牌（可叠加）。",

  // 飞霄
  xymy_yueguantianlang: "钺贯天狼",
  xymy_yueguantianlang_info: "回合技，有黑色即时牌结算后，你可对相同目标使用一张不受距离和次数限制的手牌；若两牌类型相同，本回合此技能不再受颜色限制且可用次数+1。",
  xymy_zhuodengxiaohan: "擢登霄汉",
  xymy_feixiao_leisha_use: "擢登霄汉·雷杀",
  xymy_feixiao_leisha: "雷杀",
  xymy_zhuodengxiaohan_info: "有连续相同花色的牌被使用的回合结束后，你可摸X张牌（X为最长连续同花色牌数）；若其中有你使用的，则改为你失去1点体力后摸2X张牌并明置其中任意张，因此明置的牌可视为任意目标数的雷【杀】使用。",

  // 素裳
  xymy_yunqijianjing: "云骑剑经·叩阵",
  xymy_yunqi_trick_lost: "云骑剑经·叩阵",
  xymy_yunqijianjing_info: "锁定技，你的体力值未满时取消锦囊牌对你的目标；你的锦囊牌不计入手牌上限，被获得或弃置时你摸两张牌并获得一点护甲。",
  xymy_taixuxingyun: "太虚形蕴·烛夜",
  xymy_taixuxingyun_dmg: "太虚形蕴·烛夜",
  xymy_taixuxingyun_trick_follow: "太虚形蕴·烛夜",
  xymy_taixuxingyun_info: "每回合限两次，你可将任意张手牌视为不受距离限制的【杀】使用，若因此造成伤害，可弃置目标任意张装备牌；有角色使用锦囊牌后，你可交给其一张锦囊牌并视为对其使用一张无距离限制的【杀】。",

  // 驭空
  xymy_jiancheqizha: "箭彻七札",
  xymy_yukong_first_dmg_plus: "箭彻七札·首伤+1",
  xymy_yukong_hurt_react: "箭彻七札",
  xymy_jiancheqizha_info: "一名角色的出牌阶段开始时，其可重铸任意张牌令本回合首次造成的伤害+1，若如此做你于这个回合内受到伤害后可选择一项：①恢复1点体力；②对一名角色发动一次『英魂』。",
  xymy_tianquemingxuan: "天阙鸣弦",
  xymy_tianquemingxuan_info: "昂扬技，一个回合结束后，你可令一名角色执行任意一个额外的主要阶段，若其未获得牌，你可同样执行之。激昂：有三张牌同时被弃置。",

  // 寒鸦
  xymy_lushi: "录事",
  xymy_lushi_skill_target: "录事",
  xymy_lushi_phase_end: "录事",
  xymy_hanya_lushi: "录事",
  xymy_lushi_info: "你在回合外成为即时牌或技能的目标时，可摸一张牌；当前回合结束时，你须弃置因此技能获得牌，但可先使用或分发之中任意张。",
  xymy_fae: "罚恶",
  xymy_fae_info: "锁定技，你对体力值满的角色使用牌无次数限制，对体力值未满的角色使用牌无距离限制，对你上个回合结束到这个回合结束开始前中造成过伤害的角色不可响应你的伤害类牌。",

  // 桂乃芬
  xymy_gulaijunzi: "古来君子养艺人",
  xymy_gulaijunzi_damaged: "古来君子养艺人",
  xymy_gulaijunzi_state_change: "古来君子养艺人",
  xymy_gulaijunzi_info: "锁定技，你造成或受到伤害后，令伤害来源摸一张牌并横置或重置；每有一名角色武将牌状态改变时，你摸一张牌。",
  xymy_geininlaiduan: "给您来段看家戏",
  xymy_geininlaiduan_info: "每个回合结束时（X为你已损体力值），若你：未横置，可横置至多X名角色后恢复X-1点体力；已横置，可令所有横置角色各展示一张手牌并进行一次公共判定，展示牌与判定牌同花色的角色各受到一点火焰伤害。",

  // 停云
  xymy_heqishengcai: "和气生财，泽盈四方",
  xymy_tingyun_draw_reveal: "和气生财",
  xymy_tingyun_draw_reveal_end: "和气生财",
  xymy_heqishengcai_info: "其他角色的回合开始时，你可获得其区域内一张牌，令其于出牌阶段开始时或当前回合结束后，摸X张牌并明置。（X为获得牌名字数）",
  xymy_minghuojibian: "鸣火机变，度时察势",
  xymy_minghuojibian_info: "回合技，其他角色不在摸牌阶段一次获得至少两张牌时，你可令其选择一项：①失去一点体力；②你获得其一张牌；③一个技能直至当前回合结束前失效。",

  // 青雀
  xymy_sanyonghuaxiao: "散勇化晓摸幺鱼",
  xymy_sanyonghuaxiao_damaged: "散勇化晓摸幺鱼",
  xymy_qq_handminus: "摸幺鱼",
  xymy_sanyonghuaxiao_info: "出牌阶段或你受到伤害后，可以令自己本回合手牌上限-1（最低减至0），然后摸一张牌。",
  xymy_diyuanxianglin: "帝垣翔鳞和绝张",
  xymy_diyuanxianglin_info: "每个回合结束时，你依次执行符合条件的项（支持前后连锁）：失去过牌，摸一张牌；获得过牌，可视为使用一张无距离次数限制的【杀】；造成过伤害，恢复一点体力；恢复过体力，弃置一名角色一张牌。",

  // 藿藿
  xymy_lingfubaoming: "灵符·保命护身",
  xymy_lingfubaoming_info: "锁定技，你蓄谋牌数不小于存活人数时获得之；你体力值未满的回合结束后，可蓄谋牌堆顶一张牌或摸一张牌并蓄谋一张手牌。",
  xymy_xiongshatanhe: "凶煞·弹劾鬼物",
  xymy_xiongshatanhe_targeting: "凶煞·弹劾鬼物",
  xymy_xiongshatanhe_info: "回合技，你成为/指定即时牌的目标时，可蓄谋牌堆顶一张牌，然后其可与你拼点，若你没输（含对方不拼点），则该牌伤害-1/不可响应。",
};

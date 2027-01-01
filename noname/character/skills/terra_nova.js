import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉 · 新星科创（5名武将完整技能实现）
 * - 布丁（xymy_c010）：电磁波、扩散电流
 * - 松果（xymy_c011）：便携蓄电池、电能过载
 * - 卡夫卡（xymy_c012）：注意力误导、怪异魔方
 * - 豆苗（xymy_c013）：钳钳自助餐、“大家一起上”
 * - 罗宾（xymy_c014）：陷阱对焦、未开封的匕首
 */

function isInstantCard(card) {
  if (!card) return false;
  const t = get.type(card);
  return t === "basic" || t === "trick";
}

function isRespondableInstantCard(card) {
  if (!isInstantCard(card)) return false;
  const name = get.name(card);
  if (name === "tao" || name === "jiu" || name === "shan" || name === "xymy_shanshan" || name === "xymy_jinchan") return false;
  return true;
}

export const terraNovaSkills = {
  /* ========================================================================
   * 1. 布丁（xymy_c010）：电磁波 + 扩散电流
   * ======================================================================== */
  xymy_diancibo: {
    locked: true,
    group: ["xymy_diancibo_immune", "xymy_diancibo_normal"],
  },
  xymy_diancibo_immune: {
    locked: true,
    trigger: { player: "damageBefore" },
    forced: true,
    filter(event, player) {
      return !player.isLinked() && Boolean(event.nature);
    },
    async content(event, trigger, player) {
      trigger.cancel();
      game.log(player, "未横置，触发【电磁波】免疫了属性伤害！");
    },
  },
  xymy_diancibo_normal: {
    locked: true,
    trigger: { player: "damageEnd" },
    forced: true,
    filter(event) {
      return !event.nature && event.num > 0;
    },
    async content(event, trigger, player) {
      const x = trigger.num;
      const unlinked = game.filterPlayer((p) => !p.isLinked());
      if (unlinked.length > 0) {
        const maxSel = Math.min(x + 1, unlinked.length);
        const res = await player.chooseTarget(
          `电磁波：须横置至多 ${maxSel} 名未横置的角色`,
          [1, maxSel],
          true,
          (c, p, t) => !t.isLinked()
        ).set("ai", (t) => {
          if (t === player) return 8;
          return get.attitude(player, t) < 0 ? 6 : 1;
        }).forResult();
        if (res && res.targets && res.targets.length) {
          for (const t of res.targets) {
            if (!t.isLinked()) await t.link(true);
          }
        }
      }
      if (!player.isLinked()) {
        if (player.countCards("he") > 0) {
          await player.chooseToDiscard("he", true, "电磁波：你未横置，须弃置一张牌");
        }
      } else {
        const ok = await player.chooseBool(`电磁波：你已横置，是否摸 ${x} 张牌？`).set("ai", () => true).forResult();
        if (ok && ok.bool) await player.draw(x);
      }
    },
  },

  xymy_kuosandianliu: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      const blacks = player.getCards("h", (c) => get.color(c) === "black");
      if (!blacks.length) return false;
      const elemDmgs = game.getGlobalHistory("everything", (e) => e.name === "damage" && Boolean(e.nature) && e.num > 0);
      return elemDmgs.length > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard(
        "h",
        [1, Infinity],
        (c) => get.color(c) === "black",
        "扩散电流：是否明置至少一张黑色手牌？"
      ).set("ai", (c) => (c.hasGaintag && c.hasGaintag("xymy_mingzhi") ? 2 : 7)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards?.length), cards: res?.cards || [] };
    },
    async content(event, trigger, player) {
      lib.xymyRevealHand(player, event.cards);
      await player.showCards(event.cards, `${get.translation(player)} 明置黑色手牌（扩散电流）`);

      const involvedSet = new Set();
      for (const e of game.getGlobalHistory("everything", (ev) => ev.name === "damage" && Boolean(ev.nature) && ev.num > 0)) {
        if (e.source && e.source.isIn()) involvedSet.add(e.source);
        if (e.player && e.player.isIn()) involvedSet.add(e.player);
      }
      const list = Array.from(involvedSet).sortBySeat(_status.currentPhase || player);
      for (const cur of list) {
        if (!cur.isIn()) continue;
        const pick = await cur.chooseControl(
          "令布丁黑色明置牌均视为无次数雷【杀】并摸2",
          "自己与随机一名上下家各受1点雷电伤害"
        ).set("prompt", `扩散电流：为${get.translation(player)}选择一项`).set("ai", () => {
          if (get.attitude(cur, player) > 0) return "令布丁黑色明置牌均视为无次数雷【杀】并摸2";
          return cur.hp <= 1 ? "令布丁黑色明置牌均视为无次数雷【杀】并摸2" : "自己与随机一名上下家各受1点雷电伤害";
        }).forResult();
        if (pick.control.startsWith("令布丁")) {
          player.addSkill("xymy_kuosan_thunder_sha");
          await player.draw(2);
        } else {
          const neighbors = [cur.getPrevious(), cur.getNext()].filter((p, i, a) => p && p.isIn() && p !== cur && a.indexOf(p) === i);
          const victims = [cur];
          if (neighbors.length) victims.push(neighbors.randomGet());
          for (const v of victims) {
            if (v.isIn()) await v.damage(1, "thunder", player);
          }
        }
      }
    },
  },
  xymy_kuosan_thunder_sha: {
    mark: true,
    marktext: "电",
    intro: { content: "你的黑色明置手牌均视为不受次数限制的雷【杀】。" },
    enable: ["chooseToUse", "chooseToRespond"],
    position: "h",
    filterCard(card) {
      return get.color(card) === "black" && Boolean(card.hasGaintag && card.hasGaintag("xymy_mingzhi"));
    },
    viewAs: { name: "sha", nature: "thunder", storage: { fromKuosan: true } },
    viewAsFilter(player) {
      return player.countCards("h", (c) => get.color(c) === "black" && c.hasGaintag && c.hasGaintag("xymy_mingzhi")) > 0;
    },
    mod: {
      cardUsable(card) {
        if (card?.storage?.fromKuosan) return Infinity;
      },
    },
    prompt: "扩散电流：将一张黑色明置手牌视为不受次数限制的雷【杀】使用或打出",
    check(card) { return 7 - get.value(card); },
    ai: {
      respondSha: true,
      skillTagFilter(player) {
        return player.countCards("h", (c) => get.color(c) === "black" && c.hasGaintag && c.hasGaintag("xymy_mingzhi")) > 0;
      },
    },
  },

  /* ========================================================================
   * 2. 松果（xymy_c011）：便携蓄电池 + 电能过载
   * ======================================================================== */
  xymy_xudianchi: {
    trigger: { global: "roundStart" },
    filter(event, player) {
      const used = player.storage.xymy_xudianchi_used || 0;
      return player.countCards("he") >= used;
    },
    async cost(event, trigger, player) {
      const x = player.storage.xymy_xudianchi_used || 0;
      if (x === 0) {
        const ok = await player.chooseBool("便携蓄电池：是否摸四张牌，本轮攻击范围视为2且对横置角色伤害变为2？").set("ai", () => true).forResult();
        event.result = { bool: Boolean(ok && ok.bool), cards: [] };
      } else {
        const res = await player.chooseToDiscard(
          "he",
          x,
          `便携蓄电池：是否弃置 ${x} 张牌并摸四张牌，本轮攻击范围视为2且对横置角色伤害变为2？`
        ).set("ai", (c) => (x <= 3 ? 7 - get.value(c, player) : 0)).forResult();
        event.result = { bool: Boolean(res && res.bool), cards: res?.cards || [] };
      }
    },
    async content(event, trigger, player) {
      player.storage.xymy_xudianchi_used = (player.storage.xymy_xudianchi_used || 0) + 1;
      await player.draw(4);
      player.addTempSkill("xymy_xudianchi_buff", "roundStart");
    },
  },
  xymy_xudianchi_buff: {
    mark: true,
    marktext: "电",
    intro: { content: "本轮内你的攻击范围始终视为2，且你对横置角色造成的伤害变为2。" },
    mod: {
      attackRangeBase() { return 2; },
      attackRange() { return 2; },
    },
    trigger: { source: "damageBegin3" },
    forced: true,
    filter(event) {
      return event.player && event.player.isLinked();
    },
    async content(event, trigger) {
      trigger.num = 2;
    },
  },

  xymy_diannengguozai: {
    group: ["xymy_diannengguozai_use", "xymy_diannengguozai_end"],
  },
  xymy_diannengguozai_use: {
    enable: "phaseUse",
    prompt: "电能过载：对自己造成1点雷电伤害，然后横置至多三名未横置角色并弃置其中任意名角色各一张牌",
    async content(event, trigger, player) {
      await player.damage(1, "thunder", player);
      if (!player.isIn()) return;
      const unlinked = game.filterPlayer((p) => !p.isLinked());
      if (!unlinked.length) return;
      const maxN = Math.min(3, unlinked.length);
      const res = await player.chooseTarget(
        `电能过载：选择至多 ${maxN} 名未横置的角色横置`,
        [1, maxN],
        (c, p, t) => !t.isLinked()
      ).set("ai", (t) => (get.attitude(player, t) < 0 ? 7 : 0)).forResult();
      if (!res || !res.bool || !res.targets || !res.targets.length) return;
      const linkedNow = [];
      for (const t of res.targets) {
        if (t.isIn() && !t.isLinked()) {
          await t.link(true);
          linkedNow.push(t);
        }
      }
      const canDisc = linkedNow.filter((t) => t.isIn() && t.countCards("he") > 0);
      if (!canDisc.length) return;
      const pickDisc = await player.chooseTarget(
        "电能过载：选择其中任意名角色，弃置其各一张牌（手牌或装备）",
        [1, canDisc.length],
        (c, p, t) => canDisc.includes(t)
      ).set("ai", (t) => (get.attitude(player, t) < 0 ? 7 : 0)).forResult();
      if (pickDisc && pickDisc.bool && pickDisc.targets) {
        for (const t of pickDisc.targets) {
          if (t.isIn() && t.countCards("he") > 0) {
            await player.discardPlayerCard(t, "he", true);
          }
        }
      }
    },
    ai: {
      order: 4,
      result: {
        player(player) {
          return player.hp + player.hujia > 2 && game.countPlayer((p) => !p.isLinked() && get.attitude(player, p) < 0) >= 2 ? 1.5 : 0;
        },
      },
    },
  },
  xymy_diannengguozai_end: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      return event.player !== player;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("电能过载：是否对自己造成1点雷电伤害，横置至多三名未横置角色并弃置其中任意名各一张牌？").set("ai", () => {
        return player.hp + player.hujia > 2 && game.countPlayer((p) => !p.isLinked() && get.attitude(player, p) < 0) >= 2;
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await player.damage(1, "thunder", player);
      if (!player.isIn()) return;
      const unlinked = game.filterPlayer((p) => !p.isLinked());
      if (!unlinked.length) return;
      const maxN = Math.min(3, unlinked.length);
      const res = await player.chooseTarget(
        `电能过载：选择至多 ${maxN} 名未横置的角色横置`,
        [1, maxN],
        (c, p, t) => !t.isLinked()
      ).set("ai", (t) => (get.attitude(player, t) < 0 ? 7 : 0)).forResult();
      if (!res || !res.bool || !res.targets || !res.targets.length) return;
      const linkedNow = [];
      for (const t of res.targets) {
        if (t.isIn() && !t.isLinked()) {
          await t.link(true);
          linkedNow.push(t);
        }
      }
      const canDisc = linkedNow.filter((t) => t.isIn() && t.countCards("he") > 0);
      if (!canDisc.length) return;
      const pickDisc = await player.chooseTarget(
        "电能过载：选择其中任意名角色，弃置其各一张牌（手牌或装备）",
        [1, canDisc.length],
        (c, p, t) => canDisc.includes(t)
      ).set("ai", (t) => (get.attitude(player, t) < 0 ? 7 : 0)).forResult();
      if (pickDisc && pickDisc.bool && pickDisc.targets) {
        for (const t of pickDisc.targets) {
          if (t.isIn() && t.countCards("he") > 0) {
            await player.discardPlayerCard(t, "he", true);
          }
        }
      }
    },
  },

  /* ========================================================================
   * 3. 卡夫卡（xymy_c012）：注意力误导 + 怪异魔方
   * ======================================================================== */
  xymy_zhuyili: {
    trigger: { player: "useCardToPlayered" },
    filter(event, player) {
      if (!event.card || event.card.storage?.fromZhuyili) return false;
      if (!isRespondableInstantCard(event.card)) return false;
      const t = event.target;
      if (!t || !t.isIn()) return false;
      const vcard = { name: event.card.name, nature: event.card.nature, isCard: false };
      return game.hasPlayer((cur) => cur !== t && cur !== player && cur.canUse(vcard, t));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(
        `注意力误导：是否令${get.translation(trigger.target)}对所有能以其为合法目标的其他角色依次响应？`
      ).set("ai", () => get.attitude(player, trigger.target) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const t = trigger.target;
      const cardName = trigger.card.name;
      const cardNature = trigger.card.nature;
      const vcard = { name: cardName, nature: cardNature, isCard: false, storage: { fromZhuyili: true } };
      const others = game.filterPlayer((cur) => cur !== t && cur !== player && cur.canUse(vcard, t)).sortBySeat(t);
      if (!others.length) return;

      const respondedList = [];
      const failedList = [];
      const isSha = cardName === "sha";

      for (const cur of others) {
        if (!t.isIn() || !cur.isIn()) continue;
        let didRespond = false;
        if (isSha) {
          const r = await t.chooseToRespond(
            `注意力误导：请打出一张【闪】响应${get.translation(cur)}（成功则结算后视为对其用【杀】，否则其可对你用不可响应的【杀】）`,
            { name: "shan" }
          ).set("ai", (c) => (get.attitude(t, cur) < 0 ? 7 - get.value(c, t) : 0)).forResult();
          didRespond = Boolean(r && r.bool);
        } else {
          // 锦囊牌按【无懈可击】响应
          if (t.hasWuxie()) {
            const r = await t.chooseToUse({
              type: "wuxie",
              prompt: `注意力误导：是否使用【无懈可击】响应${get.translation(cur)}的【${get.translation(trigger.card)}】？`,
              filterCard(c, pl) {
                return get.name(c) === "wuxie" && lib.filter.cardEnabled(c, pl, "forceEnable");
              },
              ai1(c) { return get.attitude(t, cur) < 0 ? 7 - get.value(c, t) : 0; },
            }).forResult();
            didRespond = Boolean(r && r.bool);
          }
        }
        (didRespond ? respondedList : failedList).push(cur);
      }

      // 将结算后的连锁用牌挂载到原牌 useCardAfter
      const parent = trigger.getParent("useCard");
      if (parent) {
        parent._xymyZhuyiliQueue = parent._xymyZhuyiliQueue || [];
        parent._xymyZhuyiliQueue.push({ target: t, cardName, cardNature, respondedList, failedList });
      }
    },
  },
  _xymy_zhuyili_after: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event._xymyZhuyiliQueue) && event._xymyZhuyiliQueue.length > 0;
    },
    async content(event, trigger) {
      const queue = trigger._xymyZhuyiliQueue.splice(0);
      for (const item of queue) {
        const { target: t, cardName, cardNature, respondedList, failedList } = item;
        for (const cur of respondedList) {
          if (!t.isIn() || !cur.isIn()) continue;
          const vc = { name: cardName, nature: cardNature, isCard: false, storage: { fromZhuyili: true } };
          if (t.canUse(vc, cur, false)) {
            await t.useCard(vc, cur, false);
          }
        }
        for (const cur of failedList) {
          if (!t.isIn() || !cur.isIn()) continue;
          const vc = { name: cardName, nature: cardNature, isCard: false, storage: { fromZhuyili: true } };
          if (!cur.canUse(vc, t, false)) continue;
          const ok = await cur.chooseBool(
            `注意力误导：是否视为对${get.translation(t)}使用一张不可响应的【${get.translation(vc)}】？`
          ).set("ai", () => get.attitude(cur, t) < 0).forResult();
          if (ok && ok.bool) {
            const next = cur.useCard(vc, t, false);
            next.set("directHit", [t]);
            await next;
          }
        }
      }
    },
  },

  xymy_guaiyimofang: {
    locked: true,
    trigger: { global: ["useCardAfter", "respondAfter"] },
    forced: true,
    filter(event, player) {
      if (!player.isDamaged()) return false;
      const actor = event.player;
      if (!actor || !actor.isIn() || actor === player) return false;
      const total = actor.getHistory("useCard").length + actor.getHistory("respond").length;
      return total === 3 || total === 9 || total === 27;
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      // 分配1点体力：其体力值向下调整1，你体力值向上调整1（不视为回血/失血/受伤）
      if (actor.hp > 0) {
        actor.hp = Math.max(0, actor.hp - 1);
        actor.update();
      }
      if (player.hp < player.maxHp) {
        player.hp = Math.min(player.maxHp, player.hp + 1);
        player.update();
      }
      game.log(actor, "触发【怪异魔方】，向", player, "分配了1点体力！");
      if (actor.hp <= 0 && actor.isIn()) {
        await actor.dying();
      }
    },
  },

  /* ========================================================================
   * 4. 豆苗（xymy_c013）：钳钳自助餐 + “大家一起上”
   * ======================================================================== */
  xymy_qianqian: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      return player.countCards("h") > 0;
    },
    filterCard: true,
    selectCard: [1, Infinity],
    position: "h",
    discard: false,
    lose: false,
    delay: false,
    prompt: "钳钳自助餐：展示并重铸任意张手牌，获得其中黑色牌数点护甲，本回合结束后观看牌堆一侧2X张牌并任意使用",
    async content(event, trigger, player) {
      const cards = event.cards || [];
      if (!cards.length) return;
      await player.showCards(cards, `${get.translation(player)} 展示并重铸手牌（钳钳自助餐）`);
      const x = cards.filter((c) => get.color(c) === "black").length;
      await player.recast(cards);
      if (x > 0) {
        await player.changeHujia(x);
        player.storage.xymy_qianqian_x = (player.storage.xymy_qianqian_x || 0) + x;
        player.addTempSkill("xymy_qianqian_end", { global: "phaseAfter" });
      }
    },
    ai: {
      order: 7.5,
      result: { player: 2 },
    },
  },
  xymy_qianqian_end: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      return (player.storage.xymy_qianqian_x || 0) > 0;
    },
    async cost(event, trigger, player) {
      const x = player.storage.xymy_qianqian_x || 0;
      const ok = await player.chooseBool(`钳钳自助餐：是否观看牌堆一侧 ${2 * x} 张牌并使用其中任意张？`).set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const x = player.storage.xymy_qianqian_x || 0;
      delete player.storage.xymy_qianqian_x;
      if (x <= 0) return;
      const sidePick = await player.chooseControl("牌堆顶", "牌堆底").set("prompt", `钳钳自助餐：选择观看牌堆哪一侧的 ${2 * x} 张牌`).set("ai", () => "牌堆顶").forResult();
      const fromBottom = sidePick.control === "牌堆底";
      const pool = fromBottom ? get.bottomCards(2 * x) : get.cards(2 * x);
      await game.cardsGotoOrdering(pool);
      const remaining = pool.slice();

      while (remaining.length > 0 && player.isIn()) {
        const usable = remaining.filter((c) => player.hasUseTarget(c));
        if (!usable.length) break;
        const pick = await player.chooseCardButton(
          remaining,
          `钳钳自助餐：选择一张牌使用（取消则将剩余牌按原顺序放回${sidePick.control}）`
        ).set("filterButton", (b) => player.hasUseTarget(b.link)).set("ai", (b) => get.value(b.link, player)).forResult();
        if (!pick || !pick.bool || !pick.links || !pick.links.length) break;
        const chosen = pick.links[0];
        const useRes = await player.chooseUseTarget(chosen, false).forResult();
        if (useRes && useRes.bool) {
          const idx = remaining.indexOf(chosen);
          if (idx >= 0) remaining.splice(idx, 1);
        } else {
          break;
        }
      }

      // 未使用牌按原顺序放回原侧
      if (remaining.length) {
        if (fromBottom) {
          for (const c of remaining) ui.cardPile.appendChild(c);
        } else {
          for (let i = remaining.length - 1; i >= 0; i--) {
            ui.cardPile.insertBefore(remaining[i], ui.cardPile.firstChild);
          }
        }
      }
    },
  },

  xymy_dajiayiqishang: {
    locked: true,
    mod: {
      globalTo(from, to, dist) {
        return dist + 1;
      },
    },
    group: ["xymy_dajiayiqishang_draw", "xymy_dajiayiqishang_dmg"],
  },
  xymy_dajiayiqishang_draw: {
    locked: true,
    trigger: { player: "phaseDrawBegin2" },
    forced: true,
    filter(event) { return !event.numFixed; },
    async content(event, trigger, player) {
      trigger.num = Math.floor((player.hp + (player.hujia || 0)) / 2);
      trigger.numFixed = true;
    },
  },
  xymy_dajiayiqishang_dmg: {
    locked: true,
    trigger: { player: "damageBegin3" },
    forced: true,
    filter(event, player) {
      return Math.floor((player.hujia || 0) / 2) > 0 && event.num > 0;
    },
    async content(event, trigger, player) {
      const need = Math.floor((player.hujia || 0) / 2);
      const src = trigger.source;
      let paid = false;
      if (src && src.isIn() && src.countCards("he") >= need) {
        const res = await src.chooseToDiscard(
          "he",
          need,
          `“大家一起上”：是否熔铸 ${need} 张牌（弃${need}摸1），否则此次伤害减半（向下取整）？`
        ).set("ai", (c) => (trigger.num >= 2 && need <= 2 ? 6 - get.value(c, src) : 0)).forResult();
        if (res && res.bool) {
          await src.draw(1);
          paid = true;
        }
      }
      if (!paid) {
        trigger.num = Math.floor(trigger.num / 2);
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },

  /* ========================================================================
   * 5. 罗宾（xymy_c014）：陷阱对焦 + 未开封的匕首
   * ======================================================================== */
  xymy_xianjingduijiao: {
    enable: "phaseUse",
    filterTarget(card, player, target) {
      return !(target.storage.xymy_xumou && target.storage.xymy_xumou.length > 0);
    },
    prompt: "陷阱对焦：选择一名没有蓄谋牌的角色，其摸1~3张牌后蓄谋或明置共两倍张手牌",
    async content(event, trigger, player) {
      const t = event.target;
      const pickN = await t.chooseControl("摸1张牌", "摸2张牌", "摸3张牌").set("prompt", "陷阱对焦：选择摸牌数（之后须蓄谋或明置两倍数量的手牌）").set("ai", () => {
        return t.countCards("h") >= 2 ? "摸2张牌" : "摸1张牌";
      }).forResult();
      const n = parseInt(pickN.control.replace(/\D/g, ""), 10) || 1;
      await t.draw(n);

      const need = n * 2;
      let done = 0;
      // 第一步：先选蓄谋牌（0 ~ min(need, 手牌数)）
      const hs = t.getCards("h");
      if (hs.length > 0) {
        const xmPick = await t.chooseCard(
          "h",
          [1, Math.min(need, hs.length)],
          `陷阱对焦：可先选择任意张手牌【蓄谋】（共需蓄谋+明置 ${need} 张，不选则全部改为明置）`
        ).set("ai", (c) => (get.value(c, t) < 5 ? 6 : 0)).forResult();
        if (xmPick && xmPick.bool && xmPick.cards && xmPick.cards.length) {
          await lib.xymyXumou(t, xmPick.cards);
          done += xmPick.cards.length;
        }
      }
      // 第二步：剩余数量明置手牌（尽量补足 need）
      const rem = need - done;
      if (rem > 0) {
        const unrevealed = t.getCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
        const canReveal = Math.min(rem, unrevealed.length);
        if (canReveal > 0) {
          const rvPick = await t.chooseCard(
            "h",
            canReveal,
            true,
            (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")),
            `陷阱对焦：请选择 ${canReveal} 张手牌明置`
          ).forResult();
          if (rvPick && rvPick.cards && rvPick.cards.length) {
            lib.xymyRevealHand(t, rvPick.cards);
            await t.showCards(rvPick.cards, `${get.translation(t)} 明置手牌（陷阱对焦）`);
            done += rvPick.cards.length;
          }
        }
      }

      if (done < need) {
        t.storage.xymy_trap_vuln = (t.storage.xymy_trap_vuln || 0) + 1;
        t.addSkill("xymy_trap_vuln_eff");
        t.markSkill("xymy_trap_vuln_eff");
        game.log(t, "蓄谋/明置牌数不足，下次受到伤害+1！");
      }
    },
    ai: {
      order: 7,
      result: {
        target(player, target) {
          return get.attitude(player, target) < 0 ? -1.5 : 1;
        },
      },
    },
  },
  xymy_trap_vuln_eff: {
    mark: true,
    marktext: "焦",
    intro: { content: (st, p) => `下次受到的伤害 +${p.storage.xymy_trap_vuln || 1}。` },
    trigger: { player: "damageBegin3" },
    forced: true,
    async content(event, trigger, player) {
      const add = player.storage.xymy_trap_vuln || 1;
      trigger.num += add;
      player.storage.xymy_trap_vuln = 0;
      player.removeSkill("xymy_trap_vuln_eff");
    },
  },

  // 未开封的匕首：每回合重置记录 + 在 useCardBefore 记录哪些牌对罗宾原本不可见及来源区域
  _xymy_bishou_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseBegin" },
    priority: 150,
    forced: true,
    silent: true,
    async content() {
      for (const p of game.filterPlayer()) {
        p.storage.xymy_bishou_used = {};
      }
    },
  },
  _xymy_bishou_snapshot: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "useCardBefore" },
    priority: 150,
    forced: true,
    silent: true,
    async content(event, trigger) {
      const robins = game.filterPlayer((p) => p.hasSkill("xymy_weikaifeng"));
      if (!robins.length) return;
      const cards = trigger.cards || [];
      if (!cards.length) return;
      trigger._xymyRobinInvisible = trigger._xymyRobinInvisible || {};
      for (const robin of robins) {
        for (const c of cards) {
          const fromXumou = Boolean(c._xymyFromXumou);
          const pos = fromXumou ? "j" : get.position(c);
          const owner = fromXumou ? (c._xymyXumouOwner || trigger.player) : (get.owner(c) || trigger.player);
          // 蓄谋牌对所有人（含罗宾）均不可见；其他牌则检查是否原本对罗宾不可见（非罗宾手牌、非明置、非装备区）
          const invisibleToRobin = fromXumou || (pos !== "e" && owner !== robin && c.isKnownBy && !c.isKnownBy(robin));
          if (invisibleToRobin && owner) {
            trigger._xymyRobinInvisible[robin.playerid] = { owner, zone: pos || "h" };
            break;
          }
        }
      }
    },
  },
  xymy_weikaifeng: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      const rec = event._xymyRobinInvisible && event._xymyRobinInvisible[player.playerid];
      if (!rec) return false;
      const key = `${rec.owner.playerid}_${rec.zone}`;
      const used = player.storage.xymy_bishou_used || {};
      if (used[key]) return false;
      const pool = [event.player, ...(event.targets || [])].filter((v, i, a) => v && v.isIn() && a.indexOf(v) === i);
      return pool.length > 0;
    },
    async cost(event, trigger, player) {
      const pool = [trigger.player, ...(trigger.targets || [])].filter((v, i, a) => v && v.isIn() && a.indexOf(v) === i);
      const res = await player.chooseTarget(
        "未开封的匕首：选择使用者和目标中的任意名角色，令其依次各使用一张手牌（否则交给你1牌并受1伤）",
        [1, pool.length],
        (c, p, t) => pool.includes(t)
      ).set("ai", (t) => (get.attitude(player, t) < 0 ? 7 : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool), targets: res?.targets || [] };
    },
    async content(event, trigger, player) {
      const rec = trigger._xymyRobinInvisible && trigger._xymyRobinInvisible[player.playerid];
      if (rec) {
        player.storage.xymy_bishou_used = player.storage.xymy_bishou_used || {};
        player.storage.xymy_bishou_used[`${rec.owner.playerid}_${rec.zone}`] = true;
      }
      const chosen = event.targets.slice().sortBySeat(_status.currentPhase || player);
      for (const cur of chosen) {
        if (!cur.isIn()) continue;
        let used = false;
        if (cur.countCards("h") > 0) {
          const u = await cur.chooseToUse({
            prompt: `未开封的匕首：请使用一张手牌，否则须交给${get.translation(player)}一张牌并受到1点伤害`,
            filterCard(c, p, e) {
              return get.position(c) === "h" && lib.filter.filterCard(c, p, e);
            },
          }).forResult();
          used = Boolean(u && u.bool);
        }
        if (!used && cur.isIn()) {
          if (cur.countCards("he") > 0 && cur !== player) {
            const g = await cur.chooseCard("he", true, `未开封的匕首：请将一张牌交给${get.translation(player)}`).forResult();
            if (g && g.cards && g.cards.length) {
              await player.gain(g.cards, cur, "giveAuto");
            }
          }
          if (cur.isIn()) await cur.damage(1, player);
        }
      }
    },
  },
};

export const terraNovaTranslate = {
  // 布丁
  xymy_diancibo: "电磁波",
  xymy_diancibo_immune: "电磁波",
  xymy_diancibo_normal: "电磁波",
  xymy_diancibo_info: "锁定技，你未横置时免疫属性伤害，受到非属性伤害时须横置至多X+1名未横置的角色，然后若你未横置，你弃置一张牌；若你横置，你可摸X张牌。（X为那次伤害值）",
  xymy_kuosandianliu: "扩散电流",
  xymy_kuosan_thunder_sha: "扩散电流（雷杀）",
  xymy_kuosandianliu_info: "有属性伤害被造成的回合结束时，你可明置至少一张黑色手牌，并令那些造成或受到属性伤害的角色依次选择一项：①你的黑色明置牌均一直视为不受次数限制的雷【杀】，且你摸两张牌；②其上下家中随机一名与其各受到1点雷电伤害。",

  // 松果
  xymy_xudianchi: "便携蓄电池",
  xymy_xudianchi_buff: "便携蓄电池（满电）",
  xymy_xudianchi_info: "每轮开始时，你可弃置X张牌并摸四张牌，然后你于本轮内攻击范围始终视为2，且对横置角色造成的伤害变为2。（X为本技能使用次数，至少为0）",
  xymy_diannengguozai: "电能过载",
  xymy_diannengguozai_use: "电能过载",
  xymy_diannengguozai_end: "电能过载",
  xymy_diannengguozai_info: "出牌阶段或其他角色的回合结束时，你可对自己造成1点雷电伤害，然后横置至多三名未横置角色，并弃置其中任意名角色各一张牌。",

  // 卡夫卡
  xymy_zhuyili: "注意力误导",
  xymy_zhuyili_info: "你指定一名角色为可以响应的即时牌的目标时，其须对所有可以以其为合法单位的其他角色依次响应；若其对其他角色响应，其于结算后视为对那些角色依次使用一张同名牌，否则那些角色可对其不可响应地使用一张同名牌。",
  xymy_guaiyimofang: "怪异魔方",
  xymy_guaiyimofang_info: "锁定技，你体力值未满时，一个回合内使用或打出共计3/9/27张牌的角色对你分配1点体力（其体力向下调整1，你体力向上调整1）。",

  // 豆苗
  xymy_qianqian: "钳钳自助餐",
  xymy_qianqian_end: "钳钳自助餐（观牌）",
  xymy_qianqian_info: "出牌阶段限一次，你可展示并重铸任意张手牌，然后获得X点护甲，这个回合结束后，你可观看牌堆一侧2X张牌并使用其中任意张（未使用的按原顺序放回原侧）。（X为展示牌中黑色牌数）",
  xymy_dajiayiqishang: "“大家一起上”",
  xymy_dajiayiqishang_draw: "“大家一起上”",
  xymy_dajiayiqishang_dmg: "“大家一起上”",
  xymy_dajiayiqishang_info: "锁定技，你的额定摸牌数变为你体力值与护甲值之和的一半，其他角色计算与你的距离+1，对你造成伤害时，须熔铸你护甲值一半的牌，否则该伤害减半。（均向下取整）",

  // 罗宾
  xymy_xianjingduijiao: "陷阱对焦",
  xymy_trap_vuln_eff: "陷阱对焦（易伤）",
  xymy_xianjingduijiao_info: "出牌阶段，你可选择一名没有蓄谋牌的角色，其可摸至少一张、至多三张牌，然后其蓄谋或明置共摸牌数两倍张手牌；若蓄谋或明置牌数不足，则使其下次受到的伤害+1。",
  xymy_weikaifeng: "未开封的匕首",
  xymy_weikaifeng_info: "每回合每个角色的每个区域各限一次，有对你原本不可见的牌被使用结算后，你可令那张牌的使用者和目标中任意名角色依次各使用一张手牌，若选择角色未使用，其须交给你一张牌并受到1点伤害。",
};

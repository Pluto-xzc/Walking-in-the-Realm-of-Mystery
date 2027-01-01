import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉 · 恒明灯塔（棘刺、海沫、深靛）+ 无垠花园（提丰）+ 虹灯闪烁（松桐、嵯峨）
 * 共 6 名武将：xymy_c040 ~ xymy_c045
 */

// 棘刺【缭乱剑术】三态推进（0=①, 1=②, 2=③）
function getLiaoluanState(player) {
  return (player?.storage?.xymy_liaoluan_state || 0) % 3;
}
function advanceLiaoluanState(player) {
  if (!player) return;
  player.storage.xymy_liaoluan_state = (getLiaoluanState(player) + 1) % 3;
  player.markSkill("xymy_liaoluan");
}

// 棘刺“毒”被移去时的处理（每枚：流失1点体力，若为棘刺可改为熔铸一个一级类型的所有牌）
async function triggerThornsDuRemoved(target, count) {
  if (!target || !target.isIn() || count <= 0) return;
  for (let i = 0; i < count; i++) {
    if (!target.isIn()) break;
    const isThorns = target.hasSkill("xymy_liaoluan", null, true, false);
    let melted = false;
    if (isThorns) {
      const typesPresent = [];
      for (const tp of ["basic", "trick", "equip"]) {
        if (target.getCards("he", (c) => lib.xymyGetPrimaryType(c) === tp).length > 0) {
          typesPresent.push(tp);
        }
      }
      if (typesPresent.length > 0) {
        const typeLabel = { basic: "基本牌", trick: "锦囊牌", equip: "装备牌" };
        const opts = [...typesPresent.map((tp) => `熔铸所有${typeLabel[tp]}`), "流失1点体力"];
        const res = await target.chooseControl(opts).set("prompt", "“毒”被移去：可改为熔铸一种类的所有牌，或流失1点体力").set("ai", () => {
          if (target.hp <= 1) return opts[0];
          return opts[opts.length - 1];
        }).forResult();
        if (res && res.control && res.control.startsWith("熔铸")) {
          const pickedTp = typesPresent.find((tp) => res.control.includes(typeLabel[tp]));
          if (pickedTp) {
            const toMelt = target.getCards("he", (c) => lib.xymyGetPrimaryType(c) === pickedTp);
            if (toMelt.length) {
              await target.discard(toMelt);
              await target.draw(1);
              melted = true;
            }
          }
        }
      }
    }
    if (!melted && target.isIn()) {
      await target.loseHp(1);
    }
  }
}

// 提丰【受诅之弩】全局抵消 Cost 工具（供 useCardBefore / respondBefore / bagua / jinchan 统一调用）
function needsTyphonCounterCost(responder, cardOwner) {
  if (!responder || !cardOwner || responder === cardOwner) return false;
  if (cardOwner.hasSkill("xymy_shouzuzhinu")) return true;
  if (responder.hasSkill("xymy_shouzuzhinu") && Boolean(cardOwner.getEquip(1))) return true;
  return false;
}
async function payTyphonCounterCost(responder, cardOwner, excludeCards = []) {
  if (!needsTyphonCounterCost(responder, cardOwner)) return true;
  const exSet = new Set(excludeCards || []);
  const elig = responder.getCards("he", (c) => !exSet.has(c) && lib.xymyIsDamageClassCard(c));
  if (!elig.length) {
    game.log(responder, "受【受诅之弩】影响，无伤害类牌可重铸，无法抵消");
    return false;
  }
  const res = await responder.chooseCard(
    "he",
    (c) => !exSet.has(c) && lib.xymyIsDamageClassCard(c),
    "受诅之弩：须重铸一张伤害类牌才能抵消此牌，否则无法抵消"
  ).set("ai", (c) => 7 - get.value(c, responder)).forResult();
  if (res && res.bool && res.cards && res.cards.length) {
    await responder.recast(res.cards);
    return true;
  }
  return false;
}
if (typeof lib !== "undefined") {
  lib.xymyNeedsTyphonCounterCost = needsTyphonCounterCost;
  lib.xymyPayTyphonCounterCost = payTyphonCounterCost;
}

// 海沫【收割，给养】查询角色所有可恢复项目（失效装备、失效技能、废除装备栏）
function getHaumoRecoverableItems(p) {
  const items = [];
  const disEqs = lib.xymyGetDisabledEquips(p);
  for (const eq of disEqs) {
    items.push({ kind: "equip", value: eq, label: `恢复失效装备：${get.translation(eq.name || eq)}` });
  }
  const disSks = lib.xymyGetDisabledSkills(p);
  for (const sk of disSks) {
    items.push({ kind: "skill", value: sk, label: `恢复失效技能：${get.translation(sk)}` });
  }
  const slotNames = { 1: "武器栏", 2: "防具栏", 3: "+1坐骑栏", 4: "-1坐骑栏", 5: "宝物栏" };
  for (let s = 1; s <= 5; s++) {
    if (p.isDisabled(s)) {
      items.push({ kind: "slot", value: s, label: `恢复废除区域：${slotNames[s]}` });
    }
  }
  return items;
}

// 深靛“柔光”标记施加辅助（确保同步 addSkill 以激活 mod 与触发器）
function addRouguangMark(target, amount = 2) {
  if (!target || !target.isIn() || amount <= 0) return 0;
  const cur = target.countMark("xymy_rouguang");
  const add = Math.min(amount, 4 - cur);
  if (add > 0) {
    if (!target.hasSkill("xymy_rouguang", null, true, false)) {
      target.addSkill("xymy_rouguang");
    }
    target.addMark("xymy_rouguang", add);
  }
  return add;
}

// 深靛“然后”效果执行器
async function runIndigoThenEffect(player, choice) {
  if (choice === "微灯明火：令一名角色获得2枚“柔光”") {
    const res = await player.chooseTarget(true, "微灯明火：令一名角色获得2枚“柔光”（至多4枚）").set("ai", (t) => -get.attitude(player, t)).forResult();
    if (res && res.targets && res.targets.length) {
      addRouguangMark(res.targets[0], 2);
    }
  } else {
    const targets = game.filterPlayer((p) => lib.xymyCountAllMarks(p) > 0);
    if (!targets.length) return;
    const res = await player.chooseTarget(true, "浅缚：选择一名角色，移去其所有标记", (c, p, t) => lib.xymyCountAllMarks(t) > 0).set("ai", (t) => {
      const rg = t.countMark("xymy_rouguang");
      if (rg > 0) return -get.attitude(player, t) * (rg + 1);
      return -get.attitude(player, t);
    }).forResult();
    if (res && res.targets && res.targets.length) {
      await lib.xymyRemoveAllMarks(res.targets[0], player);
    }
  }
}

export const terraIberiaSamiHigashiSkills = {
  /* ========================================================================
   * 1. 棘刺（xymy_c040）：缭乱剑术 + 神经腐蚀
   * ======================================================================== */
  xymy_liaoluan: {
    mark: true,
    marktext: "剑",
    intro: {
      content(st, player) {
        const s = getLiaoluanState(player);
        const texts = [
          "当前为 ①：你使用/被伤害类牌指定目标时，目标可弃置/重铸一张基本牌令之无效。",
          "当前为 ②：目标含你的即时牌结算后，你可令来源获得1枚“毒”。",
          "当前为 ③：你可移去场上1枚“毒”以视为使用或打出一张牌。",
        ];
        return texts[s];
      },
    },
    init(player) {
      if (typeof player.storage.xymy_liaoluan_state !== "number") {
        player.storage.xymy_liaoluan_state = 0;
      }
      player.markSkill("xymy_liaoluan");
    },
    enable: ["chooseToUse", "chooseToRespond"],
    filter(event, player) {
      if (getLiaoluanState(player) !== 2) return false;
      if (!game.hasPlayer((p) => p.countMark("xymy_du") > 0)) return false;
      const list = lib.xymyGetPrintableCards();
      return list.some((entry) => {
        const vc = { name: entry[2], nature: entry[3], isCard: false };
        return event.filterCard && event.filterCard(vc, player, event);
      });
    },
    viewAsFilter(player) {
      return getLiaoluanState(player) === 2 && game.hasPlayer((p) => p.countMark("xymy_du") > 0);
    },
    chooseButton: {
      dialog(event, player) {
        const list = lib.xymyGetPrintableCards().filter((entry) => {
          const vc = { name: entry[2], nature: entry[3], isCard: false };
          return event.filterCard && event.filterCard(vc, player, event);
        });
        return ui.create.dialog("缭乱剑术 ③：移去场上1枚“毒”，视为使用或打出一张牌（不含【闪闪】）", [list, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        const vc = { name: button.link[2], nature: button.link[3], isCard: false };
        return evt.filterCard && evt.filterCard(vc, player, evt);
      },
      check(button) {
        const nm = button.link[2];
        if (nm === "wuzhong" || nm === "xymy_dongzhu" || nm === "tao" || nm === "shan" || nm === "wuxie") return 9;
        if (nm === "sha" || nm === "juedou" || nm === "shunshou" || nm === "guohe") return 7;
        return 4;
      },
      backup(links) {
        const [, , name, nature] = links[0];
        return {
          viewAs: { name, nature, isCard: false },
          filterCard: () => false,
          selectCard: -1,
          async precontent(event, trigger, p) {
            const res = await p.chooseTarget(true, "缭乱剑术 ③：选择一名有“毒”的角色，移去其1枚“毒”", (c, pl, t) => t.countMark("xymy_du") > 0).set("ai", (t) => -get.attitude(p, t) + (t === p ? -2 : 2)).forResult();
            if (res && res.targets && res.targets.length) {
              const t = res.targets[0];
              t.removeMark("xymy_du", 1);
              advanceLiaoluanState(p);
              await triggerThornsDuRemoved(t, 1);
            }
          },
        };
      },
      prompt(links) {
        return `缭乱剑术 ③：移去场上1枚“毒”，视为使用或打出【${get.translation(links[0][2])}】`;
      },
    },
    group: ["xymy_liaoluan_s1", "xymy_liaoluan_s2"],
    ai: {
      respondShan: true,
      respondSha: true,
      save: true,
      skillTagFilter(player) {
        return getLiaoluanState(player) === 2 && game.hasPlayer((p) => p.countMark("xymy_du") > 0);
      },
    },
  },
  xymy_liaoluan_s1: {
    trigger: { global: "useCard" },
    forced: true,
    filter(event, player) {
      if (getLiaoluanState(player) !== 0) return false;
      if (!event.card || !lib.xymyIsDamageClassCard(event.card)) return false;
      if (!event.targets || !event.targets.length) return false;
      return event.player === player || event.targets.includes(player);
    },
    async content(event, trigger, player) {
      if (trigger.player === player) {
        // 棘刺使用伤害类牌：逐个询问目标是否弃1张基本牌令之对自己无效，都问完再转
        for (const t of trigger.targets.slice()) {
          if (!t.isIn()) continue;
          if (t.countCards("h", { type: "basic" }) === 0) continue;
          const res = await t.chooseToDiscard("h", { type: "basic" }, `缭乱剑术 ①：是否弃置一张基本牌令${get.translation(trigger.card)}对你无效？`).set("ai", (c) => {
            const eff = get.effect(t, trigger.card, player, t);
            return eff < 0 ? 7 - get.value(c, t) : 0;
          }).forResult();
          if (res && res.bool) {
            trigger.excluded.add(t);
            game.log(t, "因【缭乱剑术】弃置基本牌，令", trigger.card, "对其无效");
          }
        }
        advanceLiaoluanState(player);
      } else if (trigger.targets.includes(player)) {
        // 棘刺被伤害类牌指定目标：可重铸1张基本牌令之无效
        if (player.countCards("h", { type: "basic" }) === 0) return;
        const res = await player.chooseCard("h", { type: "basic" }, `缭乱剑术 ①：是否重铸一张基本牌令${get.translation(trigger.card)}对你无效？`).set("ai", (c) => {
          const eff = get.effect(player, trigger.card, trigger.player, player);
          return eff < 0 ? 8 - get.value(c, player) : 0;
        }).forResult();
        if (res && res.bool && res.cards && res.cards.length) {
          await player.recast(res.cards);
          trigger.excluded.add(player);
          advanceLiaoluanState(player);
        }
      }
    },
  },
  xymy_liaoluan_s2: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      if (getLiaoluanState(player) !== 1) return false;
      if (!event.card || !lib.xymyIsInstantCard(event.card)) return false;
      return Boolean(event.targets && event.targets.includes(player) && event.player && event.player.isIn());
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`缭乱剑术 ②：是否令${get.translation(trigger.player)}获得1枚“毒”？`).set("ai", () => get.attitude(player, trigger.player) <= 0 || trigger.player === player).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      trigger.player.addMark("xymy_du", 1);
      advanceLiaoluanState(player);
    },
  },
  xymy_du: {
    marktext: "毒",
    intro: {
      content: "mark",
    },
    async xymyOnMarkRemoved(target, removed) {
      await triggerThornsDuRemoved(target, removed);
    },
  },
  xymy_shenjingfushi: {
    trigger: { global: "loseHpAfter" },
    async cost(event, trigger, player) {
      const before = player.hp;
      const targetHp = Math.min(2, player.maxHp);
      const diff = Math.abs(before - targetHp);
      const opts = [
        `①将体力调整至${targetHp}并摸${diff}张牌`,
        "②摸两张牌并转换一次『缭乱剑术』",
        "cancel2",
      ];
      const res = await player.chooseControl(opts).set("prompt", "神经腐蚀：有角色流失体力，请选择一项").set("ai", () => {
        if (player.hp < 2) return opts[0];
        return opts[1];
      }).forResult();
      event.result = { bool: Boolean(res && res.control && res.control !== "cancel2"), cost_data: res?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data && event.cost_data.startsWith("①")) {
        const targetHp = Math.min(2, player.maxHp);
        const diff = Math.abs(player.hp - targetHp);
        await lib.xymyAdjustHp(player, targetHp);
        if (diff > 0 && player.isIn()) await player.draw(diff);
      } else {
        await player.draw(2);
        advanceLiaoluanState(player);
      }
    },
  },

  /* ========================================================================
   * 2. 海沫（xymy_c041）：回首，断舍 + 收割，给养
   * ======================================================================== */
  xymy_huishou: {
    enable: "phaseUse",
    filter(event, player) {
      if (player.hp <= 0) return false;
      const hasValidEq = game.hasPlayer((p) => {
        const dis = lib.xymyGetDisabledEquips(p);
        return p.getVCards("e").some((c) => !dis.includes(c));
      });
      const hasEmptySlot = game.hasPlayer((p) => {
        for (let s = 1; s <= 5; s++) {
          if (!p.isDisabled(s) && !p.getEquip(s)) return true;
        }
        return false;
      });
      return hasValidEq || hasEmptySlot;
    },
    async content(event, trigger, player) {
      await player.loseHp(1);
      if (!player.isIn()) return;

      const eqTargets = game.filterPlayer((p) => {
        const dis = lib.xymyGetDisabledEquips(p);
        return p.getVCards("e").some((c) => !dis.includes(c));
      });
      const slotTargets = game.filterPlayer((p) => {
        for (let s = 1; s <= 5; s++) {
          if (!p.isDisabled(s) && !p.getEquip(s)) return true;
        }
        return false;
      });
      const modeOpts = [];
      if (eqTargets.length) modeOpts.push("令场上一张装备失效");
      if (slotTargets.length) modeOpts.push("废除一名角色一个空置区域");
      if (!modeOpts.length) return;

      let mode = modeOpts[0];
      if (modeOpts.length > 1) {
        const mRes = await player.chooseControl(modeOpts).set("prompt", "回首，断舍：请选择一项").set("ai", () => modeOpts[0]).forResult();
        if (mRes && mRes.control) mode = mRes.control;
      }

      let target = null;
      if (mode === "令场上一张装备失效") {
        const tRes = await player.chooseTarget(true, "回首，断舍：选择一名拥有未失效装备的角色", (c, p, t) => eqTargets.includes(t)).set("ai", (t) => -get.attitude(player, t)).forResult();
        target = tRes?.targets?.[0];
        if (!target) return;
        const dis = lib.xymyGetDisabledEquips(target);
        const availEqs = target.getVCards("e").filter((c) => !dis.includes(c));
        if (!availEqs.length) return;
        let chosenEq = availEqs[0];
        if (availEqs.length > 1) {
          const btn = await player.chooseButton(["选择要令其失效的装备", [availEqs, "vcard"]], true).set("ai", () => 1).forResult();
          if (btn && btn.links && btn.links.length) chosenEq = btn.links[0];
        }
        lib.xymyDisableEquip(target, chosenEq);
        game.log(player, "令", target, "的装备【", get.translation(chosenEq.name || chosenEq), "】失效");
      } else {
        const tRes = await player.chooseTarget(true, "回首，断舍：选择一名有空置装备栏的角色", (c, p, t) => slotTargets.includes(t)).set("ai", (t) => -get.attitude(player, t)).forResult();
        target = tRes?.targets?.[0];
        if (!target) return;
        const slotNames = { 1: "武器栏", 2: "防具栏", 3: "+1坐骑栏", 4: "-1坐骑栏", 5: "宝物栏" };
        const emptySlots = [];
        for (let s = 1; s <= 5; s++) {
          if (!target.isDisabled(s) && !target.getEquip(s)) emptySlots.push(s);
        }
        if (!emptySlots.length) return;
        let slotNum = emptySlots[0];
        if (emptySlots.length > 1) {
          const sRes = await player.chooseControl(emptySlots.map((s) => slotNames[s])).set("prompt", `选择要废除${get.translation(target)}的空置装备栏`).set("ai", () => slotNames[emptySlots[0]]).forResult();
          const found = emptySlots.find((s) => slotNames[s] === sRes?.control);
          if (found) slotNum = found;
        }
        await target.disableEquip(slotNum);
      }

      if (target && target.isIn() && target.countCards("he") > 0) {
        const gRes = await target.chooseCard("he", true, `回首，断舍：请交给${get.translation(player)}一张牌`).set("ai", (c) => 6 - get.value(c, target)).forResult();
        if (gRes && gRes.cards && gRes.cards.length) {
          if (target !== player) {
            await target.give(gRes.cards, player);
          } else {
            game.log(player, "将一张牌交给了自己");
          }
        }
      }
    },
    ai: {
      order: 6,
      result: {
        player(player) {
          return player.hp >= 3 ? 1 : 0;
        },
      },
    },
  },
  xymy_shouge: {
    trigger: { player: "dyingBegin" },
    forced: true,
    async content(event, trigger, player) {
      // 1. 所有拥有失效装备/失效技能/废除区域的角色依次可多次交牌恢复
      const ring = lib.xymyGetSeatRing();
      for (const cur of ring) {
        if (!cur.isIn()) continue;
        let guard = 0;
        while (cur.isIn() && cur.countCards("he") > 0 && guard < 12) {
          guard++;
          const items = getHaumoRecoverableItems(cur);
          if (!items.length) break;
          const opts = [...items.map((it) => it.label), "不交牌"];
          const pick = await cur.chooseControl(opts).set("prompt", `收割，给养：是否交给${get.translation(player)}一张牌令自己一项恢复？`).set("ai", () => {
            // 若唯一可恢复项是装备且除该装备外没有其他牌，AI 不主动把装备交出去
            const nonSelfEquip = items.some((it) => it.kind !== "equip") || cur.countCards("h") > 0 || cur.countCards("e") > 1;
            if (!nonSelfEquip) return "不交牌";
            if (get.attitude(cur, player) >= 0) return opts[0];
            return cur.countCards("h") >= 2 ? opts[0] : "不交牌";
          }).forResult();
          if (!pick || pick.control === "不交牌") break;
          const chosen = items.find((it) => it.label === pick.control);
          if (!chosen) break;
          const gRes = await cur.chooseCard("he", true, `收割，给养：交给${get.translation(player)}一张牌以${chosen.label}`).set("ai", (c) => 6 - get.value(c, cur)).forResult();
          if (!gRes || !gRes.bool || !gRes.cards || !gRes.cards.length) break;
          if (cur !== player) {
            await cur.give(gRes.cards, player);
          } else {
            game.log(player, "将一张牌交给了自己");
          }
          if (chosen.kind === "equip") {
            lib.xymyRestoreEquip(cur, chosen.value);
          } else if (chosen.kind === "skill") {
            lib.xymyRestoreSkill(cur, chosen.value);
          } else if (chosen.kind === "slot") {
            await cur.enableEquip(chosen.value);
          }
          game.log(cur, "交出1张牌，", chosen.label);
        }
      }
      if (!player.isIn()) return;

      // 2. 统计全场失效技能 + 失效装备 + 废除区域总数 X
      let X = 0;
      for (const p of game.filterPlayer()) {
        X += getHaumoRecoverableItems(p).length;
      }
      const maxTargetHp = Math.min(player.maxHp, X);
      const hpChoices = [];
      for (let h = maxTargetHp; h >= 0; h--) {
        hpChoices.push(`体力调至${h}、手牌调至${X - h}`);
      }
      let targetHp = maxTargetHp;
      if (hpChoices.length > 1) {
        const alloc = await player.chooseControl(hpChoices).set("prompt", `收割，给养：当前 X = ${X}，请自由分配体力值与手牌数之和`).set("ai", () => {
          const prefHp = Math.min(maxTargetHp, Math.max(1, Math.min(X, 2)));
          return `体力调至${prefHp}、手牌调至${X - prefHp}`;
        }).forResult();
        const idx = hpChoices.indexOf(alloc?.control);
        if (idx >= 0) targetHp = maxTargetHp - idx;
      }
      const targetHand = X - targetHp;
      await lib.xymyAdjustHp(player, targetHp);
      if (player.isIn()) {
        await lib.xymyAdjustHand(player, targetHand);
      }
    },
  },

  /* ========================================================================
   * 3. 深靛（xymy_c042）：微灯明火 + 浅缚
   * ======================================================================== */
  xymy_weideng: {
    locked: true,
    group: ["xymy_weideng_src", "xymy_weideng_self"],
  },
  xymy_weideng_src: {
    trigger: { source: "damageEnd" },
    forced: true,
    getIndex(event) {
      return event.num;
    },
    async content(event, trigger, player) {
      await runWeidengOnce(player);
    },
  },
  xymy_weideng_self: {
    trigger: { player: "damageEnd" },
    forced: true,
    getIndex(event) {
      return event.num;
    },
    async content(event, trigger, player) {
      await runWeidengOnce(player);
    },
  },
  xymy_weideng_nodist: {
    charlotte: true,
    mod: {
      targetInRange() {
        return true;
      },
    },
  },
  xymy_rouguang: {
    marktext: "柔光",
    xymyMarkCap: 4,
    intro: {
      content: (st, player) => `当前持有 ${player.countMark("xymy_rouguang")} / 4 枚“柔光”（手牌上限与攻击范围各减持有值；移去时弃置等量牌）。`,
    },
    mod: {
      maxHandcard(player, num) {
        return num - player.countMark("xymy_rouguang");
      },
      attackRange(player, num) {
        return Math.max(0, num - player.countMark("xymy_rouguang"));
      },
    },
    async xymyOnMarkRemoved(target, removed) {
      if (target.countMark("xymy_rouguang") <= 0) {
        target.removeSkill("xymy_rouguang");
      }
      if (removed > 0 && target.isIn() && target.countCards("he") > 0) {
        await target.chooseToDiscard("he", Math.min(removed, target.countCards("he")), true, `柔光被移去：请弃置${get.cnNumber(Math.min(removed, target.countCards("he")))}张牌`);
      }
    },
    group: ["xymy_rouguang_disc_begin", "xymy_rouguang_disc_end"],
  },
  xymy_rouguang_disc_begin: {
    trigger: { player: "phaseDiscardBegin" },
    forced: true,
    silent: true,
    filter(event, player) {
      return player.countMark("xymy_rouguang") > 0;
    },
    async content(event, trigger, player) {
      const m = player.countMark("xymy_rouguang");
      const curLimit = player.getHandcardLimit();
      // 暂归0以精确获取不受柔光影响的原始手牌上限（避免负上限被 getHandcardLimit 钳制到 0 导致算错）
      player.storage.xymy_rouguang = 0;
      const baseLimit = player.getHandcardLimit();
      player.storage.xymy_rouguang = m;
      trigger._xymyRouguangSnap = {
        m,
        handAtStart: player.countCards("h"),
        curLimit,
        baseLimit,
        loseCountBefore: player.getHistory("lose").length,
      };
    },
  },
  xymy_rouguang_disc_end: {
    trigger: { player: "phaseDiscardEnd" },
    forced: true,
    filter(event, player) {
      const snap = event._xymyRouguangSnap;
      if (!snap || player.countMark("xymy_rouguang") <= 0) return false;
      const discardedNow = player.getHistory("lose").length > snap.loseCountBefore;
      // Q3：若没有此标记仍须弃牌（handAtStart > baseLimit），或根本未弃牌（!discardedNow），则不算因此标记弃牌 → 移去1枚
      return !discardedNow || snap.handAtStart > snap.baseLimit;
    },
    async content(event, trigger, player) {
      player.removeMark("xymy_rouguang", 1);
      if (player.countMark("xymy_rouguang") <= 0) {
        player.removeSkill("xymy_rouguang");
      }
      if (player.isIn() && player.countCards("he") > 0) {
        await player.chooseToDiscard("he", 1, true, "柔光移去：请弃置一张牌");
      }
    },
  },
  xymy_qianfu: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      const cur = event.player;
      if (!cur || !cur.isIn()) return false;
      // Q3：满足三项之一即可
      return lib.xymyHasCappedMark(cur) || cur.countCards("h") > cur.hp || cur.isHealthy();
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`浅缚：是否对${get.translation(trigger.player)}发动，获得其一张牌并执行转折语后效果，然后移去一名角色所有标记？`).set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const cur = trigger.player;
      if (cur !== player && cur.isIn() && cur.countCards("he") > 0) {
        await player.gainPlayerCard(cur, "he", true);
      }
      const thenOpts = [];
      if (player.hasSkill("xymy_weideng", null, true, false)) {
        thenOpts.push("微灯明火：令一名角色获得2枚“柔光”");
      }
      if (player.hasSkill("xymy_qianfu", null, true, false)) {
        thenOpts.push("浅缚：移去一名角色所有标记");
      }
      if (thenOpts.length) {
        let picked = thenOpts[0];
        if (thenOpts.length > 1) {
          const r = await player.chooseControl(thenOpts).set("prompt", "浅缚：选择执行自己任一技能中“然后”后的效果").set("ai", () => {
            const hasHeavy = game.hasPlayer((p) => p.countMark("xymy_rouguang") >= 3 && get.attitude(player, p) < 0);
            return hasHeavy ? thenOpts[1] : thenOpts[0];
          }).forResult();
          if (r && r.control) picked = r.control;
        }
        await runIndigoThenEffect(player, picked);
      }
      // 然后移去一名角色所有标记
      await runIndigoThenEffect(player, "浅缚：移去一名角色所有标记");
    },
  },

  /* ========================================================================
   * 4. 提丰（xymy_c043）：受诅之弩 + 永恒狩猎
   * ======================================================================== */
  xymy_shouzuzhinu: {
    locked: true,
    group: [],
  },
  _xymy_typhon_use_before: {
    trigger: { player: "useCardBefore" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event, player) {
      if (event._xymyTyphonPaid) return false;
      const nm = event.card?.name;
      let src = null;
      if (nm === "wuxie" && event.respondTo && event.respondTo[0]) {
        src = event.respondTo[0];
      } else if (nm === "shan") {
        const pSha = event.getParent("sha", true);
        if (pSha && pSha.player) src = pSha.player;
      }
      return Boolean(src && needsTyphonCounterCost(player, src));
    },
    async content(event, trigger, player) {
      const nm = trigger.card?.name;
      const src = nm === "wuxie" ? trigger.respondTo[0] : trigger.getParent("sha", true)?.player;
      const ok = await payTyphonCounterCost(player, src, trigger.cards || []);
      if (ok) {
        trigger._xymyTyphonPaid = true;
      } else {
        trigger.cancel();
      }
    },
  },
  _xymy_typhon_resp_before: {
    trigger: { player: "respondBefore" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event, player) {
      if (event._xymyTyphonPaid) return false;
      let src = null;
      const pSha = event.getParent("sha", true);
      const pNan = event.getParent("nanman", true);
      const pWan = event.getParent("wanjian", true);
      const pJue = event.getParent("juedou", true);
      if (pSha && pSha.player) src = pSha.player;
      else if (pNan && pNan.player) src = pNan.player;
      else if (pWan && pWan.player) src = pWan.player;
      else if (pJue) {
        src = pJue.player === player ? pJue.target : pJue.player;
      }
      return Boolean(src && needsTyphonCounterCost(player, src));
    },
    async content(event, trigger, player) {
      const pSha = trigger.getParent("sha", true);
      const pNan = trigger.getParent("nanman", true);
      const pWan = trigger.getParent("wanjian", true);
      const pJue = trigger.getParent("juedou", true);
      let src = null;
      if (pSha && pSha.player) src = pSha.player;
      else if (pNan && pNan.player) src = pNan.player;
      else if (pWan && pWan.player) src = pWan.player;
      else if (pJue) src = pJue.player === player ? pJue.target : pJue.player;
      const ok = await payTyphonCounterCost(player, src, trigger.cards || []);
      if (ok) {
        trigger._xymyTyphonPaid = true;
      } else {
        trigger.cancel();
      }
    },
  },

  xymy_yonghengshoulie: {
    usable: 2,
    trigger: { global: ["cardsDiscardAfter", "loseAfter"] },
    filter(event, player) {
      if (event._xymyTyphonHandled) return false;
      // 排除弃置途径
      if (event.type === "discard") return false;
      const p1 = event.getParent();
      const p2 = event.getParent(2);
      const discNames = new Set(["discard", "chooseToDiscard", "discardPlayerCard", "recast"]);
      if ((p1 && discNames.has(p1.name)) || (p2 && discNames.has(p2.name))) return false;
      // 排除已造成伤害的使用牌
      const useEvt = event.getParent("useCard");
      if (useEvt && useEvt._xymyDealtDamage) return false;
      const cards = (event.cards || []).filter((c) => {
        if (!c || get.itemtype(c) !== "card") return false;
        if (!lib.xymyIsDamageClassCard(c)) return false;
        if (c._xymyTyphonSeenId === event.id) return false;
        return get.position(c) === "d" || (ui.discardPile && ui.discardPile.contains(c));
      });
      return cards.length > 0;
    },
    async cost(event, trigger, player) {
      const cards = (trigger.cards || []).filter((c) => {
        if (!c || get.itemtype(c) !== "card") return false;
        if (!lib.xymyIsDamageClassCard(c)) return false;
        return get.position(c) === "d" || (ui.discardPile && ui.discardPile.contains(c));
      });
      if (!cards.length) {
        event.result = { bool: false };
        return;
      }
      const targetCard = cards[0];
      const opts = [];
      const vc = { name: targetCard.name, nature: targetCard.nature, isCard: false };
      if (player.hasUseTarget(vc, true) || lib.card[targetCard.name]?.type === "equip") {
        opts.push(`①视为使用【${get.translation(targetCard.name)}】`);
      }
      opts.push("②本回合结束后摸两张牌");
      opts.push("③本回合结束后将场上一张装备牌当无视距离的【杀】使用");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts).set("prompt", `永恒狩猎：${get.translation(targetCard)}未造成伤害进入弃牌堆，请选择一项`).set("ai", () => opts[0]).forResult();
      event.result = {
        bool: Boolean(pick && pick.control && pick.control !== "cancel2"),
        cost_data: { control: pick?.control, card: targetCard },
      };
    },
    async content(event, trigger, player) {
      trigger._xymyTyphonHandled = true;
      const { control, card } = event.cost_data || {};
      if (card) card._xymyTyphonSeenId = trigger.id;
      if (control && control.startsWith("①") && card) {
        const vc = { name: card.name, nature: card.nature, isCard: false };
        if (lib.card[card.name]?.type === "equip") {
          await player.useCard(vc, player, true);
        } else {
          await player.chooseUseTarget(vc, false, true);
        }
      } else if (control && control.startsWith("②")) {
        player.storage.xymy_typhon_delayed = player.storage.xymy_typhon_delayed || [];
        player.storage.xymy_typhon_delayed.push("draw2");
        player.markSkill("xymy_yonghengshoulie_end");
      } else if (control && control.startsWith("③")) {
        player.storage.xymy_typhon_delayed = player.storage.xymy_typhon_delayed || [];
        player.storage.xymy_typhon_delayed.push("equipSha");
        player.markSkill("xymy_yonghengshoulie_end");
      }
    },
    group: ["xymy_yonghengshoulie_end"],
  },
  xymy_yonghengshoulie_end: {
    marktext: "狩",
    intro: {
      content(st, player) {
        const q = player.storage.xymy_typhon_delayed || [];
        const d = q.filter((x) => x === "draw2").length;
        const s = q.filter((x) => x === "equipSha").length;
        return `本回合结束后将结算：摸2牌×${d}、装备当无距【杀】×${s}`;
      },
    },
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return Boolean(player.storage.xymy_typhon_delayed && player.storage.xymy_typhon_delayed.length > 0);
    },
    async content(event, trigger, player) {
      const queue = (player.storage.xymy_typhon_delayed || []).slice();
      player.storage.xymy_typhon_delayed = [];
      player.unmarkSkill("xymy_yonghengshoulie_end");
      for (const act of queue) {
        if (!player.isIn()) break;
        if (act === "draw2") {
          await player.draw(2);
        } else if (act === "equipSha") {
          const holders = game.filterPlayer((p) => p.countCards("e") > 0);
          if (!holders.length) continue;
          const hRes = await player.chooseTarget("永恒狩猎：选择一名装备区有牌的角色，将其一张装备牌当无视距离的【杀】使用", (c, p, t) => t.countCards("e") > 0).set("ai", (t) => -get.attitude(player, t) + 1).forResult();
          if (!hRes || !hRes.bool || !hRes.targets || !hRes.targets.length) continue;
          const holder = hRes.targets[0];
          const cRes = await player.choosePlayerCard(holder, "e", true, "选择要当【杀】使用的装备牌").forResult();
          const eqCard = cRes?.cards?.[0];
          if (!eqCard) continue;
          const shaTarget = await player.chooseTarget("永恒狩猎：选择此无视距离【杀】的目标", (c, p, t) => t !== p && p.canUse({ name: "sha", isCard: true }, t, false)).set("ai", (t) => get.effect(t, { name: "sha" }, player, player)).forResult();
          if (shaTarget && shaTarget.bool && shaTarget.targets && shaTarget.targets.length) {
            await player.useCard({ name: "sha", isCard: true }, [eqCard], shaTarget.targets, false);
          }
        }
      }
    },
  },

  /* ========================================================================
   * 5. 松桐（xymy_c044）：万手成局 + 慢手有筹
   * ======================================================================== */
  xymy_wanshou: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      if (!event.card || !lib.xymyIsDamageClassCard(event.card)) return false;
      if (!event.player || event.player === player || !event.player.isIn()) return false;
      const need = (player.storage.xymy_wanshou_cnt || 0) + 1;
      return player.countCards("he") >= need;
    },
    async cost(event, trigger, player) {
      const need = (player.storage.xymy_wanshou_cnt || 0) + 1;
      const res = await player.chooseCard("he", need, `万手成局：是否交给${get.translation(trigger.player)}${get.cnNumber(need)}张牌令${get.translation(trigger.card)}对你无效？`).set("ai", (c) => {
        const eff = get.effect(player, trigger.card, trigger.player, player);
        return eff < -0.5 ? 7 - get.value(c, player) : 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length === need), cards: res?.cards || [] };
    },
    async content(event, trigger, player) {
      const src = trigger.player;
      const given = event.cards.slice();
      player.storage.xymy_wanshou_cnt = (player.storage.xymy_wanshou_cnt || 0) + 1;
      await player.give(given, src);
      const useEvt = trigger.getParent();
      useEvt.excluded.add(player);
      game.log(player, "发动【万手成局】令", trigger.card, "对其无效");

      if (!src.isIn() || !player.isIn()) return;
      const stillHeld = given.filter((c) => src.getCards("he").includes(c));
      if (stillHeld.length !== given.length) return;
      if (src.countCards("he") < Math.max(2, given.length)) return;

      const ask = await src.chooseBool(`万手成局：是否弃置包含交出牌在内的至少两张牌，令${get.translation(player)}调整体力或手牌与你相同并令该牌仍生效？`).set("ai", () => get.attitude(src, player) < 0 && src.countCards("he") >= 3).forResult();
      if (!ask || !ask.bool) return;

      let toDiscard = given.slice();
      const extraMin = Math.max(0, 2 - given.length);
      const others = src.getCards("he", (c) => !given.includes(c));
      if (extraMin > 0 || others.length > 0) {
        const exRes = await src.chooseCard(
          "he",
          [extraMin, others.length],
          extraMin > 0,
          (c) => !given.includes(c),
          extraMin > 0 ? `万手成局：请额外选择至少${get.cnNumber(extraMin)}张牌一并弃置` : "万手成局：可额外选择任意张牌一并弃置（或直接取消仅弃交出牌）"
        ).set("ai", (c) => (extraMin > 0 ? 7 - get.value(c, src) : 0)).forResult();
        if (exRes && exRes.bool && exRes.cards && exRes.cards.length) {
          toDiscard = toDiscard.concat(exRes.cards);
        } else if (extraMin > 0) {
          return;
        }
      }
      if (toDiscard.length < 2) return;
      await src.discard(toDiscard);
      if (!player.isIn() || !src.isIn()) return;

      // Q5：由对方（弃牌者）选择令松桐调整体力值或手牌数与其相同
      const pick = await src.chooseControl("调整体力值与你相同", "调整手牌数与你相同").set("prompt", `万手成局：选择令${get.translation(player)}调整的项目`).set("ai", () => {
        if (src.hp < player.hp) return "调整体力值与你相同";
        if (src.countCards("h") < player.countCards("h")) return "调整手牌数与你相同";
        return "调整手牌数与你相同";
      }).forResult();
      if (pick && pick.control === "调整体力值与你相同") {
        await lib.xymyAdjustHp(player, src.hp);
      } else {
        await lib.xymyAdjustHand(player, src.countCards("h"));
      }
      useEvt.excluded.remove(player);
      game.log(src, "弃置牌令", trigger.card, "对", player, "恢复生效");
    },
    group: ["xymy_wanshou_reset"],
  },
  xymy_wanshou_reset: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_wanshou_cnt = 0;
      player.storage.xymy_manshou_gainers = [];
    },
  },
  xymy_manshou: {
    trigger: { global: ["loseAfter", "loseAsyncAfter"] },
    filter(event, player) {
      if (_status.currentPhase === player) return false;
      const gainers = player.storage.xymy_manshou_gainers || [];
      if (!gainers.length) return false;
      const pname = event.getParent()?.name || "";
      const isDisc = event.type === "discard" || ["discard", "chooseToDiscard", "discardPlayerCard", "recast"].includes(pname);
      if (!isDisc) return false;
      return gainers.some((g) => {
        if (!g || !g.isIn()) return false;
        const evtl = event.getl ? event.getl(g) : null;
        return Boolean(evtl && evtl.cards2 && evtl.cards2.length > 0);
      });
    },
    async cost(event, trigger, player) {
      const gainers = player.storage.xymy_manshou_gainers || [];
      const discCards = [];
      for (const g of gainers) {
        const evtl = trigger.getl ? trigger.getl(g) : null;
        if (evtl && evtl.cards2) {
          for (const c of evtl.cards2) discCards.add(c);
        }
      }
      if (!discCards.length) {
        event.result = { bool: false };
        return;
      }
      const inPile = discCards.filter((c) => get.position(c) === "d" || (ui.discardPile && ui.discardPile.contains(c)));
      const usable = discCards.filter((c) => {
        const vc = { name: c.name, nature: c.nature, isCard: false };
        return !["xymy_shanshan", "xymy_ying", "xymy_jinchan"].includes(c.name) && lib.card[c.name]?.type !== "xymy_blessing" && (lib.card[c.name]?.type === "equip" || player.hasUseTarget(vc, false));
      });
      const half = Math.ceil(discCards.length / 2);
      const opts = [];
      if (inPile.length) opts.push("①获得这些弃置牌");
      if (usable.length) opts.push(`②视为使用其中至多${half}张牌`);
      if (inPile.length || usable.length) opts.push("背水：失去1点体力，同时执行①②");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts).set("prompt", `慢手有筹：有获得过你牌的角色弃置了${discCards.length}张牌`).set("ai", () => {
        if (inPile.length) return opts[0];
        return opts[0];
      }).forResult();
      event.result = {
        bool: Boolean(pick && pick.control && pick.control !== "cancel2"),
        cost_data: { control: pick?.control, discCards, half },
      };
    },
    async content(event, trigger, player) {
      const { control, discCards, half } = event.cost_data || {};
      const isBeishui = Boolean(control && control.startsWith("背水"));
      if (isBeishui) {
        await player.loseHp(1);
        if (!player.isIn()) return;
      }
      if (isBeishui || (control && control.startsWith("①"))) {
        const inPile = discCards.filter((c) => get.position(c) === "d" || (ui.discardPile && ui.discardPile.contains(c)));
        if (inPile.length) await player.gain(inPile, "gain2");
      }
      if (isBeishui || (control && control.startsWith("②"))) {
        const usable = discCards.filter((c) => {
          const vc = { name: c.name, nature: c.nature, isCard: false };
          return !["xymy_shanshan", "xymy_ying", "xymy_jinchan"].includes(c.name) && lib.card[c.name]?.type !== "xymy_blessing" && (lib.card[c.name]?.type === "equip" || player.hasUseTarget(vc, false));
        });
        if (!usable.length) return;
        const maxUse = Math.min(half, usable.length);
        const sel = await player.chooseCardButton(usable, [1, maxUse], `慢手有筹：选择至多${maxUse}张可用牌依次视为使用`).set("ai", (btn) => get.value(btn.link, player)).forResult();
        const chosen = (sel && sel.bool && sel.links) ? sel.links : [];
        for (const c of chosen) {
          if (!player.isIn()) break;
          const vc = { name: c.name, nature: c.nature, isCard: false };
          if (lib.card[c.name]?.type === "equip") {
            await player.useCard(vc, player, false);
          } else if (player.hasUseTarget(vc, false)) {
            await player.chooseUseTarget(vc, false, false);
          }
        }
      }
    },
    group: ["xymy_manshou_track"],
  },
  xymy_manshou_track: {
    trigger: { global: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      if (!evtl || !evtl.cards2 || !evtl.cards2.length) return false;
      return game.hasPlayer((p) => p !== player && lib.xymyGetGainedCards(event, p).some((c) => evtl.cards2.includes(c)));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      player.storage.xymy_manshou_gainers = player.storage.xymy_manshou_gainers || [];
      for (const p of game.filterPlayer((x) => x !== player)) {
        if (lib.xymyGetGainedCards(trigger, p).some((c) => evtl.cards2.includes(c))) {
          player.storage.xymy_manshou_gainers.add(p);
        }
      }
    },
  },

  /* ========================================================================
   * 6. 嵯峨（xymy_c045）：寻心 + 明己
   * ======================================================================== */
  xymy_xunxin: {
    locked: true,
    group: ["xymy_xunxin_first", "xymy_xunxin_last"],
  },
  xymy_xunxin_first: {
    trigger: { global: "useCard" },
    forced: true,
    filter(event) {
      return game.getGlobalHistory("useCard").length === 1;
    },
    async content(event, trigger, player) {
      const tp = lib.xymyGetPrimaryType(trigger.card);
      if (tp === "basic") {
        if (player.countCards("he") > 0) {
          await player.chooseToDiscard("he", 1, true, "寻心（首次使用基本牌）：请弃置一张牌");
        }
      } else if (tp === "trick") {
        await player.turnOver();
      } else if (tp === "equip") {
        await player.loseHp(1);
      }
    },
  },
  xymy_xunxin_last: {
    trigger: { global: "phaseEnd" },
    priority: 10,
    forced: true,
    filter() {
      return game.getGlobalHistory("useCard").length > 0;
    },
    async content(event, trigger, player) {
      const hist = game.getGlobalHistory("useCard");
      const lastEvt = hist[hist.length - 1];
      if (!lastEvt || !lastEvt.card) return;
      const tp = lib.xymyGetPrimaryType(lastEvt.card);
      const user = lastEvt.player;
      if (tp === "basic") {
        const pile = ui.discardPile ? Array.from(ui.discardPile.childNodes).slice(-24) : [];
        if (pile.length) {
          const pick = await player.chooseCardButton(pile, 1, true, "寻心（最后使用基本牌）：获得弃牌堆中一张牌").set("ai", (b) => get.value(b.link, player)).forResult();
          if (pick && pick.links && pick.links.length) {
            await player.gain(pick.links, "gain2");
          }
        }
      } else if (tp === "trick") {
        if (user && user.isIn() && !user.isLinked()) {
          await user.link(true);
        }
      } else if (tp === "equip") {
        if (user && user.isIn()) {
          await user.loseHp(1);
        }
      }
    },
  },
  xymy_mingji: {
    trigger: { global: "phaseEnd" },
    priority: 0,
    forced: true,
    filter(event, player) {
      const hadDisc = player.getHistory("lose", (e) => {
        const pn = e.getParent()?.name || "";
        return e.type === "discard" || ["discard", "chooseToDiscard", "discardPlayerCard", "recast"].includes(pn);
      }).length > 0;
      const isFlipped = player.isTurnedOver();
      const hadLoseHp = Boolean(player.storage.xymy_mingji_losthp_turn);
      return hadDisc || isFlipped || hadLoseHp;
    },
    async content(event, trigger, player) {
      const hadDisc = player.getHistory("lose", (e) => {
        const pn = e.getParent()?.name || "";
        return e.type === "discard" || ["discard", "chooseToDiscard", "discardPlayerCard", "recast"].includes(pn);
      }).length > 0;
      const isFlipped = player.isTurnedOver();
      const hadLoseHp = Boolean(player.storage.xymy_mingji_losthp_turn);

      if (hadDisc && player.isIn()) {
        await player.draw(2);
      }
      if (isFlipped && player.isIn()) {
        const opts = ["复原武将牌"];
        if (player.countCards("h") > 0) opts.push("使用至多两张手牌");
        let chosen = opts[0];
        if (opts.length > 1) {
          const r = await player.chooseControl(opts).set("prompt", "明己（武将牌反面向上）：请选择一项").set("ai", () => "复原武将牌").forResult();
          if (r && r.control) chosen = r.control;
        }
        if (chosen === "复原武将牌") {
          if (player.isTurnedOver()) await player.turnOver(false);
          if (player.isLinked()) await player.link(false);
        } else {
          for (let i = 0; i < 2 && player.isIn() && player.countCards("h") > 0; i++) {
            const u = await player.chooseToUse((c, p, e) => get.position(c) === "h" && lib.filter.cardEnabled(c, p, "forceEnable"), `明己：可使用第${i + 1}/2张手牌`).forResult();
            if (!u || !u.bool) break;
          }
        }
      }
      if (hadLoseHp && player.isIn()) {
        const opts = ["回复一点体力", "防止下次受到的伤害"];
        const r = await player.chooseControl(opts).set("prompt", "明己（本回合失去过体力）：请选择一项").set("ai", () => (player.isDamaged() ? opts[0] : opts[1])).forResult();
        if (r && r.control === opts[0]) {
          await player.recover(1);
        } else {
          if (!player.hasSkill("xymy_mingji_shield", null, true, false)) {
            player.addSkill("xymy_mingji_shield");
          }
          player.markSkill("xymy_mingji_shield");
        }
      }
    },
    group: ["xymy_mingji_track_losehp", "xymy_mingji_reset"],
  },
  xymy_mingji_track_losehp: {
    trigger: { player: "loseHpAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_mingji_losthp_turn = true;
    },
  },
  xymy_mingji_reset: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_mingji_losthp_turn = false;
    },
  },
  xymy_mingji_shield: {
    mark: true,
    marktext: "明",
    intro: { content: "明己：防止你下次受到的伤害（不可叠加）。" },
    trigger: { player: "damageBefore" },
    forced: true,
    async content(event, trigger, player) {
      trigger.cancel();
      player.removeSkill("xymy_mingji_shield");
      game.log(player, "发动【明己】防止了此次伤害");
    },
  },
};

async function runWeidengOnce(player) {
  if (!player.isIn()) return;
  let usedCard = false;
  if (player.countCards("h") > 0) {
    const pick = await player.chooseControl("无距离限制使用一张手牌", "摸两张牌").set("prompt", "微灯明火：请选择一项").set("ai", () => {
      const hasGood = player.getCards("h").some((c) => player.hasUseTarget(c, false) && get.value(c, player) >= 5);
      return hasGood ? "无距离限制使用一张手牌" : "摸两张牌";
    }).forResult();
    if (pick && pick.control === "无距离限制使用一张手牌") {
      player.addTempSkill("xymy_weideng_nodist");
      const u = await player.chooseToUse((c, p) => get.position(c) === "h" && lib.filter.cardEnabled(c, p, "forceEnable"), "微灯明火：无距离限制使用一张手牌").forResult();
      player.removeSkill("xymy_weideng_nodist");
      if (u && u.bool) usedCard = true;
    }
  }
  if (!usedCard && player.isIn()) {
    await player.draw(2);
  }
  if (!player.isIn()) return;
  const res = await player.chooseTarget(true, "微灯明火：令一名角色获得2枚“柔光”（至多4枚）").set("ai", (t) => -get.attitude(player, t)).forResult();
  if (res && res.targets && res.targets.length) {
    addRouguangMark(res.targets[0], 2);
  }
}

export const terraIberiaSamiHigashiTranslate = {
  xymy_liaoluan: "缭乱剑术",
  xymy_liaoluan_s1: "缭乱剑术",
  xymy_liaoluan_s2: "缭乱剑术",
  xymy_liaoluan_backup: "缭乱剑术",
  xymy_liaoluan_info: "转换技，①你使用/被伤害类牌指定目标时，目标可弃置/重铸一张基本牌令之无效；②目标含你的即时牌结算后，你可令来源获得1枚“毒”（被移去时流失1点体力，若为你则可改为熔铸一种类的所有牌）；③你可移去场上1枚“毒”以视为使用或打出一张牌。",
  xymy_du: "毒",
  xymy_du_info: "棘刺的“毒”标记：被移去时拥有者流失1点体力（若为棘刺可改为熔铸一个一级类型的所有牌）。",
  xymy_shenjingfushi: "神经腐蚀",
  xymy_shenjingfushi_info: "有角色流失体力后，你可选择一项：①将体力调整至2并摸调整值张牌；②摸两张牌并转换一次『缭乱剑术』。",

  xymy_huishou: "回首，断舍",
  xymy_huishou_info: "出牌阶段，你可失去一点体力并令场上一张装备失效或废除一名角色一个空置区域，然后目标角色交给你一张牌。",
  xymy_shouge: "收割，给养",
  xymy_shouge_info: "你进入濒死状态时，有失效装备、失效技能、被废除区域的角色可交给你一张牌令其一项恢复，然后你调整体力值与手牌数之和为X。（X为所有角色失效技能、失效装备和废除区域总数）",

  xymy_weideng: "微灯明火",
  xymy_weideng_src: "微灯明火",
  xymy_weideng_self: "微灯明火",
  xymy_weideng_nodist: "微灯明火",
  xymy_weideng_info: "锁定技，你每造成或受到1点伤害后，可以不受距离限制的使用一张手牌或摸两张牌，然后令一名角色获得2枚“柔光”。（至多4枚，拥有者手牌上限和攻击范围减少持有值，被移去时弃置等量牌，其弃牌阶段内不因此标记弃牌时移去一枚）",
  xymy_rouguang: "柔光",
  xymy_rouguang_disc_begin: "柔光",
  xymy_rouguang_disc_end: "柔光",
  xymy_rouguang_info: "至多4枚，手牌上限与攻击范围各减少持有值；被移去时弃置等量牌；弃牌阶段不因此标记弃牌时移去1枚。",
  xymy_qianfu: "浅缚",
  xymy_qianfu_info: "持有的标记达到上限、手牌数大于其体力值、未受伤的角色回合结束后，你可以获得其一张牌并执行自己任一技能中转折语后的效果，然后移去一名角色所有标记。",

  xymy_shouzuzhinu: "受诅之弩",
  xymy_shouzuzhinu_info: "锁定技，当其他角色抵消你，或你抵消装有武器牌的其他角色的牌时，需重铸一张伤害类牌，否则无法抵消。",
  xymy_yonghengshoulie: "永恒狩猎",
  xymy_yonghengshoulie_end: "永恒狩猎",
  xymy_yonghengshoulie_info: "每回合限两次，当有不因弃置而未造成伤害的伤害类牌进入弃牌堆后，你可以视为使用之，或在本回合结束后摸两张牌/将场上一张装备牌当做无视距离限制的【杀】使用。",

  xymy_wanshou: "万手成局",
  xymy_wanshou_reset: "万手成局",
  xymy_wanshou_info: "你成为伤害类牌的目标时，可交给来源X张牌令之对你无效；其可弃置包含交出牌的至少两张牌，令你调整体力值或手牌数与其相同，令该牌仍生效。（X为本回合此技能发动次数，至少为1）",
  xymy_manshou: "慢手有筹",
  xymy_manshou_track: "慢手有筹",
  xymy_manshou_info: "你的回合外，获得过你的牌的角色弃置牌时，你可①获得之②视为使用之中一半的牌（向上取整）。背水：失去1点体力。",

  xymy_xunxin: "寻心",
  xymy_xunxin_first: "寻心",
  xymy_xunxin_last: "寻心",
  xymy_xunxin_info: "每回合首次/最后被使用的牌的类型若为：基本牌，你弃置/获得弃牌堆中一张牌；锦囊牌，你翻面/其横置；装备牌，你/其失去一点体力。",
  xymy_mingji: "明己",
  xymy_mingji_track_losehp: "明己",
  xymy_mingji_reset: "明己",
  xymy_mingji_shield: "明己护盾",
  xymy_mingji_shield_info: "防止你下次受到的伤害（不可叠加）。",
  xymy_mingji_info: "每回合结束后，若你本回合：有牌被弃置，摸两张牌；武将牌反面向上，复原武将牌或使用两张手牌；失去体力，恢复一点体力或防止下次受到的伤害。",
};

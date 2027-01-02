/**
 * 再探泰拉 · 骑士之志（3人）+ 十二惊惶（7人）：共 10 名武将技能实现
 * 玛恩纳(c085)、焰尾(c086)、耀骑士临光(c087)、
 * 朔(c088)、望(c089)、令(c090)、黍(c091)、年(c092)、夕(c093)、余(c094)
 */
import { lib, game, ui, get, ai, _status } from "noname";

function getTurnKey() {
  return `${_status.currentPhase?.playerid || "none"}_${_status.currentPhase?.phaseNumber ?? 0}`;
}

function normalizeDrawnCards(res) {
  return Array.isArray(res) ? res : (res?.cards || []);
}

// ============================================================================
// 共享工具：玛恩纳转化/免限判定、望【瑕】操作、余【化权清】目标判定
// ============================================================================
function isMlynarConvertedOrExempt(useEvt, card, source, target) {
  if (!useEvt || !card) return false;
  // 1. 被转化（Q2：虚拟不算，必须有实体底牌转化成不同牌名/属性或多牌合一）
  const cs = useEvt.cards || [];
  if (cs.length > 0) {
    if (cs.length > 1) return true;
    const raw = cs[0];
    if (raw && (raw.name !== card.name || (get.nature(card) || "") !== (get.nature(raw) || ""))) {
      return true;
    }
  }
  // 2. 不受任一限制（技能/效果赋予的无距离、无次数等免限）
  if (useEvt._xymyBypassLimit || useEvt._xymyMlynarExempt || useEvt.addCount === false) return true;
  if (cs.some((c) => lib.xymyIsIgnited && lib.xymyIsIgnited(c))) return true;
  if (source) {
    if (target && game.checkMod(card, source, target, "unchanged", "targetInRange", source) === true) return true;
    if (game.checkMod(card, source, "unchanged", "cardUsable", source) === Infinity) return true;
  }
  return false;
}

const EQUIP_SLOT_META = [
  { key: "judge", label: "判定区", num: 0 },
  { key: "equip1", label: "武器栏", num: 1 },
  { key: "equip2", label: "防具栏", num: 2 },
  { key: "equip3", label: "+1马栏", num: 3 },
  { key: "equip4", label: "-1马栏", num: 4 },
  { key: "equip5", label: "宝物栏", num: 5 },
];

function getAvailableXiaSlots(target) {
  if (!target || !target.isIn()) return [];
  const slots = [];
  const hasJudgeXia = (target.getCards("j") || []).some((c) => c && c.name === "xymy_xia");
  if (!hasJudgeXia) slots.push(EQUIP_SLOT_META[0]);
  const eVcards = target.getVCards("e") || [];
  for (let i = 1; i < EQUIP_SLOT_META.length; i++) {
    const meta = EQUIP_SLOT_META[i];
    if (target.isDisabled && target.isDisabled(meta.num)) continue;
    const cur = eVcards.find((vc) => (vc._xymyVulcanSlot || get.subtype(vc)) === meta.key);
    if (cur && cur.name === "xymy_xia") continue;
    slots.push({ ...meta, existing: cur || null });
  }
  return slots;
}

async function placeXiaOnField(actor, promptPrefix = "策尽无遗") {
  const validTargets = game.filterPlayer((p) => p.isIn() && getAvailableXiaSlots(p).length > 0);
  if (!validTargets.length) return null;

  const tRes = await actor
    .chooseTarget(true, `${promptPrefix}：选择一名角色将【瑕】置入其区域内`, (c, p, t) => validTargets.includes(t))
    .set("ai", (t) => {
      const att = get.attitude(actor, t);
      const slots = getAvailableXiaSlots(t);
      // 敌方有装备可替换时优先替换敌方装备；否则按位置创造失气
      if (att < 0 && slots.some((s) => s.existing)) return 8;
      if (att < 0) return 5;
      return 3;
    })
    .forResult();
  if (!tRes || !tRes.bool || !tRes.targets || !tRes.targets.length) return null;
  const target = tRes.targets[0];
  const slots = getAvailableXiaSlots(target);
  if (!slots.length) return null;

  let pickedSlot = slots[0];
  if (slots.length > 1) {
    const controls = slots.map((s) => (s.existing ? `${s.label}（替换【${get.translation(s.existing.name)}】）` : `${s.label}（直接置入）`));
    const sRes = await actor
      .chooseControl(controls)
      .set("prompt", `${promptPrefix}：选择将【瑕】置入${get.translation(target)}的哪个位置`)
      .set("ai", () => {
        const att = get.attitude(actor, target);
        if (att < 0) {
          const repIdx = slots.findIndex((s) => s.existing);
          if (repIdx >= 0) return controls[repIdx];
        }
        return controls[0];
      })
      .forResult();
    const idx = controls.indexOf(sRes?.control);
    if (idx >= 0) pickedSlot = slots[idx];
  }

  const xia = game.createCard2("xymy_xia", "none", 0);
  const data = { up: [], down: [], slot: pickedSlot.key };
  xia._xymyXia = data;

  if (pickedSlot.key === "judge") {
    await target.addJudge(xia);
    game.log(actor, "将【瑕】置入了", target, "的判定区");
    return { owner: target, card: xia, slot: "judge", data };
  }

  // 若目标栏位已有装备，先将原装备置入弃牌堆实现替换
  if (pickedSlot.existing) {
    const oldCards = pickedSlot.existing.cards?.length ? pickedSlot.existing.cards.slice() : [pickedSlot.existing];
    await target.loseToDiscardpile(oldCards);
  }
  xia._xymyVulcanSlot = pickedSlot.key;
  const vcard = get.autoViewAs({ name: "xymy_xia", suit: "none", number: 0 }, [xia]);
  vcard._xymyVulcanSlot = pickedSlot.key;
  vcard._xymyXia = data;
  await target.equip(vcard);
  game.log(actor, "将【瑕】置入了", target, "的", pickedSlot.label);
  return { owner: target, card: xia, vcard, slot: pickedSlot.key, data };
}

async function putCardsOnXiaSide(xiaEntry, cards, side) {
  const list = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card");
  if (!xiaEntry || !xiaEntry.data || !list.length) return;
  if (typeof game.cardsGotoSpecial === "function") {
    await game.cardsGotoSpecial(list);
  } else {
    for (const c of list) ui.special.appendChild(c);
  }
  for (const c of list) {
    c._xymyXiaRef = xiaEntry.card;
    c._xymyXiaSide = side;
    xiaEntry.data[side].add(c);
  }
  const slotLabel = (EQUIP_SLOT_META.find((m) => m.key === xiaEntry.slot) || { label: "区域" }).label;
  game.log(
    "将",
    list,
    "置于",
    xiaEntry.owner,
    slotLabel,
    "的【瑕】",
    side === "up" ? "上侧（视为智囊牌）" : "下侧"
  );
  // 【瑕】第4条：每次有【瑕】一侧牌数增加，那张【瑕】下侧牌数大于上侧后，“望”弃置一张牌
  if (xiaEntry.data.down.length > xiaEntry.data.up.length) {
    const wangs = game.filterPlayer((p) => p.isIn() && p.hasSkill("xymy_cejinwuyi"));
    for (const w of wangs) {
      if (w.isIn() && (w.countCards("he") > 0 || w.hp > 0)) {
        await w.chooseToDiscard("he", 1, true, "【瑕】下侧牌数大于上侧：请弃置一张牌");
      }
    }
  }
}

function getAllSideCards(side) {
  const out = [];
  for (const entry of lib.xymyGetAllXias()) {
    for (const c of entry.data[side] || []) {
      if (c && get.itemtype(c) === "card") {
        out.push({ card: c, entry });
      }
    }
  }
  return out;
}

function getUsableTargetsForXiaCard(player, rawCard, side, usedSet) {
  const vcard = get.autoViewAs(
    {
      name: rawCard.name,
      nature: rawCard.nature,
      suit: get.suit(rawCard),
      number: get.number(rawCard),
      isCard: true,
      storage: side === "up" ? { xymyFromXiaUp: true } : {},
    },
    []
  );
  if (!lib.filter.cardEnabled(vcard, player, "forceEnable")) return [];
  const info = get.info(vcard);
  if (!info || info.notarget) return [];
  return game.filterPlayer((t) => {
    if (!t.isIn()) return false;
    const isSq = lib.xymyIsShiqi(t);
    if (side === "down" ? !isSq : isSq) return false;
    if (usedSet.has(t.playerid)) return false;
    return player.canUse(vcard, t, true);
  });
}

function isHuaquanqingTarget(player, target) {
  if (!player || !target || target === player || !target.isIn()) return false;
  return target.hp + (target.hujia || 0) >= target.maxHp || target.countCards("h") >= target.maxHp;
}

function isRealDamageCardForShuo(card) {
  if (!card) return false;
  if (!lib.xymyIsDamageClassCard(card)) return false;
  if (get.type(card) === "equip") return false;
  if (get.name(card) === "jiu") return false;
  return true;
}

// ============================================================================
// 夕【画境几重】辅助函数
// ============================================================================
function getXiHjjcSet(player) {
  const key = getTurnKey();
  if (!player.storage.xymy_hjjc_used || player.storage.xymy_hjjc_used.key !== key) {
    player.storage.xymy_hjjc_used = { key, set: new Set() };
  }
  return player.storage.xymy_hjjc_used.set;
}

function setXiEffState(useEvt, player, eff) {
  if (!useEvt || !player) return;
  useEvt._xymyXiEff = useEvt._xymyXiEff || {};
  useEvt._xymyXiEff[player.playerid] = Boolean(eff);
}

async function tryXiFlipToIneffective(player, useEvt, card) {
  if (!player || !player.isIn() || !card || !lib.xymyIsInstantCard(card)) return false;
  const used = getXiHjjcSet(player);
  if (used.has(card.name)) return false;
  const res = await player
    .chooseBool(`画境几重：【${get.translation(card)}】对你生效，是否失去1点体力令之对你无效？`)
    .set("ai", () => {
      const eff = get.effect(player, card, useEvt?.player || player, player);
      if (eff < 0 && player.hp > 1) return Math.abs(eff) >= 1.8;
      return false;
    })
    .forResult();
  if (!res || !res.bool) return false;
  used.add(card.name);
  player.logSkill("xymy_huajingjichong");
  await player.loseHp(1);
  setXiEffState(useEvt, player, false);
  return true;
}

async function tryXiFlipToEffective(player, useEvt, card) {
  if (!player || !player.isIn() || !card || !lib.xymyIsInstantCard(card)) return false;
  const used = getXiHjjcSet(player);
  if (used.has(card.name)) return false;
  const ptype = lib.xymyGetPrimaryType(card);
  if (!ptype) return false;
  const cand = player.getCards("he", (c) => lib.xymyGetPrimaryType(c) === ptype);
  if (!cand.length) return false;
  const res = await player
    .chooseCard(
      "he",
      1,
      (c) => lib.xymyGetPrimaryType(c) === ptype,
      `画境几重：【${get.translation(card)}】对你未生效，是否重铸一张${ptype === "basic" ? "基本" : "锦囊"}牌令之对你生效？`
    )
    .set("ai", (c) => {
      const eff = get.effect(player, card, useEvt?.player || player, player);
      if (eff > 0) return 8 - get.value(c, player);
      return -1;
    })
    .forResult();
  if (!res || !res.bool || !res.cards || !res.cards.length) return false;
  used.add(card.name);
  player.logSkill("xymy_huajingjichong");
  await player.recast(res.cards);
  setXiEffState(useEvt, player, true);
  return true;
}

function getPrintableInstantCards(player, opts = {}) {
  const { excludeNames = new Set(), ignoreUsable = false } = opts;
  const raw = lib.xymyGetPrintableCards();
  const out = [];
  for (const row of raw) {
    const cname = row[2];
    const nature = row[3] || "";
    if (!cname || excludeNames.has(cname)) continue;
    if (cname === "shan" || cname === "wuxie") continue;
    const info = lib.card[cname];
    if (!info || (info.type !== "basic" && info.type !== "trick") || info.notarget) continue;
    const vcard = get.autoViewAs({ name: cname, nature, isCard: true }, []);
    if (!lib.filter.cardEnabled(vcard, player, "forceEnable")) continue;
    if (!ignoreUsable && _status.currentPhase === player && player.isPhaseUsing()) {
      if ((cname === "sha" || cname === "jiu") && player.getCardUsable(vcard) <= 0) continue;
    }
    if (!game.hasPlayer((t) => t.isIn() && player.canUse(vcard, t, true))) continue;
    out.push(row);
  }
  return out;
}

// ============================================================================
// 技能定义总表
// ============================================================================
export const terraKnightsSuiSkills = {
  // ==========================================================================
  // 1. 玛恩纳 (xymy_c085)
  // ==========================================================================
  xymy_weikuanjie: {
    trigger: { global: "useCardToPlayer" },
    direct: true,
    filter(event, player) {
      const useEvt = event.getParent();
      if (!useEvt || useEvt.name !== "useCard") return false;
      if (!useEvt.targets || useEvt.targets.length !== 1) return false;
      if (useEvt._xymyWeikuanjieUsed) return false;
      return event.player === player || event.target === player;
    },
    async content(event, trigger, player) {
      const useEvt = trigger.getParent();
      const target = trigger.target;
      const isAssign = trigger.player === player;
      const isBecome = trigger.target === player;

      // Q1：自己对自己使用唯一目标牌时，二选一（取消之 / 无法响应）并蓄谋牌堆顶1张
      if (isAssign && isBecome) {
        const optCancel = "取消此牌目标并蓄谋牌堆顶1张牌";
        const optHit = "令此牌无法响应并蓄谋牌堆顶1张牌";
        const res = await player
          .chooseControl(optCancel, optHit, "cancel2")
          .set("prompt", `未宽解的悲哀：你指定且成为【${get.translation(trigger.card)}】的唯一目标，是否发动？`)
          .set("ai", () => {
            if (get.type(trigger.card) === "trick") return optHit;
            return "cancel2";
          })
          .forResult();
        if (!res || !res.control || res.control === "cancel2") return;
        useEvt._xymyWeikuanjieUsed = true;
        player.logSkill("xymy_weikuanjie", [player]);
        if (res.control === optCancel) {
          useEvt.targets.remove(player);
          useEvt.excluded.add(player);
        } else {
          useEvt.directHit.add(player);
          useEvt.nowuxie = true;
        }
        const top = get.cards(1);
        if (top.length) await lib.xymyXumou(player, top);
        return;
      }

      const special = isMlynarConvertedOrExempt(useEvt, trigger.card, trigger.player, target);
      let chooser;
      let mode; // "cancel" | "directHit"
      if (isAssign) {
        chooser = special ? player : target;
        mode = special ? "directHit" : "cancel";
      } else {
        chooser = player;
        mode = special ? "cancel" : "directHit";
      }

      const actionLabel = mode === "cancel" ? "取消此牌目标" : "令此牌无法响应";
      const res = await chooser
        .chooseBool(
          `未宽解的悲哀：是否${actionLabel}，并令${get.translation(player)}蓄谋牌堆顶一张牌？`
        )
        .set("ai", () => {
          const eff = get.effect(target, trigger.card, trigger.player, chooser);
          if (mode === "cancel") return eff < 0;
          if (chooser === player && isAssign) return eff < 0; // 玛恩纳打敌人 → 不可响应
          // 玛恩纳成为目标且无免限：若牌无害或可扛则蓄谋
          return eff >= -1 && player.hp >= 3;
        })
        .forResult();
      if (!res || !res.bool) return;
      useEvt._xymyWeikuanjieUsed = true;
      player.logSkill("xymy_weikuanjie", [target]);
      if (mode === "cancel") {
        useEvt.targets.remove(target);
        useEvt.excluded.add(target);
      } else {
        useEvt.directHit.add(target);
        useEvt.nowuxie = true;
      }
      const top = get.cards(1);
      if (top.length) await lib.xymyXumou(player, top);
    },
  },

  xymy_weizhaoyao: {
    trigger: { player: "phaseJudgeBegin" },
    priority: 20, // 严格早于 _xymy_xumou_prepare (-10)
    direct: true,
    group: ["xymy_weizhaoyao_consume", "xymy_weizhaoyao_nohujia", "xymy_weizhaoyao_unequip_end"],
    mod: {
      targetInRange(card, player) {
        if ((player.storage.xymy_wzy_free || 0) > 0) return true;
      },
      cardUsable(card, player) {
        if ((player.storage.xymy_wzy_free || 0) > 0) return Infinity;
      },
    },
    ai: {
      unequip: true,
      skillTagFilter(player) {
        return (player._xymyWzyUnequipActive || 0) > 0;
      },
    },
    async content(event, trigger, player) {
      // Q3 & Q4：弃置前计算 X = 判定区内伤害类牌数（含蓄谋牌中的伤害类牌）+ 1
      const judgeDmg = player.getCards("j").filter((c) => lib.xymyIsDamageClassCard(c)).length;
      const xumouList = Array.isArray(player.storage.xymy_xumou) ? player.storage.xymy_xumou : [];
      const xumouDmg = xumouList.filter((c) => lib.xymyIsDamageClassCard(c)).length;
      const X = judgeDmg + xumouDmg + 1;

      // 独立可选 1：下 X 张牌不受距离和次数限制（F1：叠加）
      const r1 = await player
        .chooseBool(`未照耀的荣光：是否令你使用的下${get.cnNumber(X)}张牌不受距离和次数限制？（当前判定区含蓄谋伤害类牌${judgeDmg + xumouDmg}张）`)
        .set("ai", () => true)
        .forResult();
      if (r1 && r1.bool) {
        player.logSkill("xymy_weizhaoyao");
        player.storage.xymy_wzy_free = (player.storage.xymy_wzy_free || 0) + X;
        player.markSkill("xymy_weizhaoyao_buff");
      }

      // 独立可选 2：弃置自己区域内（含可见蓄谋牌）任意张牌，令下 X 张牌无视防具和护甲（F1：叠加）
      const hej = player.getCards("hej");
      const xm = xumouList.slice();
      const total = hej.length + xm.length;
      if (total > 0) {
        const dialogParts = [`未照耀的荣光：是否弃置自己区域内（含蓄谋牌）任意张牌，令下${get.cnNumber(X)}张牌无视防具和护甲？`];
        if (xm.length) {
          dialogParts.push('<div class="text center">蓄谋牌（仅此刻对你可见，栈顶在右侧）</div>');
          dialogParts.push(xm);
        }
        const js = player.getCards("j");
        if (js.length) {
          dialogParts.push('<div class="text center">判定区</div>');
          dialogParts.push(js);
        }
        const es = player.getCards("e");
        if (es.length) {
          dialogParts.push('<div class="text center">装备区</div>');
          dialogParts.push(es);
        }
        const hs = player.getCards("h");
        if (hs.length) {
          dialogParts.push('<div class="text center">手牌区</div>');
          dialogParts.push(hs);
        }
        const xmNameCount = {};
        for (const c of xm) xmNameCount[c.name] = (xmNameCount[c.name] || 0) + 1;
        const r2 = await player
          .chooseButton(dialogParts, [1, total])
          .set("ai", (button) => {
            const c = button.link;
            if (xm.includes(c)) {
              // 优先弃置重名或不能用的蓄谋牌以防卡栈
              if (xmNameCount[c.name] > 1 || c.name === "shan" || c.name === "wuxie") return 12;
              return 1;
            }
            if (js.includes(c)) {
              if (c.name === "lebu" || c.name === "bingliang") return 15;
              return 2;
            }
            return 5 - get.value(c, player);
          })
          .forResult();
        if (r2 && r2.bool && r2.links && r2.links.length) {
          player.logSkill("xymy_weizhaoyao");
          const pickHej = r2.links.filter((c) => hej.includes(c));
          const pickXm = r2.links.filter((c) => xm.includes(c));
          if (pickHej.length) {
            await player.discard(pickHej);
          }
          if (pickXm.length) {
            for (const c of pickXm) {
              player.storage.xymy_xumou.remove(c);
              delete c._xymyFromXumou;
              delete c._xymyXumouOwner;
            }
            await game.cardsDiscard(pickXm);
            game.log(player, "弃置了", pickXm.length, "张蓄谋牌");
            if (!player.storage.xymy_xumou.length) player.unmarkSkill("xymy_xumou_zone");
            else player.markSkill("xymy_xumou_zone");
          }
          player.storage.xymy_wzy_pierce = (player.storage.xymy_wzy_pierce || 0) + X;
          player.markSkill("xymy_weizhaoyao_buff");
        }
      }
    },
  },
  xymy_weizhaoyao_buff: {
    marktext: "荣光",
    intro: {
      name: "未照耀的荣光",
      content(st, p) {
        const f = p.storage.xymy_wzy_free || 0;
        const pr = p.storage.xymy_wzy_pierce || 0;
        return `不受距离次数限制：剩余 ${f} 张 ｜ 无视防具和护甲：剩余 ${pr} 张`;
      },
    },
  },
  xymy_weizhaoyao_consume: {
    charlotte: true,
    trigger: { player: "useCard1" },
    priority: 30,
    forced: true,
    silent: true,
    filter(event, player) {
      return (player.storage.xymy_wzy_free || 0) > 0 || (player.storage.xymy_wzy_pierce || 0) > 0;
    },
    async content(event, trigger, player) {
      if ((player.storage.xymy_wzy_free || 0) > 0) {
        player.storage.xymy_wzy_free--;
        trigger.addCount = false;
        trigger._xymyBypassLimit = true;
      }
      if ((player.storage.xymy_wzy_pierce || 0) > 0) {
        player.storage.xymy_wzy_pierce--;
        trigger._xymyWzyPierce = true;
        player._xymyWzyUnequipActive = (player._xymyWzyUnequipActive || 0) + 1;
      }
      if ((player.storage.xymy_wzy_free || 0) <= 0 && (player.storage.xymy_wzy_pierce || 0) <= 0) {
        player.unmarkSkill("xymy_weizhaoyao_buff");
      } else {
        player.markSkill("xymy_weizhaoyao_buff");
      }
    },
  },
  xymy_weizhaoyao_unequip_end: {
    charlotte: true,
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event._xymyWzyPierce);
    },
    async content(event, trigger, player) {
      if ((player._xymyWzyUnequipActive || 0) > 0) {
        player._xymyWzyUnequipActive--;
      }
    },
  },
  xymy_weizhaoyao_nohujia: {
    charlotte: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.getParent("useCard", true)?._xymyWzyPierce);
    },
    async content(event, trigger) {
      trigger.nohujia = true;
    },
  },

  // ==========================================================================
  // 2. 焰尾 (xymy_c086)
  // ==========================================================================
  xymy_qianfengjianshu: {
    group: [
      "xymy_qianfengjianshu_track",
      "xymy_qianfengjianshu_collect",
      "xymy_qianfengjianshu_dmg",
      "xymy_qianfengjianshu_shan",
      "xymy_qianfengjianshu_clean",
    ],
  },
  xymy_qianfengjianshu_track: {
    charlotte: true,
    trigger: { global: ["useCardAfter", "respondAfter"] },
    forced: true,
    silent: true,
    filter(event) {
      if (!event.card || event.card.name !== "shan") return false;
      // Q5：仅收集非转化的实体【闪】
      if (!Array.isArray(event.cards) || event.cards.length !== 1 || event.cards[0].name !== "shan") return false;
      const shaEvt = event.getParent("useCard", true);
      return Boolean(shaEvt && shaEvt.card && shaEvt.card.name === "sha");
    },
    async content(event, trigger) {
      const shaEvt = trigger.getParent("useCard", true);
      if (!shaEvt) return;
      shaEvt._xymyQianfengShans = shaEvt._xymyQianfengShans || [];
      shaEvt._xymyQianfengShans.add(trigger.cards[0]);
    },
  },
  xymy_qianfengjianshu_collect: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      if (!event.card || event.card.name !== "sha") return false;
      if (event.player !== player && !(event.targets && event.targets.includes(player))) return false;
      const cur = player.getCards("j", (c) => c._xymyQianfengShan).length;
      if (cur >= 6) return false;
      const shans = (event._xymyQianfengShans || []).filter(
        (c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o")
      );
      return shans.length > 0;
    },
    async cost(event, trigger, player) {
      const cur = player.getCards("j", (c) => c._xymyQianfengShan).length;
      const room = Math.max(0, 6 - cur);
      const shans = (trigger._xymyQianfengShans || []).filter(
        (c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o")
      );
      if (!room || !shans.length) return;
      if (shans.length <= room) {
        const ok = await player
          .chooseBool(`前锋剑术：是否将本次【杀】结算中的${get.cnNumber(shans.length)}张【闪】置于你的判定区？（当前 ${cur}/6）`)
          .set("ai", () => true)
          .forResult();
        if (ok && ok.bool) event.result = { bool: true, cards: shans };
      } else {
        const pick = await player
          .chooseButton([`前锋剑术：选择至多${get.cnNumber(room)}张【闪】置于你的判定区（当前 ${cur}/6）`, shans], [1, room])
          .set("ai", () => 1)
          .forResult();
        if (pick && pick.bool && pick.links?.length) {
          event.result = { bool: true, cards: pick.links };
        }
      }
    },
    async content(event, trigger, player) {
      const list = event.cards || [];
      for (const c of list) {
        c._xymyQianfengShan = true;
        await player.addJudge(c);
      }
    },
  },
  xymy_qianfengjianshu_dmg: {
    trigger: { source: "damageBegin1" },
    filter(event, player) {
      return Boolean(
        event.card &&
        event.card.name === "sha" &&
        player.getCards("j", (c) => c._xymyQianfengShan).length >= 1
      );
    },
    async cost(event, trigger, player) {
      const pool = player.getCards("j", (c) => c._xymyQianfengShan);
      const res = await player
        .chooseButton([`前锋剑术：是否移去判定区1张【闪】令此【杀】对${get.translation(trigger.player)}伤害+1？`, pool], 1)
        .set("ai", () => (get.attitude(player, trigger.player) < 0 ? 5 : -1))
        .forResult();
      if (res && res.bool && res.links?.length) {
        event.result = { bool: true, cards: res.links };
      }
    },
    async content(event, trigger, player) {
      const picked = event.cards || [];
      if (!picked.length) return;
      for (const c of picked) delete c._xymyQianfengShan;
      await player.loseToDiscardpile(picked);
      trigger.num += 1;
    },
  },
  xymy_qianfengjianshu_shan: {
    enable: ["chooseToUse", "chooseToRespond"],
    viewAs: { name: "shan" },
    filterCard: () => false,
    selectCard: -1,
    prompt: "前锋剑术：移去判定区2张【闪】，视为使用或打出一张【闪】",
    viewAsFilter(player) {
      return player.getCards("j", (c) => c._xymyQianfengShan).length >= 2;
    },
    filter(event, player) {
      return (
        player.getCards("j", (c) => c._xymyQianfengShan).length >= 2 &&
        event.filterCard({ name: "shan", isCard: true }, player, event)
      );
    },
    async precontent(event, trigger, player) {
      const pool = player.getCards("j", (c) => c._xymyQianfengShan);
      let picked = pool.slice(0, 2);
      if (pool.length > 2) {
        const res = await player
          .chooseButton(["前锋剑术：选择移去判定区的2张【闪】", pool], 2, true)
          .set("ai", () => 1)
          .forResult();
        if (res && res.bool && res.links?.length === 2) picked = res.links;
      }
      for (const c of picked) delete c._xymyQianfengShan;
      await player.loseToDiscardpile(picked);
    },
    ai: {
      respondShan: true,
      skillTagFilter(player) {
        return player.getCards("j", (c) => c._xymyQianfengShan).length >= 2;
      },
    },
  },
  xymy_qianfengjianshu_clean: {
    charlotte: true,
    trigger: { player: "loseAfter" },
    forced: true,
    silent: true,
    filter(event) {
      if (event.type === "addJudge") return false;
      return (event.cards || []).some((c) => c && c._xymyQianfengShan);
    },
    async content(event, trigger) {
      for (const c of trigger.cards || []) {
        if (c && c._xymyQianfengShan) delete c._xymyQianfengShan;
      }
    },
  },

  xymy_yanxin: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      return player.countCards("hej") > 0 && game.countPlayer((p) => p !== player && p.isIn()) > 0;
    },
    async content(event, trigger, player) {
      const others = game.filterPlayer((p) => p !== player && p.isIn());
      const maxX = Math.min(player.countCards("hej"), others.length);
      if (maxX <= 0) return;

      const cRes = await player
        .chooseCard("hej", [1, maxX], true, `焰心：选择1～${maxX}张区域内牌熔铸，视为对等量角色各使用一张不受限制的刺【杀】`)
        .set("ai", (c) => {
          if (get.position(c) === "j") return 9;
          return 6 - get.value(c, player);
        })
        .forResult();
      if (!cRes || !cRes.bool || !cRes.cards?.length) return;
      const cards = cRes.cards;
      const X = cards.length;

      // 熔铸：弃置 X 张后摸 1 张
      const disc = player.discard(cards);
      disc._xymyIsRecastOrRongzhu = true;
      await disc;
      await player.draw(1);
      if (!player.isIn()) return;

      const aliveOthers = game.filterPlayer((p) => p !== player && p.isIn());
      if (!aliveOthers.length) return;
      let targets = aliveOthers.slice();
      if (aliveOthers.length > X) {
        const tRes = await player
          .chooseTarget(X, true, `焰心：选择${get.cnNumber(X)}名其他角色，各视为使用一张不受限制的刺【杀】`, (c, p, t) => t !== p)
          .set("ai", (t) => -get.attitude(player, t))
          .forResult();
        if (tRes && tRes.bool && tRes.targets?.length) targets = tRes.targets;
      }
      targets.sortBySeat(player);

      for (const t of targets) {
        if (!player.isIn() || !t.isIn()) continue;
        const vcard = { name: "sha", nature: "stab", isCard: true };
        if (!player.canUse(vcard, t, false)) continue;
        const useNext = player.useCard(vcard, t, false);
        useNext._xymyBypassLimit = true;
        await useNext;
        if (player.isIn() && useNext._xymyDealtDamage) {
          await player.draw(1);
        }
      }
    },
    ai: {
      order: 6,
      result: {
        player(player) {
          if (player.countCards("j") > 0) return 2;
          return player.countCards("h") >= 2 ? 1 : 0;
        },
      },
    },
  },

  // ==========================================================================
  // 3. 耀骑士临光 (xymy_c087)
  // ==========================================================================
  xymy_yaoyanghanshou: {
    enable: ["chooseToUse", "chooseToRespond"],
    position: "he",
    selectCard: [1, 3],
    filterCard: true,
    complexCard: true,
    complexSelect: true,
    prompt: "耀阳颔首：将1～3张牌视为雷【杀】使用或打出（伤害基值=基本牌数，目标数+锦囊牌数，含武器不可响应）",
    viewAs(cards) {
      const basicCnt = cards.filter((c) => lib.xymyGetPrimaryType(c) === "basic").length;
      const trickCnt = cards.filter((c) => lib.xymyGetPrimaryType(c) === "trick").length;
      const hasWeapon = cards.some((c) => get.subtype(c) === "equip1");
      return {
        name: "sha",
        nature: "thunder",
        storage: { xymyYaoyang: { basicCnt, trickCnt, hasWeapon } },
      };
    },
    viewAsFilter(player) {
      return player.countCards("he") > 0;
    },
    mod: {
      selectTarget(card, player, range) {
        const extra = card?.storage?.xymyYaoyang?.trickCnt || 0;
        if (extra > 0 && range[1] !== -1) {
          range[1] += extra;
        }
      },
    },
    check(card) {
      const t = lib.xymyGetPrimaryType(card);
      if (t === "basic") return 7 - get.value(card);
      if (get.subtype(card) === "equip1") return 6 - get.value(card);
      return 5 - get.value(card);
    },
    group: ["xymy_yaoyanghanshou_effect"],
    ai: {
      respondSha: true,
      order: 4.5,
      skillTagFilter(player) {
        return player.countCards("he") > 0;
      },
    },
  },
  xymy_yaoyanghanshou_effect: {
    charlotte: true,
    trigger: { player: "useCard1" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && event.card.storage && event.card.storage.xymyYaoyang);
    },
    async content(event, trigger) {
      const info = trigger.card.storage.xymyYaoyang;
      trigger.baseDamage = info.basicCnt;
      if (info.hasWeapon) {
        trigger.directHit.addArray(game.filterPlayer());
      }
    },
  },

  xymy_zhuyeshuoguang: {
    trigger: { global: "useCardToPlayer" },
    usable: 2,
    group: ["xymy_zhuyeshuoguang_track"],
    filter(event, player) {
      if (!lib.xymyIsDamageClassCard(event.card)) return false;
      // Q9：仅涉及其他角色的伤害类牌目标
      if (event.player === player && event.target !== player && event.target.isIn()) return true;
      if (event.target === player && event.player !== player && event.player.isIn()) return true;
      return false;
    },
    async cost(event, trigger, player) {
      const other = trigger.player === player ? trigger.target : trigger.player;
      const res = await player
        .chooseBool(
          `逐夜烁光：是否取消【${get.translation(trigger.card)}】对${get.translation(trigger.target)}的目标，令${get.translation(other)}视为对你使用伤害值为2的【决斗】？`
        )
        .set("ai", () => {
          const att = get.attitude(player, other);
          if (att >= 0) return false;
          const myShas = player.countCards("h", (c) => get.name(c) === "sha") + (player.hasSkill("xymy_yaoyanghanshou") ? 1 : 0);
          return myShas >= 1;
        })
        .forResult();
      if (res && res.bool) {
        event.result = { bool: true, targets: [other] };
      }
    },
    async content(event, trigger, player) {
      const other = event.targets[0];
      const useEvt = trigger.getParent();
      if (useEvt && useEvt.targets) {
        useEvt.targets.remove(trigger.target);
        useEvt.excluded.add(trigger.target);
      }
      if (!other || !other.isIn() || !player.isIn()) return;
      const duelCard = { name: "juedou", isCard: true };
      const duelNext = other.useCard(duelCard, player, false);
      duelNext.baseDamage = 2;
      duelNext._xymyZhuyeDuel = true;
      duelNext._xymyZhuyeHurt = [];
      await duelNext;

      const hurtList = duelNext._xymyZhuyeHurt || [];
      if (!hurtList.length) return;
      const hurt = hurtList[0];
      const otherSide = hurt === player ? other : player;
      if (hurt && hurt.isIn()) {
        await hurt.changeHujia(2);
      }
      if (otherSide && otherSide.isIn() && otherSide.countCards("h") < 4) {
        await otherSide.draw(4 - otherSide.countCards("h"));
      }
    },
  },
  xymy_zhuyeshuoguang_track: {
    charlotte: true,
    trigger: { global: "damageAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return event.num > 0 && Boolean(event.getParent("useCard", true)?._xymyZhuyeDuel);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u && Array.isArray(u._xymyZhuyeHurt)) {
        u._xymyZhuyeHurt.add(trigger.player);
      }
    },
  },

  // ==========================================================================
  // 4. 朔 (xymy_c088)
  // ==========================================================================
  xymy_zhige: {
    trigger: { global: "useCardToTarget" },
    group: ["xymy_zhige_reduce"],
    filter(event, player) {
      if (!isRealDamageCardForShuo(event.card)) return false;
      if (event.target !== player && !player.inRange(event.target)) return false;
      const useEvt = event.getParent();
      if (useEvt?._xymyZhigeTargets?.includes(event.target)) return false;
      const key = getTurnKey();
      const map = player.storage.xymy_zhige_turn?.key === key ? player.storage.xymy_zhige_turn.map : {};
      const rec = map[event.card.name] || { used: 0, limit: 1 };
      if (rec.used >= rec.limit) return false;
      const cardColor = get.color(event.card);
      if ((!cardColor || cardColor === "none") && !lib.xymyHasFullColor(player)) return false;
      return player.countCards("he", (c) => lib.xymySameColor(c, event.card, player)) > 0;
    },
    async cost(event, trigger, player) {
      const res = await player
        .chooseCard(
          "he",
          1,
          (c) => lib.xymySameColor(c, trigger.card, player),
          `止戈：是否重铸一张与【${get.translation(trigger.card)}】同色的牌，令其对${get.translation(trigger.target)}伤害-1？`
        )
        .set("ai", (c) => {
          if (get.attitude(player, trigger.target) <= 0) return -1;
          return 8 - get.value(c, player) + (lib.xymyMatchColor(c, "red", player) ? 2 : 0);
        })
        .forResult();
      if (res && res.bool && res.cards?.length) {
        event.result = { bool: true, cards: res.cards };
      }
    },
    async content(event, trigger, player) {
      const card = event.cards[0];
      const key = getTurnKey();
      if (!player.storage.xymy_zhige_turn || player.storage.xymy_zhige_turn.key !== key) {
        player.storage.xymy_zhige_turn = { key, map: {} };
      }
      const cname = trigger.card.name;
      const rec = player.storage.xymy_zhige_turn.map[cname] || { used: 0, limit: 1 };
      rec.used += 1;
      if (lib.xymyMatchColor(card, "red", player)) {
        rec.limit += 1;
      }
      player.storage.xymy_zhige_turn.map[cname] = rec;

      const useEvt = trigger.getParent();
      if (useEvt) {
        useEvt._xymyZhigeTargets = useEvt._xymyZhigeTargets || [];
        useEvt._xymyZhigeTargets.add(trigger.target);
        useEvt._xymyZhigeReduce = useEvt._xymyZhigeReduce || {};
        useEvt._xymyZhigeReduce[trigger.target.playerid] = (useEvt._xymyZhigeReduce[trigger.target.playerid] || 0) + 1;
      }
      await player.recast([card]);
    },
  },
  xymy_zhige_reduce: {
    charlotte: true,
    trigger: { global: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u._xymyZhigeReduce && u._xymyZhigeReduce[event.player.playerid] > 0);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      const pid = trigger.player.playerid;
      const dec = u._xymyZhigeReduce[pid] || 0;
      if (dec <= 0) return;
      u._xymyZhigeReduce[pid] = 0;
      trigger.num -= dec;
      if (trigger.num <= 0) trigger.cancel();
    },
  },

  xymy_mouwu: {
    locked: true,
    forced: true,
    trigger: { player: "useCardAfter" },
    mod: {
      attackRange(player, num) {
        return num + 1;
      },
    },
    filter(event) {
      return lib.xymyIsInstantCard(event.card) && !event._xymyDealtDamage;
    },
    async content(event, trigger, player) {
      const suit = get.suit(trigger.card, player);
      const hasSameSuit = suit && suit !== "none" && player.countCards("he", (c) => get.suit(c, player) === suit) > 0;
      const stabVcard = { name: "sha", nature: "stab", isCard: true };
      const hasTarget = game.hasPlayer((t) => t !== player && t.isIn() && player.canUse(stabVcard, t, false));
      const canOpt2 = hasSameSuit && hasTarget;

      const opt1 = "① 不计入次数限制并摸一张牌";
      const opt2 = "② 将至少一张同花色牌视为无距离次数限制的刺【杀】使用";
      let chosen = opt1;
      if (canOpt2) {
        const res = await player
          .chooseControl(opt1, opt2)
          .set("prompt", `谋武：【${get.translation(trigger.card)}】未造成伤害，请选择一项`)
          .set("ai", () => {
            const hasEnemy = game.hasPlayer((t) => t !== player && t.isIn() && get.attitude(player, t) < 0);
            if (hasEnemy && player.countCards("h") >= 3) return opt2;
            return opt1;
          })
          .forResult();
        if (res && res.control === opt2) chosen = opt2;
      }

      if (chosen === opt1) {
        const stat = player.getStat("card");
        const cname = trigger.card.name;
        if (trigger.addCount !== false && stat && stat[cname] > 0) {
          stat[cname]--;
        }
        await player.draw(1);
      } else {
        const pick = await player
          .chooseCardTarget({
            prompt: `谋武：选择至少一张${get.translation(suit)}牌视为无距离次数限制的刺【杀】使用`,
            position: "he",
            selectCard: [1, Infinity],
            filterCard: (c, p) => get.suit(c, p) === suit,
            filterTarget: (c, p, t) => t !== p && p.canUse(stabVcard, t, false),
            forced: true,
            ai1: (c) => 7 - get.value(c, player),
            ai2: (t) => -get.attitude(player, t),
          })
          .forResult();
        if (pick && pick.bool && pick.cards?.length && pick.targets?.length) {
          const vcard = {
            name: "sha",
            nature: "stab",
            suit,
            number: pick.cards.length === 1 ? get.number(pick.cards[0]) : 0,
          };
          const u = player.useCard(vcard, pick.cards, pick.targets[0], false);
          u._xymyBypassLimit = true;
          await u;
        }
      }
    },
  },

  // ==========================================================================
  // 5. 望 (xymy_c089) + 衍生牌【瑕】
  // ==========================================================================
  xymy_kongyuchoumou: {
    trigger: { player: "useCardAfter" },
    direct: true,
    filter(event, player) {
      const isZn = lib.xymyIsZhinang(event.card, player);
      const isBasic = get.type(event.card) === "basic";
      if (!isZn && !isBasic) return false;
      const key = getTurnKey();
      const rec = player.storage.xymy_kycm_used?.key === key
        ? player.storage.xymy_kycm_used
        : { key, up: new Set(), down: new Set() };
      if (isZn) {
        const downs = getAllSideCards("down");
        if (downs.some((x) => getUsableTargetsForXiaCard(player, x.card, "down", rec.down).length > 0)) return true;
      }
      if (isBasic) {
        const ups = getAllSideCards("up");
        if (ups.some((x) => getUsableTargetsForXiaCard(player, x.card, "up", rec.up).length > 0)) return true;
      }
      return false;
    },
    async content(event, trigger, player) {
      const key = getTurnKey();
      if (!player.storage.xymy_kycm_used || player.storage.xymy_kycm_used.key !== key) {
        player.storage.xymy_kycm_used = { key, up: new Set(), down: new Set() };
      }
      const rec = player.storage.xymy_kycm_used;
      const isZn = lib.xymyIsZhinang(trigger.card, player);
      const isBasic = get.type(trigger.card) === "basic";
      const modes = [];
      if (isZn) modes.push("down");
      if (isBasic) modes.push("up");

      for (const side of modes) {
        const usedSet = rec[side];
        const allItems = getAllSideCards(side).filter(
          (x) => getUsableTargetsForXiaCard(player, x.card, side, usedSet).length > 0
        );
        if (!allItems.length) continue;

        const sideLabel = side === "down" ? "下侧（对“失气”角色）" : "上侧（对非“失气”角色）";
        const bRes = await player
          .chooseButton([`空余筹谋：是否选择一张【瑕】${sideLabel}的牌重铸并视为使用？`, allItems.map((x) => x.card)])
          .set("ai", (btn) => get.value(btn.link, player))
          .forResult();
        if (!bRes || !bRes.bool || !bRes.links?.length) continue;

        const chosenCard = bRes.links[0];
        const item = allItems.find((x) => x.card === chosenCard);
        if (!item) continue;

        const targets = getUsableTargetsForXiaCard(player, chosenCard, side, usedSet);
        if (!targets.length) continue;
        let target = targets[0];
        if (targets.length > 1) {
          const tRes = await player
            .chooseTarget(true, `空余筹谋：选择对哪名${side === "down" ? "“失气”" : "非“失气”"}角色使用【${get.translation(chosenCard)}】`, (c, p, t) => targets.includes(t))
            .set("ai", (t) => get.effect(t, chosenCard, player, player))
            .forResult();
          if (tRes && tRes.bool && tRes.targets?.length) target = tRes.targets[0];
        }

        player.logSkill("xymy_kongyuchoumou", [target]);
        usedSet.add(target.playerid);

        // 从【瑕】侧移除 → 重铸（望摸1张）→ 视为使用虚拟 B（保留原花色点数）
        item.entry.data[side].remove(chosenCard);
        delete chosenCard._xymyXiaRef;
        delete chosenCard._xymyXiaSide;
        await game.cardsDiscard([chosenCard]);
        game.log(player, "重铸了【瑕】", side === "up" ? "上侧" : "下侧", "的", chosenCard);
        await player.draw(1);
        if (!player.isIn() || !target.isIn()) continue;

        const vcard = get.autoViewAs(
          {
            name: chosenCard.name,
            nature: chosenCard.nature,
            suit: get.suit(chosenCard),
            number: get.number(chosenCard),
            isCard: true,
            storage: side === "up" ? { xymyFromXiaUp: true } : {},
          },
          []
        );
        if (side === "up") vcard._xymyFromXiaUp = true;
        const useNext = player.useCard(vcard, target, false);
        useNext._xymyWangRecasted = true;
        useNext._xymyWangRecastCards = [chosenCard];
        await useNext;
      }
    },
  },

  xymy_cejinwuyi: {
    locked: true,
    group: [
      "xymy_cejinwuyi_recast_use",
      "xymy_cejinwuyi_recast_respond",
      "xymy_cejinwuyi_place_xia",
      "xymy_cejinwuyi_put_side",
      "xymy_cejinwuyi_equiv_draw",
      "xymy_cejinwuyi_equiv_cdiscard",
      "xymy_cejinwuyi_equiv_discard",
      "xymy_cejinwuyi_equiv_recover",
      "xymy_cejinwuyi_equiv_losehp",
      "xymy_cejinwuyi_equiv_dmg",
      "xymy_cejinwuyi_equiv_chp",
    ],
  },
  // Q12 + F3①：使用即时牌时先重铸，保留原牌花色点数视为使用虚拟牌
  xymy_cejinwuyi_recast_use: {
    charlotte: true,
    trigger: { player: "useCardBefore" },
    priority: 100, // 低于 _xymy_track_mingzhi_use (200)
    forced: true,
    locked: true,
    filter(event) {
      return (
        !event._xymyWangRecasted &&
        lib.xymyIsInstantCard(event.card) &&
        Array.isArray(event.cards) &&
        event.cards.length > 0
      );
    },
    async content(event, trigger, player) {
      const origCards = trigger.cards.slice();
      const suit = get.suit(trigger.card, player);
      const number = get.number(trigger.card, player);
      trigger._xymyWangRecasted = true;
      trigger._xymyWangRecastCards = origCards;
      trigger.cards = [];
      trigger.card = get.autoViewAs(
        {
          name: trigger.card.name,
          nature: trigger.card.nature,
          suit,
          number,
          isCard: true,
          storage: trigger.card.storage,
        },
        []
      );
      const disc = player.discard(origCards);
      disc._xymyIsRecastOrRongzhu = true;
      disc._xymyNoEquiv = true;
      await disc;
      await player.draw(origCards.length);
    },
  },
  xymy_cejinwuyi_recast_respond: {
    charlotte: true,
    trigger: { player: "respondBefore" },
    priority: 100,
    forced: true,
    locked: true,
    filter(event) {
      return (
        !event._xymyWangRecasted &&
        lib.xymyIsInstantCard(event.card) &&
        Array.isArray(event.cards) &&
        event.cards.length > 0
      );
    },
    async content(event, trigger, player) {
      const origCards = trigger.cards.slice();
      const suit = get.suit(trigger.card, player);
      const number = get.number(trigger.card, player);
      trigger._xymyWangRecasted = true;
      trigger._xymyWangRecastCards = origCards;
      trigger.cards = [];
      trigger.card = get.autoViewAs(
        {
          name: trigger.card.name,
          nature: trigger.card.nature,
          suit,
          number,
          isCard: true,
          storage: trigger.card.storage,
        },
        []
      );
      const disc = player.discard(origCards);
      disc._xymyIsRecastOrRongzhu = true;
      disc._xymyNoEquiv = true;
      await disc;
      await player.draw(origCards.length);
    },
  },
  // Q14：每回合全场各一级类型首张牌结算后，将【瑕】置入角色区域内
  xymy_cejinwuyi_place_xia: {
    trigger: { global: "useCardAfter" },
    priority: 10,
    forced: true,
    locked: true,
    filter(event, player) {
      const ptype = lib.xymyGetPrimaryType(event.card);
      if (!ptype) return false;
      const key = getTurnKey();
      const rec = player.storage.xymy_xia_types;
      if (rec && rec.key === key && rec.set.has(ptype)) return false;
      return game.hasPlayer((p) => p.isIn() && getAvailableXiaSlots(p).length > 0);
    },
    async content(event, trigger, player) {
      const ptype = lib.xymyGetPrimaryType(trigger.card);
      const key = getTurnKey();
      if (!player.storage.xymy_xia_types || player.storage.xymy_xia_types.key !== key) {
        player.storage.xymy_xia_types = { key, set: new Set() };
      }
      if (player.storage.xymy_xia_types.set.has(ptype)) return;
      player.storage.xymy_xia_types.set.add(ptype);
      await placeXiaOnField(player, "策尽无遗");
    },
  },
  // Q15：非延时类锦囊被使用后，使用者可置于场上某张【瑕】的一侧（含望重铸底牌）
  xymy_cejinwuyi_put_side: {
    trigger: { global: "useCardAfter" },
    priority: 5,
    direct: true,
    filter(event) {
      if (get.type(event.card) !== "trick") return false;
      if (!event.player || !event.player.isIn()) return false;
      if (!lib.xymyGetAllXias().length) return false;
      const raw = (event.cards && event.cards.length ? event.cards : event._xymyWangRecastCards) || [];
      return raw.some((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
    },
    async content(event, trigger, player) {
      const user = trigger.player;
      const xias = lib.xymyGetAllXias();
      if (!xias.length) return;
      const raw = (trigger.cards && trigger.cards.length ? trigger.cards : trigger._xymyWangRecastCards) || [];
      const avail = raw.filter((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
      if (!avail.length) return;

      const ok = await user
        .chooseBool(`策尽无遗：是否将【${get.translation(trigger.card)}】置于场上某张【瑕】的一侧？`)
        .set("ai", () => {
          if (user === player || get.attitude(user, player) > 0) return true;
          // 敌方如果能让某张【瑕】下侧>上侧迫使望弃牌，也倾向放入下侧
          return xias.some((x) => x.data.down.length + 1 > x.data.up.length);
        })
        .forResult();
      if (!ok || !ok.bool) return;

      let chosenXia = xias[0];
      if (xias.length > 1) {
        const labels = xias.map((x, idx) => {
          const sl = (EQUIP_SLOT_META.find((m) => m.key === x.slot) || { label: "区域" }).label;
          return `${idx + 1}. ${get.translation(x.owner)}·${sl}（上${x.data.up.length}/下${x.data.down.length}）`;
        });
        const xRes = await user
          .chooseControl(labels)
          .set("prompt", "策尽无遗：选择置入哪张【瑕】")
          .set("ai", () => labels[0])
          .forResult();
        const i = labels.indexOf(xRes?.control);
        if (i >= 0) chosenXia = xias[i];
      }

      const optUp = "上侧（视为智囊牌）";
      const optDown = "下侧（若下侧>上侧令望弃1牌）";
      const sRes = await user
        .chooseControl(optUp, optDown)
        .set("prompt", "策尽无遗：选择置于【瑕】的哪一侧")
        .set("ai", () => {
          if (user === player || get.attitude(user, player) > 0) {
            return chosenXia.data.down.length + 1 > chosenXia.data.up.length ? optUp : optUp;
          }
          return optDown;
        })
        .forResult();
      const side = sRes?.control === optDown ? "down" : "up";
      await putCardsOnXiaSide(chosenXia, avail, side);
    },
  },
  // 手牌与体力等价 1：摸牌 → 增加体力（受体力上限限制）
  xymy_cejinwuyi_equiv_draw: {
    charlotte: true,
    trigger: { player: "drawBegin" },
    direct: true,
    filter(event, player) {
      return !event._xymyEquivDone && event.num > 0 && player.hp < player.maxHp;
    },
    async content(event, trigger, player) {
      const maxK = Math.min(trigger.num, player.maxHp - player.hp);
      if (maxK <= 0) return;
      const opts = ["正常摸牌"];
      for (let k = 1; k <= maxK; k++) opts.push(`改增${k}点体力（摸${trigger.num - k}张）`);
      const res = await player
        .chooseControl(opts)
        .set("prompt", `策尽无遗（手牌与体力等价）：本次摸${trigger.num}张牌，是否将其中部分改为增加等量体力？`)
        .set("ai", () => {
          if (player.hp <= 1) return opts[Math.min(maxK, 2)];
          if (player.hp < player.maxHp && player.countCards("h") >= 3) return opts[1];
          return opts[0];
        })
        .forResult();
      const k = opts.indexOf(res?.control);
      if (k > 0) {
        trigger._xymyEquivDone = true;
        trigger.num -= k;
        await player.changeHp(k, false);
        game.log(player, "发动【策尽无遗】，将摸", k, "张牌改为增加", k, "点体力");
      }
    },
  },
  // 手牌与体力等价 2：选弃牌（含弃牌阶段、技能弃牌）→ 减小体力
  xymy_cejinwuyi_equiv_cdiscard: {
    charlotte: true,
    trigger: { player: "chooseToDiscardBefore" },
    direct: true,
    filter(event, player) {
      if (event._xymyEquivDone || event._xymyNoEquiv) return false;
      if (!event.forced) return false;
      const sel = event.selectCard;
      const req = typeof sel === "number" ? sel : (Array.isArray(sel) ? sel[0] : 1);
      return req > 0 && player.hp > 0;
    },
    async content(event, trigger, player) {
      const sel = trigger.selectCard;
      const req = typeof sel === "number" ? sel : (Array.isArray(sel) ? sel[0] : 1);
      const maxK = Math.min(req, player.hp);
      if (maxK <= 0) return;
      const opts = ["正常弃牌"];
      for (let k = 1; k <= maxK; k++) opts.push(`改减${k}点体力（少弃${k}张）`);
      const res = await player
        .chooseControl(opts)
        .set("prompt", `策尽无遗（手牌与体力等价）：须弃置${req}张牌，是否改以减小体力代替部分或全部？`)
        .set("ai", () => {
          if (player.countCards("h") < req && player.hp > 1) {
            return opts[Math.min(maxK, Math.min(req - player.countCards("h"), player.hp - 1))];
          }
          return opts[0];
        })
        .forResult();
      const k = opts.indexOf(res?.control);
      if (k > 0) {
        trigger._xymyEquivDone = true;
        await player.changeHp(-k, false);
        game.log(player, "发动【策尽无遗】，减小", k, "点体力代替弃置等量牌");
        if (player.hp <= 0 && player.isIn()) await player.dying();
        if (typeof sel === "number") {
          trigger.selectCard = sel - k;
        } else if (Array.isArray(sel)) {
          trigger.selectCard = [Math.max(0, sel[0] - k), Math.max(0, sel[1] - k)];
        }
        const newReq = typeof trigger.selectCard === "number" ? trigger.selectCard : trigger.selectCard[0];
        if (newReq <= 0) {
          trigger.result = { bool: true, cards: [] };
          trigger.cancel();
        }
      }
    },
  },
  // 手牌与体力等价 3：直接被动弃置手牌（如过河拆桥弃你手牌）→ 减小体力保牌
  xymy_cejinwuyi_equiv_discard: {
    charlotte: true,
    trigger: { player: "discardBefore" },
    direct: true,
    filter(event, player) {
      if (event._xymyEquivDone || event._xymyNoEquiv || event._xymyIsRecastOrRongzhu) return false;
      if (event.getParent()?.name === "chooseToDiscard") return false;
      const hs = (event.cards || []).filter((c) => get.position(c) === "h");
      return hs.length > 0 && player.hp > 0;
    },
    async content(event, trigger, player) {
      const hs = (trigger.cards || []).filter((c) => get.position(c) === "h");
      const maxK = Math.min(hs.length, player.hp);
      if (maxK <= 0) return;
      const opts = ["正常弃牌"];
      for (let k = 1; k <= maxK; k++) opts.push(`改减${k}点体力（保住${k}张手牌）`);
      const res = await player
        .chooseControl(opts)
        .set("prompt", `策尽无遗（手牌与体力等价）：有${hs.length}张手牌将被弃置，是否改以减小体力代替？`)
        .set("ai", () => opts[0])
        .forResult();
      const k = opts.indexOf(res?.control);
      if (k > 0) {
        trigger._xymyEquivDone = true;
        const keep = hs.slice(0, k);
        for (const c of keep) trigger.cards.remove(c);
        await player.changeHp(-k, false);
        game.log(player, "发动【策尽无遗】，减小", k, "点体力代替弃置", k, "张手牌");
        if (player.hp <= 0 && player.isIn()) await player.dying();
        if (!trigger.cards.length) trigger.cancel();
      }
    },
  },
  // 手牌与体力等价 4：回复体力 → 摸牌
  xymy_cejinwuyi_equiv_recover: {
    charlotte: true,
    trigger: { player: "recoverBefore" },
    direct: true,
    filter(event) {
      return !event._xymyEquivDone && event.num > 0;
    },
    async content(event, trigger, player) {
      const maxK = trigger.num;
      const opts = ["正常回复体力"];
      for (let k = 1; k <= maxK; k++) opts.push(`改摸${k}张牌（回复${maxK - k}点体力）`);
      const res = await player
        .chooseControl(opts)
        .set("prompt", `策尽无遗（手牌与体力等价）：本次回复${maxK}点体力，是否改为摸等量牌？`)
        .set("ai", () => (player.hp >= 2 && player.countCards("h") <= 1 ? opts[1] : opts[0]))
        .forResult();
      const k = opts.indexOf(res?.control);
      if (k > 0) {
        trigger._xymyEquivDone = true;
        trigger.num -= k;
        const dNext = player.draw(k);
        dNext._xymyEquivDone = true;
        await dNext;
        game.log(player, "发动【策尽无遗】，将回复", k, "点体力改为摸", k, "张牌");
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },
  // 手牌与体力等价 5：失去体力 → 弃置手牌
  xymy_cejinwuyi_equiv_losehp: {
    charlotte: true,
    trigger: { player: "loseHpBefore" },
    direct: true,
    filter(event, player) {
      return !event._xymyEquivDone && event.num > 0 && player.countCards("h") > 0;
    },
    async content(event, trigger, player) {
      const maxK = Math.min(trigger.num, player.countCards("h"));
      const res = await player
        .chooseCard("h", [1, maxK], `策尽无遗（手牌与体力等价）：将失去${trigger.num}点体力，可弃置至多${maxK}张手牌代替`)
        .set("ai", (c) => (player.hp <= trigger.num ? 10 - get.value(c, player) : 5 - get.value(c, player)))
        .forResult();
      if (res && res.bool && res.cards?.length) {
        trigger._xymyEquivDone = true;
        const k = res.cards.length;
        const disc = player.discard(res.cards);
        disc._xymyNoEquiv = true;
        await disc;
        trigger.num -= k;
        game.log(player, "发动【策尽无遗】，弃置", k, "张手牌代替失去等量体力");
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },
  // 手牌与体力等价 6：受到伤害实际扣血部分 → 弃置手牌代替（仍视为受过伤害，F3②）
  xymy_cejinwuyi_equiv_dmg: {
    charlotte: true,
    trigger: { player: "damageBegin4" },
    direct: true,
    filter(event, player) {
      if (event._xymyEquivDone || event.num <= 0) return false;
      const armor = player.hasSkillTag("nohujia") || event.nohujia ? 0 : (player.hujia || 0);
      const hpLoss = Math.max(0, event.num - armor);
      return hpLoss > 0 && player.countCards("h") > 0;
    },
    async content(event, trigger, player) {
      const armor = player.hasSkillTag("nohujia") || trigger.nohujia ? 0 : (player.hujia || 0);
      const hpLoss = Math.max(0, trigger.num - armor);
      const maxK = Math.min(hpLoss, player.countCards("h"));
      if (maxK <= 0) return;
      const res = await player
        .chooseCard("h", [1, maxK], `策尽无遗（手牌与体力等价）：本次伤害将扣减${hpLoss}点体力，可弃置至多${maxK}张手牌代替扣血`)
        .set("ai", (c) => (hpLoss >= player.hp ? 12 - get.value(c, player) : 6 - get.value(c, player)))
        .forResult();
      if (res && res.bool && res.cards?.length) {
        trigger._xymyEquivDone = true;
        const k = res.cards.length;
        const disc = player.discard(res.cards);
        disc._xymyNoEquiv = true;
        await disc;
        trigger._xymyEquivPaidHp = (trigger._xymyEquivPaidHp || 0) + k;
        game.log(player, "发动【策尽无遗】，弃置", k, "张手牌代替本次伤害扣血");
      }
    },
  },
  xymy_cejinwuyi_equiv_chp: {
    charlotte: true,
    trigger: { player: "changeHpBefore" },
    priority: 100,
    forced: true,
    silent: true,
    filter(event) {
      const dmg = event.getParent("damage", true);
      return Boolean(dmg && dmg._xymyEquivPaidHp > 0 && event.num < 0);
    },
    async content(event, trigger) {
      const dmg = trigger.getParent("damage", true);
      const paid = dmg._xymyEquivPaidHp || 0;
      dmg._xymyEquivPaidHp = 0;
      trigger.num = Math.min(0, trigger.num + paid);
      if (trigger.num === 0) trigger.cancel();
    },
  },

  // ==========================================================================
  // 6. 令 (xymy_c090)
  // ==========================================================================
  xymy_seqiluandong: {
    trigger: { player: ["phaseDrawBegin", "phaseUseBegin", "phaseDiscardBegin"] },
    direct: true,
    group: ["xymy_seqiluandong_track_gain"],
    filter(event, player) {
      return getPrintableInstantCards(player, { excludeNames: new Set(["jiu"]) }).length > 0;
    },
    async content(event, trigger, player) {
      const list = getPrintableInstantCards(player, { excludeNames: new Set(["jiu"]) });
      if (!list.length) return;
      const bRes = await player
        .chooseButton(["瑟起峦动：是否视为使用任意一张非【酒】的即时牌？", [list, "vcard"]])
        .set("ai", (button) => {
          const name = button.link[2];
          if (name === "wuzhong") return 10;
          if (name === "xymy_dongzhu") return 9.5;
          if (name === "tao" && player.isDamaged()) return 9;
          if (name === "sha") return 6;
          return 4;
        })
        .forResult();
      if (!bRes || !bRes.bool || !bRes.links?.length) return;
      const picked = bRes.links[0];
      const vcard = get.autoViewAs({ name: picked[2], nature: picked[3] || "", isCard: true }, []);

      player.logSkill("xymy_seqiluandong");
      const addCount = trigger.name === "phaseUse";
      const uRes = await player.chooseUseTarget({ card: vcard, forced: false, addCount }).forResult();
      if (!uRes || !uRes.bool) return;
      const usedEvt = player.getHistory("useCard").slice(-1)[0];
      const gained = (usedEvt && usedEvt._xymySeqiGained) || [];

      if (!player.isIn()) return;
      const jres = await player.judge().forResult();
      if (!player.isIn()) return;
      const sameType = jres?.card && lib.xymyGetPrimaryType(vcard) === lib.xymyGetPrimaryType(jres.card);
      if (sameType) {
        // Q17 & Q18：直接进入“酩酊”状态，不叠加
        player.storage.jiu = 1;
        player.addSkill("jiu");
        game.addVideo("jiuNode", player, true);
        game.log(player, "判定类型相同，进入了“酩酊”状态");
      } else {
        const stillInHand = gained.filter((c) => get.itemtype(c) === "card" && player.getCards("h").includes(c));
        if (stillInHand.length > 0) {
          await player.chooseToDiscard("h", 1, true, (c) => stillInHand.includes(c), "瑟起峦动：判定类型不同，弃置一张以此法获得的牌");
        }
      }
    },
  },
  xymy_seqiluandong_track_gain: {
    charlotte: true,
    trigger: { player: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      const seqi = event.getParent("xymy_seqiluandong", true);
      if (!seqi || seqi.player !== player) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && lib.xymyGetGainedCards(event, player).length > 0);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      if (!u) return;
      u._xymySeqiGained = u._xymySeqiGained || [];
      u._xymySeqiGained.addArray(lib.xymyGetGainedCards(trigger, player));
    },
  },

  xymy_chengxingduzhuo: {
    locked: true,
    ai: { jiuSustain: true },
    group: [
      "xymy_chengxingduzhuo_jiu_gain",
      "xymy_chengxingduzhuo_jiu_start",
      "xymy_chengxingduzhuo_end",
      "xymy_chengxingduzhuo_cap",
      "xymy_chengxingduzhuo_suit",
    ],
    mod: {
      targetInRange(card, player) {
        if (!player.hasSkill("jiu")) return;
        const suit = get.suit(card, player);
        if (!suit || suit === "none") return;
        const key = getTurnKey();
        const used = player.storage.xymy_cxdz_suits?.key === key ? player.storage.xymy_cxdz_suits.set : null;
        if (!used || !used.has(suit)) return true;
      },
      cardUsable(card, player) {
        if (!player.hasSkill("jiu")) return;
        const suit = get.suit(card, player);
        if (!suit || suit === "none") return;
        const key = getTurnKey();
        const used = player.storage.xymy_cxdz_suits?.key === key ? player.storage.xymy_cxdz_suits.set : null;
        if (!used || !used.has(suit)) return Infinity;
      },
    },
  },
  xymy_chengxingduzhuo_jiu_gain: {
    trigger: { player: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    locked: true,
    filter(event, player) {
      const cs = lib.xymyGetGainedCards(event, player);
      return cs.some((c) => get.name(c, player) === "jiu" && player.getCards("h").includes(c));
    },
    async content(event, trigger, player) {
      const jius = lib.xymyGetGainedCards(trigger, player).filter((c) => get.name(c, player) === "jiu" && player.getCards("h").includes(c));
      if (!jius.length) return;
      await player.discard(jius);
      await player.draw(jius.length * 2);
    },
  },
  xymy_chengxingduzhuo_jiu_start: {
    // Q19：起始手牌中的【酒】也触发弃置并摸两张牌
    trigger: { global: "gameDrawAfter" },
    forced: true,
    locked: true,
    filter(event, player) {
      return player.countCards("h", (c) => get.name(c, player) === "jiu") > 0;
    },
    async content(event, trigger, player) {
      const jius = player.getCards("h", (c) => get.name(c, player) === "jiu");
      if (!jius.length) return;
      await player.discard(jius);
      await player.draw(jius.length * 2);
    },
  },
  xymy_chengxingduzhuo_end: {
    trigger: { player: "phaseBeginStart" },
    forced: true,
    locked: true,
    filter(event, player) {
      return player.hasSkill("jiu");
    },
    async content(event, trigger, player) {
      game.broadcastAll((p) => p.removeSkill("jiu"), player);
      game.addVideo("jiuNode", player, false);
      game.log(player, "的“酩酊”状态结束了");
    },
  },
  xymy_chengxingduzhuo_cap: {
    charlotte: true,
    trigger: { player: "useCardBefore" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      return (player.storage.jiu || 0) > 1;
    },
    async content(event, trigger, player) {
      // Q18：酩酊【杀】加伤不叠加，恒为+1
      player.storage.jiu = 1;
    },
  },
  xymy_chengxingduzhuo_suit: {
    charlotte: true,
    trigger: { player: "useCard1" },
    priority: 25,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      const suit = get.suit(trigger.card, player);
      if (!suit || suit === "none") return;
      const key = getTurnKey();
      if (!player.storage.xymy_cxdz_suits || player.storage.xymy_cxdz_suits.key !== key) {
        player.storage.xymy_cxdz_suits = { key, set: new Set() };
      }
      if (!player.storage.xymy_cxdz_suits.set.has(suit)) {
        player.storage.xymy_cxdz_suits.set.add(suit);
        if (player.hasSkill("jiu")) {
          trigger.addCount = false;
          trigger._xymyBypassLimit = true;
        }
      }
    },
  },

  // ==========================================================================
  // 7. 黍 (xymy_c091)
  // ==========================================================================
  xymy_jinxianji: {
    enable: "phaseUse",
    usable: 2,
    position: "he",
    filterCard: true,
    selectCard: 1,
    filterTarget(card, player, target) {
      return target !== player && target.isDamaged();
    },
    selectTarget: 1,
    check(card) {
      return 6 - get.value(card);
    },
    async content(event, trigger, player) {
      const target = event.target;
      if (!target || !target.isIn()) return;
      const allOpts = ["① 摸两张牌", "② 回复一点体力", "③ 获得一点护甲"];
      const r1 = await target
        .chooseControl(allOpts)
        .set("prompt", `尽献己：请选择一项执行（执行后可令${get.translation(player)}执行未执行的一项）`)
        .set("ai", () => {
          if (target.hp <= 1) return allOpts[1];
          if (target.countCards("h") <= 1) return allOpts[0];
          return allOpts[1];
        })
        .forResult();
      const pick1 = allOpts.includes(r1?.control) ? r1.control : allOpts[0];
      if (pick1 === allOpts[0]) {
        const dr = await target.draw(2).forResult();
        const got = normalizeDrawnCards(dr).filter((c) => target.getCards("h").includes(c));
        if (got.length && player.hasSkill("xymy_luozhongsheng")) lib.xymyRevealHand(target, got);
      } else if (pick1 === allOpts[1]) {
        await target.recover(1);
      } else {
        await target.changeHujia(1);
      }

      if (!target.isIn() || !player.isIn()) return;
      const remOpts = allOpts.filter((o) => o !== pick1);
      const r2 = await target
        .chooseControl(...remOpts, "cancel2")
        .set("prompt", `尽献己：是否令${get.translation(player)}执行未执行的一项？`)
        .set("ai", () => {
          if (get.attitude(target, player) <= 0) return "cancel2";
          if (player.isDamaged() && remOpts.includes(allOpts[1])) return allOpts[1];
          if (remOpts.includes(allOpts[0])) return allOpts[0];
          return remOpts[0];
        })
        .forResult();
      if (!r2 || !r2.control || r2.control === "cancel2") return;
      if (r2.control === allOpts[0]) {
        await player.draw(2);
      } else if (r2.control === allOpts[1]) {
        await player.recover(1);
      } else if (r2.control === allOpts[2]) {
        await player.changeHujia(1);
      }
    },
    ai: {
      order: 7,
      result: {
        target(player, target) {
          return get.attitude(player, target) > 0 ? 2 : -1;
        },
        player(player, target) {
          return get.attitude(player, target) > 0 ? 1 : -1;
        },
      },
    },
  },

  xymy_luozhongsheng: {
    locked: true,
    group: ["xymy_luozhongsheng_reveal", "xymy_luozhongsheng_track_armor", "xymy_luozhongsheng_use"],
  },
  xymy_luozhongsheng_reveal: {
    charlotte: true,
    trigger: { global: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    locked: true,
    filter(event, player) {
      let cur = event;
      let fromShuSkill = false;
      for (let i = 0; i < 6 && cur && cur.name; i++) {
        if ((cur.name === "xymy_jinxianji" || cur.name === "xymy_luozhongsheng_use") && cur.player === player) {
          fromShuSkill = true;
          break;
        }
        cur = cur.getParent?.(1, true);
      }
      if (!fromShuSkill) return false;
      const gainers = event.player && event.player !== player ? [event.player] : game.filterPlayer((p) => p !== player && p.isIn());
      return gainers.some((g) => lib.xymyGetGainedCards(event, g).some((c) => g.getCards("h").includes(c) && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))));
    },
    async content(event, trigger, player) {
      const gainers = trigger.player && trigger.player !== player ? [trigger.player] : game.filterPlayer((p) => p !== player && p.isIn());
      for (const g of gainers) {
        const got = lib.xymyGetGainedCards(trigger, g).filter((c) => g.getCards("h").includes(c) && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
        if (got.length) lib.xymyRevealHand(g, got);
      }
    },
  },
  xymy_luozhongsheng_track_armor: {
    charlotte: true,
    trigger: { global: "useCard1" },
    priority: 180,
    forced: true,
    silent: true,
    async content(event, trigger) {
      if (trigger.player && trigger.player.hujia > 0) {
        trigger._xymyUserHadArmor = true;
      }
    },
  },
  xymy_luozhongsheng_use: {
    trigger: { global: "useCardAfter" },
    forced: true,
    locked: true,
    filter(event, player) {
      // Q20：包括黍自己，两条件满足其一即触发1次
      const cond = Boolean(event._xymyFromMingzhi || event._xymyUserHadArmor || (event.player && event.player.hujia > 0));
      if (!cond) return false;
      const avail = (event.cards || []).filter((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
      const canOpt1 = avail.length > 0;
      const canOpt2 = player.isDamaged() && event.player && event.player.isIn();
      return canOpt1 || canOpt2;
    },
    async content(event, trigger, player) {
      const avail = (trigger.cards || []).filter((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
      const canOpt1 = avail.length > 0;
      const canOpt2 = player.isDamaged() && trigger.player && trigger.player.isIn();
      if (!canOpt1 && !canOpt2) return;

      const opt1 = "获得此牌并失去1点体力";
      const opt2 = `回复1点体力并令${get.translation(trigger.player)}摸1张牌`;
      const opts = [];
      if (canOpt1) opts.push(opt1);
      if (canOpt2) opts.push(opt2);

      let chosen = opts[0];
      if (opts.length > 1) {
        const res = await player
          .chooseControl(opts)
          .set("prompt", `落种生：【${get.translation(trigger.card)}】使用结算后，请选择一项`)
          .set("ai", () => {
            if (player.hp <= 2 || get.attitude(player, trigger.player) > 0) return opt2;
            return get.value(avail[0], player) >= 6 ? opt1 : opt2;
          })
          .forResult();
        if (res && opts.includes(res.control)) chosen = res.control;
      }

      if (chosen === opt1) {
        await player.gain(avail, "gain2");
        await player.loseHp(1);
      } else {
        await player.recover(1);
        if (trigger.player && trigger.player.isIn()) {
          const dr = await trigger.player.draw(1).forResult();
          const got = normalizeDrawnCards(dr).filter((c) => trigger.player.getCards("h").includes(c));
          if (got.length && trigger.player !== player) {
            lib.xymyRevealHand(trigger.player, got);
          }
        }
      }
    },
  },

  // ==========================================================================
  // 8. 年 (xymy_c092)
  // ==========================================================================
  xymy_baiyebuxi: {
    trigger: { global: "useCard" },
    direct: true,
    filter(event, player) {
      if (get.type(event.card) !== "equip" || !event.player || !event.player.isIn()) return false;
      const key = getTurnKey();
      const used = player.storage.xymy_bybx_used?.key === key ? player.storage.xymy_bybx_used.set : new Set();
      const hasMark = player.hasSkill("xymy_zhufayongchuan") && lib.xymyHasTrueMark(event.player);
      const can1 = !used.has(1) && (player.countCards("he") > 0 || (hasMark && event.player.countCards("he") > 0));
      const can2 = !used.has(2);
      const can3 = !used.has(3) && event.player.countMark("xymy_jian") > 0;
      return can1 || can2 || can3;
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      const key = getTurnKey();
      if (!player.storage.xymy_bybx_used || player.storage.xymy_bybx_used.key !== key) {
        player.storage.xymy_bybx_used = { key, set: new Set() };
      }
      const used = player.storage.xymy_bybx_used.set;
      const hasMark = player.hasSkill("xymy_zhufayongchuan") && lib.xymyHasTrueMark(target);

      const opts = [];
      const opt1 = "① 你弃置一张牌";
      const opt2 = `② ${get.translation(target)}摸一张牌`;
      const opt3 = `③ ${get.translation(target)}受到1点无来源伤害后移去1枚“鉴”`;
      if (!used.has(1) && (player.countCards("he") > 0 || (hasMark && target.countCards("he") > 0))) opts.push(opt1);
      if (!used.has(2)) opts.push(opt2);
      if (!used.has(3) && target.countMark("xymy_jian") > 0) opts.push(opt3);
      if (!opts.length) return;

      const res = await player
        .chooseControl(...opts, "cancel2")
        .set("prompt", `百冶不息：${get.translation(target)}使用了【${get.translation(trigger.card)}】，是否发动？${hasMark ? "（目标有标记，可调换①②主语）" : ""}`)
        .set("ai", () => {
          const att = get.attitude(player, target);
          if (att < 0 && opts.includes(opt3)) return opt3;
          if (att < 0 && hasMark && opts.includes(opt2)) return opt2;
          if (att > 0 && opts.includes(opt2)) return opt2;
          return "cancel2";
        })
        .forResult();
      if (!res || !res.control || res.control === "cancel2") return;

      player.logSkill("xymy_baiyebuxi", [target]);
      if (res.control === opt3) {
        used.add(3);
        await target.damage(1, "nosource");
        if (target.isIn() && target.countMark("xymy_jian") > 0) {
          target.removeMark("xymy_jian", 1);
        }
        return;
      }

      const pickNum = res.control === opt1 ? 1 : 2;
      used.add(pickNum);

      // Q22 & F4：若目标有真标记，可发动【铸法永传】调换①②主语（必须调换才触发后续追击收益）
      let swapped = false;
      if (hasMark) {
        const mustSwap = pickNum === 1 && player.countCards("he") === 0 && target.countCards("he") > 0;
        const canSwap = pickNum === 2 || target.countCards("he") > 0;
        if (mustSwap) {
          swapped = true;
        } else if (canSwap) {
          const swapLabel = pickNum === 1
            ? `改为由${get.translation(target)}弃置一张牌`
            : "改为由你摸一张牌";
          const swRes = await player
            .chooseBool(`铸法永传：目标拥有标记，是否调换主语（${swapLabel}）？`)
            .set("ai", () => get.attitude(player, target) <= 0 || target === player)
            .forResult();
          if (swRes && swRes.bool) swapped = true;
        }
      }
      if (swapped) player.logSkill("xymy_zhufayongchuan", [target]);

      let targetGained = false;
      let targetDamaged = false;

      if (pickNum === 1) {
        if (!swapped) {
          if (player.countCards("he") > 0) await player.chooseToDiscard("he", 1, true);
        } else {
          if (target.countCards("he") > 0) await target.chooseToDiscard("he", 1, true);
        }
      } else {
        if (!swapped) {
          const dr = await target.draw(1).forResult();
          if (normalizeDrawnCards(dr).length > 0) targetGained = true;
        } else {
          await player.draw(1);
        }
      }

      // 选择①或②：可视为对其使用一张无视距离的刺【杀】（Q21：计入次数限制）
      if (player.isIn() && target.isIn() && target !== player) {
        const stabCard = { name: "sha", nature: "stab", isCard: true };
        const inOwnUse = _status.currentPhase === player && player.isPhaseUsing();
        const usableOk = !inOwnUse || player.getCardUsable(stabCard) > 0;
        if (usableOk && player.canUse(stabCard, target, false)) {
          const shaRes = await player
            .chooseBool(`百冶不息：是否视为对${get.translation(target)}使用一张无视距离的刺【杀】？`)
            .set("ai", () => get.attitude(player, target) < 0)
            .forResult();
          if (shaRes && shaRes.bool) {
            const useNext = player.useCard(stabCard, target, true);
            await useNext;
            if (useNext._xymyDealtDamage) targetDamaged = true;
          }
        }
      }

      // Q22 & F4：发动过调换主语时，若其因此未获得牌/受到伤害，可同时触发
      if (swapped && player.isIn()) {
        if (!targetGained && target !== player && target.isIn() && target.countCards("he") > 0) {
          await player.gainPlayerCard(target, "he", true, "铸法永传：目标未获得牌，获得其一张牌");
        }
        if (targetDamaged && player.isIn()) {
          await player.changeHujia(1);
        }
      }
    },
  },

  xymy_zhufayongchuan: {
    trigger: { global: "changeHpAfter" },
    forced: true,
    locked: true,
    filter(event) {
      return event.num < 0 && event.player && event.player.isIn() && event.player.hp < event.originalHp;
    },
    async content(event, trigger) {
      trigger.player.addMark("xymy_jian", 1);
    },
  },
  xymy_jian: {
    marktext: "鉴",
    intro: {
      name: "鉴",
      content: "mark",
    },
  },

  // ==========================================================================
  // 9. 夕 (xymy_c093)
  // ==========================================================================
  xymy_huajingjichong: {
    group: [
      "xymy_huajingjichong_sha_hit",
      "xymy_huajingjichong_sha_miss",
      "xymy_huajingjichong_neutralized",
      "xymy_huajingjichong_excluded",
      "xymy_huajingjichong_dmg_trick_eff",
      "xymy_huajingjichong_dmg_trick_miss",
      "xymy_huajingjichong_other_begin",
    ],
  },
  xymy_huajingjichong_sha_hit: {
    trigger: { target: "shaHit" },
    direct: true,
    filter(event, player) {
      if (event._xymyXiFlippedHit) return false;
      const u = event.getParent("useCard", true);
      if (!u || !lib.xymyIsInstantCard(event.card)) return false;
      setXiEffState(u, player, true);
      return !getXiHjjcSet(player).has(event.card.name);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const flipped = await tryXiFlipToIneffective(player, u, trigger.card);
      if (flipped) {
        trigger.unhurt = true;
      }
    },
  },
  xymy_huajingjichong_sha_miss: {
    trigger: { target: "shaMiss" },
    direct: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      if (!u || !lib.xymyIsInstantCard(event.card)) return false;
      setXiEffState(u, player, false);
      if (getXiHjjcSet(player).has(event.card.name)) return false;
      return player.countCards("he", (c) => lib.xymyGetPrimaryType(c) === "basic") > 0;
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const flipped = await tryXiFlipToEffective(player, u, trigger.card);
      if (flipped) {
        trigger._xymyXiFlippedHit = true;
        trigger.untrigger();
        trigger.trigger("shaHit");
        trigger._result.bool = false;
        trigger._result.result = null;
      }
    },
  },
  xymy_huajingjichong_neutralized: {
    trigger: { target: "eventNeutralized" },
    direct: true,
    filter(event, player) {
      if (event._xymyXiNullified) return false;
      const u = event.getParent("useCard", true);
      if (!u || !lib.xymyIsInstantCard(event.card)) return false;
      setXiEffState(u, player, false);
      if (getXiHjjcSet(player).has(event.card.name)) return false;
      const pt = lib.xymyGetPrimaryType(event.card);
      return Boolean(pt && player.countCards("he", (c) => lib.xymyGetPrimaryType(c) === pt) > 0);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const flipped = await tryXiFlipToEffective(player, u, trigger.card);
      if (flipped) {
        trigger._xymyXiUnneutralized = true;
        trigger.unneutralize();
      }
    },
  },
  xymy_huajingjichong_excluded: {
    trigger: { target: "useCardToExcluded" },
    direct: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      if (!u || !lib.xymyIsInstantCard(event.card)) return false;
      setXiEffState(u, player, false);
      // Q23：锦囊不能绕过藤甲/仁王盾等防具无效
      if (get.type(event.card) === "trick") {
        const hasTengjia = player.hasSkill("tengjia1") && (event.card.name === "nanman" || event.card.name === "wanjian");
        const hasRenwang = player.hasSkill("xymy_renwang_trick") && get.color(event.card) === "black";
        if (hasTengjia || hasRenwang) return false;
      }
      if (getXiHjjcSet(player).has(event.card.name)) return false;
      const pt = lib.xymyGetPrimaryType(event.card);
      return Boolean(pt && player.countCards("he", (c) => lib.xymyGetPrimaryType(c) === pt) > 0);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const flipped = await tryXiFlipToEffective(player, u, trigger.card);
      if (flipped && u) {
        const info = get.info(trigger.card, false);
        if (info && info.content) {
          const next = game.createEvent(trigger.card.name);
          next.setContent(info.content);
          next.targets = [player];
          next.target = player;
          next.card = trigger.card;
          next.cards = trigger.cards || [];
          next.player = trigger.player;
          next.type = "card";
          next.baseDamage = u.baseDamage;
          next._xymyXiUnneutralized = true;
          await next;
        }
      }
    },
  },
  xymy_huajingjichong_dmg_trick_eff: {
    trigger: { player: "damageBefore" },
    direct: true,
    filter(event, player) {
      if (event._xymyXiFromFlip || !event.card) return false;
      if (!["nanman", "wanjian", "huogong"].includes(event.card.name)) return false;
      const u = event.getParent("useCard", true);
      if (!u) return false;
      setXiEffState(u, player, true);
      return !getXiHjjcSet(player).has(event.card.name);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const flipped = await tryXiFlipToIneffective(player, u, trigger.card);
      if (flipped) {
        trigger.cancel();
      }
    },
  },
  xymy_huajingjichong_dmg_trick_miss: {
    trigger: { global: ["nanmanAfter", "wanjianAfter", "huogongAfter"] },
    direct: true,
    filter(event, player) {
      if (event.target !== player || event._neutralized) return false;
      const u = event.getParent("useCard", true);
      if (!u) return false;
      // 若已经在 damageBefore 标记过生效/被夕无效，则不再重复
      if (u._xymyXiEff && Object.prototype.hasOwnProperty.call(u._xymyXiEff, player.playerid)) return false;
      // 未造成伤害 → 南蛮出杀 / 万箭出闪 / 火攻未弃牌 → Q23 未生效
      setXiEffState(u, player, false);
      if (getXiHjjcSet(player).has(event.card.name)) return false;
      return player.countCards("he", (c) => lib.xymyGetPrimaryType(c) === "trick") > 0;
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const flipped = await tryXiFlipToEffective(player, u, trigger.card);
      if (flipped && player.isIn()) {
        const dmg = player.damage(
          trigger.baseDamage || 1,
          trigger.card.name === "huogong" ? "fire" : null,
          trigger.player
        );
        dmg.card = trigger.card;
        dmg._xymyXiFromFlip = true;
        await dmg;
      }
    },
  },
  xymy_huajingjichong_other_begin: {
    trigger: { target: "useCardToBegin" },
    priority: -5, // 严格晚于 _wuxie (5)
    direct: true,
    filter(event, player) {
      if (!event.card || !lib.xymyIsInstantCard(event.card)) return false;
      if (["sha", "nanman", "wanjian", "huogong"].includes(event.card.name)) return false;
      if (event._neutralized || event._xymyXiUnneutralized || event._xymyXiNullified) return false;
      const u = event.getParent("useCard", true);
      if (!u) return false;
      setXiEffState(u, player, true);
      return !getXiHjjcSet(player).has(event.card.name);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      const flipped = await tryXiFlipToIneffective(player, u, trigger.card);
      if (flipped) {
        trigger._xymyXiNullified = true;
        trigger.neutralize();
      }
    },
  },

  xymy_huimingzide: {
    trigger: { global: "useCardAfter" },
    forced: true,
    locked: true,
    filter(event, player) {
      return lib.xymyIsInstantCard(event.card) && Array.isArray(event.targets) && event.targets.includes(player);
    },
    async content(event, trigger, player) {
      const curEff =
        trigger._xymyXiEff && Object.prototype.hasOwnProperty.call(trigger._xymyXiEff, player.playerid)
          ? trigger._xymyXiEff[player.playerid]
          : false;

      const key = getTurnKey();
      const prevRec = player.storage.xymy_hmzd_prev;
      const hasPrev = Boolean(prevRec && prevRec.key === key);
      const prevEff = hasPrev ? prevRec.eff : null;
      player.storage.xymy_hmzd_prev = { key, eff: curEff };

      // Q24：本回合首张目标含你的即时牌仅记录，不触发
      if (!hasPrev) return;

      if (curEff === prevEff) {
        await player.changeHujia(1);
        return;
      }

      // 不同：锁定技，将一张手牌视为本回合全场未使用过的任意即时牌使用
      if (!player.countCards("h")) return;
      const usedSet = _status.xymyTurnUsedNames instanceof Set ? _status.xymyTurnUsedNames : new Set();
      const list = getPrintableInstantCards(player, { excludeNames: usedSet, ignoreUsable: false });
      if (!list.length) return;

      const hRes = await player
        .chooseCard("h", 1, true, "晦明自得：选择一张手牌视为本回合未使用过的任意即时牌使用")
        .set("ai", (c) => 7 - get.value(c, player))
        .forResult();
      if (!hRes || !hRes.bool || !hRes.cards?.length) return;
      const handCard = hRes.cards[0];

      const bRes = await player
        .chooseButton(["晦明自得：选择要视作使用的本回合未使用过的即时牌", [list, "vcard"]], true)
        .set("ai", (button) => {
          const name = button.link[2];
          if (name === "wuzhong") return 10;
          if (name === "xymy_dongzhu") return 9.5;
          if (name === "tao" && player.isDamaged()) return 9;
          if (name === "guohe") return 7;
          if (name === "sha") return 6;
          return 4;
        })
        .forResult();
      if (!bRes || !bRes.bool || !bRes.links?.length) return;
      const picked = bRes.links[0];
      const vcard = get.autoViewAs(
        {
          name: picked[2],
          nature: picked[3] || "",
          suit: get.suit(handCard, player),
          number: get.number(handCard, player),
        },
        [handCard]
      );
      const inOwnUse = _status.currentPhase === player && player.isPhaseUsing();
      await player.chooseUseTarget({ card: vcard, cards: [handCard], forced: true, addCount: inOwnUse });
    },
  },

  // ==========================================================================
  // 10. 余 (xymy_c094)
  // ==========================================================================
  xymy_ranchenyan: {
    trigger: { global: "phaseEnd" },
    direct: true,
    group: ["xymy_ranchenyan_track_dmg", "xymy_ranchenyan_track_gain"],
    mod: {
      ignoredHandcard(card) {
        if (card && card.hasGaintag && card.hasGaintag("xymy_rcy_nohandlimit")) return true;
      },
    },
    filter(event, player) {
      if (_status.xymyTurnHpChangedKey !== getTurnKey()) return false;
      const pile = ui.discardPile ? Array.from(ui.discardPile.childNodes) : [];
      return pile.some((c) => {
        if (!lib.xymyIsInstantCard(c)) return false;
        if (["shan", "wuxie", "xymy_shanshan", "xymy_ying", "xymy_jinchan"].includes(c.name)) return false;
        const vc = get.autoViewAs({ name: c.name, nature: c.nature || "", isCard: true }, []);
        return lib.filter.cardEnabled(vc, player, "forceEnable") && player.hasUseTarget(vc, false, false);
      });
    },
    async content(event, trigger, player) {
      const pile = ui.discardPile ? Array.from(ui.discardPile.childNodes) : [];
      const seen = new Set();
      const list = [];
      for (const c of pile) {
        if (!lib.xymyIsInstantCard(c)) continue;
        if (["shan", "wuxie", "xymy_shanshan", "xymy_ying", "xymy_jinchan"].includes(c.name)) continue;
        const key = `${c.name}|${c.nature || ""}`;
        if (seen.has(key)) continue;
        const vc = get.autoViewAs({ name: c.name, nature: c.nature || "", isCard: true }, []);
        if (!lib.filter.cardEnabled(vc, player, "forceEnable") || !player.hasUseTarget(vc, false, false)) continue;
        seen.add(key);
        const tLabel = get.type(c) === "basic" ? "基本" : "锦囊";
        list.push(c.nature ? [tLabel, "", c.name, c.nature] : [tLabel, "", c.name]);
      }
      if (!list.length) return;

      const bRes = await player
        .chooseButton(["染尘烟：是否视为使用弃牌堆中一张即时牌？", [list, "vcard"]])
        .set("ai", (btn) => {
          const nm = btn.link[2];
          if (nm === "wuzhong") return 10;
          if (nm === "xymy_dongzhu") return 9.5;
          if (nm === "sha" && btn.link[3]) return 8.5;
          if (nm === "huogong" || nm === "xymy_huoshaolianying") return 8;
          return 5;
        })
        .forResult();
      if (!bRes || !bRes.bool || !bRes.links?.length) return;

      const picked = bRes.links[0];
      const vcard = get.autoViewAs({ name: picked[2], nature: picked[3] || "", isCard: true }, []);
      player.logSkill("xymy_ranchenyan");

      const uRes = await player.chooseUseTarget({ card: vcard, forced: false, addCount: false }).forResult();
      if (!uRes || !uRes.bool) return;
      const usedEvt = player.getHistory("useCard").slice(-1)[0];
      if (!usedEvt) return;

      // 分支1：造成属性伤害 → 观看并弃置其一种花色手牌后，其获得1点护甲（无手牌则不弃也不给甲，Q25）
      const elemHurt = usedEvt._xymyRcyElemHurt || [];
      for (const t of elemHurt) {
        if (!player.isIn() || !t.isIn()) continue;
        const hs = t.getCards("h");
        if (!hs.length) continue;
        const suitGroups = {};
        for (const c of hs) {
          const s = get.suit(c);
          if (!suitGroups[s]) suitGroups[s] = [];
          suitGroups[s].push(c);
        }
        const suits = Object.keys(suitGroups);
        const suitPairs = suits.map((s) => [s, `${get.translation(s)}（${suitGroups[s].length}张）`]);
        const bPick = await player
          .chooseButton(
            [
              `染尘烟：观看${get.translation(t)}手牌，选择弃置其中一种花色的所有手牌（后其获1点护甲）`,
              hs,
              [suitPairs, "textbutton"],
            ],
            true
          )
          .set("filterButton", (btn) => suits.includes(btn.link))
          .set("ai", (btn) => {
            const cnt = (suitGroups[btn.link] || []).length;
            return cnt * (get.attitude(player, t) < 0 ? 1 : -1);
          })
          .forResult();
        const chosenSuit = bPick && bPick.bool && bPick.links?.length ? bPick.links[0] : suits[0];
        const toDisc = suitGroups[chosenSuit] || [];
        if (toDisc.length) {
          await t.discard(toDisc);
          if (t.isIn()) await t.changeHujia(1);
        }
      }

      // 分支2：获得牌 → 令之不计入手牌上限并明置
      const gained = (usedEvt._xymyRcyGained || []).filter((c) => get.itemtype(c) === "card" && player.getCards("h").includes(c));
      if (gained.length && player.isIn()) {
        lib.xymyRevealHand(player, gained);
        for (const c of gained) {
          if (c.addGaintag) c.addGaintag("xymy_rcy_nohandlimit");
        }
      }
    },
  },
  xymy_ranchenyan_track_dmg: {
    charlotte: true,
    trigger: { global: "damageAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (event.num <= 0 || !lib.xymyIsElementalDamage(event)) return false;
      const rcy = event.getParent("xymy_ranchenyan", true);
      if (!rcy || rcy.player !== player) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && (event.source === player || !event.source));
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (!u) return;
      u._xymyRcyElemHurt = u._xymyRcyElemHurt || [];
      u._xymyRcyElemHurt.add(trigger.player);
    },
  },
  xymy_ranchenyan_track_gain: {
    charlotte: true,
    trigger: { player: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      const rcy = event.getParent("xymy_ranchenyan", true);
      if (!rcy || rcy.player !== player) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && lib.xymyGetGainedCards(event, player).length > 0);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard", true);
      if (!u) return;
      u._xymyRcyGained = u._xymyRcyGained || [];
      u._xymyRcyGained.addArray(lib.xymyGetGainedCards(trigger, player));
    },
  },

  xymy_huaquanqing: {
    locked: true,
    mod: {
      globalFrom(from, to) {
        if (isHuaquanqingTarget(from, to)) return -999;
      },
    },
    group: ["xymy_huaquanqing_dmg", "xymy_huaquanqing_cleanup"],
  },
  xymy_huaquanqing_dmg: {
    trigger: { source: "damageBegin1" },
    priority: 50,
    forced: true,
    locked: true,
    filter(event, player) {
      return isHuaquanqingTarget(player, event.player);
    },
    async content(event, trigger) {
      trigger.nohujia = true;
      // Q26：原本无属性伤害变为无具体火/雷性质的通用属性伤害 xymy_attr；原有火/雷属性保持不变
      if (!lib.xymyIsElementalDamage(trigger)) {
        trigger.nature = "xymy_attr";
      }
      trigger._xymyHqqBlocked = trigger.player;
      trigger.player.addTempSkill("xymy_hqq_noskill", { global: ["damageAfter", "damageCancelled"] });
    },
  },
  xymy_huaquanqing_cleanup: {
    charlotte: true,
    trigger: { global: ["damageAfter", "damageCancelled"] },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event._xymyHqqBlocked && event._xymyHqqBlocked.hasSkill("xymy_hqq_noskill", null, true, false));
    },
    async content(event, trigger) {
      trigger._xymyHqqBlocked.removeSkill("xymy_hqq_noskill");
    },
  },
  xymy_hqq_noskill: {
    charlotte: true,
    superCharlotte: true,
    mark: true,
    marktext: "清",
    intro: {
      name: "化权清",
      content: "本次伤害结算中不能因此伤害使用/发动主动或触发技能（纯永续效果不受影响）。",
    },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      if (!skill || skill === "xymy_hqq_noskill" || skill.startsWith("xymy_huaquanqing")) return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte) return false;
      // special.md：纯永续效果（仅含 mod 且无 trigger/enable）不受影响
      if (!info.trigger && !info.enable) return false;
      return true;
    },
  },
};

export const terraKnightsSuiTranslate = {
  // 1. 玛恩纳
  xymy_weikuanjie: "未宽解的悲哀",
  xymy_weikuanjie_info: "你指定/成为牌的唯一目标时，目标可令之取消之/无法响应并令你蓄谋牌堆顶一张牌，若该牌被转化或不受任一限制，选择人变为你且交换第二个斜杠中内容。",
  xymy_weizhaoyao: "未照耀的荣光",
  xymy_weizhaoyao_info: "你的判定阶段开始时，可令你使用的下X张牌不受距离和次数限制，可弃置自己区域内任意张牌（含可见蓄谋牌），令你使用的下X张牌无视防具和护甲。（X为弃置前你判定区内伤害类牌数+1，跨回合叠加）",
  xymy_weizhaoyao_buff: "未照耀的荣光",
  xymy_weizhaoyao_buff_info: "未照耀的荣光：剩余不受距离次数限制与无视防具护甲的用牌次数。",
  xymy_weizhaoyao_consume: "未照耀的荣光",
  xymy_weizhaoyao_unequip_end: "未照耀的荣光",
  xymy_weizhaoyao_nohujia: "未照耀的荣光",

  // 2. 焰尾
  xymy_qianfengjianshu: "前锋剑术",
  xymy_qianfengjianshu_info: "与你有关的【杀】的结算后，你可将结算中所有非转化实体【闪】置于你的判定区（至多存在六张，不参与判定），你使用【杀】造成伤害时/需要使用或打出【闪】时，可移去一张并令伤害+1/移去两张视为使用或打出之。",
  xymy_qianfengjianshu_track: "前锋剑术",
  xymy_qianfengjianshu_collect: "前锋剑术",
  xymy_qianfengjianshu_dmg: "前锋剑术",
  xymy_qianfengjianshu_shan: "前锋剑术",
  xymy_qianfengjianshu_clean: "前锋剑术",
  xymy_yanxin: "焰心",
  xymy_yanxin_info: "出牌阶段限一次，你熔铸你区域内任意张牌（至多为其他存活角色数），视为对等量其他角色各使用一张不受限制的刺【杀】，每有一张造成伤害你摸一张牌。",

  // 3. 耀骑士临光
  xymy_yaoyanghanshou: "耀阳颔首",
  xymy_yaoyanghanshou_info: "你可以将至多三张牌视为一张雷【杀】使用或打出，该【杀】伤害基值改为之中基本牌数，目标数可增加之中锦囊牌数，之中有武器牌则不可响应。",
  xymy_yaoyanghanshou_effect: "耀阳颔首",
  xymy_zhuyeshuoguang: "逐夜烁光",
  xymy_zhuyeshuoguang_info: "每回合限两次，你指定/成为其他角色的伤害类牌目标时，可取消之，然后其视为对你使用一张伤害值为2的【决斗】，结算后受伤角色获得两点护甲，另一方将手牌数摸至4。",
  xymy_zhuyeshuoguang_track: "逐夜烁光",

  // 4. 朔
  xymy_zhige: "止戈",
  xymy_zhige_info: "每种牌名每回合限一次，你或你攻击范围内的其他角色成为伤害类牌的目标时，你可重铸一张同颜色的牌并令之对该目标伤害-1，若你重铸了红色牌，此技能该牌名可用次数+1。",
  xymy_zhige_reduce: "止戈",
  xymy_mouwu: "谋武",
  xymy_mouwu_info: "锁定技，你的攻击范围+1，你使用即时牌结算后若未造成伤害，则选择一项：①令之不计入次数限制并摸一张牌；②将至少一张同花色的牌视为一张不受距离次数限制的刺【杀】使用。",

  // 5. 望
  xymy_kongyuchoumou: "空余筹谋",
  xymy_kongyuchoumou_info: "每回合每名角色上/下侧各限一次，你使用智囊/基本牌后，可对一名“失气”/非“失气”角色使用场上任意【瑕】下/上侧的牌。",
  xymy_cejinwuyi: "策尽无遗",
  xymy_cejinwuyi_info: "锁定技，你的手牌与体力等价，须以重铸的方式使用即时牌（保留花色点数视为使用虚拟牌）且每回合全场各类型首张牌结算后，将【瑕】置入角色区域内；非延时类锦囊被使用后，使用者可置于【瑕】的一侧。",
  xymy_cejinwuyi_recast_use: "策尽无遗",
  xymy_cejinwuyi_recast_respond: "策尽无遗",
  xymy_cejinwuyi_place_xia: "策尽无遗",
  xymy_cejinwuyi_put_side: "策尽无遗",
  xymy_cejinwuyi_equiv_draw: "策尽无遗",
  xymy_cejinwuyi_equiv_cdiscard: "策尽无遗",
  xymy_cejinwuyi_equiv_discard: "策尽无遗",
  xymy_cejinwuyi_equiv_recover: "策尽无遗",
  xymy_cejinwuyi_equiv_losehp: "策尽无遗",
  xymy_cejinwuyi_equiv_dmg: "策尽无遗",
  xymy_cejinwuyi_equiv_chp: "策尽无遗",

  // 6. 令
  xymy_seqiluandong: "瑟起峦动",
  xymy_seqiluandong_info: "你的每个主要阶段（摸牌、出牌、弃牌）开始时，你可视为使用任意非【酒】的即时牌，结算后进行一次判定，若两张牌类型相同，则你“酩酊”，否则你弃置一张以此法获得的牌。",
  xymy_seqiluandong_track_gain: "瑟起峦动",
  xymy_chengxingduzhuo: "乘兴独酌",
  xymy_chengxingduzhuo_info: "锁定技，你获得【酒】时，弃置之并摸两张牌，你的“酩酊”状态改为于自己下个回合开始时结束（期间每张【杀】伤害+1且不叠加），每回合你使用每个花色的首张牌时若“酩酊”，则该牌不受距离次数限制。",
  xymy_chengxingduzhuo_jiu_gain: "乘兴独酌",
  xymy_chengxingduzhuo_jiu_start: "乘兴独酌",
  xymy_chengxingduzhuo_end: "乘兴独酌",
  xymy_chengxingduzhuo_cap: "乘兴独酌",
  xymy_chengxingduzhuo_suit: "乘兴独酌",

  // 7. 黍
  xymy_jinxianji: "尽献己",
  xymy_jinxianji_info: "出牌阶段限两次，你可以弃置一张牌并选择一名已受伤的其他角色，其执行一项后可令你执行未执行的一项：①摸两张牌；②回复一点体力；③获得一点护甲。",
  xymy_luozhongsheng: "落种生",
  xymy_luozhongsheng_info: "锁定技，其他角色因你的技能获得的牌需明置之，明置牌被使用/有护甲的角色使用牌后，你选择一项：获得之并失去一点体力，或回复一点体力并令之摸一张牌。",
  xymy_luozhongsheng_reveal: "落种生",
  xymy_luozhongsheng_track_armor: "落种生",
  xymy_luozhongsheng_use: "落种生",

  // 8. 年
  xymy_baiyebuxi: "百冶不息",
  xymy_baiyebuxi_info: "每项每回合限一次，一名角色使用装备牌时，你可选择一项：①你弃置一张牌；②其摸一张牌；③其受到1点无来源伤害后，移去1枚“鉴”（须有“鉴”）；若你选择①或②，可视为对其使用一张无视距离的刺【杀】。",
  xymy_zhufayongchuan: "铸法永传",
  xymy_zhufayongchuan_info: "锁定技，有角色体力值减小后，其获得1枚“鉴”；拥有标记的角色成为『百冶不息』的目标时，结算中你可调换①②项的主语，调换后若其因此：未获得牌，你获得其一张牌；受到伤害，你获得1点护甲。",
  xymy_jian: "鉴",
  xymy_jian_info: "年的“鉴”标记（无数量上限）。拥有标记的角色成为【百冶不息】目标时，年可发动【铸法永传】调换①②主语并触发额外收益；且年可选择【百冶不息】③令其受1点无来源伤害并移去1枚“鉴”。",

  // 9. 夕
  xymy_huajingjichong: "画境几重",
  xymy_huajingjichong_info: "每个牌名每回合各限一次，目标含你的即时牌结算时，若该牌对你：生效，你可失去一点体力令之对你无效；未生效，你可重铸一张同类牌令之对你生效。",
  xymy_huajingjichong_sha_hit: "画境几重",
  xymy_huajingjichong_sha_miss: "画境几重",
  xymy_huajingjichong_neutralized: "画境几重",
  xymy_huajingjichong_excluded: "画境几重",
  xymy_huajingjichong_dmg_trick_eff: "画境几重",
  xymy_huajingjichong_dmg_trick_miss: "画境几重",
  xymy_huajingjichong_other_begin: "画境几重",
  xymy_huimingzide: "晦明自得",
  xymy_huimingzide_info: "锁定技，目标含你的即时牌结算后，若与本回合上一张目标含你的即时牌生效状态：相同，你获得一点护甲；不同，你将一张手牌视为本回合全场未使用过的任意即时牌使用。",

  // 10. 余
  xymy_ranchenyan: "染尘烟",
  xymy_ranchenyan_info: "有角色体力变化的回合结束时，你可视为使用一张弃牌堆中的即时牌，若你因此：造成属性伤害，你观看并弃置其一种花色手牌后，其获得1点护甲；获得牌，令之不计入手牌上限并明置。",
  xymy_ranchenyan_track_dmg: "染尘烟",
  xymy_ranchenyan_track_gain: "染尘烟",
  xymy_rcy_nohandlimit: "染尘烟",
  xymy_huaquanqing: "化权清",
  xymy_huaquanqing_info: "锁定技，你计算体力值与护甲之和或手牌数不小于其体力上限的其他角色的距离始终为1，你对这些角色造成的伤害均视为属性伤害且无视护甲，且对方不能因这次伤害使用技能。",
  xymy_huaquanqing_dmg: "化权清",
  xymy_huaquanqing_cleanup: "化权清",
  xymy_hqq_noskill: "化权清封技",
  xymy_hqq_noskill_info: "化权清：本次伤害结算期间不能因此伤害使用/发动主动或触发技能。",
};

import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 梦想协奏 · Ave Mujica（4人；xymy_c101 三角初华按用户要求暂隐藏）+ Fairy Bouquet（1人）
 *  - xymy_c102 丰川祥子：双星伴生之人 + 爱恶生死之惑
 *  - xymy_c103 若叶睦：非真实的马拉 + 非同心的演者
 *  - xymy_c104 佑天寺若麦：失心的厄洛斯 + 绽绝的秋日花
 *  - xymy_c105 八幡海铃：无惧威的四弦声 + 第十三的到访者
 *  - xymy_c106 薇欧拉：创世纪-燃起的心绪 + 耶和华神-倾覆的Ai
 */

// ---------------- 注册本包韵律技 ----------------
if (typeof lib !== "undefined") {
  lib.xymyYunlvRegistry = lib.xymyYunlvRegistry || {};
  lib.xymyYunlvRegistry.xymy_feizhenshimara = {
    label: "非真实的马拉",
    getState(p) { return p.storage.xymy_mara_state ? 1 : 0; },
    async toggle(p) {
      p.storage.xymy_mara_state = p.storage.xymy_mara_state ? 0 : 1;
      p.markSkill("xymy_feizhenshimara");
      game.log(p, "【非真实的马拉】转韵至", p.storage.xymy_mara_state ? "②（重铸至多3牌减伤）" : "①（熔铸至多3牌增伤）");
    },
  };
}

// ============================================================================
// 丰川祥子辅助：获取①②③候选可转化牌
// ============================================================================
function getDiscardPileNames() {
  const out = new Set();
  if (ui.discardPile && ui.discardPile.childNodes) {
    for (const c of ui.discardPile.childNodes) {
      if (c && c.name) out.add(c.name);
    }
  }
  return out;
}

function getFieldVisibleNames() {
  const out = new Set();
  for (const p of game.filterPlayer((cur) => cur.isIn())) {
    for (const c of p.getCards("e")) {
      const nm = get.name(c, p) || c.name;
      if (nm) out.add(nm);
    }
    for (const vc of p.getVCards("e")) {
      if (vc && vc.name) out.add(vc.name);
    }
    for (const c of p.getCards("j")) {
      const nm = get.name(c, p) || c.name;
      if (nm) out.add(nm);
    }
    for (const c of p.getCards("h")) {
      if (c.hasGaintag && c.hasGaintag("xymy_mingzhi")) {
        const nm = get.name(c, p) || c.name;
        if (nm) out.add(nm);
      }
    }
  }
  return out;
}

function getHandPrimaryTypes(player) {
  const s = new Set();
  for (const c of player.getCards("hs")) {
    const pt = lib.xymyGetPrimaryType(c);
    if (pt) s.add(pt);
  }
  return s;
}

function getShuangxingPoolForState(player, st, baseTypeFilter = null) {
  const all = lib.xymyGetPrintableCards();
  const handTypes = baseTypeFilter ? new Set([baseTypeFilter]) : getHandPrimaryTypes(player);
  if (!handTypes.size) return [];
  const discNames = st === 1 ? getDiscardPileNames() : null;
  const visNames = st === 2 ? getFieldVisibleNames() : null;
  const usedNames = st === 3 ? (_status.xymyTurnUsedNames || new Set()) : null;
  const out = [];
  for (const entry of all) {
    const name = entry[2];
    const nature = entry[3] || "";
    const pt = lib.xymyGetPrimaryType({ name });
    if (st === 1) {
      if (!discNames.has(name) || !handTypes.has(pt)) continue;
    } else if (st === 2) {
      if (visNames.has(name) || !handTypes.has(pt)) continue;
    } else {
      if (usedNames.has(name)) continue;
    }
    out.push({ name, nature, pt, entry });
  }
  return out;
}

function getIllegalTargetsForCard(player, vc) {
  const info = lib.card[vc.name];
  if (!info) return [];
  if (info.notarget || info.enable === false) return [];
  return game.filterPlayer((t) => t.isIn() && !player.canUse(vc, t));
}

function isCardCapableOfIllegalUse(player, vc) {
  const info = lib.card[vc.name];
  if (!info) return false;
  if (info.enable === false || info.notarget) return true; // 如【闪】、【无懈可击】
  if (vc.name === "tao" && !player.isDamaged()) return true;
  if (vc.name === "jiu" && player.hasSkill("jiu")) return true;
  return getIllegalTargetsForCard(player, vc).length > 0;
}

async function advanceShuangxingBySelf(player) {
  const cur = player.storage.xymy_shuangxing_state || 1;
  const next = (cur % 3) + 1;
  const prevSeq = player.storage.xymy_shuangxing_seq || 0;
  player.storage.xymy_shuangxing_state = next;
  let triggeredZhoushi = false;
  if (cur === 1) {
    player.storage.xymy_shuangxing_seq = 1;
  } else if (cur === 2 && prevSeq === 1) {
    player.storage.xymy_shuangxing_seq = 2;
  } else if (cur === 3 && prevSeq === 2) {
    player.storage.xymy_shuangxing_seq = 0;
    triggeredZhoushi = true;
  } else {
    player.storage.xymy_shuangxing_seq = 0;
  }
  player.markSkill("xymy_shuangxing");
  if (typeof lib.xymyEmitStateChange === "function") {
    await lib.xymyEmitStateChange({
      type: "zhuanhuan",
      player,
      skill: "xymy_shuangxing",
      label: `【双星伴生之人】转换 ${"①②③"[cur - 1]}→${"①②③"[next - 1]}`,
      revert: async () => {
        player.storage.xymy_shuangxing_state = cur;
        player.storage.xymy_shuangxing_seq = prevSeq;
        player.markSkill("xymy_shuangxing");
      },
    });
  }
  if (triggeredZhoushi && player.isIn()) {
    const need = player.maxHp * 2 - player.countCards("h");
    game.log(player, "达成【双星伴生之人】周始：摸牌至两倍体力上限，且下次发动此技能时使用牌须非法！");
    if (need > 0) await player.draw(need);
    player.storage.xymy_shuangxing_must_illegal = true;
    player.markSkill("xymy_shuangxing");
  }
}

// ============================================================================
// 若叶睦辅助：非真实的马拉 & 非同心的演者
// ============================================================================
async function runMaraEffect(event, trigger, player) {
  const locked = player.hasSkill("xymy_mutsumi_lock", null, true, false);
  const state = player.storage.xymy_mara_state ? 1 : 0;
  if (locked && state === 1) return;
  if (!locked) {
    player.addTempSkill("xymy_feizhenshimara_used", { global: "phaseAfter" });
  }
  const maxPick = Math.min(3, player.countCards("hej"));
  let cards = [];
  if (maxPick > 0) {
    const label = state === 0 ? "熔铸（弃置并摸1张）并令此牌伤害+X" : "重铸（弃置并摸X张）并令此牌伤害-X";
    const pick = await player.chooseCard(
      "hej",
      [1, maxPick],
      false,
      `非真实的马拉（${state === 0 ? "①" : "②"}）：选择区域内 1~${maxPick} 张牌${label}（点击取消则选择0张）`
    ).set("ai", (c) => {
      if (state === 0 && get.attitude(player, trigger.target) < 0) return 6.5 - get.value(c, player);
      if (state === 1 && trigger.target === player) return 8 - get.value(c, player);
      return 0;
    }).forResult();
    if (pick && pick.bool && pick.cards) cards = pick.cards.slice();
  }
  const k = cards.length;
  if (k > 0) {
    const disc = player.discard(cards);
    disc._xymyIsRecastOrRongzhu = true;
    await disc;
    if (player.isIn()) {
      await player.draw(state === 0 ? 1 : k);
    }
  }
  const useEvt = trigger.getParent();
  if (useEvt && k > 0) {
    const delta = state === 0 ? k : -k;
    useEvt._xymyMaraDmgDelta = (useEvt._xymyMaraDmgDelta || 0) + delta;
    game.log(player, `发动【非真实的马拉】${state === 0 ? "①熔铸" : "②重铸"}了 ${k} 张牌，令`, trigger.card, `伤害${delta > 0 ? `+${delta}` : delta}`);
  } else {
    game.log(player, `发动【非真实的马拉】${state === 0 ? "①" : "②"}（选择0张牌）`);
  }
}

async function runMutsumiYanzhe(player, desc, revertFn) {
  if (!player || !player.isIn()) return;
  const locked = player.hasSkill("xymy_mutsumi_lock", null, true, false);
  let choice = "opt1";
  if (!locked) {
    const opt1 = "①摸两张牌，令一名角色对另一名角色使用手牌【杀】";
    const opt2 = "②回退至上一状态（本回合所有技能变锁定技且②项失效）";
    const pick = await player.chooseControl(opt1, opt2, "cancel2")
      .set("prompt", `非同心的演者（检测到${desc}）：选择一项`)
      .set("ai", () => opt1).forResult();
    if (!pick || !pick.control || pick.control === "cancel2") return;
    choice = pick.control === opt2 ? "opt2" : "opt1";
    player.addTempSkill("xymy_feitongxinyanzhe_used", { global: "phaseAfter" });
  }
  if (choice === "opt2") {
    game.log(player, `发动【非同心的演者】②，回退了「${desc}」！`);
    try {
      _status._xymyRevertMute = true;
      if (typeof revertFn === "function") await revertFn();
    } finally {
      _status._xymyRevertMute = false;
    }
    if (player.isIn()) {
      player.addTempSkill("xymy_mutsumi_lock", { global: "phaseAfter" });
    }
    return;
  }

  await player.draw(2);
  if (!player.isIn()) return;
  const alive = game.filterPlayer((p) => p.isIn());
  if (alive.length < 2) {
    if (player.countCards("he") > 0) {
      await player.chooseToDiscard("he", Math.min(2, player.countCards("he")), true);
    }
    return;
  }
  const resA = await player.chooseTarget(1, true, "非同心的演者①：选择使用【杀】的角色A")
    .set("ai", (t) => (t.countCards("h") > 0 ? 5 : 1)).forResult();
  const actorA = (resA && resA.targets && resA.targets[0]) || alive[0];
  const resB = await player.chooseTarget(
    1,
    true,
    `非同心的演者①：选择${get.translation(actorA)}使用【杀】的目标角色B`,
    (c, p, t) => t !== actorA
  ).set("ai", (t) => -get.attitude(player, t)).forResult();
  const targetB = (resB && resB.targets && resB.targets[0]) || alive.find((p) => p !== actorA);

  let usedSha = false;
  if (actorA && targetB && actorA.isIn() && targetB.isIn() && actorA.inRange(targetB)) {
    const hasEntitySha = actorA.countCards("h", (c) => c.name === "sha") > 0;
    if (hasEntitySha) {
      const pickSha = await actorA.chooseCard(
        "h",
        1,
        (c) => c.name === "sha",
        `非同心的演者：是否对${get.translation(targetB)}使用一张手牌中的【杀】？`
      ).set("ai", (c) => (get.effect(targetB, c, actorA, actorA) > 0 ? 7 - get.value(c, actorA) : 0)).forResult();
      if (pickSha && pickSha.bool && pickSha.cards && pickSha.cards.length) {
        usedSha = true;
        await actorA.useCard(pickSha.cards[0], targetB, false);
      }
    }
  }
  if (!usedSha && player.isIn() && player.countCards("he") > 0) {
    await player.chooseToDiscard("he", Math.min(2, player.countCards("he")), true, "非同心的演者：未能使用【杀】，弃置两张牌");
  }
}

function isRealCharacterSkillChange(list) {
  if (!Array.isArray(list) || !list.length) return false;
  return list.some((sk) => {
    if (!sk || sk.startsWith("_")) return false;
    const info = lib.skill[sk];
    if (!info || info.charlotte || info.superCharlotte || info.equipSkill) return false;
    return true;
  });
}

// ============================================================================
// 八幡海铃辅助：自身可失效技能 & 全场可见牌
// ============================================================================
function getUmiriDisableableSkills(player) {
  const dis = new Set(lib.xymyGetDisabledSkills(player));
  return (player.getSkills(null, false, false) || []).filter((sk) => {
    if (!sk || sk.startsWith("_") || dis.has(sk)) return false;
    const info = lib.skill[sk];
    if (!info || info.charlotte || info.superCharlotte || info.equipSkill) return false;
    return !get.is.blocked(sk, player);
  });
}

function getUmiriVisibleCards(target) {
  if (!target || !target.isIn()) return [];
  const disEq = new Set(lib.xymyGetDisabledEquips(target));
  const out = [];
  for (const vc of target.getVCards("e")) {
    if (vc && !disEq.has(vc)) out.push(vc);
  }
  for (const jc of target.getCards("j")) {
    if (jc && !jc._xymyDisabledThisTurn) out.push(jc);
  }
  for (const hc of target.getCards("h")) {
    if (hc && hc.hasGaintag && hc.hasGaintag("xymy_mingzhi") && !hc._xymyDisabledThisTurn) out.push(hc);
  }
  return out;
}

// ============================================================================
// 薇欧拉辅助：座次环上连续超过半数角色被除外判定
// ============================================================================
function hasContiguousMajorityExiled(exiledArr) {
  const set = new Set(exiledArr || []);
  const ring = lib.xymyGetSeatRing();
  const n = ring.length;
  if (!n) return false;
  const need = Math.floor(n / 2) + 1;
  for (let start = 0; start < n; start++) {
    let run = 0;
    for (let k = 0; k < n; k++) {
      if (set.has(ring[(start + k) % n])) {
        run++;
        if (run >= need) return true;
      } else {
        break;
      }
    }
  }
  return false;
}

export const dreamMujicaFairySkills = {
  /* ========================================================================
   * 7. 丰川祥子（xymy_c102）：双星伴生之人 + 爱恶生死之惑
   * ======================================================================== */
  xymy_shuangxing: {
    enable: "phaseUse",
    mark: true,
    marktext: "星",
    intro: {
      content(st, p) {
        const cur = p.storage.xymy_shuangxing_state || 1;
        const descMap = {
          1: "①（视为弃牌堆中存在的同类牌）",
          2: "②（视为场上可见牌中不存在的同类牌）",
          3: "③（视为本回合未使用过的牌名）",
        };
        const ill = p.storage.xymy_shuangxing_must_illegal ? "【周始惩罚：下次发动须非法使用】" : "";
        return `当前项：${descMap[cur]}；周始进度：${p.storage.xymy_shuangxing_seq || 0}/3 ${ill}`;
      },
    },
    init(player) {
      if (!player.storage.xymy_shuangxing_state) player.storage.xymy_shuangxing_state = 1;
      player.markSkill("xymy_shuangxing");
    },
    filter(event, player) {
      if (player.storage.xymy_shuangxing_must_illegal) return false;
      if (player.countCards("hs") <= 0) return false;
      const st = player.storage.xymy_shuangxing_state || 1;
      const pool = getShuangxingPoolForState(player, st);
      return pool.some(({ name, nature }) => {
        const vc = nature ? { name, nature } : { name };
        return event.filterCard(vc, player, event) && lib.filter.cardEnabled(vc, player) && player.hasUseTarget(vc);
      });
    },
    chooseButton: {
      dialog(event, player) {
        const st = player.storage.xymy_shuangxing_state || 1;
        const pool = getShuangxingPoolForState(player, st);
        const list = [];
        for (const { name, nature, entry } of pool) {
          const vc = nature ? { name, nature } : { name };
          if (event.filterCard(vc, player, event) && lib.filter.cardEnabled(vc, player) && player.hasUseTarget(vc)) {
            list.push(entry);
          }
        }
        return ui.create.dialog(`双星伴生之人（当前 ${"①②③"[st - 1]}）：选择要转化使用的牌`, [list, "vcard"]);
      },
      check(button) {
        const player = _status.event.player;
        const name = button.link[2];
        const nature = button.link[3] || "";
        const vc = nature ? { name, nature } : { name };
        return player.getUseValue(vc);
      },
      backup(links, player) {
        const st = player.storage.xymy_shuangxing_state || 1;
        const name = links[0][2];
        const nature = links[0][3] || "";
        const wantType = lib.xymyGetPrimaryType({ name });
        return {
          filterCard(card) {
            if (st === 1 || st === 2) return lib.xymyGetPrimaryType(card) === wantType;
            return true;
          },
          position: "hs",
          selectCard: 1,
          check(card) {
            return 7 - get.value(card);
          },
          viewAs: nature
            ? { name, nature, storage: { xymyFromShuangxing: true } }
            : { name, storage: { xymyFromShuangxing: true } },
        };
      },
      prompt(links) {
        return `双星伴生之人：选择一张手牌当作【${get.translation(links[0][2])}】使用`;
      },
    },
    ai: {
      order: 7.5,
      result: { player: 1 },
    },
    group: ["xymy_shuangxing_advance", "xymy_shuangxing_illegal"],
  },
  xymy_shuangxing_advance: {
    trigger: { player: "useCard" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyFromShuangxing && !event._xymyShuangxingAdvDone);
    },
    async content(event, trigger, player) {
      trigger._xymyShuangxingAdvDone = true;
      await advanceShuangxingBySelf(player);
    },
  },
  xymy_shuangxing_illegal: {
    enable: "phaseUse",
    filter(event, player) {
      if (!player.storage.xymy_shuangxing_must_illegal) return false;
      if (player.countCards("hs") <= 0) return false;
      const st = player.storage.xymy_shuangxing_state || 1;
      const pool = getShuangxingPoolForState(player, st);
      return pool.some(({ name, nature }) => isCardCapableOfIllegalUse(player, nature ? { name, nature } : { name }));
    },
    async content(event, trigger, player) {
      const st = player.storage.xymy_shuangxing_state || 1;
      const validBaseTypes = new Set(
        getShuangxingPoolForState(player, st)
          .filter(({ name, nature }) => isCardCapableOfIllegalUse(player, nature ? { name, nature } : { name }))
          .map(({ pt }) => pt)
      );
      const basePick = await player.chooseCard(
        "hs",
        1,
        (c) => (st === 3 ? true : validBaseTypes.has(lib.xymyGetPrimaryType(c))),
        `双星伴生之人（周始·须非法，当前 ${"①②③"[st - 1]}）：选择一张底牌`
      ).set("ai", (c) => 7 - get.value(c, player)).forResult();
      if (!basePick || !basePick.bool || !basePick.cards || !basePick.cards.length) return;
      const baseCard = basePick.cards[0];
      const basePt = lib.xymyGetPrimaryType(baseCard);
      const pool = getShuangxingPoolForState(player, st, st === 3 ? null : basePt)
        .filter(({ name, nature }) => isCardCapableOfIllegalUse(player, nature ? { name, nature } : { name }));
      if (!pool.length) return;
      const btnRes = await player.chooseButton(
        [`双星伴生之人（须非法）：选择要转化为的牌`, [pool.map((x) => x.entry), "vcard"]],
        true
      ).set("ai", (b) => (b.link[2] === "shan" || b.link[2] === "tao" ? 5 : 2)).forResult();
      if (!btnRes || !btnRes.bool || !btnRes.links || !btnRes.links.length) return;
      const name = btnRes.links[0][2];
      const nature = btnRes.links[0][3] || "";
      const vc = nature
        ? { name, nature, storage: { xymyShuangxingIllegalUse: true } }
        : { name, storage: { xymyShuangxingIllegalUse: true } };
      const info = lib.card[name];
      let targets = [];
      if (info && !info.notarget && info.enable !== false) {
        const illegalTgts = getIllegalTargetsForCard(player, vc);
        if (illegalTgts.length > 0) {
          const tRes = await player.chooseTarget(
            1,
            true,
            `双星伴生之人（须非法）：为【${get.translation(name)}】选择一个非法目标`,
            (c, p, t) => illegalTgts.includes(t)
          ).set("ai", (t) => (t === player ? -1 : -get.attitude(player, t))).forResult();
          if (tRes && tRes.bool && tRes.targets && tRes.targets.length) {
            targets = tRes.targets;
          } else {
            targets = [illegalTgts[0]];
          }
        } else {
          // 例如满血吃【桃】、已喝酒再喝【酒】
          targets = [player];
        }
      }
      player.storage.xymy_shuangxing_must_illegal = false;
      player.markSkill("xymy_shuangxing");
      await advanceShuangxingBySelf(player);
      await player.useCard(vc, [baseCard], targets, false);
    },
    ai: {
      order: 3,
      result: { player: 0.5 },
    },
  },

  xymy_aieshengsi: {
    enable: ["chooseToUse", "chooseToRespond"],
    filter(event, player) {
      const used = player.storage.xymy_aieshengsi_used || 0;
      const limit = player.storage.xymy_aieshengsi_limit || 1;
      if (used >= limit) return false;
      if (player.countCards("hs") <= 0) return false;
      for (const st of [1, 2, 3]) {
        const pool = getShuangxingPoolForState(player, st);
        for (const { name, nature } of pool) {
          const vc = nature ? { name, nature } : { name };
          if (event.filterCard(vc, player, event)) {
            if (event.name === "chooseToRespond") {
              if (lib.filter.cardRespondable(vc, player, event)) return true;
            } else {
              if (lib.filter.cardEnabled(vc, player, event) && (event.type === "wuxie" || player.hasUseTarget(vc))) return true;
            }
          }
        }
      }
      return false;
    },
    chooseButton: {
      dialog(event, player) {
        const stateTags = { 1: "①弃牌堆", 2: "②非可见", 3: "③未用过" };
        const list = [];
        for (const st of [1, 2, 3]) {
          const pool = getShuangxingPoolForState(player, st);
          for (const { name, nature } of pool) {
            const vc = nature ? { name, nature } : { name };
            if (!event.filterCard(vc, player, event)) continue;
            if (event.name === "chooseToRespond") {
              if (!lib.filter.cardRespondable(vc, player, event)) continue;
            } else {
              if (!lib.filter.cardEnabled(vc, player, event)) continue;
              if (event.type !== "wuxie" && !player.hasUseTarget(vc)) continue;
            }
            list.push(nature ? [stateTags[st], "", name, nature] : [stateTags[st], "", name]);
          }
        }
        const cur = player.storage.xymy_shuangxing_state || 1;
        const seqNext = (cur % 3) + 1;
        return ui.create.dialog(
          `爱恶生死之惑（当前双星：${"①②③"[cur - 1]}，顺位为 ${"①②③"[seqNext - 1]}）：选择要执行的项与转化牌`,
          [list, "vcard"]
        );
      },
      check(button) {
        const player = _status.event.player;
        const cur = player.storage.xymy_shuangxing_state || 1;
        const seqNext = (cur % 3) + 1;
        const tag = button.link[0];
        const pick = tag.startsWith("①") ? 1 : (tag.startsWith("②") ? 2 : 3);
        const name = button.link[2];
        const nature = button.link[3] || "";
        const vc = nature ? { name, nature } : { name };
        const base = _status.event.name === "chooseToRespond" ? 5 : player.getUseValue(vc);
        return pick === seqNext ? base + 3 : (player.hp > 2 ? base - 2 : 0);
      },
      backup(links, player) {
        const tag = links[0][0];
        const pick = tag.startsWith("①") ? 1 : (tag.startsWith("②") ? 2 : 3);
        const name = links[0][2];
        const nature = links[0][3] || "";
        const wantType = lib.xymyGetPrimaryType({ name });
        return {
          filterCard(card) {
            if (pick === 1 || pick === 2) return lib.xymyGetPrimaryType(card) === wantType;
            return true;
          },
          position: "hs",
          selectCard: 1,
          check(card) {
            return 7 - get.value(card);
          },
          viewAs: nature
            ? { name, nature, storage: { xymyAiePick: pick } }
            : { name, storage: { xymyAiePick: pick } },
        };
      },
      prompt(links) {
        return `爱恶生死之惑（${links[0][0]}）：选择一张手牌当作【${get.translation(links[0][2])}】使用或打出`;
      },
    },
    ai: {
      order: 6.5,
      result: { player: 1 },
    },
    group: ["xymy_aieshengsi_after", "xymy_aieshengsi_reset"],
  },
  xymy_aieshengsi_after: {
    trigger: { player: ["useCard", "respond"] },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyAiePick && !event._xymyAieHandled);
    },
    async content(event, trigger, player) {
      trigger._xymyAieHandled = true;
      const pick = trigger.card.storage.xymyAiePick;
      player.storage.xymy_aieshengsi_used = (player.storage.xymy_aieshengsi_used || 0) + 1;
      const cur = player.storage.xymy_shuangxing_state || 1;
      const isSeq = pick === (cur % 3) + 1;
      player.storage.xymy_shuangxing_state = pick;
      player.markSkill("xymy_shuangxing");
      if (pick !== cur && typeof lib.xymyEmitStateChange === "function") {
        await lib.xymyEmitStateChange({
          type: "zhuanhuan",
          player,
          skill: "xymy_shuangxing",
          label: `【爱恶生死之惑】调整双星 ${"①②③"[cur - 1]}→${"①②③"[pick - 1]}`,
          revert: async () => {
            player.storage.xymy_shuangxing_state = cur;
            player.markSkill("xymy_shuangxing");
          },
        });
      }
      if (isSeq) {
        player.storage.xymy_aieshengsi_limit = (player.storage.xymy_aieshengsi_limit || 1) + 1;
        game.log(player, "按顺序调整【双星伴生之人】至", "①②③"[pick - 1], "，本回合【爱恶生死之惑】可用次数+1！");
      } else {
        game.log(player, "未按顺序调整【双星伴生之人】（", "①②③"[cur - 1], "→", "①②③"[pick - 1], "），失去1点体力");
        await player.loseHp(1);
      }
    },
  },
  xymy_aieshengsi_reset: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_aieshengsi_used = 0;
      player.storage.xymy_aieshengsi_limit = 1;
    },
  },

  /* ========================================================================
   * 8. 若叶睦（xymy_c103）：非真实的马拉 + 非同心的演者
   * ======================================================================== */
  xymy_feizhenshimara: {
    mark: true,
    marktext: "马",
    intro: {
      content(st, p) {
        return p.storage.xymy_mara_state
          ? "当前韵律：②（重铸区域内0~3张牌，伤害减少对应值）"
          : "当前韵律：①（熔铸区域内0~3张牌，伤害增加对应值）";
      },
    },
    init(player) {
      if (player.storage.xymy_mara_state === undefined) player.storage.xymy_mara_state = 0;
      player.markSkill("xymy_feizhenshimara");
    },
    trigger: { player: "useCardToPlayered" },
    filter(event, player) {
      if (!event.card || !lib.xymyIsDamageClassCard(event.card)) return false;
      const locked = player.hasSkill("xymy_mutsumi_lock", null, true, false);
      if (locked) {
        if (player.storage.xymy_mara_state) return false; // 锁定态②项失效
      } else if (player.hasSkill("xymy_feizhenshimara_used", null, true, false)) {
        return false;
      }
      return true;
    },
    async cost(event, trigger, player) {
      if (player.hasSkill("xymy_mutsumi_lock", null, true, false)) {
        event.result = { bool: true };
        return;
      }
      const st = player.storage.xymy_mara_state ? 1 : 0;
      const ok = await player.chooseBool(`非真实的马拉（${st === 0 ? "①熔铸增伤" : "②重铸减伤"}）：是否对${get.translation(trigger.card)}发动？`)
        .set("ai", () => (st === 0 ? get.attitude(player, trigger.target) < 0 : false)).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runMaraEffect(event, trigger, player);
    },
    group: ["xymy_feizhenshimara_targeted", "xymy_feizhenshimara_turn"],
  },
  xymy_feizhenshimara_targeted: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      if (!event.card || !lib.xymyIsDamageClassCard(event.card)) return false;
      if (event.player === player) return false; // 避免自指重复触发
      const locked = player.hasSkill("xymy_mutsumi_lock", null, true, false);
      if (locked) {
        if (player.storage.xymy_mara_state) return false;
      } else if (player.hasSkill("xymy_feizhenshimara_used", null, true, false)) {
        return false;
      }
      return true;
    },
    async cost(event, trigger, player) {
      if (player.hasSkill("xymy_mutsumi_lock", null, true, false)) {
        event.result = { bool: true };
        return;
      }
      const st = player.storage.xymy_mara_state ? 1 : 0;
      const ok = await player.chooseBool(`非真实的马拉（${st === 0 ? "①熔铸增伤" : "②重铸减伤"}）：是否对${get.translation(trigger.card)}发动？`)
        .set("ai", () => st === 1).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runMaraEffect(event, trigger, player);
    },
  },
  xymy_feizhenshimara_used: {
    charlotte: true,
    superCharlotte: true,
  },
  xymy_feizhenshimara_turn: {
    trigger: { player: "loseAfter" },
    forced: true,
    filter(event, player) {
      if (event.type === "equip") return false;
      const evtl = event.getl ? event.getl(player) : null;
      if (!evtl) return false;
      if (evtl.hs && evtl.hs.length > 0 && player.countCards("h") === 0) return true;
      if (evtl.es && evtl.es.length > 0 && player.countCards("e") === 0) return true;
      if (evtl.js && evtl.js.length > 0 && player.countCards("j") === 0) return true;
      return false;
    },
    async content(event, trigger, player) {
      await lib.xymyTurnYunlv(player, "xymy_feizhenshimara");
    },
  },
  _xymy_mara_dmg_mod: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageBegin1" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard");
      return Boolean(u && u._xymyMaraDmgDelta);
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard");
      if (!u || !u._xymyMaraDmgDelta) return;
      trigger.num += u._xymyMaraDmgDelta;
      if (trigger.num <= 0) trigger.cancel();
    },
  },

  xymy_mutsumi_lock: {
    charlotte: true,
    mark: true,
    marktext: "演",
    intro: { content: "本回合你的所有技能变为锁定技，且所有②项失效。" },
  },
  xymy_feitongxinyanzhe_used: {
    charlotte: true,
    superCharlotte: true,
  },
  xymy_feitongxinyanzhe: {
    trigger: { global: "xymyStateChange" },
    forced: true,
    filter(event, player) {
      if (_status._xymyRevertMute) return false;
      if (!player.hasSkill("xymy_mutsumi_lock", null, true, false) && player.hasSkill("xymy_feitongxinyanzhe_used", null, true, false)) return false;
      return Boolean(event.stateInfo);
    },
    async content(event, trigger, player) {
      const info = trigger.stateInfo;
      await runMutsumiYanzhe(player, info.label || "技能状态改变", info.revert);
    },
    group: [
      "xymy_feitongxinyanzhe_turn",
      "xymy_feitongxinyanzhe_link",
      "xymy_feitongxinyanzhe_yinni",
      "xymy_feitongxinyanzhe_skills",
    ],
  },
  xymy_feitongxinyanzhe_turn: {
    trigger: { global: "turnOverAfter" },
    forced: true,
    filter(event, player) {
      if (_status._xymyRevertMute) return false;
      return player.hasSkill("xymy_mutsumi_lock", null, true, false) || !player.hasSkill("xymy_feitongxinyanzhe_used", null, true, false);
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      await runMutsumiYanzhe(player, `${get.translation(target)}翻面`, async () => {
        if (target && target.isIn()) await target.turnOver();
      });
    },
  },
  xymy_feitongxinyanzhe_link: {
    trigger: { global: "linkAfter" },
    forced: true,
    filter(event, player) {
      if (_status._xymyRevertMute) return false;
      return player.hasSkill("xymy_mutsumi_lock", null, true, false) || !player.hasSkill("xymy_feitongxinyanzhe_used", null, true, false);
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      await runMutsumiYanzhe(player, `${get.translation(target)}连环状态改变`, async () => {
        if (target && target.isIn()) await target.link();
      });
    },
  },
  xymy_feitongxinyanzhe_yinni: {
    trigger: { global: "xymyYinniAppear" },
    forced: true,
    filter(event, player) {
      if (_status._xymyRevertMute) return false;
      return player.hasSkill("xymy_mutsumi_lock", null, true, false) || !player.hasSkill("xymy_feitongxinyanzhe_used", null, true, false);
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      await runMutsumiYanzhe(player, `${get.translation(target)}隐匿登场`, async () => {
        if (target && target.isIn()) target.addSkill("xymy_yinni_state");
      });
    },
  },
  xymy_feitongxinyanzhe_skills: {
    trigger: { global: "changeSkillsAfter" },
    forced: true,
    filter(event, player) {
      if (_status._xymyRevertMute) return false;
      if (!player.hasSkill("xymy_mutsumi_lock", null, true, false) && player.hasSkill("xymy_feitongxinyanzhe_used", null, true, false)) return false;
      return isRealCharacterSkillChange(event.addSkill) || isRealCharacterSkillChange(event.removeSkill);
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      const added = (trigger.addSkill || []).filter((sk) => isRealCharacterSkillChange([sk]));
      const removed = (trigger.removeSkill || []).filter((sk) => isRealCharacterSkillChange([sk]));
      await runMutsumiYanzhe(player, `${get.translation(target)}技能变更`, async () => {
        if (target && target.isIn()) {
          await target.changeSkills(removed, added);
        }
      });
    },
  },

  /* ========================================================================
   * 9. 佑天寺若麦（xymy_c104）：失心的厄洛斯 + 绽绝的秋日花
   * ======================================================================== */
  xymy_shixinelousi: {
    enable: "phaseUse",
    filter(event, player) {
      return game.hasPlayer((t) => t.isIn() && t.countCards("h") > 0);
    },
    filterTarget(card, player, target) {
      return target.countCards("h") > 0;
    },
    selectTarget: 1,
    async content(event, trigger, player) {
      const actor = event.targets[0];
      const usableCards = actor.getCards("h").filter((c) => lib.xymyCanUseForce(actor, c, false));
      if (!usableCards.length) {
        player.storage._xymyErosAiTried = player.storage._xymyErosAiTried || [];
        player.storage._xymyErosAiTried.add(actor);
        game.log(actor, "没有当前可使用的手牌");
        return;
      }
      const pick = await actor.chooseCard(
        "h",
        1,
        true,
        (c) => usableCards.includes(c),
        `失心的厄洛斯：请选择一张手牌使用`
      ).set("ai", (c) => actor.getUseValue(c)).forResult();
      if (!pick || !pick.bool || !pick.cards || !pick.cards.length) return;
      const chosenCard = pick.cards[0];
      const wasRevealed = Boolean(chosenCard.hasGaintag && chosenCard.hasGaintag("xymy_mingzhi"));
      const centralNames = new Set(lib.xymyGetCentralZone().map((c) => get.name(c) || c.name));
      const hadSameCentral = centralNames.has(get.name(chosenCard, actor) || chosenCard.name);

      chosenCard._xymyErosCtx = { nyamu: player, actor, wasRevealed, hadSameCentral };
      let useRes = null;
      try {
        useRes = await actor.chooseUseTarget({
          card: chosenCard,
          cards: [chosenCard],
          forced: true,
          addCount: false,
        }).forResult();
      } finally {
        delete chosenCard._xymyErosCtx;
      }

      if (useRes && useRes.bool && hadSameCentral && player.isIn() && actor.isIn() && actor !== player) {
        game.log(player, "【失心的厄洛斯】触发：中央区有同名牌，视为对", actor, "使用一张【决斗】！");
        await player.useCard({ name: "juedou", isCard: true }, actor, false);
      }
    },
    ai: {
      order: 6,
      result: {
        target(player, target) {
          const tried = player.storage._xymyErosAiTried || [];
          if (tried.includes(target)) return 0;
          if (target === player) return 0;
          const att = get.attitude(player, target);
          if (att > 0 && target.countCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")) > 0) return 2;
          if (att < 0 && lib.xymyGetCentralZone().length > 0) return -1;
          return 0;
        },
      },
    },
    group: ["xymy_shixinelousi_reset"],
  },
  xymy_shixinelousi_reset: {
    trigger: { player: "phaseUseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyErosAiTried = [];
    },
  },
  _xymy_eros_hook: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCard2" },
    priority: 100,
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.some((c) => c && c._xymyErosCtx);
    },
    async content(event, trigger, player) {
      const card = trigger.cards.find((c) => c && c._xymyErosCtx);
      if (!card) return;
      const ctx = card._xymyErosCtx;
      delete card._xymyErosCtx;
      trigger._xymyEros = ctx;
      if (ctx.wasRevealed) {
        trigger._xymyErosNoHujia = true;
        // 目标+1（无视距离，仍须合法）
        const extraCands = game.filterPlayer((t) => t.isIn() && !trigger.targets.includes(t) && lib.filter.targetEnabled(trigger.card, player, t));
        if (extraCands.length > 0) {
          const res = await player.chooseTarget(
            1,
            `失心的厄洛斯（明置牌）：可为${get.translation(trigger.card)}增加一个额外目标（无视距离）`,
            (c, p, t) => extraCands.includes(t)
          ).set("ai", (t) => get.effect(t, trigger.card, player, player)).forResult();
          if (res && res.bool && res.targets && res.targets.length) {
            trigger.targets.addArray(res.targets);
            trigger.targets.sortBySeat(player);
            game.log(player, "因【失心的厄洛斯】明置牌效果，额外指定", res.targets, "为目标，且此牌无视护甲！");
          }
        }
      }
    },
  },
  _xymy_eros_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageBegin3" },
    priority: 80,
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard");
      return Boolean(u && u._xymyEros);
    },
    async content(event, trigger, player) {
      const u = trigger.getParent("useCard");
      if (!u || !u._xymyEros) return;
      if (u._xymyErosNoHujia) {
        trigger.nohujia = true;
      }
      if (lib.xymyIsUninjured(player)) {
        trigger.num = 2;
        trigger._xymyErosRevealAfter = true;
        game.log(player, "未受伤，受【失心的厄洛斯】影响此伤害改为2！");
      }
    },
  },
  _xymy_eros_dmg_after: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageEnd" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event._xymyErosRevealAfter && player.isIn() &&
        player.countCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) > 0);
    },
    async content(event, trigger, player) {
      const res = await player.chooseCard(
        "h",
        1,
        true,
        (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")),
        "失心的厄洛斯：你须明置一张手牌"
      ).set("ai", (c) => 7 - get.value(c, player)).forResult();
      if (res && res.bool && res.cards && res.cards.length) {
        lib.xymyRevealHand(player, res.cards);
        await player.showCards(res.cards, `${get.translation(player)} 明置了一张手牌（失心的厄洛斯）`);
      }
    },
  },

  xymy_zhanjueqiurihua: {
    enable: "phaseUse",
    filter(event, player) {
      return player.countCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) >= 2;
    },
    position: "h",
    selectCard: 2,
    filterCard(card) {
      return !(card.hasGaintag && card.hasGaintag("xymy_mingzhi"));
    },
    discard: false,
    lose: false,
    delay: false,
    selectTarget: [1, Infinity],
    filterTarget: true,
    check(card) {
      return 6 - get.value(card);
    },
    async content(event, trigger, player) {
      if (event.cards && event.cards.length) {
        lib.xymyRevealHand(player, event.cards);
        await player.showCards(event.cards, `${get.translation(player)} 明置了两张手牌（绽绝的秋日花）`);
      }
      for (const t of event.targets || []) {
        if (!t.isIn()) continue;
        const pick = await t.chooseControl("进入「冠以假面」", "进入「摧朽世界」")
          .set("prompt", "绽绝的秋日花：选择进入一项状态")
          .set("ai", () => (t.hp <= 2 ? "进入「摧朽世界」" : "进入「冠以假面」")).forResult();
        if (pick && pick.control === "进入「摧朽世界」") {
          t.addSkill("xymy_cuixiushijie");
          game.log(t, "进入了「摧朽世界」状态！");
        } else {
          t.addSkill("xymy_guanyijiamian");
          game.log(t, "进入了「冠以假面」状态！");
        }
      }
    },
    ai: {
      order: 7,
      result: {
        target(player, target) {
          if (target === player) return 0;
          return -1.5;
        },
      },
    },
  },
  xymy_guanyijiamian: {
    charlotte: true,
    mark: true,
    marktext: "假",
    intro: { content: "冠以假面：视为未受伤；下次受到伤害时将伤害值修改为2并退出此状态。" },
    trigger: { player: "damageBegin4" },
    forced: true,
    async content(event, trigger, player) {
      trigger.num = 2;
      player.removeSkill("xymy_guanyijiamian");
      game.log(player, "退出「冠以假面」状态，此伤害值改为2！");
    },
  },
  xymy_cuixiushijie: {
    charlotte: true,
    mark: true,
    marktext: "朽",
    intro: { content: "摧朽世界：其他角色与你计算距离为1，你的防具失效；下个回合开始时明置一张手牌并退出此状态。" },
    mod: {
      globalTo(from, to) {
        if (from !== to) return -999;
      },
    },
    ai: {
      unequip2: true,
    },
    trigger: { player: "phaseBeginStart" },
    forced: true,
    async content(event, trigger, player) {
      const unrev = player.getCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
      if (unrev.length) {
        const res = await player.chooseCard(
          "h",
          1,
          true,
          (c) => unrev.includes(c),
          "摧朽世界：回合开始，明置一张手牌并退出此状态"
        ).set("ai", (c) => 7 - get.value(c, player)).forResult();
        if (res && res.bool && res.cards && res.cards.length) {
          lib.xymyRevealHand(player, res.cards);
          await player.showCards(res.cards, `${get.translation(player)} 明置了一张手牌（摧朽世界）`);
        }
      }
      player.removeSkill("xymy_cuixiushijie");
    },
  },

  /* ========================================================================
   * 10. 八幡海铃（xymy_c105）：无惧威的四弦声 + 第十三的到访者
   * ======================================================================== */
  xymy_wujuweisixian: {
    enable: ["chooseToUse", "chooseToRespond"],
    filter(event, player) {
      if (!getUmiriDisableableSkills(player).length) return false;
      const usedTypes = player.storage._xymyUmiriTypes || [];
      const all = lib.xymyGetPrintableCards();
      for (const entry of all) {
        const name = entry[2];
        const nature = entry[3] || "";
        const info = lib.card[name];
        if (!info || (info.type !== "basic" && info.type !== "trick")) continue;
        if (usedTypes.includes(info.type)) continue;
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
        const usedTypes = player.storage._xymyUmiriTypes || [];
        const all = lib.xymyGetPrintableCards();
        const list = [];
        for (const entry of all) {
          const name = entry[2];
          const nature = entry[3] || "";
          const info = lib.card[name];
          if (!info || (info.type !== "basic" && info.type !== "trick")) continue;
          if (usedTypes.includes(info.type)) continue;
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
        return ui.create.dialog("无惧威的四弦声：选择要视为使用或打出的即时牌（基本/普通锦囊每回合各限一次）", [list, "vcard"]);
      },
      check(button) {
        const player = _status.event.player;
        const name = button.link[2];
        const nature = button.link[3] || "";
        const vc = nature ? { name, nature } : { name };
        return _status.event.name === "chooseToRespond" ? 6 : player.getUseValue(vc);
      },
      backup(links) {
        const name = links[0][2];
        const nature = links[0][3] || "";
        const ptype = lib.card[name]?.type || "basic";
        return {
          filterCard: () => false,
          selectCard: -1,
          viewAs: nature
            ? { name, nature, isCard: true, storage: { xymyUmiriType: ptype } }
            : { name, isCard: true, storage: { xymyUmiriType: ptype } },
        };
      },
      prompt(links) {
        return `无惧威的四弦声：确认视为使用或打出【${get.translation(links[0][2])}】`;
      },
    },
    ai: {
      order: 6,
      result: { player: 1 },
    },
  },
  _xymy_wujuweisixian_cost: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["useCard", "respond"] },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event.card?.storage?.xymyUmiriType && !event._xymyUmiriCostDone && player.hasSkill("xymy_wujuweisixian", null, true, false));
    },
    async content(event, trigger, player) {
      trigger._xymyUmiriCostDone = true;
      const ptype = trigger.card.storage.xymyUmiriType;
      player.storage._xymyUmiriTypes = player.storage._xymyUmiriTypes || [];
      player.storage._xymyUmiriTypes.add(ptype);
      const skills = getUmiriDisableableSkills(player);
      if (!skills.length) return;
      let chosen = skills[0];
      if (skills.length > 1) {
        const labels = skills.map((s) => `【${get.translation(s)}】`);
        const pick = await player.chooseControl(labels)
          .set("prompt", "无惧威的四弦声：选择你自己的一个技能令其本回合失效")
          .set("ai", () => {
            const idx13 = skills.indexOf("xymy_dishisandaofangzhe");
            return idx13 >= 0 && player.hp > 1 ? labels[idx13] : labels[0];
          }).forResult();
        const idx = labels.indexOf(pick?.control);
        chosen = skills[idx >= 0 ? idx : 0];
      }
      await lib.xymyDisableSkillTemp(player, chosen);
    },
  },
  _xymy_wujuweisixian_after: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["useCardAfter", "respondAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event.card?.storage?.xymyUmiriType && !event._xymyUmiriAfterDone && player.isIn() && player.hasSkill("xymy_wujuweisixian", null, true, false));
    },
    async content(event, trigger, player) {
      trigger._xymyUmiriAfterDone = true;
      const hasVis = game.hasPlayer((t) => getUmiriVisibleCards(t).length > 0);
      if (!hasVis) return;
      const tgtRes = await player.chooseTarget(
        1,
        "无惧威的四弦声：是否令一名角色的一张可见牌本回合失效？",
        (c, p, t) => getUmiriVisibleCards(t).length > 0
      ).set("ai", (t) => -get.attitude(player, t)).forResult();
      if (!tgtRes || !tgtRes.bool || !tgtRes.targets || !tgtRes.targets.length) return;
      const target = tgtRes.targets[0];
      const vis = getUmiriVisibleCards(target);
      if (!vis.length) return;
      let pickedCard = vis[0];
      if (vis.length > 1) {
        const bRes = await player.chooseButton(
          [`无惧威的四弦声：选择${get.translation(target)}的一张可见牌令其本回合失效`, vis],
          true
        ).set("ai", (b) => get.value(b.link, target)).forResult();
        if (bRes && bRes.bool && bRes.links && bRes.links.length) pickedCard = bRes.links[0];
      }
      lib.xymyDisableVisibleCardTemp(target, pickedCard);
      game.log(player, "发动【无惧威的四弦声】，令", target, "的可见牌", pickedCard, "本回合失效！");
    },
  },
  _xymy_wujuweisixian_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(player.storage._xymyUmiriTypes && player.storage._xymyUmiriTypes.length);
    },
    async content(event, trigger, player) {
      player.storage._xymyUmiriTypes = [];
    },
  },

  xymy_dishisandaofangzhe: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      return game.hasPlayer((p) => p.isIn() && (lib.xymyHasDisabledCard(p) || lib.xymyGetDisabledSkills(p).length > 0));
    },
    async cost(event, trigger, player) {
      const elig = game.filterPlayer((p) => p.isIn() && (lib.xymyHasDisabledCard(p) || lib.xymyGetDisabledSkills(p).length > 0));
      const ok = await player.chooseBool(`第十三的到访者：是否令有失效牌或失效技能的角色（${elig.map((p) => get.translation(p)).join("、")}）成为共同一张【决斗】的目标？`)
        .set("ai", () => {
          const enemies = elig.filter((p) => get.attitude(player, p) < 0).length;
          const allies = elig.filter((p) => get.attitude(player, p) > 0).length;
          return enemies >= allies;
        }).forResult();
      event.result = { bool: Boolean(ok && ok.bool), targets: elig };
    },
    async content(event, trigger, player) {
      const eligSet = new Set(event.targets || []);
      const ring = lib.xymyGetSeatRing();
      const myIdx = ring.indexOf(player);
      const ordered = [];
      for (let k = 1; k <= ring.length; k++) {
        const cur = ring[(myIdx + k) % ring.length];
        if (eligSet.has(cur)) ordered.push(cur);
      }
      if (!ordered.length) return;
      game.log(player, "发动【第十三的到访者】，令", ordered, "进行共同【决斗】！");
      let guard = 0;
      let someoneHurt = false;
      while (!someoneHurt && guard < 100) {
        const aliveOrder = ordered.filter((p) => p.isIn());
        if (!aliveOrder.length) break;
        for (const cur of aliveOrder) {
          guard++;
          if (guard > 100 || !cur.isIn()) break;
          const resp = await cur.chooseToRespond(
            "第十三的到访者（共同决斗）：请打出一张【杀】，否则受到1点无来源伤害",
            { name: "sha" }
          ).set("ai", (c) => 8 - get.value(c, cur)).forResult();
          if (!resp || !resp.bool) {
            await cur.damage(1, "nosource");
            someoneHurt = true;
            break;
          }
        }
      }
    },
  },
  _xymy_dishisandaofangzhe_on_disable: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "xymySkillDisabled" },
    forced: true,
    filter(event, player) {
      return event.skill === "xymy_dishisandaofangzhe" && player.hasSkill("xymy_dishisandaofangzhe", null, true, false);
    },
    async content(event, trigger, player) {
      game.log(player, "【第十三的到访者】失效，触发失效效果！");
      if (player.isIn() && lib.xymyCanUseForce(player, { name: "xymy_yuanjiao", isCard: true }, false)) {
        await player.chooseUseTarget({
          card: { name: "xymy_yuanjiao", isCard: true },
          prompt: "第十三的到访者：是否视为使用一张【远交近攻】？",
          forced: false,
          addCount: false,
        });
      }
      if (player.isIn()) {
        await player.changeHp(-1, false);
        await player.changeHujia(1);
        game.log(player, "将1点体力转化为1点护甲");
        if (player.hp <= 0 && player.isIn()) {
          await player.dying();
        }
      }
      if (player.isIn() && player.countCards("h") > player.maxHp) {
        await lib.xymyAdjustHand(player, player.maxHp);
      }
    },
  },

  /* ========================================================================
   * 11. 薇欧拉（xymy_c106）：创世纪-燃起的心绪 + 耶和华神-倾覆的Ai
   * ======================================================================== */
  xymy_chuangshiji: {
    trigger: { player: "xymyYinniAppear" },
    forced: true,
    filter(event, player) {
      return !player.hasSkill("xymy_chuangshiji_active", null, true, false);
    },
    async content(event, trigger, player) {
      player.addSkill("xymy_chuangshiji_active");
      lib.xymyIgnite(player, player.getCards("h"));
      game.log(player, "发动【创世纪-燃起的心绪】，持续点燃所有手牌且仅能以『界蛊惑』方式使用牌！");
    },
    group: ["xymy_chuangshiji_start"],
  },
  xymy_chuangshiji_start: {
    trigger: { global: "gameStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.addSkill("xymy_yinni_state");
    },
  },
  xymy_chuangshiji_active: {
    charlotte: true,
    mark: true,
    marktext: "创",
    intro: { content: "持续点燃所有手牌，且仅能以『界蛊惑』方式使用牌，直至下次因伤害登场。" },
    mod: {
      cardEnabled(card, player) {
        if (!card) return;
        if (card.storage && card.storage.xymyJieGuhuo) return;
        const ev = _status.event;
        if (ev && typeof ev.skill === "string" && ev.skill.startsWith("xymy_chuangshiji_guhuo")) return;
        return false;
      },
    },
    group: [
      "xymy_chuangshiji_autoignite",
      "xymy_chuangshiji_guhuo",
      "xymy_chuangshiji_guhuo_resolve",
      "xymy_chuangshiji_end_dmg",
    ],
  },
  xymy_chuangshiji_autoignite: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "gainAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      lib.xymyIgnite(player, player.getCards("h"));
    },
  },
  xymy_chuangshiji_end_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "xymyYinniAppear" },
    priority: 120,
    forced: true,
    filter(event) {
      return Boolean(event.fromDamage);
    },
    async content(event, trigger, player) {
      player.removeSkill("xymy_chuangshiji_active");
      game.log(player, "因伤害登场，结束了【创世纪-燃起的心绪】的持续点燃与『界蛊惑』限制！");
    },
  },
  xymy_chuangshiji_guhuo: {
    charlotte: true,
    enable: ["chooseToUse", "chooseToRespond"],
    filter(event, player) {
      if (player.countCards("h") <= 0) return false;
      const all = lib.xymyGetPrintableCards();
      for (const entry of all) {
        const name = entry[2];
        const nature = entry[3] || "";
        const info = lib.card[name];
        if (!info || (info.type !== "basic" && info.type !== "trick")) continue;
        const vc = nature
          ? { name, nature, storage: { xymyJieGuhuo: true } }
          : { name, storage: { xymyJieGuhuo: true } };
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
        const all = lib.xymyGetPrintableCards();
        const list = [];
        for (const entry of all) {
          const name = entry[2];
          const nature = entry[3] || "";
          const info = lib.card[name];
          if (!info || (info.type !== "basic" && info.type !== "trick")) continue;
          const vc = nature
            ? { name, nature, storage: { xymyJieGuhuo: true } }
            : { name, storage: { xymyJieGuhuo: true } };
          if (!event.filterCard(vc, player, event)) continue;
          if (event.name === "chooseToRespond") {
            if (!lib.filter.cardRespondable(vc, player, event)) continue;
          } else {
            if (!lib.filter.cardEnabled(vc, player, event)) continue;
            if (event.type !== "wuxie" && !player.hasUseTarget(vc)) continue;
          }
          list.push(entry);
        }
        return ui.create.dialog("创世纪·界蛊惑：声明一张基本牌或普通锦囊牌", [list, "vcard"]);
      },
      check(button) {
        const player = _status.event.player;
        const name = button.link[2];
        const nature = button.link[3] || "";
        const vc = nature ? { name, nature, storage: { xymyJieGuhuo: true } } : { name, storage: { xymyJieGuhuo: true } };
        const hasReal = player.countCards("h", (c) => c.name === name) > 0;
        const base = _status.event.name === "chooseToRespond" ? 6 : player.getUseValue(vc);
        return hasReal ? base + 3 : base;
      },
      backup(links) {
        const name = links[0][2];
        const nature = links[0][3] || "";
        return {
          filterCard: true,
          position: "h",
          selectCard: 1,
          check(card) {
            if (card.name === name) return 10;
            return 6 - get.value(card);
          },
          viewAs: nature
            ? { name, nature, storage: { xymyJieGuhuo: true } }
            : { name, storage: { xymyJieGuhuo: true } },
        };
      },
      prompt(links) {
        return `界蛊惑：选择一张手牌扣置并声明为【${get.translation(links[0][2])}】`;
      },
    },
    ai: {
      order: 6,
      result: { player: 1 },
    },
  },
  xymy_chuangshiji_guhuo_resolve: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["useCardBefore", "respondBefore"] },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyJieGuhuo && !event._xymyGuhuoResolved);
    },
    async content(event, trigger, player) {
      trigger._xymyGuhuoResolved = true;
      const realCard = (trigger.cards && trigger.cards[0]) || null;
      const declared = trigger.card.name;
      const isReal = Boolean(realCard && realCard.name === declared);
      const others = game.filterPlayer((p) => p !== player && p.isIn() && !p.hasSkill("xymy_chanyuan")).sortBySeat(player);
      const doubters = [];
      for (const o of others) {
        const pick = await o.chooseControl("质疑", "不质疑")
          .set("prompt", `界蛊惑：${get.translation(player)}声明了【${get.translation(declared)}】，是否质疑？`)
          .set("ai", () => (get.attitude(o, player) < 0 && o.hp > 2 ? "质疑" : "不质疑")).forResult();
        if (pick && pick.control === "质疑") doubters.push(o);
      }
      if (!doubters.length) return;
      if (realCard) {
        await player.showCards([realCard], `${get.translation(player)} 界蛊惑翻开的牌（声明：${get.translation(declared)}）`);
      }
      if (isReal) {
        game.log(player, "的『界蛊惑』为真！质疑者须弃置一张牌或失去1点体力，并获得【缠怨】！");
        for (const d of doubters) {
          if (!d.isIn()) continue;
          if (d.countCards("he") > 0) {
            const p = await d.chooseControl("弃置一张牌", "失去1点体力")
              .set("prompt", "界蛊惑为真：选择弃置一张牌或失去1点体力")
              .set("ai", () => "弃置一张牌").forResult();
            if (p && p.control === "弃置一张牌") {
              await d.chooseToDiscard("he", true);
            } else {
              await d.loseHp(1);
            }
          } else {
            await d.loseHp(1);
          }
          if (d.isIn()) {
            d.addSkill("xymy_chanyuan");
          }
        }
      } else {
        game.log(player, "的『界蛊惑』为假！此牌作废，质疑者各摸一张牌！");
        trigger.cancel();
        if (realCard && get.owner(realCard) === player) {
          await player.loseToDiscardpile([realCard]);
        }
        for (const d of doubters) {
          if (d.isIn()) await d.draw(1);
        }
      }
    },
  },
  xymy_chanyuan: {
    locked: true,
    mark: true,
    marktext: "怨",
    intro: { content: "缠怨：锁定技，你不能质疑『界蛊惑』；若你的体力值不大于1，你的其他武将技能失效。" },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      if (!skill || skill === "xymy_chanyuan" || skill.startsWith("xymy_jingyinjia")) return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte || info.equipSkill) return false;
      return player.hp <= 1;
    },
  },

  xymy_yehehuashen: {
    trigger: { global: "damageAfter" },
    filter(event) {
      return Boolean(event.source && event.source.isIn() && event.source.countCards("h") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`耶和华神-倾覆的Ai：是否选择伤害来源${get.translation(trigger.source)}的一张手牌，令其选择除外或交给你？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const src = trigger.source;
      if (!src || !src.isIn() || src.countCards("h") <= 0) return;
      let pickedCard = null;
      if (src === player) {
        const res = await player.chooseCard("h", 1, true, "耶和华神-倾覆的Ai：选择你自己的一张手牌")
          .set("ai", (c) => 7 - get.value(c, player)).forResult();
        pickedCard = res?.cards?.[0] || null;
      } else {
        const res = await player.choosePlayerCard(src, "h", true, `耶和华神-倾覆的Ai：选择${get.translation(src)}的一张手牌`).forResult();
        pickedCard = res?.cards?.[0] || res?.links?.[0] || null;
      }
      if (!pickedCard) return;

      const optGive = src === player ? "保留此牌" : `交给${get.translation(player)}`;
      const choice = await src.chooseControl("除外此牌", optGive)
        .set("prompt", `耶和华神-倾覆的Ai：选择除外${get.translation(pickedCard)}或${optGive}`)
        .set("ai", () => (src === player ? optGive : (get.attitude(src, player) > 0 ? optGive : "除外此牌"))).forResult();

      if (choice && choice.control === "除外此牌") {
        await lib.xymyExileCards(src, [pickedCard]);
        player.storage.xymy_viola_exiled_players = player.storage.xymy_viola_exiled_players || [];
        player.storage.xymy_viola_exiled_players.add(src);
        if (hasContiguousMajorityExiled(player.storage.xymy_viola_exiled_players) && player.isIn()) {
          game.log(player, "【耶和华神-倾覆的Ai】触发效果2：座次环上连续超过半数存活角色的牌被除外，重新隐匿并失去【创世纪-燃起的心绪】！");
          player.addSkill("xymy_yinni_state");
          if (player.hasSkill("xymy_chuangshiji", null, true, false)) {
            await player.changeSkills([], ["xymy_chuangshiji"]);
          }
        }
      } else if (src !== player && src.isIn() && player.isIn()) {
        await src.give([pickedCard], player);
      }

      // 因你（伤害来源为薇欧拉自己）触发上述效果后，获得【创世纪-燃起的心绪】
      if (src === player && player.isIn() && !player.hasSkill("xymy_chuangshiji", null, true, false)) {
        game.log(player, "因自己作为伤害来源触发【耶和华神-倾覆的Ai】，重新获得【创世纪-燃起的心绪】！");
        await player.changeSkills(["xymy_chuangshiji"], []);
      }
    },
  },
};

export const dreamMujicaFairyTranslate = {
  // 丰川祥子
  xymy_shuangxing: "双星伴生之人",
  xymy_shuangxing_advance: "双星伴生之人",
  xymy_shuangxing_illegal: "双星伴生之人（周始·非法）",
  xymy_shuangxing_info: "转换技（①/②/③），出牌阶段你使用牌时，可视为①存在于弃牌堆的同类牌；②不存在于场上可见牌的同类牌；③本回合未使用过的牌名。周始：你摸牌至两倍体力上限，下次发动此技能时使用牌须非法。",
  xymy_aieshengsi: "爱恶生死之惑",
  xymy_aieshengsi_after: "爱恶生死之惑",
  xymy_aieshengsi_reset: "爱恶生死之惑",
  xymy_aieshengsi_info: "回合技，你可执行『双星伴生之人』对应项以使用或打出一张转化牌，然后将当前项向之调整；若按顺序调整，本回合此技能可用次数+1，否则你失去一点体力。",

  // 若叶睦
  xymy_feizhenshimara: "非真实的马拉",
  xymy_feizhenshimara_targeted: "非真实的马拉",
  xymy_feizhenshimara_used: "非真实的马拉",
  xymy_feizhenshimara_turn: "非真实的马拉",
  xymy_feizhenshimara_info: "回合技，韵律技（起①），你成为或指定伤害类牌的目标时，可①熔铸②重铸你区域内至多3张牌（可为0张）并令该牌伤害①增加②减少对应值。转韵：你失去一个区域最后一张牌时。",
  xymy_feitongxinyanzhe: "非同心的演者",
  xymy_feitongxinyanzhe_used: "非同心的演者",
  xymy_feitongxinyanzhe_turn: "非同心的演者",
  xymy_feitongxinyanzhe_link: "非同心的演者",
  xymy_feitongxinyanzhe_yinni: "非同心的演者",
  xymy_feitongxinyanzhe_skills: "非同心的演者",
  xymy_mutsumi_lock: "非同心的演者·锁定态",
  xymy_feitongxinyanzhe_info: "回合技，有技能或武将状态改变时，你可①摸两张牌，令一名角色对另一名角色使用一张手牌【杀】，不能使用则你弃置两张牌；②回退至上一状态，你的技能本回合所有标签变为锁定技且②项失效。",

  // 佑天寺若麦
  xymy_shixinelousi: "失心的厄洛斯",
  xymy_shixinelousi_reset: "失心的厄洛斯",
  xymy_shixinelousi_info: "出牌阶段，你可令一名角色使用一张手牌，若目标未受伤，该牌伤害变为2，且造成伤害后目标须明置一张牌；若使用牌为明置牌，该牌目标+1且无视目标护甲；若中央区有同名牌，结算后你视为对其使用一张【决斗】。",
  xymy_zhanjueqiurihua: "绽绝的秋日花",
  xymy_guanyijiamian: "冠以假面",
  xymy_guanyijiamian_info: "视为未受伤，下次受到伤害时将伤害值修改为2并退出此状态。",
  xymy_cuixiushijie: "摧朽世界",
  xymy_cuixiushijie_info: "直到下个回合开始前，其他角色与你计算距离为1，你的防具失效；回合开始时明置一张手牌并退出此状态。",
  xymy_zhanjueqiurihua_info: "出牌阶段，你可明置2张手牌并令至少1名角色选择一项状态进入：“冠以假面”：视为未受伤，下次受到伤害时将伤害值修改为2后退出；“摧朽世界”：直到下个其回合开始前，其他角色与其计算距离为1，防具失效，回合开始时明置一张牌并退出。",

  // 八幡海铃
  xymy_wujuweisixian: "无惧威的四弦声",
  _xymy_wujuweisixian_cost: "无惧威的四弦声",
  _xymy_wujuweisixian_after: "无惧威的四弦声",
  _xymy_wujuweisixian_reset: "无惧威的四弦声",
  xymy_wujuweisixian_info: "每个类型每回合限一次，你可令自己一个技能在本回合内失效，并视为使用或打出一张即时牌，然后可令一名角色一张可见牌本回合失效。",
  xymy_dishisandaofangzhe: "第十三的到访者",
  _xymy_dishisandaofangzhe_on_disable: "第十三的到访者",
  xymy_dishisandaofangzhe_info: "每回合结束时，你可令有失效牌或失效技能的角色成为共同一张【决斗】的目标；该技能失效时，你可视为使用【远交近攻】，并将一点体力转化为护甲，手牌数向下调整至体力上限。",

  // 薇欧拉
  xymy_chuangshiji: "创世纪-燃起的心绪",
  xymy_chuangshiji_start: "创世纪-燃起的心绪",
  xymy_chuangshiji_active: "创世纪·燃起的心绪",
  xymy_chuangshiji_autoignite: "创世纪-燃起的心绪",
  xymy_chuangshiji_end_dmg: "创世纪-燃起的心绪",
  xymy_chuangshiji_guhuo: "创世纪·界蛊惑",
  xymy_chuangshiji_guhuo_resolve: "创世纪·界蛊惑",
  xymy_chanyuan: "缠怨",
  xymy_chanyuan_info: "锁定技，你不能质疑『界蛊惑』；若你的体力值不大于1，你的其他武将技能失效。",
  xymy_chuangshiji_info: "隐匿技，你登场时，持续点燃所有手牌且仅能以『界蛊惑』的方式使用牌，直至你下次因伤害登场。",
  xymy_yehehuashen: "耶和华神-倾覆的Ai",
  xymy_yehehuashen_info: "有来源的伤害被造成后，你可选择伤害来源的一张手牌，其选择除外之或交给你。若导致有连续存活人数一半以上名角色的牌被除外，你重新隐匿并失去『创世纪-燃起的心绪』。因你触发了上述两个效果后，你获得『创世纪-燃起的心绪』。",
};

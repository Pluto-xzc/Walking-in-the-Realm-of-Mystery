import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 星际开拓 · 第一分包（12人：孤寒行星 6 + 宇宙之客 3 + 星核猎手 3）
 *  - xymy_c111 佩拉：数据采集 + 完全剖析
 *  - xymy_c112 杰帕德：不屈的决意 + 永屹之壁
 *  - xymy_c113 娜塔莎：爱，救护与抉择 + 仁慈的背面
 *  - xymy_c114 卢卡：百折不回 + 敌弱，我强
 *  - xymy_c115 希儿：掠影 + 离析
 *  - xymy_c116 桑博：此为圈套 + “猎物”已就位
 *  - xymy_c117 阮·梅：手弄慵鬓玲珑钗 + 彩缎烟衫绿婆娑
 *  - xymy_c118 黑塔：天才的抉择 + 天才的计策
 *  - xymy_c119 大黑塔：智者少发问 + 庸人总自扰
 *  - xymy_c120 流萤：自烬的薪火 + 破茧
 *  - xymy_c121 刃：十王判死，业镜悬照 + 命留魂销，复返此身
 *  - xymy_c122 银狼：是否允许更改？ + |系统警告|
 */

// ============================================================================
// 通用辅助：桑博环形距离计分 & 猜拳 / 刃附魔武器 / 佩拉失牌追踪
// ============================================================================
function ringDist(a, b, n) {
  const d = Math.abs(a - b);
  return Math.min(d, n - d);
}

function scoreSampoGuess(guess, card) {
  const types = ["basic", "trick", "equip"];
  const suits = ["spade", "heart", "club", "diamond"];
  const actualType = lib.xymyGetPrimaryType(card) || "basic";
  const actualSuit = get.suit(card) || "spade";
  const actualNum = Number(get.number(card)) || 1;

  let total = 0;
  // 类别（N=3，猜中10分，猜错距均1计0分）
  if (guess.type === actualType) total += 10;
  // 花色（N=4：黑桃-红桃-梅花-方块首尾相接，猜中10分，相邻3分，对角0分）
  const sIdx1 = suits.indexOf(guess.suit);
  const sIdx2 = suits.indexOf(actualSuit);
  if (sIdx1 >= 0 && sIdx2 >= 0) {
    const sd = ringDist(sIdx1, sIdx2, 4);
    if (sd === 0) total += 10;
    else if (sd === 1) total += 3;
  }
  // 点数（N=13：1~13首尾相接，猜中10分，猜错按环形距离越近越高：(7-d)*0.5）
  const nd = ringDist((guess.num || 1) - 1, actualNum - 1, 13);
  if (nd === 0) total += 10;
  else total += (7 - nd) * 0.5;
  return total;
}

async function resolveRpsTie(candidates, wantWinner = true) {
  if (!candidates || candidates.length <= 1) return candidates?.[0] || null;
  const rps = ["石头", "剪刀", "布"];
  const beats = { 石头: "剪刀", 剪刀: "布", 布: "石头" };
  let cur = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    const chal = candidates[i];
    let guard = 0;
    while (guard < 6) {
      guard++;
      const r1 = await cur.chooseControl(rps).set("prompt", `“猎物”已就位 · 猜拳：请选择出招`).set("ai", () => rps[Math.floor(Math.random() * 3)]).forResult();
      const r2 = await chal.chooseControl(rps).set("prompt", `“猎物”已就位 · 猜拳：请选择出招`).set("ai", () => rps[Math.floor(Math.random() * 3)]).forResult();
      const c1 = r1?.control || "石头";
      const c2 = r2?.control || "剪刀";
      if (c1 === c2) continue;
      const curWins = beats[c1] === c2;
      if (wantWinner) {
        if (!curWins) cur = chal;
      } else {
        if (curWins) cur = chal;
      }
      break;
    }
  }
  return cur;
}

function getWeaponRangeFromName(name) {
  const af = lib.card?.[name]?.distance?.attackFrom;
  if (typeof af === "number" && af < 0) return 1 - af;
  return 1;
}

function getAvailableEnchantWeapons() {
  const set = new Set();
  for (const p of game.filterPlayer((cur) => cur.isIn())) {
    for (const eq of p.getVCards("e")) {
      if (get.subtype(eq) === "equip1" && eq.name && lib.card[eq.name]) set.add(eq.name);
    }
  }
  if (ui.discardPile && ui.discardPile.childNodes) {
    for (const c of ui.discardPile.childNodes) {
      if (c && get.subtype(c) === "equip1" && c.name && lib.card[c.name]) set.add(c.name);
    }
  }
  return [...set];
}

function hasExhaustedSkill(player) {
  if ((player.storage._xymySeeleQuota ?? 2) <= 0) return true;
  for (const sk of player.getSkills(null, false, false)) {
    const info = lib.skill[sk];
    if (!info || info.charlotte || info.superCharlotte) continue;
    if (info.limited && player.awakenedSkills?.includes(sk)) return true;
    if (typeof info.usable === "number") {
      const used = player.getStat("skill")?.[sk] || player.getStat("triggerSkill")?.[sk] || 0;
      if (used >= info.usable) return true;
    }
    if (typeof info.round === "number" && player.storage[sk + "_roundcount"]) return true;
  }
  return false;
}

async function runGepardWall(player) {
  player.storage._xymyGepardWallUsed = (player.storage._xymyGepardWallUsed || 0) + 1;
  const others = game.filterPlayer((p) => p !== player && p.isIn());
  if (!others.length) return;
  const tRes = await player.chooseTarget(
    1,
    true,
    "永屹之壁：选择一名其他角色，你与其各获得1点护甲（若其原无护甲，你摸1张牌）",
    (c, p, t) => t !== p
  ).set("ai", (t) => get.attitude(player, t) + (t.hujia <= 0 ? 2 : 0)).forResult();
  const target = tRes?.targets?.[0];
  if (!target || !target.isIn()) return;
  const hadNoArmor = target.hujia <= 0;
  await player.changeHujia(1);
  if (target.isIn()) await target.changeHujia(1);
  if (hadNoArmor && player.isIn()) await player.draw(1);
}

async function runSeeleStab(player) {
  const basics = player.getCards("h", (c) => lib.xymyGetPrimaryType(c) === "basic");
  if (!basics.length) return false;
  const vcProbe = { name: "sha", nature: "stab", isCard: true };
  if (!game.hasPlayer((t) => t !== player && t.isIn() && lib.filter.targetInRange(vcProbe, player, t) && lib.filter.targetEnabled(vcProbe, player, t))) {
    return false;
  }
  const res = await player.chooseCardTarget({
    prompt: "掠影：将一张基本牌视为无次数限制的刺【杀】使用",
    position: "h",
    selectCard: 1,
    filterCard: (c) => lib.xymyGetPrimaryType(c) === "basic",
    selectTarget: 1,
    filterTarget: (c, p, t) => t !== p && lib.filter.targetInRange(vcProbe, p, t) && lib.filter.targetEnabled(vcProbe, p, t),
    ai1: (c) => 7 - get.value(c, player),
    ai2: (t) => get.effect(t, vcProbe, player, player),
  }).forResult();
  if (!res || !res.bool || !res.cards?.length || !res.targets?.length) return false;
  player.storage._xymySeeleQuota = Math.max(0, (player.storage._xymySeeleQuota ?? 2) - 1);
  player.markSkill("xymy_lueying");
  const baseCard = res.cards[0];
  const vc = {
    name: "sha",
    nature: "stab",
    suit: get.suit(baseCard, player),
    number: get.number(baseCard, player),
    storage: { xymySeeleStab: true },
  };
  await player.useCard(vc, [baseCard], res.targets, false);
  return true;
}

async function runSampoPrey(player) {
  const alive = game.filterPlayer((p) => p.isIn());
  if (alive.length < 2 || !ui.cardPile.firstChild) return;
  const tRes = await player.chooseTarget(
    [2, alive.length],
    "“猎物”已就位：选择至少两名角色猜测牌堆顶牌的（类别、花色、点数）"
  ).set("ai", (t) => (ui.selected.targets.length < 2 ? 2 : 0)).forResult();
  if (!tRes || !tRes.bool || !tRes.targets || tRes.targets.length < 2) return;

  const guessers = tRes.targets.sortBySeat(player);
  const typeMap = { 基本牌: "basic", 锦囊牌: "trick", 装备牌: "equip" };
  const suitMap = { "♠ 黑桃": "spade", "♥ 红桃": "heart", "♣ 梅花": "club", "♦ 方块": "diamond" };
  const guesses = new Map();

  for (const g of guessers) {
    const tPick = await g.chooseControl("基本牌", "锦囊牌", "装备牌")
      .set("prompt", "“猎物”已就位：猜测牌堆顶牌的类别")
      .set("ai", () => "基本牌").forResult();
    const sPick = await g.chooseControl("♠ 黑桃", "♥ 红桃", "♣ 梅花", "♦ 方块")
      .set("prompt", "“猎物”已就位：猜测牌堆顶牌的花色")
      .set("ai", () => "♠ 黑桃").forResult();
    const numBtns = [];
    for (let n = 1; n <= 13; n++) numBtns.push([n, String(n)]);
    const nPick = await g.chooseButton(["“猎物”已就位：猜测牌堆顶牌的点数（1~13）", [numBtns, "textbutton"]], true)
      .set("ai", () => Math.random()).forResult();
    guesses.set(g, {
      type: typeMap[tPick?.control] || "basic",
      suit: suitMap[sPick?.control] || "spade",
      num: Number(nPick?.links?.[0]) || 7,
    });
  }

  const topArr = get.cards(1);
  if (!topArr || !topArr.length) return;
  const topCard = topArr[0];
  await player.showCards([topCard], "“猎物”已就位 · 牌堆顶牌");

  const scored = guessers.map((g) => ({ player: g, score: scoreSampoGuess(guesses.get(g), topCard) }));
  const maxScore = Math.max(...scored.map((x) => x.score));
  const bestPool = scored.filter((x) => x.score === maxScore).map((x) => x.player);
  const best = await resolveRpsTie(bestPool, true);

  const remScored = scored.filter((x) => x.player !== best);
  const minScore = Math.min(...remScored.map((x) => x.score));
  const worstPool = remScored.filter((x) => x.score === minScore).map((x) => x.player);
  const worst = await resolveRpsTie(worstPool, false);

  game.log(best, "猜测最准，须对最不准的", worst, "使用", topCard);
  const canTimes = _status.currentPhase !== best || lib.filter.cardUsable(topCard, best);
  const canUseOnWorst =
    best.isIn() &&
    worst.isIn() &&
    get.type(topCard) !== "equip" &&
    canTimes &&
    lib.filter.cardEnabled(topCard, best, "forceEnable") &&
    lib.filter.targetInRange(topCard, best, worst) &&
    lib.filter.targetEnabled(topCard, best, worst);

  if (canUseOnWorst) {
    await best.useCard(topCard, [topCard], [worst], true);
  } else {
    await game.cardsDiscard([topCard]);
    game.log(topCard, "无法对", worst, "使用，置入弃牌堆");
  }
}

async function runBladeSlash(player) {
  const blackHand = player.getCards("h", (c) => get.color(c, player) === "black");
  if (!blackHand.length) return;
  const availWeapons = getAvailableEnchantWeapons();
  const cPick = await player.chooseCard(
    "h",
    1,
    false,
    (c) => get.color(c, player) === "black",
    "十王判死，业镜悬照：是否将一张黑色手牌视为附魔至多三种场上/弃牌堆武器效果的雷【杀】使用？"
  ).set("ai", (c) => 7 - get.value(c, player)).forResult();
  if (!cPick || !cPick.bool || !cPick.cards?.length) return;
  const baseCard = cPick.cards[0];

  let chosenWeapons = [];
  if (availWeapons.length > 0) {
    const vlist = availWeapons.map((wn) => ["装备", "", wn]);
    const wPick = await player.chooseButton(
      [`十王判死，业镜悬照：选择至多 3 种场上/弃牌堆武器附魔于此雷【杀】`, [vlist, "vcard"]],
      [0, Math.min(3, vlist.length)],
      false
    ).set("ai", () => 3).forResult();
    if (wPick && wPick.bool && wPick.links?.length) {
      chosenWeapons = wPick.links.map((lk) => lk[2]);
    }
  }

  const vc = {
    name: "sha",
    nature: "thunder",
    suit: get.suit(baseCard, player),
    number: get.number(baseCard, player),
    storage: { xymyBladeWeapons: chosenWeapons, xymyBladeBaseCard: baseCard },
  };
  const hasZhuge = chosenWeapons.includes("zhuge");
  const canTimes = _status.currentPhase !== player || hasZhuge || lib.filter.cardUsable(vc, player);
  if (!canTimes) {
    game.log(player, "本回合【杀】次数已满且未附魔【诸葛连弩】，无法使用");
    return;
  }
  const maxEnchantRange = chosenWeapons.reduce((m, wn) => Math.max(m, getWeaponRangeFromName(wn)), player.getAttackRange());
  const validTargets = game.filterPlayer((t) => {
    if (t === player || !t.isIn()) return false;
    if (!lib.filter.targetEnabled(vc, player, t)) return false;
    return get.distance(player, t) <= maxEnchantRange;
  });
  if (!validTargets.length) return;

  const tPick = await player.chooseTarget(
    1,
    `十王判死，业镜悬照：选择雷【杀】的目标（有效攻击范围 ${maxEnchantRange}）`,
    (c, p, t) => validTargets.includes(t)
  ).set("ai", (t) => get.effect(t, vc, player, player)).forResult();
  if (!tPick || !tPick.bool || !tPick.targets?.length) return;

  await player.useCard(vc, [baseCard], tPick.targets, !hasZhuge);
}

async function runBladeConvertHp(player) {
  const cands = game.filterPlayer((t) => t.isIn() && (t.getEquips(1).length > 0 || t.hujia > 0));
  if (!cands.length) return;
  const tPick = await player.chooseTarget(
    1,
    "命留魂销，复返此身：是否选择一名角色，将其武器牌或护甲转化为你的体力？",
    (c, p, t) => cands.includes(t)
  ).set("ai", (t) => (t === player ? 1 : -get.attitude(player, t) + 2)).forResult();
  if (!tPick || !tPick.bool || !tPick.targets?.length) return;
  const target = tPick.targets[0];
  const weapons = target.getEquips(1);
  const opts = [];
  if (weapons.length > 0) opts.push(`转化其武器牌（弃置，你+1体力）`);
  if (target.hujia > 0) opts.push(`转化其护甲（移去护甲，你+等量体力）`);
  if (!opts.length) return;
  let pick = opts[0];
  if (opts.length > 1) {
    const r = await player.chooseControl(opts).set("prompt", "命留魂销，复返此身：选择转化项").set("ai", () => opts[0]).forResult();
    if (r?.control) pick = r.control;
  }
  let gainHp = 0;
  if (pick.startsWith("转化其武器")) {
    let w = weapons[0];
    if (weapons.length > 1) {
      const b = await player.chooseButton(["选择要转化弃置的武器牌", weapons], true).forResult();
      if (b?.links?.[0]) w = b.links[0];
    }
    await target.discard(w);
    gainHp = 1;
  } else {
    const maxArm = target.hujia;
    let amt = maxArm;
    if (maxArm > 1) {
      const btns = [];
      for (let i = 1; i <= maxArm; i++) btns.push([i, `转化 ${i} 点护甲`]);
      const b = await player.chooseButton(["选择转化的护甲点数", [btns, "textbutton"]], true)
        .set("ai", () => 1).forResult();
      amt = Number(b?.links?.[0]) || maxArm;
    }
    await target.changeHujia(-amt);
    gainHp = amt;
  }
  if (gainHp > 0 && player.isIn()) {
    const newHp = Math.min(player.maxHp, player.hp + gainHp);
    const delta = newHp - player.hp;
    if (delta > 0) {
      await player.changeHp(delta, false);
      game.log(player, "通过【命留魂销，复返此身】转化获得了", delta, "点体力");
    }
  }
}

export const hsrBelobogSpaceHuntersSkills = {
  /* ========================================================================
   * 1. 佩拉（xymy_c111）：数据采集 + 完全剖析
   * ======================================================================== */
  xymy_shujucaiji: {
    trigger: { player: "phaseDrawBefore" },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("数据采集：是否跳过摸牌阶段，视为使用一张【调兵遣将】并在展示时获得其中一张黑色牌？")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      trigger.cancel();
      const targets = game.filterPlayer((p) => p.isIn() && (p === player || p.countCards("h") > 0)).sortBySeat(player);
      const vc = { name: "xymy_diaobing", isCard: true, storage: { xymyPelaDataCollect: true } };
      await player.useCard(vc, targets, false);
    },
  },
  xymy_wanquanpouxi: {
    trigger: { global: "phaseUseBegin" },
    filter(event, player) {
      return player.countCards("he") > 0 && game.hasPlayer((p) => p !== player && p.isIn() && p.countCards("he") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("完全剖析：是否弃置自己与一名其他角色各一张牌，令本回合失去过牌的其他角色装备和非锁定技失效？")
        .set("ai", () => player.countCards("he") >= 2).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await player.chooseToDiscard("he", 1, true, "完全剖析：请先弃置自己一张牌");
      if (!player.isIn()) return;
      const others = game.filterPlayer((p) => p !== player && p.isIn() && p.countCards("he") > 0);
      if (!others.length) return;
      const tRes = await player.chooseTarget(
        1,
        true,
        "完全剖析：选择一名其他角色并弃置其一张牌",
        (c, p, t) => others.includes(t)
      ).set("ai", (t) => -get.attitude(player, t)).forResult();
      const tgt = tRes?.targets?.[0];
      if (tgt && tgt.isIn() && tgt.countCards("he") > 0) {
        await player.discardPlayerCard(tgt, "he", true);
      }
      // 激活本回合动态封锁：对所有本回合已失牌及后续失牌的其他角色生效直至当前回合结束
      _status._xymyPelaPouxiOwner = player;
      for (const p of game.filterPlayer((cur) => cur !== player && cur.isIn())) {
        const lostAny = p.getHistory("lose", (e) => e.cards && e.cards.length > 0).length > 0;
        if (lostAny) {
          p.addTempSkill("xymy_pela_pouxi_debuff", { global: "phaseAfter" });
        }
      }
    },
  },
  _xymy_pela_pouxi_watch: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter", global: ["gainAfter", "loseAsyncAfter"] },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      const owner = _status._xymyPelaPouxiOwner;
      if (!owner || !owner.isIn() || player === owner || !player.isIn()) return false;
      if (player.hasSkill("xymy_pela_pouxi_debuff", null, true, false)) return false;
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.cards && evtl.cards.length > 0);
    },
    async content(event, trigger, player) {
      player.addTempSkill("xymy_pela_pouxi_debuff", { global: "phaseAfter" });
    },
  },
  _xymy_pela_pouxi_clear: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseAfter" },
    priority: -200,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(_status._xymyPelaPouxiOwner && player === game.players[0]);
    },
    async content() {
      delete _status._xymyPelaPouxiOwner;
    },
  },
  xymy_pela_pouxi_debuff: {
    charlotte: true,
    mark: true,
    marktext: "剖",
    intro: { content: "完全剖析：本回合内装备与非锁定技均失效（【精银甲】除外）。" },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      if (!skill || skill === "xymy_pela_pouxi_debuff" || skill.startsWith("xymy_jingyinjia")) return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte) return false;
      if (info.equipSkill) return true;
      return !info.locked;
    },
    mod: {
      attackRange(player, num) {
        for (const c of player.getVCards("e")) {
          const af = lib.card[c.name]?.distance?.attackFrom;
          if (typeof af === "number" && af < 0) num += af;
        }
        return Math.max(1, num);
      },
      globalFrom(from, to, dist) {
        for (const c of from.getVCards("e")) {
          const gf = lib.card[c.name]?.distance?.globalFrom;
          if (typeof gf === "number" && gf !== 0) dist -= gf;
        }
        return dist;
      },
      globalTo(from, to, dist) {
        for (const c of to.getVCards("e")) {
          const gt = lib.card[c.name]?.distance?.globalTo;
          if (typeof gt === "number" && gt !== 0) dist -= gt;
        }
        return dist;
      },
    },
  },

  /* ========================================================================
   * 2. 杰帕德（xymy_c112）：不屈的决意 + 永屹之壁
   * ======================================================================== */
  xymy_buqudejueyi: {
    locked: true,
    trigger: { player: "phaseBegin" },
    forced: true,
    filter(event, player) {
      return player.hujia > 0;
    },
    async content(event, trigger, player) {
      const removed = player.hujia;
      await player.changeHujia(-removed);
      const total = removed * 2;
      let step345 = 0; // 0:可1/2/3；1:可1/2/4；2:可1/2/5；3:仅1/2
      for (let i = 0; i < total; i++) {
        if (!player.isIn()) break;
        const hasFieldCard = game.hasPlayer((p) => p.isIn() && p.countCards("ej") > 0);
        const opts = ["1.摸一张牌，本回合手牌上限+1"];
        if (hasFieldCard) opts.push("2.移动/弃置场上一张牌");
        if (step345 === 0) opts.push("3.本回合使用牌无视护甲");
        else if (step345 === 1) opts.push("4.本回合使用牌无距离限制");
        else if (step345 === 2) opts.push("5.本回合使用牌无次数限制");

        const pick = await player.chooseControl(opts)
          .set("prompt", `不屈的决意（第 ${i + 1}/${total} 次，3→4→5 须按顺序解锁）：选择一项`)
          .set("ai", () => {
            if (step345 < 3 && i < 3) return opts[opts.length - 1];
            return opts[0];
          }).forResult();
        const ctrl = pick?.control || opts[0];
        if (ctrl.startsWith("1.")) {
          await player.draw(1);
          player.storage._xymyGepardHandMax = (player.storage._xymyGepardHandMax || 0) + 1;
          player.addTempSkill("xymy_gepard_handmax", { player: "phaseAfter" });
        } else if (ctrl.startsWith("2.") && hasFieldCard) {
          const act = await player.chooseControl("弃置场上一张牌", "移动场上一张牌")
            .set("prompt", "不屈的决意②：选择弃置或移动场上一张牌")
            .set("ai", () => "弃置场上一张牌").forResult();
          if (act?.control === "移动场上一张牌") {
            const srcPick = await player.chooseTarget(1, true, "选择要移出牌的角色", (c, p, t) => t.countCards("ej") > 0).forResult();
            const from = srcPick?.targets?.[0];
            if (from && from.countCards("ej") > 0) {
              const cardPick = await player.choosePlayerCard(from, "ej", true, "选择要移动的场上牌").forResult();
              const mv = cardPick?.cards?.[0];
              if (mv) {
                const isJudge = get.position(mv) === "j";
                const validDests = game.filterPlayer((t) => {
                  if (t === from || !t.isIn()) return false;
                  if (isJudge) return t.canAddJudge(mv);
                  return t.canEquip(mv, true);
                });
                if (validDests.length) {
                  const dstPick = await player.chooseTarget(1, true, "选择移入的目标角色", (c, p, t) => validDests.includes(t)).forResult();
                  const to = dstPick?.targets?.[0];
                  if (to) {
                    if (isJudge) await to.addJudge(mv);
                    else await to.equip(mv);
                  }
                }
              }
            }
          } else {
            const srcPick = await player.chooseTarget(1, true, "选择要弃置场上牌的角色", (c, p, t) => t.countCards("ej") > 0)
              .set("ai", (t) => -get.attitude(player, t)).forResult();
            const from = srcPick?.targets?.[0];
            if (from && from.countCards("ej") > 0) {
              await player.discardPlayerCard(from, "ej", true);
            }
          }
        } else if (ctrl.startsWith("3.")) {
          step345 = 1;
          player.addTempSkill("xymy_gepard_nohujia", { player: "phaseAfter" });
        } else if (ctrl.startsWith("4.")) {
          step345 = 2;
          player.addTempSkill("xymy_gepard_nodist", { player: "phaseAfter" });
        } else if (ctrl.startsWith("5.")) {
          step345 = 3;
          player.addTempSkill("xymy_gepard_notimes", { player: "phaseAfter" });
        }
      }
    },
  },
  xymy_gepard_handmax: {
    charlotte: true,
    onremove(player) { delete player.storage._xymyGepardHandMax; },
    mod: {
      maxHandcard(player, num) {
        return num + (player.storage._xymyGepardHandMax || 0);
      },
    },
  },
  xymy_gepard_nohujia: {
    charlotte: true,
    mark: true,
    marktext: "破",
    intro: { content: "不屈的决意③：本回合使用牌造成的伤害无视护甲。" },
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) { return Boolean(event.card); },
    async content(event, trigger) { trigger.nohujia = true; },
  },
  xymy_gepard_nodist: {
    charlotte: true,
    mark: true,
    marktext: "远",
    intro: { content: "不屈的决意④：本回合使用牌无距离限制。" },
    mod: { targetInRange() { return true; } },
  },
  xymy_gepard_notimes: {
    charlotte: true,
    mark: true,
    marktext: "连",
    intro: { content: "不屈的决意⑤：本回合使用牌无次数限制。" },
    mod: { cardUsable() { return Infinity; } },
  },

  xymy_yongyizhibi: {
    trigger: { source: "damageSource" },
    filter(event, player) {
      return (player.storage._xymyGepardWallUsed || 0) < 2 && game.hasPlayer((p) => p !== player && p.isIn());
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("永屹之壁：你造成了伤害，是否令自己与一名其他角色各获得1点护甲？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runGepardWall(player);
    },
    group: ["xymy_yongyizhibi_hp_snap", "xymy_yongyizhibi_damaged", "xymy_yongyizhibi_reset"],
  },
  xymy_yongyizhibi_hp_snap: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "damageBefore" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      trigger._xymyGepardHpBefore = player.hp;
    },
  },
  xymy_yongyizhibi_damaged: {
    trigger: { player: "damageEnd" },
    filter(event, player) {
      if ((player.storage._xymyGepardWallUsed || 0) >= 2) return false;
      if (!game.hasPlayer((p) => p !== player && p.isIn())) return false;
      return typeof event._xymyGepardHpBefore === "number" && player.hp < event._xymyGepardHpBefore;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("永屹之壁：你体力值因伤害减少，是否令自己与一名其他角色各获得1点护甲？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runGepardWall(player);
    },
  },
  xymy_yongyizhibi_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyGepardWallUsed = 0;
    },
  },

  /* ========================================================================
   * 3. 娜塔莎（xymy_c113）：爱，救护与抉择 + 仁慈的背面
   * ======================================================================== */
  xymy_aijiuhu: {
    trigger: { global: "phaseBegin" },
    filter(event) {
      return Boolean(event.player && event.player.isIn() && event.player.countCards("h") > 0);
    },
    async cost(event, trigger, player) {
      const actor = trigger.player;
      const res = await actor.chooseCard(
        "h",
        [1, actor.countCards("h")],
        false,
        `爱，救护与抉择：是否展示${actor === player ? "" : `并交给${get.translation(player)}`}任意张手牌？（本回合前3张：同色无次数限制，不同花色结算后摸牌）`
      ).set("ai", (c) => {
        if (actor === player && ui.selected.cards.length < 1) return 7 - get.value(c, actor);
        if (get.attitude(actor, player) > 0 && ui.selected.cards.length < 1) return 6 - get.value(c, actor);
        return 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      const actor = trigger.player;
      const cards = event.cards || [];
      if (!cards.length) return;
      await actor.showCards(cards, `${get.translation(actor)} 发动【爱，救护与抉择】展示了手牌`);
      const colors = new Set();
      const suits = new Set();
      for (const c of cards) {
        const col = get.color(c, actor);
        const s = get.suit(c, actor);
        if (col && col !== "none") colors.add(col);
        if (s && s !== "none") suits.add(s);
      }
      if (actor !== player && actor.isIn() && player.isIn()) {
        await actor.give(cards, player);
      }
      if (actor.isIn()) {
        actor.storage._xymyNatashaBless = { natasha: player, colors, suits, usedCount: 0 };
        actor.addTempSkill("xymy_natasha_blessing", { global: "phaseAfter" });
      }
    },
  },
  xymy_natasha_blessing: {
    charlotte: true,
    mark: true,
    marktext: "护",
    intro: {
      content(st, p) {
        const b = p.storage._xymyNatashaBless;
        if (!b) return "无";
        return `本回合前3张使用牌（已用 ${b.usedCount}/3）：同色无次数限制；不同花色结算后摸牌`;
      },
    },
    onremove(player) { delete player.storage._xymyNatashaBless; },
    mod: {
      cardUsable(card, player) {
        const b = player.storage._xymyNatashaBless;
        if (!b || b.usedCount >= 3 || !card) return;
        const col = get.color(card, player);
        if (col && b.colors.has(col)) return Infinity;
      },
    },
    trigger: { player: "useCard" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(player.storage._xymyNatashaBless);
    },
    async content(event, trigger, player) {
      const b = player.storage._xymyNatashaBless;
      b.usedCount += 1;
      player.markSkill("xymy_natasha_blessing");
      if (b.usedCount <= 3) {
        const col = get.color(trigger.card, player);
        const s = get.suit(trigger.card, player);
        if (col && b.colors.has(col)) {
          trigger.addCount = false;
        }
        if (s && s !== "none" && !b.suits.has(s)) {
          trigger._xymyNatashaDrawOwner = b.natasha;
        }
      }
    },
    group: ["xymy_natasha_blessing_after"],
  },
  xymy_natasha_blessing_after: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event._xymyNatashaDrawOwner && event._xymyNatashaDrawOwner.isIn());
    },
    async content(event, trigger, player) {
      const natasha = trigger._xymyNatashaDrawOwner;
      if (player === natasha) {
        await player.draw(1);
      } else {
        await natasha.draw(1);
        if (player.isIn()) await player.draw(1);
      }
    },
  },

  xymy_rencibeimian: {
    usable: 1,
    trigger: { player: "damageEnd" },
    filter() {
      return Boolean(ui.cardPile && ui.cardPile.firstChild);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("仁慈的背面：是否观看牌堆顶牌，并可将一张手牌当作那张牌无距离次数限制使用？")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const top = ui.cardPile.firstChild;
      if (!top) return;
      await player.viewCards("仁慈的背面 · 牌堆顶牌", [top]);
      const vc = top.nature ? { name: top.name, nature: top.nature, isCard: true } : { name: top.name, isCard: true };
      const canUseTop = player.countCards("h") > 0 && lib.xymyCanUseForce(player, vc, true);
      let used = false;
      let dealtDmg = false;
      if (canUseTop) {
        const cPick = await player.chooseCard(
          "h",
          1,
          false,
          `仁慈的背面：是否将一张手牌当作【${get.translation(top)}】无距离次数限制使用？（取消则既未造伤也未使用：摸2弃1并回1血）`
        ).set("ai", (c) => (player.isDamaged() && player.hp <= 2 ? 0 : 7 - get.value(c, player))).forResult();
        if (cPick && cPick.bool && cPick.cards?.length) {
          const base = cPick.cards[0];
          const realVc = top.nature
            ? { name: top.name, nature: top.nature, suit: get.suit(base, player), number: get.number(base, player), storage: { xymyNatashaBack: true } }
            : { name: top.name, suit: get.suit(base, player), number: get.number(base, player), storage: { xymyNatashaBack: true } };
          const info = lib.card[top.name];
          const sel = info ? (typeof info.selectTarget === "function" ? info.selectTarget() : info.selectTarget) : 1;
          let useEvt = null;
          if (sel === -1) {
            const tgts = game.filterPlayer((t) => t.isIn() && lib.filter.targetEnabled(realVc, player, t)).sortBySeat(player);
            if (tgts.length) {
              useEvt = player.useCard(realVc, [base], tgts, false);
              await useEvt;
              used = true;
            }
          } else {
            const uRes = await player.chooseUseTarget({
              card: realVc,
              cards: [base],
              forced: false,
              addCount: false,
              filterTarget(card, p, t) { return lib.filter.targetEnabled(card, p, t); },
            }).forResult();
            if (uRes && uRes.bool) {
              used = true;
              const lastUse = player.getHistory("useCard", (e) => e.card?.storage?.xymyNatashaBack).slice(-1)[0];
              useEvt = lastUse;
            }
          }
          if (useEvt && useEvt._xymyDealtDamage) dealtDmg = true;
        }
      }
      // 重要（Q3）：未使用牌也属于未造成伤害，故同时执行摸2弃1与回复1点体力！
      if (!dealtDmg && player.isIn()) {
        await player.draw(2);
        if (player.isIn() && player.countCards("he") > 0) {
          await player.chooseToDiscard("he", 1, true, "仁慈的背面：未造成伤害，摸两张牌后须弃置一张牌");
        }
      }
      if (!used && player.isIn() && player.isDamaged()) {
        await player.recover(1);
      }
    },
  },

  /* ========================================================================
   * 4. 卢卡（xymy_c114）：百折不回 + 敌弱，我强
   * ======================================================================== */
  xymy_baizhebuhui: {
    locked: true,
    mark: true,
    marktext: "折",
    intro: {
      content(st, p) {
        const idx = p.storage.xymy_luka_state || 0;
        const labels = ["①伤害-1，恢复量+1", "②伤害-1，获得牌数+1", "③伤害+1，不能使用同色牌响应"];
        return `当前转换态：${labels[idx]}${p.storage._xymyLukaDouble ? "（下次发动数字翻倍）" : ""}；周始进度 ${p.storage._xymyLukaProg || 0}/3`;
      },
    },
    init(player) {
      if (player.storage.xymy_luka_state === undefined) player.storage.xymy_luka_state = 0;
      if (player.storage._xymyLukaProg === undefined) player.storage._xymyLukaProg = 0;
      player.markSkill("xymy_baizhebuhui");
    },
    trigger: { player: "useCard2" },
    priority: 120,
    forced: true,
    filter(event) {
      if (event.card?.storage?.xymyLukaZhoushi) return false;
      return Boolean(event.card && lib.xymyIsInstantCard(event.card) && Array.isArray(event.targets) && event.targets.length === 1);
    },
    async content(event, trigger, player) {
      const st = player.storage.xymy_luka_state || 0;
      const mult = player.storage._xymyLukaDouble ? 2 : 1;
      player.storage._xymyLukaDouble = false;

      trigger._xymyLukaMode = st;
      trigger._xymyLukaMult = mult;
      trigger._xymyLukaColor = get.color(trigger.card, player);

      const prog = player.storage._xymyLukaProg || 0;
      if (st === 0) player.storage._xymyLukaProg = 1;
      else if (st === 1 && prog === 1) player.storage._xymyLukaProg = 2;
      else if (st === 2 && prog === 2) {
        player.storage._xymyLukaProg = 0;
        trigger._xymyLukaZhoushiReady = true;
      } else {
        player.storage._xymyLukaProg = 0;
      }

      player.storage.xymy_luka_state = (st + 1) % 3;
      player.markSkill("xymy_baizhebuhui");
      if (st === 2 && trigger._xymyLukaColor && trigger._xymyLukaColor !== "none") {
        const tgt = trigger.targets[0];
        if (tgt && tgt.isIn()) {
          tgt.storage._xymyLukaNoColorResp = { useEvt: trigger, color: trigger._xymyLukaColor };
          tgt.addTempSkill("xymy_luka_nocolor_resp", { global: "useCardAfter" });
        }
      }
      game.log(player, `触发【百折不回】第 ${st + 1} 项${mult > 1 ? "（效果翻倍！）" : ""}`);
    },
    group: ["xymy_luka_dmg_mod", "xymy_luka_rec_mod", "xymy_luka_draw_mod", "xymy_luka_gain_mod", "xymy_luka_zhoushi"],
  },
  xymy_luka_nocolor_resp: {
    charlotte: true,
    onremove(player) { delete player.storage._xymyLukaNoColorResp; },
    mod: {
      cardEnabled(card, player) {
        const st = player.storage._xymyLukaNoColorResp;
        if (!st || !card) return;
        const ev = _status.event;
        if (ev && ev.getParent("useCard", true) === st.useEvt && get.color(card, player) === st.color) return false;
      },
      cardRespondable(card, player) {
        const st = player.storage._xymyLukaNoColorResp;
        if (!st || !card) return;
        const ev = _status.event;
        if (ev && ev.getParent("useCard", true) === st.useEvt && get.color(card, player) === st.color) return false;
      },
    },
  },
  xymy_luka_dmg_mod: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageBegin1" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && typeof u._xymyLukaMode === "number");
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      const mult = u._xymyLukaMult || 1;
      if (u._xymyLukaMode === 2) {
        trigger.num += 1 * mult;
      } else {
        trigger.num -= 1 * mult;
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },
  xymy_luka_rec_mod: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "recoverBegin" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event, player) {
      if (event.getParent()?.skill) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyLukaMode === 0 && !event._xymyLukaRecDone);
    },
    async content(event, trigger) {
      trigger._xymyLukaRecDone = true;
      const u = trigger.getParent("useCard", true);
      trigger.num += 1 * (u._xymyLukaMult || 1);
    },
  },
  xymy_luka_draw_mod: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "drawBegin" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event, player) {
      if (event.getParent()?.skill) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyLukaMode === 1 && !event._xymyLukaDrawDone);
    },
    async content(event, trigger) {
      trigger._xymyLukaDrawDone = true;
      const u = trigger.getParent("useCard", true);
      trigger.num += 1 * (u._xymyLukaMult || 1);
    },
  },
  xymy_luka_gain_mod: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "gainPlayerCardBegin" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyLukaMode === 1 && !event._xymyLukaGainDone);
    },
    async content(event, trigger) {
      trigger._xymyLukaGainDone = true;
      const u = trigger.getParent("useCard", true);
      const add = 1 * (u._xymyLukaMult || 1);
      const base = typeof trigger.selectButton === "number" ? trigger.selectButton : (Array.isArray(trigger.selectButton) ? trigger.selectButton[0] : 1);
      trigger.selectButton = [base + add, base + add];
    },
  },
  xymy_luka_zhoushi: {
    trigger: { player: "useCardAfter" },
    filter(event) {
      return Boolean(event._xymyLukaZhoushiReady);
    },
    async cost(event, trigger, player) {
      const pick = await player.chooseControl(
        "适用①视为使用【南蛮入侵】",
        "适用②视为使用【南蛮入侵】",
        "适用③视为使用【南蛮入侵】",
        "cancel2"
      ).set("prompt", "百折不回 · 周始：是否直接适用其中一项视为使用一张【南蛮入侵】？")
        .set("ai", () => "适用③视为使用【南蛮入侵】").forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      const mode = event.cost_data?.includes("①") ? 0 : (event.cost_data?.includes("②") ? 1 : 2);
      const vc = { name: "nanman", isCard: true, storage: { xymyLukaZhoushi: true } };
      const targets = game.filterPlayer((p) => p !== player && p.isIn() && lib.filter.targetEnabled(vc, player, p)).sortBySeat(player);
      if (!targets.length) return;
      const next = player.useCard(vc, targets, false);
      next._xymyLukaMode = mode;
      next._xymyLukaMult = 1;
      await next;
    },
  },

  xymy_diruowoqiang: {
    enable: "phaseUse",
    usable: 1,
    position: "he",
    selectCard: [1, 3],
    filterCard(card, player) {
      const s = get.suit(card, player);
      return !(ui.selected.cards || []).some((c) => get.suit(c, player) === s);
    },
    check(card) {
      if ((ui.selected.cards || []).length >= 2) return 0;
      return 6.5 - get.value(card);
    },
    async content(event, trigger, player) {
      const cards = event.cards || [];
      if (!cards.length) return;
      await player.recast(cards);
      const k = Math.min(3, cards.length);
      const remaining = ["①转换一次『百折不回』", "②下次发动『百折不回』时效果翻倍", "③视为使用一张【决斗】"];
      for (let i = 0; i < k && remaining.length > 0; i++) {
        if (!player.isIn()) break;
        let pick = remaining[0];
        if (remaining.length > 1) {
          const r = await player.chooseControl(remaining)
            .set("prompt", `敌弱，我强（第 ${i + 1}/${k} 项）：选择一项执行`)
            .set("ai", () => remaining[0]).forResult();
          if (r?.control) pick = r.control;
        }
        remaining.remove(pick);
        if (pick.startsWith("①")) {
          player.storage.xymy_luka_state = ((player.storage.xymy_luka_state || 0) + 1) % 3;
          player.markSkill("xymy_baizhebuhui");
          game.log(player, "转换了一次【百折不回】");
        } else if (pick.startsWith("②")) {
          player.storage._xymyLukaDouble = true;
          player.markSkill("xymy_baizhebuhui");
          game.log(player, "下次发动【百折不回】时数字翻倍");
        } else if (pick.startsWith("③")) {
          const vc = { name: "juedou", isCard: true };
          if (lib.xymyCanUseForce(player, vc, false)) {
            await player.chooseUseTarget({ card: vc, forced: false, addCount: false });
          }
        }
      }
    },
    ai: { order: 8, result: { player: 1 } },
  },

  /* ========================================================================
   * 5. 希儿（xymy_c115）：掠影 + 离析
   * ======================================================================== */
  xymy_lueying: {
    enable: "phaseUse",
    mark: true,
    marktext: "影",
    intro: {
      content(st, p) {
        return `本轮【掠影】剩余可用次数：${p.storage._xymySeeleQuota ?? 2}`;
      },
    },
    init(player) {
      if (player.storage._xymySeeleQuota === undefined) player.storage._xymySeeleQuota = 2;
      player.markSkill("xymy_lueying");
    },
    filter(event, player) {
      if ((player.storage._xymySeeleQuota ?? 2) <= 0) return false;
      if (!player.getCards("h").some((c) => lib.xymyGetPrimaryType(c) === "basic")) return false;
      const vc = { name: "sha", nature: "stab", isCard: true };
      return game.hasPlayer((t) => t !== player && t.isIn() && lib.filter.targetInRange(vc, player, t) && lib.filter.targetEnabled(vc, player, t));
    },
    async content(event, trigger, player) {
      await runSeeleStab(player);
    },
    ai: { order: 6.5, result: { player: 1 } },
    group: ["xymy_lueying_round_reset", "xymy_lueying_phase_end", "xymy_lueying_track_disc", "xymy_lueying_after"],
  },
  xymy_lueying_round_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "roundStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymySeeleQuota = 2;
      player.markSkill("xymy_lueying");
    },
  },
  xymy_lueying_phase_end: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      if ((player.storage._xymySeeleQuota ?? 2) <= 0) return false;
      if (!player.getCards("h").some((c) => lib.xymyGetPrimaryType(c) === "basic")) return false;
      const vc = { name: "sha", nature: "stab", isCard: true };
      return game.hasPlayer((t) => t !== player && t.isIn() && lib.filter.targetInRange(vc, player, t) && lib.filter.targetEnabled(vc, player, t));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`掠影（本轮余 ${player.storage._xymySeeleQuota ?? 2} 次）：是否将一张基本牌视为无次数限制的刺【杀】使用？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await runSeeleStab(player);
    },
  },
  xymy_lueying_track_disc: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "loseAfter" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      const u = event.getParent("useCard", true);
      if (!u || u.player !== player || !u.card?.storage?.xymySeeleStab) return false;
      return event.type === "discard" && Array.isArray(event.cards) && event.cards.length > 0;
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      u._xymySeeleDiscarded = u._xymySeeleDiscarded || [];
      for (const c of trigger.cards) u._xymySeeleDiscarded.add(c);
    },
  },
  xymy_lueying_after: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymySeeleStab);
    },
    async content(event, trigger, player) {
      const disc = (trigger._xymySeeleDiscarded || []).filter((c) => get.itemtype(c) === "card" && (get.position(c) === "d" || get.position(c) === "o"));
      if (disc.length && player.isIn()) {
        await player.gain(disc, "gain2");
      }
      if (trigger._xymyDealtDamage && player.isIn()) {
        player.storage._xymySeeleQuota = (player.storage._xymySeeleQuota ?? 0) + 1;
        player.markSkill("xymy_lueying");
        game.log(player, "【掠影】造成伤害，本轮可用次数+1（当前余", player.storage._xymySeeleQuota, "次）");
      }
    },
  },

  xymy_lixi: {
    usable: 1,
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      if (!_status.currentPhase || !event.card || !lib.xymyIsDamageClassCard(event.card)) return false;
      const inUse = Boolean(event.getParent("phaseUse", true));
      if (!inUse) return false;
      const cnt = _status._xymySeelePhaseUseDmgCnt || 0;
      return cnt >= 2 && hasExhaustedSkill(player);
    },
    async cost(event, trigger, player) {
      const cur = _status.currentPhase;
      const ok = await player.chooseBool(`离析：是否与${get.translation(cur)}各摸一张牌并令其二选一？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const cur = _status.currentPhase;
      if (cur === player) {
        await player.draw(2);
      } else {
        await player.draw(1);
        if (cur && cur.isIn()) await cur.draw(1);
      }
      if (!cur || !cur.isIn()) return;
      const o1 = "①弃置两张牌";
      const o2 = "②回合结束时，希儿『掠影』本轮可用次数+1";
      const opts = cur.countCards("he") >= 2 ? [o1, o2] : [o2];
      let pick = opts[0];
      if (opts.length > 1) {
        const r = await cur.chooseControl(opts)
          .set("prompt", "离析：选择一项")
          .set("ai", () => (get.attitude(cur, player) > 0 ? o2 : (cur.countCards("he") >= 4 ? o1 : o2))).forResult();
        if (r?.control) pick = r.control;
      }
      if (pick === o1) {
        await cur.chooseToDiscard("he", 2, true);
      } else {
        player.storage._xymySeeleLixiPending = (player.storage._xymySeeleLixiPending || 0) + 1;
        player.addTempSkill("xymy_lixi_bonus", { global: "phaseAfter" });
      }
    },
    group: ["xymy_lixi_track", "xymy_lixi_reset"],
  },
  xymy_lixi_track: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "useCardAfter" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      return player === game.players[0] && Boolean(event.card && lib.xymyIsDamageClassCard(event.card) && event.getParent("phaseUse", true));
    },
    async content() {
      _status._xymySeelePhaseUseDmgCnt = (_status._xymySeelePhaseUseDmgCnt || 0) + 1;
    },
  },
  xymy_lixi_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseUseBegin", "phaseUseAfter"] },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) { return player === game.players[0]; },
    async content() { _status._xymySeelePhaseUseDmgCnt = 0; },
  },
  xymy_lixi_bonus: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseEnd" },
    forced: true,
    silent: true,
    filter(event, player) { return (player.storage._xymySeeleLixiPending || 0) > 0; },
    async content(event, trigger, player) {
      const n = player.storage._xymySeeleLixiPending || 0;
      player.storage._xymySeeleLixiPending = 0;
      player.storage._xymySeeleQuota = (player.storage._xymySeeleQuota ?? 0) + n;
      player.markSkill("xymy_lueying");
      game.log(player, "【离析】生效，【掠影】本轮可用次数+", n);
    },
  },

  /* ========================================================================
   * 6. 桑博（xymy_c116）：此为圈套 + “猎物”已就位
   * ======================================================================== */
  xymy_ciweiquantao: {
    enable: "phaseUse",
    usable: 1,
    filter() {
      return game.hasPlayer((p) => p.isIn());
    },
    async content(event, trigger, player) {
      await player.draw(5);
      const others = game.filterPlayer((p) => p !== player && p.isIn());
      if (!others.length || !player.countCards("h")) return;
      const numToGive = Math.min(5, player.countCards("h"));
      const pick = await player.chooseCard("h", numToGive, true, `此为圈套：选择 ${numToGive} 张手牌分发给其他角色`)
        .set("ai", (c) => 7 - get.value(c, player)).forResult();
      if (!pick || !pick.cards?.length) return;
      const given = await lib.xymyDistributeCards(player, pick.cards);
      const countByTarget = new Map();
      for (const { target } of given) {
        countByTarget.set(target, (countByTarget.get(target) || 0) + 1);
      }
      const hiddenPool = [];
      for (const t of game.filterPlayer((p) => countByTarget.has(p)).sortBySeat(player)) {
        const cnt = Math.min(countByTarget.get(t), t.countCards("he"));
        if (cnt <= 0) continue;
        const back = await t.chooseCard("he", cnt, true, `此为圈套：请扣置交出 ${cnt} 张牌（桑博不可见，洗混置牌堆顶）`)
          .set("ai", (c) => 7 - get.value(c, t)).forResult();
        if (back?.cards?.length) {
          await t.lose(back.cards, ui.special);
          hiddenPool.push(...back.cards);
        }
      }
      if (hiddenPool.length) {
        // 任意洗混（Fisher-Yates）后置牌堆顶（桑博不可见）
        for (let i = hiddenPool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [hiddenPool[i], hiddenPool[j]] = [hiddenPool[j], hiddenPool[i]];
        }
        for (let i = hiddenPool.length - 1; i >= 0; i--) {
          ui.cardPile.insertBefore(hiddenPool[i], ui.cardPile.firstChild);
        }
        game.log(player, "将收集到的", hiddenPool.length, "张暗扣牌洗混后置于牌堆顶");
      }
    },
    ai: { order: 7.5, result: { player: 1 } },
  },
  xymy_liewujiuwei: {
    trigger: { global: "phaseDrawBegin" },
    filter() { return game.countPlayer() >= 2 && Boolean(ui.cardPile.firstChild); },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("“猎物”已就位（摸牌阶段开始）：是否令至少两名角色猜测牌堆顶牌？")
        .set("ai", () => Math.random() < 0.4).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) { await runSampoPrey(player); },
    group: ["xymy_liewujiuwei_use", "xymy_liewujiuwei_discard"],
  },
  xymy_liewujiuwei_use: {
    trigger: { global: "phaseUseBegin" },
    filter() { return game.countPlayer() >= 2 && Boolean(ui.cardPile.firstChild); },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("“猎物”已就位（出牌阶段开始）：是否令至少两名角色猜测牌堆顶牌？")
        .set("ai", () => Math.random() < 0.4).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) { await runSampoPrey(player); },
  },
  xymy_liewujiuwei_discard: {
    trigger: { global: "phaseDiscardBegin" },
    filter() { return game.countPlayer() >= 2 && Boolean(ui.cardPile.firstChild); },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("“猎物”已就位（弃牌阶段开始）：是否令至少两名角色猜测牌堆顶牌？")
        .set("ai", () => Math.random() < 0.3).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) { await runSampoPrey(player); },
  },

  /* ========================================================================
   * 7. 阮·梅（xymy_c117）：手弄慵鬓玲珑钗 + 彩缎烟衫绿婆娑
   * ======================================================================== */
  xymy_shounong: {
    trigger: { player: "useCard2" },
    priority: 60,
    filter(event, player) {
      const col = get.color(event.card, player);
      if (col !== "none" && col !== "red") return false;
      return game.hasPlayer((t) => t.isIn() && t.isDamaged() && !(event.targets || []).includes(t) && lib.filter.targetEnabled(event.card, player, t));
    },
    async cost(event, trigger, player) {
      const cands = game.filterPlayer((t) => t.isIn() && t.isDamaged() && !(trigger.targets || []).includes(t) && lib.filter.targetEnabled(trigger.card, player, t));
      const res = await player.chooseTarget(
        [1, cands.length],
        `手弄慵鬓玲珑钗：可额外指定任意名已受伤角色为【${get.translation(trigger.card)}】的目标（无视距离）`,
        (c, p, t) => cands.includes(t)
      ).set("ai", (t) => get.effect(t, trigger.card, player, player)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.targets && res.targets.length), targets: res?.targets };
    },
    async content(event, trigger, player) {
      const extra = event.targets || [];
      if (!extra.length) return;
      const col = get.color(trigger.card, player);
      const perDraw = col === "none" ? 2 : 1;
      player.storage._xymyRuanMeiTurnTgts = player.storage._xymyRuanMeiTurnTgts || [];
      let repeats = 0;
      for (const t of extra) {
        trigger.targets.add(t);
        if (player.storage._xymyRuanMeiTurnTgts.includes(t)) repeats += 1;
        else player.storage._xymyRuanMeiTurnTgts.push(t);
      }
      trigger.targets.sortBySeat(player);
      if (repeats > 0 && player.isIn()) {
        await player.draw(repeats * perDraw);
      }
    },
    group: ["xymy_shounong_reset"],
  },
  xymy_shounong_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyRuanMeiTurnTgts = [];
    },
  },

  xymy_caiduan: {
    mod: {
      targetInRange(card, player) {
        if (card && get.color(card, player) === "black") return true;
      },
      cardUsable(card, player) {
        if (card && get.color(card, player) === "black") return Infinity;
      },
    },
    trigger: { player: "useCard2" },
    priority: 120,
    filter(event, player) {
      return Boolean(event.card && get.color(event.card, player) === "black");
    },
    async cost(event, trigger, player) {
      const isSha = trigger.card.name === "sha";
      const outOfRange = isSha && (trigger.targets || []).some((t) => get.distance(player, t) > player.getAttackRange());
      const shaUsed = isSha && _status.currentPhase === player
        ? player.getHistory("useCard", (e) => e !== trigger && e.card?.name === "sha" && e.addCount !== false).length
        : 0;
      const overTimes = isSha && _status.currentPhase === player && shaUsed >= 1;

      const opts = [];
      if (!outOfRange && !overTimes) {
        opts.push("①不可响应", "③无视距离且变为无色牌");
        if (player.countCards("he") > 0) opts.push("背水A（弃1牌）：①+③");
        opts.push("②无视次数", "④无视防具且变为红色牌", "背水B（失1体力）：②+④");
      } else if (outOfRange && !overTimes) {
        opts.push("③无视距离且变为无色牌");
        if (player.countCards("he") > 0) opts.push("背水A（弃1牌）：①+③");
      } else if (overTimes && !outOfRange) {
        opts.push("②无视次数", "背水B（失1体力）：②+④");
      }
      if (player.maxHp >= 1) opts.push("总背水（失2体力上限）：①②③④并变为任一星神赐福");
      if (!outOfRange && !overTimes) opts.push("cancel2");

      const pick = await player.chooseControl(opts)
        .set("prompt", "彩缎烟衫绿婆娑：使用黑色牌，选择一项或背水")
        .set("ai", () => {
          if (opts.includes("③无视距离且变为无色牌") && game.hasPlayer((t) => t.isDamaged())) return "③无视距离且变为无色牌";
          if (opts.includes("①不可响应")) return "①不可响应";
          return opts[0];
        }).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      const ctrl = event.cost_data || "";
      const has1 = ctrl.startsWith("①") || ctrl.startsWith("背水A") || ctrl.startsWith("总背水");
      const has2 = ctrl.startsWith("②") || ctrl.startsWith("背水B") || ctrl.startsWith("总背水");
      const has3 = ctrl.startsWith("③") || ctrl.startsWith("背水A") || ctrl.startsWith("总背水");
      const has4 = ctrl.startsWith("④") || ctrl.startsWith("背水B") || ctrl.startsWith("总背水");
      const isTotal = ctrl.startsWith("总背水");

      if (ctrl.startsWith("背水A") && player.countCards("he") > 0) {
        await player.chooseToDiscard("he", 1, true, "彩缎烟衫绿婆娑 · 背水A：弃置一张牌");
      } else if (ctrl.startsWith("背水B")) {
        await player.loseHp(1);
      } else if (isTotal) {
        await player.loseMaxHp(2);
      }
      if (!player.isIn()) return;

      if (has1) {
        trigger.directHit.addArray(game.filterPlayer());
        trigger.nowuxie = true;
      }
      if (has2) {
        trigger.addCount = false;
      }
      if (has3 && !has4) {
        trigger.card.color = "none";
      } else if (has4 && !has3) {
        trigger.card.color = "red";
      } else if (has3 && has4) {
        trigger.card.color = "none";
      }
      if (has4) {
        for (const t of trigger.targets || []) {
          if (t.isIn() && !t.hasSkill("xymy_jingyinjia_skill")) {
            t.addTempSkill("qinggang2");
            t.storage.qinggang2 = t.storage.qinggang2 || [];
            t.storage.qinggang2.add(trigger.card);
          }
        }
      }
      if (isTotal) {
        const list = (lib.xymyAllBlessingNames || []).filter((nm) => lib.card[nm]).map((nm) => ["赐福", "", nm]);
        if (list.length) {
          const bPick = await player.chooseButton(["彩缎烟衫绿婆娑 · 总背水：选择变为哪一张星神赐福", [list, "vcard"]], true)
            .set("ai", () => 1).forResult();
          const chosen = bPick?.links?.[0]?.[2] || list[0][2];
          trigger.card.name = chosen;
          const info = lib.card[chosen];
          // 依据新星神赐福重选合法目标（如原本目标不满足星神赐福目标条件）
          if (info && !info.notarget) {
            const validTargets = game.filterPlayer((t) => t.isIn() && lib.filter.targetEnabled(trigger.card, player, t));
            if (info.selectTarget === -1) {
              trigger.targets = validTargets.sortBySeat(player);
            } else if (!trigger.targets.every((t) => validTargets.includes(t)) && validTargets.length) {
              const tPick = await player.chooseTarget(1, true, `选择【${get.translation(chosen)}】的目标`, (c, p, t) => validTargets.includes(t)).forResult();
              if (tPick?.targets?.length) trigger.targets = tPick.targets;
            }
          }
          game.log(player, "通过总背水将此牌变为星神赐福【", get.translation(chosen), "】！");
        }
      }
    },
  },

  /* ========================================================================
   * 8. 黑塔（xymy_c118）：天才的抉择 + 天才的计策
   * ======================================================================== */
  xymy_tiancaidejueze: {
    enable: "phaseUse",
    usable: 2,
    position: "h",
    selectCard: 1,
    filterCard: true,
    selectTarget: 1,
    filterTarget(card, player, target) {
      return target !== player;
    },
    filter(event, player) {
      const done = player.storage._xymyHertaChoiceUsed || [];
      return done.length < 2 && player.countCards("h") > 0 && game.hasPlayer((p) => p !== player && p.isIn());
    },
    async content(event, trigger, player) {
      const card = event.cards[0];
      const target = event.targets[0];
      if (!card || !target || !target.isIn()) return;
      await player.lose([card], ui.special);
      ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
      game.log(player, "将一张手牌置于牌堆顶");

      player.storage._xymyHertaChoiceUsed = player.storage._xymyHertaChoiceUsed || [];
      const done = player.storage._xymyHertaChoiceUsed;
      const topType = lib.xymyGetPrimaryType(card);
      const canOpt2 = target.countCards("h") >= 2 || target.getCards("h").some((c) => lib.xymyGetPrimaryType(c) === topType);

      const opts = [];
      if (!done.includes("1")) opts.push("1.从牌堆底摸一张牌");
      if (!done.includes("2") && canOpt2) opts.push("2.观看牌堆顶牌，将至少一张同类型或任意两张手牌置于牌堆底");
      if (!opts.length) return;

      let pick = opts[0];
      if (opts.length > 1) {
        const r = await target.chooseControl(opts)
          .set("prompt", "天才的抉择：选择一项本回合未选择过的项")
          .set("ai", () => opts[0]).forResult();
        if (r?.control) pick = r.control;
      }
      if (pick.startsWith("1.")) {
        done.add("1");
        const bot = get.bottomCards(1);
        if (bot.length) await target.gain(bot, "draw");
      } else {
        done.add("2");
        const topNow = ui.cardPile.firstChild;
        if (topNow) await target.viewCards("天才的抉择 · 牌堆顶牌", [topNow]);
        const tType = topNow ? lib.xymyGetPrimaryType(topNow) : topType;
        const cPick = await target.chooseCard(
          "h",
          [1, target.countCards("h")],
          true,
          (c) => true,
          `天才的抉择②：选择至少1张${get.translation(tType)}牌，或任意至少2张手牌置于牌堆底`
        ).set("filterOk", () => {
          const sel = ui.selected.cards || [];
          if (sel.length >= 2) return true;
          return sel.length === 1 && lib.xymyGetPrimaryType(sel[0]) === tType;
        }).set("ai", (c) => {
          const sel = ui.selected.cards || [];
          if (sel.length === 0 && lib.xymyGetPrimaryType(c) === tType) return 8 - get.value(c, target);
          if (sel.length < 2) return 6 - get.value(c, target);
          return 0;
        }).forResult();
        if (cPick?.cards?.length) {
          await target.lose(cPick.cards, ui.special);
          for (const bc of cPick.cards) ui.cardPile.appendChild(bc);
          game.log(target, "将", cPick.cards.length, "张手牌置于牌堆底");
        }
      }
    },
    ai: { order: 7, result: { target: 1 } },
    group: ["xymy_tiancaidejueze_reset"],
  },
  xymy_tiancaidejueze_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyHertaChoiceUsed = [];
    },
  },

  xymy_tiancaidejice: {
    usable: 1,
    trigger: { global: "gainAfter" },
    filter(event, player) {
      if (!event.player || event.player === player || !event.player.isIn()) return false;
      if (event.player === _status.currentPhase) return false;
      return lib.xymyGetGainedCards(event, event.player).length > 0;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`天才的计策：${get.translation(trigger.player)}在回合外获得了牌，是否发动于本回合结束后沿最短路径使用冰【杀】？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      player.storage._xymyHertaIceTarget = trigger.player;
      player.addSkill("xymy_herta_ice_pending");
    },
    group: ["xymy_herta_ice_draw"],
  },
  xymy_herta_ice_pending: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseAfter" },
    priority: 50,
    forced: true,
    filter(event, player) {
      return Boolean(player.storage._xymyHertaIceTarget);
    },
    async content(event, trigger, player) {
      const dest = player.storage._xymyHertaIceTarget;
      delete player.storage._xymyHertaIceTarget;
      player.removeSkill("xymy_herta_ice_pending");
      if (!dest || !dest.isIn()) return;
      const path = await lib.xymyChooseShortestPath(player, player, dest, "天才的计策");
      const vc = { name: "sha", nature: "ice", isCard: true, storage: { xymyHertaIce: true } };
      const cands = path.filter((t) => t !== player && t.isIn() && lib.filter.targetEnabled(vc, player, t));
      if (!cands.length) return;
      const pick = await player.chooseTarget(
        [1, cands.length],
        "天才的计策：选择最短路径上任意名角色视为使用一张冰【杀】",
        (c, p, t) => cands.includes(t)
      ).set("ai", (t) => get.effect(t, vc, player, player)).forResult();
      if (pick && pick.bool && pick.targets?.length) {
        await player.useCard(vc, pick.targets.sortBySeat(player), false);
      }
    },
  },
  xymy_herta_ice_draw: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageSource" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.getParent("useCard", true)?.card?.storage?.xymyHertaIce && event.num > 0);
    },
    async content(event, trigger, player) {
      await player.draw(trigger.num);
    },
  },

  /* ========================================================================
   * 9. 大黑塔（xymy_c119）：智者少发问 + 庸人总自扰
   * ======================================================================== */
  xymy_zhizheshaofawen: {
    locked: true,
    trigger: { global: "useCardBefore" },
    priority: 220,
    forced: true,
    filter(event, player) {
      return Boolean(event.player && event.player !== player && event.player.isIn() && !event.player.storage._xymyBigHertaFirstShown);
    },
    async content(event, trigger, player) {
      const user = trigger.player;
      // 特殊规则（Q9）：若首张牌是无底牌虚拟牌，因无牌可展示而无法使用，且仍视为本回合未用过牌！
      if (!Array.isArray(trigger.cards) || trigger.cards.length === 0) {
        trigger.cancel();
        game.log(user, "受【智者少发问】影响，无底牌可展示，本回合首张虚拟牌无法使用！");
        return;
      }
      user.storage._xymyBigHertaFirstShown = true;
      const showEv = user.showCards(trigger.cards.slice(), `${get.translation(user)} 展示本回合首张使用牌（智者少发问）`);
      showEv._xymyBigHertaUseEvt = trigger;
      await showEv;
      if (trigger._xymyYongrenCancelled || trigger.cancelled) return;

      // 若底牌含多张转化牌（如基本+锦囊），则各匹配类型分支均触发！
      const types = new Set();
      for (const c of trigger.cards || []) {
        types.add(lib.xymyGetPrimaryType(c) || "other");
      }
      if (!types.size) types.add(lib.xymyGetPrimaryType(trigger.card) || "other");

      if (types.has("basic") && player.isIn()) {
        await player.draw(1);
      }
      if (types.has("trick") && player.isIn()) {
        trigger._xymyBigHertaTrickOwner = player;
      }
      if ((types.has("equip") || types.has("other")) && player.isIn()) {
        await player.changeHujia(1);
      }
    },
    group: ["xymy_zhizhe_trick_target", "xymy_zhizhe_reset"],
  },
  xymy_zhizhe_trick_target: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "useCard2" },
    priority: 110,
    filter(event, player) {
      return event._xymyBigHertaTrickOwner === player && !event._xymyYongrenCancelled;
    },
    async cost(event, trigger, player) {
      const addCands = game.filterPlayer((t) => t.isIn() && !(trigger.targets || []).includes(t) && lib.filter.targetEnabled(trigger.card, trigger.player, t));
      const canSub = (trigger.targets || []).length >= 2;
      const opts = [];
      if (addCands.length > 0) opts.push("增加一个合法目标");
      if (canSub) opts.push("减少一个目标");
      if (!opts.length) { event.result = { bool: false }; return; }
      opts.push("cancel2");
      const pick = await player.chooseControl(opts)
        .set("prompt", `智者少发问：是否为【${get.translation(trigger.card)}】增减一个合法目标？`)
        .set("ai", () => opts[0]).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: { mode: pick?.control, addCands } };
    },
    async content(event, trigger, player) {
      const { mode, addCands } = event.cost_data || {};
      if (mode === "增加一个合法目标" && addCands?.length) {
        const res = await player.chooseTarget(1, true, "选择增加的目标", (c, p, t) => addCands.includes(t))
          .set("ai", (t) => get.effect(t, trigger.card, trigger.player, player)).forResult();
        if (res?.targets?.[0]) {
          trigger.targets.add(res.targets[0]);
          trigger.targets.sortBySeat(trigger.player);
        }
      } else if (mode === "减少一个目标" && (trigger.targets || []).length >= 2) {
        const res = await player.chooseTarget(1, true, "选择减少的目标", (c, p, t) => trigger.targets.includes(t))
          .set("ai", (t) => -get.effect(t, trigger.card, trigger.player, player)).forResult();
        if (res?.targets?.[0]) trigger.targets.remove(res.targets[0]);
      }
    },
  },
  xymy_zhizhe_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content() {
      for (const p of game.filterPlayer()) delete p.storage._xymyBigHertaFirstShown;
    },
  },

  xymy_yongrenzizirao: {
    usable: 3,
    trigger: { global: "showCardsAfter" },
    filter(event, player) {
      if (!Array.isArray(event.cards) || !event.cards.length) return false;
      return player.countCards("he") > 0 || Boolean(ui.cardPile && ui.cardPile.firstChild);
    },
    async cost(event, trigger, player) {
      const opts = [];
      if (player.countCards("he") > 0) opts.push("用自己一张牌替换");
      if (ui.cardPile && ui.cardPile.firstChild) opts.push("用牌堆顶的牌替换");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts)
        .set("prompt", `庸人总自扰：是否替换展示牌【${get.translation(trigger.cards[0])}】？`)
        .set("ai", () => "cancel2").forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      const useEvt = trigger._xymyBigHertaUseEvt || null;
      const origCard = trigger.cards[0];
      const origType = lib.xymyGetPrimaryType(origCard);
      const fromSelf = event.cost_data === "用自己一张牌替换";
      let newCard = null;
      if (fromSelf) {
        const cPick = await player.chooseCard("he", 1, true, "庸人总自扰：选择一张牌替换展示牌").forResult();
        newCard = cPick?.cards?.[0] || null;
        if (!newCard) return;
        await player.lose([newCard], ui.special);
        await player.gain([origCard], "gain2");
      } else {
        const topArr = get.cards(1);
        newCard = topArr?.[0] || null;
        if (!newCard) return;
        if (get.owner(origCard)) await get.owner(origCard).lose([origCard], ui.special);
        ui.cardPile.insertBefore(origCard, ui.cardPile.firstChild);
      }
      trigger.cards[0] = newCard;
      const newType = lib.xymyGetPrimaryType(newCard);

      if (useEvt) {
        useEvt.cards = [newCard];
        useEvt.card = get.autoViewAs(newCard);
        const user = useEvt.player;
        const canResolve =
          lib.filter.cardEnabled(useEvt.card, user, "forceEnable") &&
          ((useEvt.targets || []).length === 0 || (useEvt.targets || []).every((t) => lib.filter.targetEnabled(useEvt.card, user, t)));
        if (!canResolve) {
          useEvt.cancel();
          useEvt._xymyYongrenCancelled = true;
          game.log(newCard, "无法合法结算，取消此次使用！");
        }
        if (!canResolve || origType === newType) {
          const tPick = await player.chooseTarget(1, "庸人总自扰：可令一名角色视为本回合未使用过牌").set("ai", (t) => get.attitude(player, t)).forResult();
          if (tPick?.bool && tPick.targets?.[0]) {
            lib.xymyResetPlayerTurnUsed(tPick.targets[0]);
          }
          if (user && user.isIn()) {
            const rec = await user.chooseBool(`庸人总自扰：是否回收替换后的牌【${get.translation(newCard)}】？`).set("ai", () => true).forResult();
            if (rec?.bool) {
              await user.gain([newCard], "gain2");
            } else if (!canResolve) {
              await game.cardsDiscard([newCard]);
            }
          }
        }
      } else if (trigger.player && trigger.player.isIn()) {
        // 非使用牌展示场景（如火攻展示手牌）：将替换后的牌放入原展示者手牌
        await trigger.player.gain([newCard], "gain2");
      }
    },
    group: ["xymy_yongrenzizirao_mingzhi"],
  },
  xymy_yongrenzizirao_mingzhi: {
    trigger: { global: "useCardBefore" },
    priority: 180,
    filter(event, player) {
      if (!event._xymyFromMingzhi || event._xymyYongrenCancelled) return false;
      const used = player.getStat("triggerSkill")?.xymy_yongrenzizirao || 0;
      if (used >= 3) return false;
      return Array.isArray(event.cards) && event.cards.length > 0 && (player.countCards("he") > 0 || Boolean(ui.cardPile?.firstChild));
    },
    async cost(event, trigger, player) {
      const opts = [];
      if (player.countCards("he") > 0) opts.push("用自己一张牌替换");
      if (ui.cardPile?.firstChild) opts.push("用牌堆顶的牌替换");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts)
        .set("prompt", `庸人总自扰：明置牌【${get.translation(trigger.card)}】被使用，是否替换之？`)
        .set("ai", () => "cancel2").forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      player.getStat("triggerSkill").xymy_yongrenzizirao = (player.getStat("triggerSkill").xymy_yongrenzizirao || 0) + 1;
      const origCard = trigger.cards[0];
      const origType = lib.xymyGetPrimaryType(origCard);
      let newCard = null;
      if (event.cost_data === "用自己一张牌替换") {
        const cPick = await player.chooseCard("he", 1, true, "庸人总自扰：选择一张牌替换该明置牌").forResult();
        newCard = cPick?.cards?.[0] || null;
        if (!newCard) return;
        await player.lose([newCard], ui.special);
        await player.gain([origCard], "gain2");
      } else {
        const topArr = get.cards(1);
        newCard = topArr?.[0] || null;
        if (!newCard) return;
        if (get.owner(origCard)) await get.owner(origCard).lose([origCard], ui.special);
        ui.cardPile.insertBefore(origCard, ui.cardPile.firstChild);
      }
      const newType = lib.xymyGetPrimaryType(newCard);
      trigger.cards = [newCard];
      trigger.card = get.autoViewAs(newCard);
      const user = trigger.player;
      const canResolve =
        lib.filter.cardEnabled(trigger.card, user, "forceEnable") &&
        ((trigger.targets || []).length === 0 || (trigger.targets || []).every((t) => lib.filter.targetEnabled(trigger.card, user, t)));
      if (!canResolve) {
        trigger.cancel();
        trigger._xymyYongrenCancelled = true;
      }
      if (!canResolve || origType === newType) {
        const tPick = await player.chooseTarget(1, "庸人总自扰：可令一名角色视为本回合未使用过牌").set("ai", (t) => get.attitude(player, t)).forResult();
        if (tPick?.bool && tPick.targets?.[0]) lib.xymyResetPlayerTurnUsed(tPick.targets[0]);
        if (user && user.isIn()) {
          const rec = await user.chooseBool(`庸人总自扰：是否回收替换后的牌【${get.translation(newCard)}】？`).set("ai", () => true).forResult();
          if (rec?.bool) await user.gain([newCard], "gain2");
          else if (!canResolve) await game.cardsDiscard([newCard]);
        }
      }
    },
  },

  /* ========================================================================
   * 10. 流萤（xymy_c120，9/9，1甲）：自烬的薪火 + 破茧（阵法技 7/9）
   * ======================================================================== */
  xymy_zijindexinhuo: {
    locked: true,
    trigger: { player: "damageBegin4" },
    priority: -50,
    forced: true,
    filter(event, player) {
      if (event.num <= 0) return false;
      const emptyMax = Math.max(0, player.maxHp - player.hp);
      if (emptyMax <= 0) return false;
      const realArmor = event.nohujia ? 0 : player.hujia;
      return event.num > realArmor;
    },
    async content(event, trigger, player) {
      // 单次伤害不拆分计算（special.md），且先扣真实护甲再扣空上限（Q10）
      const realArmor = trigger.nohujia ? 0 : player.hujia;
      const remAfterArmor = Math.max(0, trigger.num - realArmor);
      const emptyMax = Math.max(0, player.maxHp - player.hp);
      const absorb = Math.min(remAfterArmor, emptyMax);
      if (absorb <= 0) return;

      trigger.num -= absorb;
      await player.loseMaxHp(absorb);
      game.log(player, "【自烬的薪火】空上限视为护甲抵消了", absorb, "点伤害（减少", absorb, "点体力上限）");

      if (player.isIn()) {
        const opts = ["摸3张牌 / 术法+0", "摸2张牌 / 术法+1", "摸1张牌 / 术法+2", "摸0张牌 / 术法+3"];
        const pick = await player.chooseControl(opts)
          .set("prompt", "自烬的薪火：分配 3 点至摸牌数与获得术法值")
          .set("ai", () => ((player.storage.xymy_pojian_mana ?? 7) <= 5 ? opts[1] : opts[0])).forResult();
        const idx = opts.indexOf(pick?.control);
        const drawN = idx >= 0 ? 3 - idx : 3;
        const manaN = 3 - drawN;
        if (drawN > 0) await player.draw(drawN);
        if (manaN > 0 && player.isIn()) {
          player.storage.xymy_pojian_mana = Math.min(9, (player.storage.xymy_pojian_mana ?? 7) + manaN);
          player.markSkill("xymy_pojian");
        }
      }
      if (trigger.num <= 0) trigger.cancel();
    },
    group: ["xymy_firefly_healthy_init", "xymy_firefly_injured_watch", "xymy_firefly_extra_turn"],
  },
  xymy_firefly_healthy_init: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "changeHpBefore" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      trigger._xymyFireflyWasHealthy = player.hp >= player.maxHp;
    },
  },
  xymy_firefly_injured_watch: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "changeHpAfter" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event._xymyFireflyWasHealthy && player.isDamaged());
    },
    async content(event, trigger, player) {
      player.storage._xymyFireflyExtraTurn = true;
      game.log(player, "进入受伤状态，本回合结束后将获得一个额外回合（自烬的薪火）");
    },
  },
  xymy_firefly_extra_turn: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseAfter" },
    priority: 20,
    forced: true,
    filter(event, player) {
      return Boolean(player.storage._xymyFireflyExtraTurn && player.isIn());
    },
    async content(event, trigger, player) {
      delete player.storage._xymyFireflyExtraTurn;
      player.insertPhase("xymy_zijindexinhuo");
    },
  },

  xymy_pojian: {
    enable: "phaseUse",
    mark: true,
    marktext: "茧",
    intro: {
      content(st, p) {
        return `阵法技 · 术法值：${p.storage.xymy_pojian_mana ?? 7} / 9`;
      },
    },
    init(player) {
      if (player.storage.xymy_pojian_mana === undefined) player.storage.xymy_pojian_mana = 7;
      player.markSkill("xymy_pojian");
    },
    filter(event, player) {
      return (player.storage.xymy_pojian_mana ?? 7) >= 1;
    },
    async content(event, trigger, player) {
      const mana = player.storage.xymy_pojian_mana ?? 7;
      const btns = [];
      for (let i = 1; i <= mana; i++) btns.push([i, `消耗 ${i} 点术法（手牌调至 ${i} 张）`]);
      const pick = await player.chooseButton(["破茧：选择消耗的术法点数", [btns, "textbutton"]], true)
        .set("ai", (b) => (b.link === Math.min(mana, 4) ? 5 : 1)).forResult();
      const cost = Number(pick?.links?.[0]) || 1;
      player.storage.xymy_pojian_mana = Math.max(0, mana - cost);
      player.markSkill("xymy_pojian");
      await lib.xymyAdjustHand(player, cost);
      if (player.isIn()) {
        player.addTempSkill("xymy_pojian_handmax", { global: "phaseAfter" });
        lib.xymyIgnite(player, player.getCards("h"));
      }
    },
    ai: { order: 8.5, result: { player: 1 } },
    group: ["xymy_pojian_mana_round", "xymy_pojian_mana_tao", "xymy_pojian_dmg_track", "xymy_pojian_dmg_reset"],
  },
  xymy_pojian_handmax: {
    charlotte: true,
    mark: true,
    marktext: "燃",
    intro: { content(st, p) { return `破茧：本回合手牌上限变为本回合造成伤害总值（当前 ${p.storage._xymyFireflyTurnDmg || 0}）`; } },
    mod: {
      maxHandcardBase(player) {
        return player.storage._xymyFireflyTurnDmg || 0;
      },
    },
  },
  xymy_pojian_mana_round: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "roundEnd" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_pojian_mana = Math.min(9, (player.storage.xymy_pojian_mana ?? 7) + 1);
      player.markSkill("xymy_pojian");
    },
  },
  xymy_pojian_mana_tao: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "recoverAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event.card?.name === "tao" && event.source === player);
    },
    async content(event, trigger, player) {
      player.storage.xymy_pojian_mana = Math.min(9, (player.storage.xymy_pojian_mana ?? 7) + 1);
      player.markSkill("xymy_pojian");
    },
  },
  xymy_pojian_dmg_track: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageSource" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyFireflyTurnDmg = (player.storage._xymyFireflyTurnDmg || 0) + (trigger.num || 0);
    },
  },
  xymy_pojian_dmg_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyFireflyTurnDmg = 0;
    },
  },

  /* ========================================================================
   * 11. 刃（xymy_c121）：十王判死，业镜悬照 + 命留魂销，复返此身
   * ======================================================================== */
  xymy_shiwangpansi: {
    trigger: { source: "damageSource" },
    filter(event, player) {
      return player.getCards("h").some((c) => get.color(c, player) === "black");
    },
    async content(event, trigger, player) {
      await runBladeSlash(player);
    },
    group: [
      "xymy_shiwangpansi_recover",
      "xymy_shiwangpansi_cancel_opt",
      "xymy_shiwangpansi_enchant_playered",
      "xymy_shiwangpansi_enchant_dmg1",
      "xymy_shiwangpansi_enchant_dmg2",
      "xymy_shiwangpansi_enchant_miss",
      "xymy_shiwangpansi_enchant_after",
    ],
  },
  xymy_shiwangpansi_recover: {
    trigger: { global: "recoverAfter" },
    filter(event, player) {
      return player.getCards("h").some((c) => get.color(c, player) === "black");
    },
    async content(event, trigger, player) {
      await runBladeSlash(player);
    },
  },
  xymy_shiwangpansi_cancel_opt: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCardToPlayered" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.xymyBladeBaseCard && event.target && event.target.isIn());
    },
    async content(event, trigger, player) {
      const target = trigger.target;
      const maxHujia = typeof target.storage._xymyMaxHujia === "number" ? target.storage._xymyMaxHujia : 5;
      const canConvHp = target.hp >= 1 && target.hujia < maxHujia;
      const weapons = target.getCards("he", (c) => get.subtype(c) === "equip1");
      const opts = [];
      if (canConvHp) opts.push("将1点体力转化为护甲以取消此【杀】");
      if (weapons.length > 0) opts.push("交给刃一张武器牌以取消此【杀】");
      if (!opts.length) return;
      opts.push("cancel2");
      const pick = await target.chooseControl(opts)
        .set("prompt", "十王判死，业镜悬照：是否转化1体力为护甲或交出一张武器牌，取消此雷【杀】并令刃回收底牌？")
        .set("ai", () => (target.hp > 2 && canConvHp ? opts[0] : "cancel2")).forResult();
      if (!pick || !pick.control || pick.control === "cancel2") return;

      const useEvt = trigger.getParent();
      if (pick.control.startsWith("将1点体力")) {
        await target.changeHp(-1, false);
        await target.changeHujia(1);
        useEvt.excluded.add(target);
        const bc = trigger.card.storage.xymyBladeBaseCard;
        if (bc && player.isIn()) await player.gain([bc], "gain2");
        if (target.hp <= 0 && target.isIn()) await target.dying();
      } else {
        const wPick = await target.chooseCard("he", 1, true, (c) => get.subtype(c) === "equip1", "选择一张武器牌交给刃").forResult();
        if (wPick?.cards?.length) {
          await target.give(wPick.cards, player);
          useEvt.excluded.add(target);
          const bc = trigger.card.storage.xymyBladeBaseCard;
          if (bc && player.isIn()) await player.gain([bc], "gain2");
        }
      }
    },
  },
  xymy_shiwangpansi_enchant_playered: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCardToPlayered" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event.card?.storage?.xymyBladeWeapons) && event.card.storage.xymyBladeWeapons.length > 0;
    },
    async content(event, trigger, player) {
      const ws = trigger.card.storage.xymyBladeWeapons;
      const target = trigger.target;
      const useEvt = trigger.getParent();
      if (ws.includes("qinggang")) {
        if (!target.hasSkill("xymy_jingyinjia_skill")) {
          target.addTempSkill("qinggang2");
          target.storage.qinggang2 = target.storage.qinggang2 || [];
          target.storage.qinggang2.add(trigger.card);
        }
        target.addTempSkill("xymy_qinggang_noskill", { global: ["damageBefore", "shaHit", "shaMiss", "useCardAfter"] });
        useEvt.xymyIgnoreHujia = true;
      }
      if (ws.includes("cixiong") && player.differentSexFrom(target)) {
        const ok = await player.chooseBool("附魔【雌雄双股剑】：是否令目标弃置一张手牌并让你摸一张牌？").set("ai", () => true).forResult();
        if (ok?.bool) {
          if (target.countCards("h") > 0) await target.chooseToDiscard("h", true);
          if (player.isIn()) await player.draw(1);
        }
      }
      if (ws.includes("zhuque")) {
        const ok = await player.chooseBool("附魔【朱雀羽扇】：是否将此雷【杀】改为火【杀】？").set("ai", () => Boolean(target.getEquip("tengjia"))).forResult();
        if (ok?.bool) game.setNature(trigger.card, "fire");
      }
    },
  },
  xymy_shiwangpansi_enchant_dmg1: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      const ws = event.getParent("useCard", true)?.card?.storage?.xymyBladeWeapons;
      return Array.isArray(ws) && ws.includes("guding") && (event.player.countCards("h") === 0 || event.player.countCards("e") === 0);
    },
    async content(event, trigger) { trigger.num += 1; },
  },
  xymy_shiwangpansi_enchant_dmg2: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageBegin2" },
    forced: true,
    silent: true,
    filter(event) {
      const ws = event.getParent("useCard", true)?.card?.storage?.xymyBladeWeapons;
      return Array.isArray(ws) && (ws.includes("qilin") || ws.includes("hanbing"));
    },
    async content(event, trigger, player) {
      const ws = trigger.getParent("useCard", true).card.storage.xymyBladeWeapons;
      if (ws.includes("qilin") && trigger.player.countCards("e") > 0) {
        const ok = await player.chooseBool("附魔【麒麟弓】：是否弃置目标装备区一张牌？").set("ai", () => true).forResult();
        if (ok?.bool) await player.discardPlayerCard(trigger.player, "e", true);
      }
      if (ws.includes("hanbing") && trigger.player.countCards("he") > 0) {
        const ok = await player.chooseBool("附魔【寒冰剑】：是否防止伤害并依次弃置目标两张牌？").set("ai", () => false).forResult();
        if (ok?.bool) {
          trigger.cancel();
          await player.discardPlayerCard(trigger.player, "he", true);
          if (trigger.player.isIn() && trigger.player.countCards("he") > 0) {
            await player.discardPlayerCard(trigger.player, "he", true);
          }
        }
      }
    },
  },
  xymy_shiwangpansi_enchant_miss: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "shaMiss" },
    forced: true,
    silent: true,
    filter(event, player) {
      const ws = event.getParent("useCard", true)?.card?.storage?.xymyBladeWeapons;
      return Array.isArray(ws) && ws.includes("guanshi") && player.countCards("he") >= 2;
    },
    async content(event, trigger, player) {
      const r = await player.chooseToDiscard("he", 2, false, "附魔【贯石斧】：是否熔铸两张牌令此【杀】依然造成伤害？").forResult();
      if (r?.bool) {
        await player.draw(1);
        trigger.untrigger();
        trigger.trigger("shaHit");
        trigger._result.bool = false;
        trigger._result.result = null;
      }
    },
  },
  xymy_shiwangpansi_enchant_after: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageSource" },
    forced: true,
    silent: true,
    filter(event) {
      const ws = event.getParent("useCard", true)?.card?.storage?.xymyBladeWeapons;
      return Array.isArray(ws) && ws.includes("xymy_yitianjian");
    },
    async content(event, trigger, player) {
      const opts = [];
      if (player.countCards("h") > 0 && player.isDamaged()) opts.push("弃1手牌回1血");
      if (player.countCards("he") > 0) opts.push("重铸1牌获1护甲");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts).set("prompt", "附魔【倚天剑】：选择一项").set("ai", () => opts[0]).forResult();
      if (pick?.control === "弃1手牌回1血") {
        await player.chooseToDiscard("h", 1, true);
        if (player.isIn()) await player.recover(1);
      } else if (pick?.control === "重铸1牌获1护甲") {
        const r = await player.chooseCard("he", 1, true).forResult();
        if (r?.cards?.length) {
          await player.recast(r.cards);
          if (player.isIn()) await player.changeHujia(1);
        }
      }
    },
  },

  xymy_mingliuhunxiao: {
    trigger: { player: "dyingBegin" },
    filter() {
      return game.hasPlayer((t) => t.isIn() && (t.getEquips(1).length > 0 || t.hujia > 0));
    },
    async content(event, trigger, player) {
      await runBladeConvertHp(player);
    },
    group: ["xymy_mingliuhunxiao_dying_after", "xymy_mingliuhunxiao_hp_snap", "xymy_mingliuhunxiao_injured_toggle"],
  },
  xymy_mingliuhunxiao_dying_after: {
    trigger: { player: "dyingAfter" },
    filter(event, player) {
      return player.isIn() && game.hasPlayer((t) => t.isIn() && (t.getEquips(1).length > 0 || t.hujia > 0));
    },
    async content(event, trigger, player) {
      await runBladeConvertHp(player);
    },
  },
  xymy_mingliuhunxiao_hp_snap: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "changeHpBefore" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      trigger._xymyBladeWasInjured = player.isDamaged();
    },
  },
  xymy_mingliuhunxiao_injured_toggle: {
    trigger: { player: "changeHpAfter" },
    filter(event, player) {
      if (!player.isIn() || typeof event._xymyBladeWasInjured !== "boolean") return false;
      return player.isDamaged() !== event._xymyBladeWasInjured;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("命留魂销，复返此身：你进入或脱离了受伤状态，是否视为使用一张目标包含你的【南蛮入侵】？")
        .set("ai", () => player.hp > 1 || player.countCards("h", { name: "sha" }) > 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const vc = { name: "nanman", isCard: true };
      const targets = game.filterPlayer((p) => p.isIn()).sortBySeat(player);
      await player.useCard(vc, targets, false);
    },
  },

  /* ========================================================================
   * 12. 银狼（xymy_c122）：是否允许更改？ + |系统警告|
   * ======================================================================== */
  xymy_shifouyunxu: {
    trigger: { player: "useCardToPlayered" },
    filter(event, player) {
      if (!event.card || !lib.xymyIsInstantCard(event.card)) return false;
      if (!event.target || !event.target.isIn() || event.target.countCards("h") <= 0) return false;
      return !(player.storage._xymySwBlockedTargets || []).includes(event.target);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`是否允许更改？：是否观看${get.translation(trigger.target)}一张手牌？`)
        .set("ai", () => trigger.target !== player).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const target = trigger.target;
      const pick = await player.choosePlayerCard(target, "h", true, "是否允许更改？：选择观看其一张手牌").forResult();
      const card = pick?.cards?.[0] || target.getCards("h")[0];
      if (!card) return;
      await player.viewCards("是否允许更改？ · 观看手牌", [card]);
      if (!lib.xymyIsYing(card, target)) {
        await player.gain([card], target, "giveAuto");
        if (target.isIn()) {
          const ying = lib.xymyCreateYingCard();
          await target.gain([ying], "gain2");
        }
      } else {
        const useEvt = trigger.getParent();
        useEvt.directHit.add(target);
        useEvt.nowuxie = true;
        useEvt._xymySwBonusTargets = useEvt._xymySwBonusTargets || [];
        useEvt._xymySwBonusTargets.add(target);
        player.storage._xymySwBlockedTargets = player.storage._xymySwBlockedTargets || [];
        player.storage._xymySwBlockedTargets.add(target);
        game.log(player, "观看到【影】，", trigger.card, "对", target, "不可响应且伤害+1！");
      }
    },
    group: ["xymy_shifouyunxu_dmg", "xymy_shifouyunxu_reset"],
  },
  xymy_shifouyunxu_dmg: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && Array.isArray(u._xymySwBonusTargets) && u._xymySwBonusTargets.includes(event.player));
    },
    async content(event, trigger) { trigger.num += 1; },
  },
  xymy_shifouyunxu_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseBeginStart", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymySwBlockedTargets = [];
    },
  },

  xymy_xitongjinggao: {
    locked: true,
    trigger: { target: "useCardToTargeted" },
    forced: true,
    filter(event) {
      return Boolean(event.player && event.player.isIn() && event.player.getCards("h").some((c) => lib.xymyIsYing(c, event.player)));
    },
    async content(event, trigger) {
      if (trigger.player.countCards("he") > 0) {
        await trigger.player.chooseToDiscard("he", 1, true, "|系统警告|：你持有【影】，对银狼使用牌须弃置一张牌");
      }
    },
    group: ["xymy_xitongjinggao_ying_snap", "xymy_xitongjinggao_ying_disc"],
  },
  xymy_xitongjinggao_ying_snap: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "loseBefore" },
    priority: 220,
    forced: true,
    silent: true,
    filter(event) {
      const pname = event.getParent()?.name || "";
      const isDisc = event.type === "discard" || pname === "discard" || pname === "chooseToDiscard" || pname === "discardPlayerCard";
      if (!isDisc || !Array.isArray(event.cards)) return false;
      return event.cards.some((c) => lib.xymyIsYing(c, event.player));
    },
    async content(event, trigger) {
      trigger._xymySwDiscYingCount = (trigger.cards || []).filter((c) => lib.xymyIsYing(c, trigger.player)).length;
    },
  },
  xymy_xitongjinggao_ying_disc: {
    locked: true,
    trigger: { global: "loseAfter" },
    forced: true,
    filter(event) {
      return Boolean(event._xymySwDiscYingCount && event._xymySwDiscYingCount > 0 && event.player && event.player.isIn());
    },
    async content(event, trigger, player) {
      const owner = trigger.player;
      const cnt = trigger._xymySwDiscYingCount;
      for (let i = 0; i < cnt; i++) {
        if (!owner.isIn() || !player.isIn()) break;
        const o1 = `①令${get.translation(player)}获得你至多两张牌`;
        const o2 = "②弃置一张牌";
        const o3 = "③翻至反面后摸两张牌";
        const opts = [o1];
        if (owner.countCards("he") > 0) opts.push(o2);
        if (!owner.isTurnedOver()) opts.push(o3);
        const pick = await owner.chooseControl(opts)
          .set("prompt", `|系统警告|（第 ${i + 1}/${cnt} 张【影】被弃置）：选择一项`)
          .set("ai", () => (opts.includes(o2) ? o2 : opts[0])).forResult();
        const ctrl = pick?.control || opts[0];
        if (ctrl === o1) {
          const takeN = Math.min(2, owner.countCards("he"));
          if (takeN > 0) await player.gainPlayerCard(owner, "he", takeN, true);
        } else if (ctrl === o2 && owner.countCards("he") > 0) {
          await owner.chooseToDiscard("he", 1, true);
        } else if (ctrl === o3 && !owner.isTurnedOver()) {
          await owner.turnOver(true);
          if (owner.isIn()) await owner.draw(2);
        }
      }
    },
  },
};

export const hsrBelobogSpaceHuntersTranslate = {
  // 佩拉
  xymy_shujucaiji: "数据采集",
  xymy_shujucaiji_info: "你可以跳过摸牌阶段，然后视为使用一张【调兵遣将】，并在展示时获得之中一张黑色牌。",
  xymy_wanquanpouxi: "完全剖析",
  xymy_pela_pouxi_debuff: "完全剖析",
  xymy_pela_pouxi_debuff_info: "本回合内装备与非锁定技失效（【精银甲】除外）。",
  xymy_wanquanpouxi_info: "每个角色的出牌阶段开始时，你可弃置自己与一名其他角色各一张牌，然后令本回合内失去过牌的其他角色的装备和非锁定技失效。",

  // 杰帕德
  xymy_buqudejueyi: "不屈的决意",
  xymy_gepard_handmax: "不屈的决意",
  xymy_gepard_nohujia: "决意·破甲",
  xymy_gepard_nodist: "决意·无距",
  xymy_gepard_notimes: "决意·无限",
  xymy_buqudejueyi_info: "锁定技，你的回合开始时移去自己所有护甲并选择X次（X为移去值的两倍，3→4→5须顺序解锁，1、2可重复）：1.摸一张牌，本回合手牌上限+1；2.移动/弃置场上一张牌；本回合使用牌 3.无视护甲、4.无距离限制、5.无次数限制。",
  xymy_yongyizhibi: "永屹之壁",
  xymy_yongyizhibi_damaged: "永屹之壁",
  xymy_yongyizhibi_info: "每回合限两次，你造成伤害后或你体力值受到伤害减少后，可令自己与一名其他角色各获得一点护甲，若选择角色原本没有护甲，则你摸一张牌。",

  // 娜塔莎
  xymy_aijiuhu: "爱，救护与抉择",
  xymy_natasha_blessing: "爱，救护与抉择",
  xymy_aijiuhu_info: "每回合开始时，当前回合角色可展示并交给你任意张手牌，若如此做，其本回合使用的前三张：同颜色的牌无次数限制；不同花色的牌在结算后，你与其各摸一张牌，当前回合角色为你则仅摸一张。",
  xymy_rencibeimian: "仁慈的背面",
  xymy_rencibeimian_info: "回合技，你受到伤害后可观看牌堆顶的牌，然后可将一张手牌当作那张牌不受距离次数限制的使用之；若你因此未造成伤害，则你摸两张牌并弃置一张牌；未使用牌，则同时恢复一点体力。",

  // 卢卡
  xymy_baizhebuhui: "百折不回",
  xymy_luka_nocolor_resp: "百折不回·禁同色响应",
  xymy_luka_zhoushi: "百折不回·周始",
  xymy_baizhebuhui_info: "锁定技，转换技，你使用即时牌指定唯一目标时，令之：①伤害-1，恢复量+1；②伤害-1，获得牌数+1；③伤害+1，不能使用与之同色牌响应。周始：你可直接适用其中一项以视为使用一张【南蛮入侵】。",
  xymy_diruowoqiang: "敌弱，我强",
  xymy_diruowoqiang_info: "出牌阶段限一次，你可重铸至多三张花色不同的牌并执行等量不同项：①转换一次『百折不回』；②你下次发动『百折不回』时效果翻倍；③视为使用一张【决斗】。",

  // 希儿
  xymy_lueying: "掠影",
  xymy_lueying_phase_end: "掠影",
  xymy_lueying_info: "每轮限两次，有角色的回合结束时，或者你的出牌阶段内，你可将一张基本牌视为一张无次数限制的刺【杀】使用，并获得其结算中弃置的牌；若造成伤害，本技能本轮可用次数+1。",
  xymy_lixi: "离析",
  xymy_lixi_bonus: "离析",
  xymy_lixi_info: "回合技，有至少两张伤害类牌在角色的出牌阶段内结算后，若你有次数耗尽的技能，你可与当前回合角色各摸一张牌并令其选择一项：①弃置两张牌；②回合结束，『掠影』本轮可用次数+1。",

  // 桑博
  xymy_ciweiquantao: "此为圈套",
  xymy_ciweiquantao_info: "出牌阶段限一次，你可以摸5张牌并分发5张手牌于其他角色，然后获得牌的其他角色扣置交于你等量牌，你任意洗混后置于牌堆顶。（此流程中你不可见其他角色交出的牌）",
  xymy_liewujiuwei: "“猎物”已就位",
  xymy_liewujiuwei_use: "“猎物”已就位",
  xymy_liewujiuwei_discard: "“猎物”已就位",
  xymy_liewujiuwei_info: "有角色的主要阶段开始时，你可令至少两名角色猜测牌堆顶牌的（类别、花色、点数），然后猜测最准的角色对最不准的角色使用那张牌。（相同则猜拳，不能使用则弃置）",

  // 阮·梅
  xymy_shounong: "手弄慵鬓玲珑钗",
  xymy_shounong_info: "你使用无色/红色牌时，可额外指定任意名已受伤角色为目标（无视距离）；这个回合你以此法对相同角色使用牌时，每名摸两张/一张牌。",
  xymy_caiduan: "彩缎烟衫绿婆娑",
  xymy_caiduan_info: "你使用黑色牌时，可选择一项：①不可响应；③无视距离且变为无色牌；背水：弃置一张牌；②无视次数；④无视防具且变为红色牌；背水：失去一点体力；总背水：同时获得①②③④，那张牌变为任一星神赐福并失去两点体力上限。",

  // 黑塔
  xymy_tiancaidejueze: "天才的抉择",
  xymy_tiancaidejueze_info: "出牌阶段限两次，你可将一张手牌置于牌堆顶，然后令一名其他角色选择本回合未选择过的一项：1.从牌堆底摸一张牌；2.观看牌堆顶的牌，并将至少一张同类型或任意两张手牌置于牌堆底。",
  xymy_tiancaidejice: "天才的计策",
  xymy_herta_ice_pending: "天才的计策",
  xymy_tiancaidejice_info: "回合技，有其他角色不在其回合内获得牌时，你可于当前回合结束后，视为对你与其最短路径上任意名角色使用一张冰【杀】，每造成一点伤害，则你摸一张牌。",

  // 大黑塔
  xymy_zhizheshaofawen: "智者少发问",
  xymy_zhizhe_trick_target: "智者少发问",
  xymy_zhizheshaofawen_info: "锁定技，其他角色每回合使用的首张牌须先展示（无底牌虚拟牌无法使用），然后若为：基本牌，你摸一张牌；锦囊牌，你可为之增减一个合法目标；其余类型，你获得1点护甲。",
  xymy_yongrenzizirao: "庸人总自扰",
  xymy_yongrenzizirao_mingzhi: "庸人总自扰",
  xymy_yongrenzizirao_info: "每回合限三次，有牌被展示或明置牌被使用时，你可用一张牌或牌堆顶的牌替换之，若替换后的牌不能结算或二者类型相同，你可令一名角色视为本回合未使用过牌后，那张牌的使用者可回收之。",

  // 流萤
  xymy_zijindexinhuo: "自烬的薪火",
  xymy_zijindexinhuo_info: "锁定技，你的空上限视为护甲（先扣真实护甲，单次不拆分）且因此减少体力上限后，你分配3点至：摸牌数、获得术法值；你进入受伤状态的回合结束后获得一个额外的回合。",
  xymy_pojian: "破茧",
  xymy_pojian_handmax: "破茧",
  xymy_pojian_info: "阵法技（7/9），出牌阶段，你可消耗任意点术法后，将手牌数调整至等量值，这个回合你的手牌上限变为X（本回合你造成伤害总值），所有手牌均被点燃。",

  // 刃
  xymy_shiwangpansi: "十王判死，业镜悬照",
  xymy_shiwangpansi_recover: "十王判死，业镜悬照",
  xymy_shiwangpansi_info: "你造成伤害后或有角色恢复体力后，你可将一张黑色手牌视为附魔至多三种各不相同的场上和弃牌堆中武器的效果的雷【杀】使用，目标可将1点体力转化为护甲或交给你一张武器牌以取消该【杀】，并令你回收使用牌。",
  xymy_mingliuhunxiao: "命留魂销，复返此身",
  xymy_mingliuhunxiao_dying_after: "命留魂销，复返此身",
  xymy_mingliuhunxiao_injured_toggle: "命留魂销，复返此身",
  xymy_mingliuhunxiao_info: "你进入或脱离濒死状态时，可将任意角色的武器牌或护甲转化为你的体力；你进入或脱离受伤状态后，可视为使用一张目标包含你的【南蛮入侵】。",

  // 银狼
  xymy_shifouyunxu: "是否允许更改？",
  xymy_shifouyunxu_info: "你使用即时牌指定目标时，可观看其一张手牌，若不为【影】，你获得该牌后其获得一张【影】；若为【影】，该牌不可被响应且伤害+1，然后本技能本回合对其失效。",
  xymy_xitongjinggao: "|系统警告|",
  xymy_xitongjinggao_ying_disc: "|系统警告|",
  xymy_xitongjinggao_info: "锁定技，有【影】的角色对你使用牌时，须弃置一张牌；每有一张【影】被弃置时，其须：①你获得其两张牌；②弃置一张牌；③翻至反面后，摸两张牌。",
};

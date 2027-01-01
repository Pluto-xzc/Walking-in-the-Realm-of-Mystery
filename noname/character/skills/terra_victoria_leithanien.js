import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉 · 无冕皇室（铅踝、维娜·维多利亚、死芒、苇草、戴菲恩、海蒂）+ 靡靡之音（折光、止颂）
 * 共 8 名武将：xymy_c055 ~ xymy_c062
 */

// 戴菲恩【挥斩敌愁】目标判定：有失效技能、或体力值全场最多、或手牌数全场最多
function isDelphineTarget(target) {
  if (!target || !target.isIn()) return false;
  if (lib.xymyGetDisabledSkills(target).length > 0) return true;
  const alive = game.filterPlayer();
  if (!alive.length) return false;
  const maxHp = Math.max(...alive.map((p) => p.hp));
  if (target.hp === maxHp) return true;
  const maxHand = Math.max(...alive.map((p) => p.countCards("h")));
  if (target.countCards("h") === maxHand) return true;
  return false;
}

// 维娜·维多利亚【威压之势】目标判定：目标的攻击范围内角色数 > 1
function isVinaUnlimitedTarget(player, target) {
  if (!player || !target || target === player || !target.isIn()) return false;
  return game.countPlayer((p) => p !== target && target.inRange(p)) > 1;
}

// 铅踝【跛路】共用结算（伤害来源决定，双方同时弃置 he 各 1 张牌）
async function runBolu(trigger) {
  const src = trigger.source;
  const victim = trigger.player;
  if (!src || !victim || !src.isIn() || !victim.isIn() || src === victim) return;
  if (src.countCards("he") === 0 || victim.countCards("he") === 0) return;

  const ask = await src.chooseBool(`跛路：是否与${get.translation(victim)}各同时弃置一张牌（同色受伤者获其一，同花色伤害+1）？`).set("ai", () => get.attitude(src, victim) < 0 && src.countCards("he") >= 2).forResult();
  if (!ask || !ask.bool) return;

  const r1 = await src.chooseCard("he", true, "跛路：选择一张牌同时弃置").set("ai", (c) => 7 - get.value(c, src)).forResult();
  const r2 = await victim.chooseCard("he", true, "跛路：选择一张牌同时弃置").set("ai", (c) => 7 - get.value(c, victim)).forResult();
  const c1 = r1?.cards?.[0];
  const c2 = r2?.cards?.[0];
  if (!c1 || !c2) return;

  await src.discard([c1]);
  await victim.discard([c2]);

  if (get.color(c1) === get.color(c2) && victim.isIn()) {
    const avail = [c1, c2].filter((c) => get.position(c) === "d" || (ui.discardPile && ui.discardPile.contains(c)));
    if (avail.length) {
      let chosen = avail[0];
      if (avail.length > 1) {
        const pick = await victim.chooseCardButton(avail, 1, true, "跛路（颜色相同）：获得其中一张牌").set("ai", (b) => get.value(b.link, victim)).forResult();
        if (pick && pick.links && pick.links.length) chosen = pick.links[0];
      }
      await victim.gain([chosen], "gain2");
    }
  }
  if (get.suit(c1) === get.suit(c2)) {
    trigger.num++;
    game.log(src, "与", victim, "弃置同花色牌，【跛路】令此次伤害+1");
  }
}

// 苇草【不息火】共用结算（初版均可二选一；修改版严格对应：受到+1 / 造成-1）
async function runBuxihuo(player, trigger, isReceiving) {
  const upgraded = Boolean(player.storage.xymy_buxihuo_upgraded);
  if (!upgraded) {
    const opts = [];
    if (player.countCards("h") > 0) opts.push("弃置一张手牌令伤害-1");
    opts.push("摸一张牌");
    opts.push("cancel2");
    const pick = await player.chooseControl(opts).set("prompt", "不息火：请选择一项").set("ai", () => {
      if (isReceiving && player.countCards("h") > 0 && player.hp <= 2) return "弃置一张手牌令伤害-1";
      return "摸一张牌";
    }).forResult();
    if (!pick || !pick.control || pick.control === "cancel2") return;
    if (pick.control.startsWith("弃置")) {
      const d = await player.chooseToDiscard("h", true, "不息火：弃置一张手牌令此火焰伤害-1").forResult();
      if (d && d.bool) {
        trigger.num--;
        if (trigger.num <= 0) trigger.cancel();
      }
    } else {
      await player.draw(1);
    }
  } else {
    // Q19：修改版斜杠严格对应——受到火伤时可重铸1手牌令之+1；造成火伤时可重铸1手牌令之-1
    if (player.countCards("h") === 0) return;
    const delta = isReceiving ? 1 : -1;
    const tip = isReceiving ? "不息火（修改版）：是否重铸一张手牌令此次受到的火焰伤害+1？" : "不息火（修改版）：是否重铸一张手牌令此次造成的火焰伤害-1？";
    const r = await player.chooseCard("h", tip).set("ai", (c) => {
      if (!isReceiving && get.attitude(player, trigger.player) > 0) return 7 - get.value(c, player);
      return 0;
    }).forResult();
    if (r && r.bool && r.cards && r.cards.length) {
      await player.recast(r.cards);
      trigger.num += delta;
      if (trigger.num <= 0) trigger.cancel();
    }
  }
}

export const terraVictoriaLeithanienSkills = {
  /* ========================================================================
   * 16. 铅踝（xymy_c055）：贯虹 + 跛路
   * ======================================================================== */
  xymy_guanhong: {
    locked: true,
    mod: {
      targetInRange(card) {
        if (lib.xymyIsDamageClassCard(card)) return true;
      },
    },
    ai: {
      unequip: true,
      skillTagFilter(player, tag, arg) {
        return Boolean(arg && arg.card && lib.xymyIsDamageClassCard(arg.card));
      },
    },
    group: ["xymy_guanhong_ignore", "xymy_guanhong_far_mark", "xymy_guanhong_far_dmg"],
  },
  xymy_guanhong_ignore: {
    trigger: { player: "useCardToPlayered" },
    forced: true,
    filter(event) {
      return Boolean(event.card && lib.xymyIsDamageClassCard(event.card));
    },
    async content(event, trigger) {
      const t = trigger.target;
      if (!t || !t.isIn()) return;
      if (!t.hasSkill("xymy_jingyinjia_skill", null, true, false)) {
        t.addTempSkill("qinggang2");
        t.storage.qinggang2 = t.storage.qinggang2 || [];
        t.storage.qinggang2.add(trigger.card);
        t.markSkill("qinggang2");
      }
      t.addTempSkill("xymy_qinggang_noskill", { global: ["damageBefore", "shaHit", "shaMiss", "useCardAfter"] });
    },
  },
  xymy_guanhong_far_mark: {
    trigger: { player: "useCard" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && event.card.name === "sha" && event.targets && event.targets.length);
    },
    async content(event, trigger, player) {
      const far = trigger.targets.filter((t) => t !== player && !player.inRange(t));
      if (far.length) trigger._xymyGuanhongFarTargets = far;
    },
  },
  xymy_guanhong_far_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) {
      const u = event.getParent("useCard");
      return Boolean(u && u._xymyGuanhongFarTargets && u._xymyGuanhongFarTargets.includes(event.player));
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },
  xymy_bolu: {
    group: ["xymy_bolu_src", "xymy_bolu_self"],
  },
  xymy_bolu_src: {
    trigger: { source: "damageBegin2" },
    forced: true,
    filter(event) {
      return Boolean(event.source && event.player && event.source !== event.player && event.source.countCards("he") > 0 && event.player.countCards("he") > 0);
    },
    async content(event, trigger) {
      await runBolu(trigger);
    },
  },
  xymy_bolu_self: {
    trigger: { player: "damageBegin2" },
    forced: true,
    filter(event) {
      return Boolean(event.source && event.player && event.source !== event.player && event.source.countCards("he") > 0 && event.player.countCards("he") > 0);
    },
    async content(event, trigger) {
      await runBolu(trigger);
    },
  },

  /* ========================================================================
   * 17. 维娜·维多利亚（xymy_c056）：威压之势 + 缔誓盟约
   * ======================================================================== */
  xymy_weiya: {
    mod: {
      targetInRange(card, player, target) {
        if (card.name === "sha" && isVinaUnlimitedTarget(player, target)) return true;
      },
      cardUsableTarget(card, player, target) {
        if (card.name === "sha" && isVinaUnlimitedTarget(player, target)) return true;
      },
    },
    ai: {
      unequip: true,
      skillTagFilter(player, tag, arg) {
        if (!arg || arg.name !== "sha") return false;
        return Boolean(player.getEquip(3) || player.getEquip(4));
      },
    },
    group: ["xymy_weiya_mount", "xymy_weiya_weapon"],
  },
  xymy_weiya_mount: {
    trigger: { player: "useCardToPlayered" },
    forced: true,
    filter(event, player) {
      return Boolean(event.card && event.card.name === "sha" && (player.getEquip(3) || player.getEquip(4)));
    },
    async content(event, trigger) {
      const t = trigger.target;
      if (t && t.isIn() && !t.hasSkill("xymy_jingyinjia_skill", null, true, false)) {
        t.addTempSkill("qinggang2");
        t.storage.qinggang2 = t.storage.qinggang2 || [];
        t.storage.qinggang2.add(trigger.card);
        t.markSkill("qinggang2");
      }
      trigger.getParent().xymyIgnoreHujia = true;
    },
  },
  xymy_weiya_weapon: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event, player) {
      return Boolean(event.card && event.card.name === "sha" && player.getEquip(1));
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },
  xymy_dishi: {
    usable: 1,
    trigger: { global: "damageEnd" },
    filter(event, player) {
      const t = event.player;
      if (!t || !t.isIn()) return false;
      const minHp = Math.min(...game.filterPlayer().map((p) => p.hp));
      return t.inRange(player) || t.hp === minHp;
    },
    async cost(event, trigger, player) {
      const t = trigger.player;
      const opts = [
        `摸一张牌（${get.translation(player)}得1护甲）`,
        `获得一点护甲（${get.translation(player)}摸1牌）`,
        `背水：摸1牌且得1护甲（${get.translation(player)}双倍执行任一项）`,
        "cancel2",
      ];
      const pick = await t.chooseControl(opts).set("prompt", `缔誓盟约：选择一项执行`).set("ai", () => {
        if (get.attitude(t, player) > 0) return opts[2];
        if (t.hp <= 1) return opts[1];
        return opts[0];
      }).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      const t = trigger.player;
      const ch = event.cost_data || "";
      if (ch.startsWith("背水")) {
        await t.draw(1);
        if (t.isIn()) await t.changeHujia(1);
        if (!player.isIn()) return;
        const vPick = await player.chooseControl("摸两张牌", "获得两点护甲").set("prompt", "缔誓盟约 · 背水：双倍执行任意一项").set("ai", () => (player.hujia < 4 ? "获得两点护甲" : "摸两张牌")).forResult();
        if (vPick && vPick.control === "获得两点护甲") {
          await player.changeHujia(2);
        } else {
          await player.draw(2);
        }
      } else if (ch.startsWith("摸一张牌")) {
        await t.draw(1);
        if (player.isIn()) await player.changeHujia(1);
      } else {
        await t.changeHujia(1);
        if (player.isIn()) await player.draw(1);
      }
    },
  },

  /* ========================================================================
   * 18. 死芒（xymy_c057）：“生”予祝福 + “死”赋恶诅
   * ======================================================================== */
  xymy_shengyuzhufu: {
    enable: "phaseUse",
    filterTarget(card, player, target) {
      if (target.countCards("h") === 0) return false;
      const used = player.storage.xymy_shengyu_targets || [];
      return !used.includes(target);
    },
    async content(event, trigger, player) {
      const target = event.target;
      player.storage.xymy_shengyu_targets = player.storage.xymy_shengyu_targets || [];
      player.storage.xymy_shengyu_targets.add(target);

      let chosen = null;
      if (target === player) {
        const r = await player.chooseCard("h", true, "“生”予祝福：选择展示你的一张手牌").set("ai", (c) => get.value(c, player)).forResult();
        chosen = r?.cards?.[0];
      } else {
        const r = await player.choosePlayerCard(target, "h", true, "“生”予祝福：选择展示其一张手牌").forResult();
        chosen = r?.cards?.[0];
      }
      if (!chosen) return;
      await target.showCards([chosen], `${get.translation(target)}（“生”予祝福）`);
      if (!target.isIn() || !target.getCards("h").includes(chosen)) return;

      chosen._xymyShengyuEndDiscard = true;
      target.addTempSkill("xymy_shengyu_watch");

      const canUseNow = lib.filter.cardEnabled(chosen, target, "forceEnable") && (lib.card[chosen.name]?.type === "equip" || target.hasUseTarget(chosen, false));
      const opts = [];
      if (canUseNow) opts.push("①无距离次数限制使用之");
      opts.push("②该牌被弃置时须额外弃置一张牌");
      let pick = opts[0];
      if (opts.length > 1) {
        const res = await target.chooseControl(opts).set("prompt", `“生”予祝福：对【${get.translation(chosen)}】选择一项`).set("ai", () => opts[0]).forResult();
        if (res && res.control) pick = res.control;
      }
      if (pick.startsWith("①")) {
        target.addTempSkill("xymy_shengyu_free");
        let usedOk = false;
        try {
          if (lib.card[chosen.name]?.type === "equip") {
            await target.useCard(chosen, target, false);
            usedOk = true;
          } else {
            const u = await target.chooseUseTarget(chosen, true, false).forResult();
            if (u && u.bool) usedOk = true;
          }
        } finally {
          target.removeSkill("xymy_shengyu_free");
        }
        if (usedOk) {
          delete chosen._xymyShengyuEndDiscard;
          return;
        }
      }
      // 选②或未能使用
      chosen._xymyShengyuExtraDiscard = true;
      target.addTempSkill("xymy_shengyu_extra_disc");
    },
    group: ["xymy_shengyuzhufu_reset"],
    ai: {
      order: 7,
      result: {
        target(player, target) {
          return get.attitude(player, target) < 0 ? -1.5 : 0.5;
        },
      },
    },
  },
  xymy_shengyuzhufu_reset: {
    trigger: { player: "phaseUseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_shengyu_targets = [];
    },
  },
  xymy_shengyu_free: {
    charlotte: true,
    mod: {
      targetInRange() { return true; },
      cardUsable() { return Infinity; },
    },
  },
  xymy_shengyu_watch: {
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return player.getCards("h", (c) => c._xymyShengyuEndDiscard).length > 0;
    },
    async content(event, trigger, player) {
      const toDisc = player.getCards("h", (c) => c._xymyShengyuEndDiscard);
      for (const c of toDisc) delete c._xymyShengyuEndDiscard;
      if (toDisc.length) await player.discard(toDisc);
    },
  },
  xymy_shengyu_extra_disc: {
    trigger: { player: "loseAfter", global: ["loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      const pn = event.getParent()?.name || "";
      const isDisc = event.type === "discard" || ["discard", "chooseToDiscard", "discardPlayerCard", "recast"].includes(pn);
      if (!isDisc) return false;
      const evtl = event.getl ? event.getl(player) : null;
      const cs = evtl ? evtl.cards2 : [];
      return Boolean(cs && cs.some((c) => c._xymyShengyuExtraDiscard));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      const hit = (evtl?.cards2 || []).filter((c) => c._xymyShengyuExtraDiscard);
      for (const c of hit) delete c._xymyShengyuExtraDiscard;
      const need = Math.min(hit.length, player.countCards("he"));
      if (need > 0 && player.isIn()) {
        await player.chooseToDiscard("he", need, true, `“生”予祝福：须额外弃置${get.cnNumber(need)}张牌`);
      }
    },
  },
  xymy_sifu: {
    locked: true,
    forced: true,
    silent: true,
    trigger: { global: "phaseAfter" },
    priority: 0, // 每回合结束后（所有座次 phaseEnd 弃牌如【“生”予祝福】均已结算完毕）
    async content(event, trigger, player) {
      const avail = (_status.xymyTurnNonUseDiscards || []).filter((c) => get.position(c) === "d" || get.position(c) === "o" || (ui.discardPile && ui.discardPile.contains(c)));
      if (!avail.length) return;
      player.logSkill("xymy_sifu");
      // Q18：X 为获得之前的当前手牌数；允许选 0 张
      const X = player.countCards("h");
      const pick = await player.chooseCardButton(avail, [1, avail.length], false, `“死”赋恶诅：可获得任意张牌（可取消不拿；若获得 ≥ ${X} 张则须选代价）`).set("ai", (b) => {
        const curSel = (ui.selected.buttons || []).length;
        if (X > 0 && curSel + 1 >= X && player.hp <= 1) return 0;
        return get.value(b.link, player);
      }).forResult();
      const got = (pick && pick.bool && pick.links) ? pick.links.slice() : [];
      if (!got.length) return;

      await player.gain(got, "gain2");
      if (!player.isIn()) return;
      if (got.length >= X) {
        const others = game.filterPlayer((p) => p !== player);
        const drawTargets = Math.min(X, others.length);
        const opts = ["①失去一点体力"];
        if (X === 0 || drawTargets > 0) {
          opts.push(`②令${drawTargets}名其他角色各摸一张牌`);
        }
        let chosen = opts[0];
        if (opts.length > 1) {
          const r = await player.chooseControl(opts).set("prompt", `“死”赋恶诅（获得 ${got.length} ≥ ${X}）：请选择一项执行`).set("ai", () => (player.hp <= 2 || drawTargets <= 1 ? opts[1] : opts[0])).forResult();
          if (r && r.control) chosen = r.control;
        }
        if (chosen.startsWith("①")) {
          await player.loseHp(1);
        } else if (drawTargets > 0) {
          const tRes = await player.chooseTarget(drawTargets, true, `“死”赋恶诅：选择${drawTargets}名其他角色各摸一张牌`, (c, p, t) => t !== p).set("ai", (t) => get.attitude(player, t)).forResult();
          if (tRes && tRes.targets) {
            for (const t of tRes.targets) {
              if (t.isIn()) await t.draw(1);
            }
          }
        }
      }
    },
  },

  /* ========================================================================
   * 19. 苇草（xymy_c058）：不息火 + 非影偶
   * ======================================================================== */
  xymy_buxihuo: {
    group: ["xymy_buxihuo_recv", "xymy_buxihuo_deal"],
  },
  xymy_buxihuo_recv: {
    trigger: { player: "damageBegin3" },
    forced: true,
    filter(event) {
      return Boolean(event.hasNature && event.hasNature("fire"));
    },
    async content(event, trigger, player) {
      await runBuxihuo(player, trigger, true);
    },
  },
  xymy_buxihuo_deal: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) {
      return Boolean(event.hasNature && event.hasNature("fire"));
    },
    async content(event, trigger, player) {
      await runBuxihuo(player, trigger, false);
    },
  },
  xymy_feiyingou: {
    dutySkill: true,
    enable: "phaseUse",
    usable: 1,
    position: "he",
    filterCard(card) {
      return get.color(card) === "black";
    },
    viewAs: { name: "xymy_chuqibuyi" },
    viewAsFilter(player) {
      return !player.storage.xymy_feiyingou_done && player.countCards("he", { color: "black" }) > 0;
    },
    check(card) {
      return 7 - get.value(card);
    },
    group: ["xymy_feiyingou_fire", "xymy_feiyingou_track"],
  },
  xymy_feiyingou_fire: {
    trigger: { source: "damageBefore" },
    forced: true,
    filter(event, player) {
      return Boolean(!player.storage.xymy_feiyingou_done && event.card && get.color(event.card) === "black" && !(event.hasNature && event.hasNature("fire")));
    },
    async content(event, trigger) {
      game.setNature(trigger, "fire");
    },
  },
  xymy_feiyingou_track: {
    trigger: { global: "damageEnd" },
    forced: true,
    filter(event, player) {
      return Boolean(!player.storage.xymy_feiyingou_done && event.player && event.player !== player);
    },
    async content(event, trigger, player) {
      player.storage.xymy_fyo_otherDmg = player.storage.xymy_fyo_otherDmg || [];
      player.storage.xymy_fyo_selfElem = player.storage.xymy_fyo_selfElem || [];
      const victim = trigger.player;
      if (trigger.source !== player) {
        player.storage.xymy_fyo_otherDmg.add(victim);
      } else if (trigger.hasNature && trigger.hasNature()) {
        player.storage.xymy_fyo_selfElem.add(victim);
      }
      const others = game.filterPlayer((p) => p !== player);
      if (!others.length) return;

      const isSuccess = others.every((p) => player.storage.xymy_fyo_otherDmg.includes(p));
      const isFail = others.every((p) => player.storage.xymy_fyo_selfElem.includes(p));
      if (isSuccess) {
        player.storage.xymy_feiyingou_done = "success";
        await player.removeSkill("xymy_feiyingou");
        game.log(player, "使命技【非影偶】成功！");
        await player.recover(2);
        if (player.isIn()) {
          const tRes = await player.chooseTarget([1, Math.min(2, game.countPlayer())], "非影偶（成功）：选择至多两名角色各造成1点火焰伤害").set("ai", (t) => get.damageEffect(t, player, player, "fire")).forResult();
          if (tRes && tRes.bool && tRes.targets) {
            for (const t of tRes.targets) {
              if (t.isIn()) await t.damage(1, "fire", player);
            }
          }
        }
      } else if (isFail) {
        player.storage.xymy_feiyingou_done = "fail";
        await player.removeSkill("xymy_feiyingou");
        game.log(player, "使命技【非影偶】失败！体力上限+1并修改【不息火】");
        await player.gainMaxHp(1);
        player.storage.xymy_buxihuo_upgraded = true;
      }
    },
  },

  /* ========================================================================
   * 20. 戴菲恩（xymy_c059）：旧识新交 + 挥斩敌愁
   * ======================================================================== */
  xymy_jiushi: {
    enable: "phaseUse",
    filter(event, player) {
      return !player.hasSkill("xymy_jiushi_disabled", null, true, false);
    },
    filterTarget: true,
    async content(event, trigger, player) {
      const target = event.target;
      const hitList = player.storage.xymy_jiushi_hit_turn || [];
      const alreadyHit = hitList.includes(target) || player.getHistory("sourceDamage", (e) => e.player === target).length > 0;
      hitList.add(target);
      player.storage.xymy_jiushi_hit_turn = hitList;

      await target.draw(1);
      if (target.isIn() && player.isIn()) {
        const opts = [];
        if (target.countCards("he") >= 2) opts.push(`交给${get.translation(player)}两张牌`);
        opts.push("令自己所有技能失效至回合结束");
        let chosen = opts[0];
        if (opts.length > 1) {
          const r = await target.chooseControl(opts).set("prompt", "旧识新交：请选择一项").set("ai", () => (get.attitude(target, player) > 0 ? opts[0] : opts[1])).forResult();
          if (r && r.control) chosen = r.control;
        }
        if (chosen.startsWith("交给")) {
          const g = await target.chooseCard("he", 2, true, `旧识新交：请交给${get.translation(player)}两张牌`).set("ai", (c) => 7 - get.value(c, target)).forResult();
          if (g && g.cards && g.cards.length) {
            if (target !== player) {
              await target.give(g.cards, player);
            } else {
              game.log(player, "将两张牌交给了自己");
            }
          }
        } else {
          target.addTempSkill("xymy_jiushi_seal");
        }
      }

      if (alreadyHit && player.isIn()) {
        await player.draw(3);
        player.addTempSkill("xymy_jiushi_disabled");
      }
    },
    group: ["xymy_jiushi_reset"],
    ai: {
      order: 8,
      result: {
        target(player, target) {
          return target === player ? 0.2 : -1.5;
        },
      },
    },
  },
  xymy_jiushi_reset: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_jiushi_hit_turn = [];
    },
  },
  xymy_jiushi_disabled: {
    mark: true,
    marktext: "交",
    intro: { content: "旧识新交：本回合内已失效。" },
  },
  xymy_jiushi_seal: {
    mark: true,
    marktext: "封",
    intro: { content: "旧识新交：所有非锁定/武将技能失效至本回合结束。" },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill) {
      if (skill === "xymy_jiushi_seal" || skill === "xymy_jingyinjia_skill" || skill === "xymy_jingyinjia_draw") return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte || info.equipSkill) return false;
      return true;
    },
  },

  xymy_huizhan: {
    trigger: { player: "useCard" },
    filter(event) {
      return Boolean(event.targets && event.targets.some((t) => isDelphineTarget(t)));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`挥斩敌愁：是否进行一次判定（点数不小于${get.number(trigger.card) || 0}可伤+1或变为刺【杀】，未造伤则获得判定牌）？`).set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const j = await player.judge().forResult();
      if (j && j.card) {
        trigger._xymyHuizhanJudgeCards = trigger._xymyHuizhanJudgeCards || [];
        trigger._xymyHuizhanJudgeCards.push({ player, card: j.card });
      }
      const cardNum = get.number(trigger.card) || 0;
      if (j && (j.number || 0) >= cardNum && player.isIn()) {
        const pick = await player.chooseControl("令此牌伤害+1", "将此牌变为刺【杀】", "cancel2").set("prompt", `挥斩敌愁（判定 ${j.number} ≥ ${cardNum}）：选择一项`).set("ai", () => {
          return lib.xymyIsDamageClassCard(trigger.card) ? "令此牌伤害+1" : "将此牌变为刺【杀】";
        }).forResult();
        if (pick && pick.control === "令此牌伤害+1") {
          trigger._xymyHuizhanDmgPlus = (trigger._xymyHuizhanDmgPlus || 0) + 1;
        } else if (pick && pick.control === "将此牌变为刺【杀】") {
          const suit = get.suit(trigger.card);
          const num = get.number(trigger.card);
          trigger.card = get.autoViewAs({ name: "sha", nature: "stab", suit, number: num }, trigger.cards || []);
          trigger.customArgs = trigger.customArgs || {};
          game.log(player, "发动【挥斩敌愁】将此牌变为刺【杀】");
        }
      }
    },
    group: ["xymy_huizhan_dmg", "xymy_huizhan_after"],
  },
  xymy_huizhan_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) {
      return Boolean(event.getParent("useCard")?._xymyHuizhanDmgPlus);
    },
    async content(event, trigger) {
      trigger.num += trigger.getParent("useCard")._xymyHuizhanDmgPlus;
    },
  },
  xymy_huizhan_after: {
    trigger: { player: "useCardAfter" },
    forced: true,
    filter(event, player) {
      if (event._xymyDealtDamage) return false;
      return Boolean(event._xymyHuizhanJudgeCards && event._xymyHuizhanJudgeCards.some((x) => x.player === player));
    },
    async content(event, trigger, player) {
      const list = trigger._xymyHuizhanJudgeCards.filter((x) => x.player === player).map((x) => x.card);
      const avail = list.filter((c) => get.position(c) === "d" || (ui.discardPile && ui.discardPile.contains(c)));
      if (avail.length) await player.gain(avail, "gain2");
    },
  },

  /* ========================================================================
   * 21. 海蒂（xymy_c060）：“一千封信” + 虚构故事·锈城
   * ======================================================================== */
  xymy_yiqianfengxin: {
    locked: true,
    marktext: "信",
    intro: {
      content: "expansion",
      markcount: "expansion",
    },
    group: ["xymy_yiqian_round", "xymy_yiqian_pop"],
  },
  xymy_yiqian_round: {
    trigger: { global: "roundStart" },
    forced: true,
    async content(event, trigger, player) {
      const ring = lib.xymyGetSeatRing();
      for (const cur of ring) {
        if (!cur.isIn() || !player.isIn() || cur.countCards("he") === 0) continue;
        const r = await cur.chooseCard(
          "he",
          [1, cur.countCards("he")],
          false,
          `“一千封信”：可将任意张牌置于${get.translation(player)}武将牌上（若放牌则摸一张牌，可取消不放）`
        ).set("ai", (c) => {
          if (get.attitude(cur, player) <= 0) return 0;
          if ((ui.selected.cards || []).length >= 1) return 0;
          return 5 - get.value(c, cur);
        }).forResult();
        if (r && r.bool && r.cards && r.cards.length) {
          await player.addToExpansion(r.cards, cur, "give").set("gaintag", ["xymy_yiqianfengxin"]);
          if (cur.isIn()) await cur.draw(1);
        }
      }
    },
  },
  xymy_yiqian_pop: {
    trigger: { player: ["phaseUseBegin", "phaseJieshuBegin", "dyingBegin"] },
    forced: true,
    filter(event, player) {
      return player.getExpansions("xymy_yiqianfengxin").length > 0;
    },
    async content(event, trigger, player) {
      const exps = player.getExpansions("xymy_yiqianfengxin");
      if (!exps.length) return;
      const pick = await player.chooseCardButton(
        exps,
        [1, exps.length],
        false,
        "“一千封信”：可移去任意张“信”并摸其中一级类型种数的牌（可取消不移）"
      ).set("ai", (b) => {
        const chosenTypes = new Set((ui.selected.buttons || []).map((x) => lib.xymyGetPrimaryType(x.link)));
        const tp = lib.xymyGetPrimaryType(b.link);
        return chosenTypes.has(tp) ? 0 : 8;
      }).forResult();
      const chosen = (pick && pick.bool && pick.links) ? pick.links.slice() : [];
      if (!chosen.length) return;
      const types = new Set(chosen.map((c) => lib.xymyGetPrimaryType(c)).filter(Boolean)).size;
      await player.loseToDiscardpile(chosen);
      if (types > 0 && player.isIn()) await player.draw(types);
    },
  },
  xymy_xiucheng: {
    trigger: { player: "damageEnd" },
    getIndex(event) {
      return event.num;
    },
    filter(event, player) {
      const src = event.source;
      if (!src || !src.isIn()) return false;
      return src.hp > player.hp || src.countCards("h") > player.countCards("h");
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`虚构故事·锈城：是否令${get.translation(trigger.source)}选择失1血、放1手牌或摸1后令你挑1手牌置于武将牌上？`).set("ai", () => get.attitude(player, trigger.source) <= 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const src = trigger.source;
      if (!src || !src.isIn()) return;
      const opts = ["①失去1点体力"];
      if (src.countCards("h") > 0) opts.push("②将一张手牌置于海蒂武将牌上");
      opts.push("③摸一张牌，令海蒂观看手牌并选一张置于武将牌上");
      const pick = await src.chooseControl(opts).set("prompt", "虚构故事·锈城：请选择一项").set("ai", () => opts[opts.length - 1]).forResult();
      const ch = pick?.control || opts[0];
      if (ch.startsWith("①")) {
        await src.loseHp(1);
      } else if (ch.startsWith("②")) {
        const r = await src.chooseCard("h", true, `虚构故事·锈城：选择一张手牌置于${get.translation(player)}武将牌上`).set("ai", (c) => 7 - get.value(c, src)).forResult();
        if (r && r.cards && r.cards.length) {
          await player.addToExpansion(r.cards, src, "give").set("gaintag", ["xymy_yiqianfengxin"]);
        }
      } else {
        await src.draw(1);
        if (src.isIn() && player.isIn() && src.countCards("h") > 0) {
          const r = await player.choosePlayerCard(src, "h", true, "visible", `虚构故事·锈城：观看${get.translation(src)}手牌并选择一张置于你武将牌上`).forResult();
          if (r && r.cards && r.cards.length) {
            await player.addToExpansion(r.cards, src, "give").set("gaintag", ["xymy_yiqianfengxin"]);
          }
        }
      }
    },
  },

  /* ========================================================================
   * 22. 折光（xymy_c061）：预先告知 + 鉴定师的手段
   * ======================================================================== */
  xymy_yuxiangaozhi: {
    enable: "phaseUse",
    filter(event, player) {
      const used = player.storage.xymy_yuxian_used || {};
      return !used.opt1 || !used.opt2;
    },
    async content(event, trigger, player) {
      player.storage.xymy_yuxian_used = player.storage.xymy_yuxian_used || {};
      const used = player.storage.xymy_yuxian_used;
      const opts = [];
      if (!used.opt1) opts.push("①手牌数最大的角色弃置两张牌");
      if (!used.opt2) opts.push("②手牌数最小的角色摸两张牌");
      opts.push("cancel2");

      const pick = await player.chooseControl(opts).set("prompt", "预先告知：每项出牌阶段各限一次").set("ai", () => opts[0]).forResult();
      if (!pick || !pick.control || pick.control === "cancel2") return;

      const alive = game.filterPlayer();
      if (pick.control.startsWith("①")) {
        used.opt1 = true;
        const maxH = Math.max(...alive.map((p) => p.countCards("h")));
        const cands = alive.filter((p) => p.countCards("h") === maxH);
        let target = cands[0];
        if (cands.length > 1) {
          const tRes = await player.chooseTarget(true, "预先告知 ①：选择一名手牌数最大的角色", (c, p, t) => cands.includes(t)).set("ai", (t) => (t === player ? 2 : -get.attitude(player, t))).forResult();
          if (tRes && tRes.targets && tRes.targets.length) target = tRes.targets[0];
        }
        if (!target || !target.isIn()) return;
        if (target === player && player.countCards("he") > 0 && game.countPlayer((p) => p !== player) > 0) {
          const sw = await player.chooseControl("改为交出两张牌", "正常弃置两张牌").set("prompt", "预先告知 ①：目标为你，可改为交出两张牌（可分给1至2名其他角色）").set("ai", () => "改为交出两张牌").forResult();
          if (sw && sw.control === "改为交出两张牌") {
            const totalGive = Math.min(2, player.countCards("he"));
            for (let i = 0; i < totalGive && player.isIn() && player.countCards("he") > 0; i++) {
              const gRes = await player.chooseCardTarget({
                position: "he",
                forced: true,
                filterTarget: (c, p, t) => t !== p,
                prompt: `预先告知 ①：交出第 ${i + 1}/${totalGive} 张牌给一名其他角色`,
                ai1: (c) => 7 - get.value(c, player),
                ai2: (t) => get.attitude(player, t),
              }).forResult();
              if (gRes && gRes.bool && gRes.cards && gRes.targets && gRes.targets.length) {
                await player.give(gRes.cards, gRes.targets[0]);
              }
            }
            return;
          }
        }
        const n = Math.min(2, target.countCards("he"));
        if (n > 0) await target.chooseToDiscard("he", n, true, "预先告知 ①：请弃置两张牌");
      } else {
        used.opt2 = true;
        const minH = Math.min(...alive.map((p) => p.countCards("h")));
        const cands = alive.filter((p) => p.countCards("h") === minH);
        let target = cands[0];
        if (cands.length > 1) {
          const tRes = await player.chooseTarget(true, "预先告知 ②：选择一名手牌数最小的角色", (c, p, t) => cands.includes(t)).set("ai", (t) => (t === player ? 5 : get.attitude(player, t))).forResult();
          if (tRes && tRes.targets && tRes.targets.length) target = tRes.targets[0];
        }
        if (!target || !target.isIn()) return;
        const othersWithCards = game.filterPlayer((p) => p !== player && p.countCards("he") > 0);
        if (target === player && othersWithCards.length > 0) {
          const sw = await player.chooseControl("改为获得至多两名角色各一张牌", "正常摸两张牌").set("prompt", "预先告知 ②：目标为你，可改为获得至多两名角色各一张牌").set("ai", () => "改为获得至多两名角色各一张牌").forResult();
          if (sw && sw.control === "改为获得至多两名角色各一张牌") {
            const tRes = await player.chooseTarget([1, Math.min(2, othersWithCards.length)], true, "预先告知 ②：选择至多两名其他角色，各获得其一张牌", (c, p, t) => t !== p && t.countCards("he") > 0).set("ai", (t) => -get.attitude(player, t)).forResult();
            if (tRes && tRes.targets) {
              for (const t of tRes.targets) {
                if (t.isIn() && t.countCards("he") > 0) await player.gainPlayerCard(t, "he", true);
              }
            }
            return;
          }
        }
        await target.draw(2);
      }
    },
    group: ["xymy_yuxiangaozhi_reset"],
    ai: {
      order: 8,
      result: { player: 2 },
    },
  },
  xymy_yuxiangaozhi_reset: {
    trigger: { player: "phaseUseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_yuxian_used = {};
    },
  },
  xymy_jiandingshi: {
    locked: true,
    group: ["xymy_jiandingshi_gain", "xymy_jiandingshi_lose"],
  },
  xymy_jiandingshi_gain: {
    trigger: { player: "gainAfter", global: ["loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      if (!_status.gameStarted || !game.roundNumber) return false;
      const gs = lib.xymyGetGainedCards(event, player);
      if (!gs || !gs.length) return false;
      return !event.getParent("phaseDraw", true) || _status.currentPhase !== player;
    },
    async content(event, trigger, player) {
      player.addTempSkill("xymy_jiandingshi_free");
    },
  },
  xymy_jiandingshi_free: {
    mark: true,
    marktext: "鉴",
    intro: { content: "鉴定师的手段：本回合使用牌无距离和次数限制。" },
    mod: {
      targetInRange() { return true; },
      cardUsable() { return Infinity; },
    },
  },
  xymy_jiandingshi_lose: {
    trigger: { player: "loseAfter", global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"] },
    forced: true,
    filter(event, player) {
      if (!_status.gameStarted || !game.roundNumber) return false;
      const evtl = event.getl ? event.getl(player) : null;
      if (!evtl || !evtl.cards2 || !evtl.cards2.length) return false;
      if (event.getParent("phaseDiscard", true) && _status.currentPhase === player) return false;
      if (event.type === "use" || event.type === "respond" || event.type === "equip") return false;
      const pn = event.getParent()?.name || "";
      if (pn === "useCard" || pn === "respond") return false;
      return true;
    },
    async content(event, trigger, player) {
      await player.recover(1);
      if (player.isIn()) await player.draw(1);
    },
  },

  /* ========================================================================
   * 23. 止颂（xymy_c062）：砺刃 + 苦修
   * ======================================================================== */
  xymy_liren: {
    locked: true,
    trigger: { player: "damageEnd" },
    forced: true,
    getIndex(event) {
      return event.num;
    },
    async content(event, trigger, player) {
      // Q23：三个独立的“下次”蓄力（各上限 +5）
      if (player.countMark("xymy_liren_dmg") < 5) player.addMark("xymy_liren_dmg", 1);
      if (player.countMark("xymy_liren_draw") < 5) player.addMark("xymy_liren_draw", 1);
      if (player.countMark("xymy_liren_armor") < 5) player.addMark("xymy_liren_armor", 1);
    },
    group: ["xymy_liren_use_dmg", "xymy_liren_use_draw", "xymy_liren_use_gain", "xymy_liren_use_armor"],
  },
  xymy_liren_dmg: {
    marktext: "刃伤",
    xymyMarkCap: 5,
    intro: { content: (st, p) => `砺刃蓄力：下次造成伤害 +${p.countMark("xymy_liren_dmg")}（上限5）。` },
  },
  xymy_liren_draw: {
    marktext: "刃牌",
    xymyMarkCap: 5,
    intro: { content: (st, p) => `砺刃蓄力：下次获得牌数 +${p.countMark("xymy_liren_draw")}（上限5）。` },
  },
  xymy_liren_armor: {
    marktext: "刃甲",
    xymyMarkCap: 5,
    intro: { content: (st, p) => `砺刃蓄力：下次获得护甲值 +${p.countMark("xymy_liren_armor")}（上限5）。` },
  },
  xymy_liren_use_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event, player) {
      return player.countMark("xymy_liren_dmg") > 0;
    },
    async content(event, trigger, player) {
      const n = player.countMark("xymy_liren_dmg");
      player.removeMark("xymy_liren_dmg", n);
      trigger.num += n;
    },
  },
  xymy_liren_use_draw: {
    trigger: { player: "drawBegin" },
    forced: true,
    filter(event, player) {
      return !event._xymyLirenBonusDraw && event.num > 0 && player.countMark("xymy_liren_draw") > 0;
    },
    async content(event, trigger, player) {
      const n = player.countMark("xymy_liren_draw");
      player.removeMark("xymy_liren_draw", n);
      trigger.num += n;
    },
  },
  xymy_liren_use_gain: {
    trigger: { player: "gainAfter", global: ["loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      if (!_status.gameStarted || !game.roundNumber) return false;
      if (event.getParent("draw", true) || event.getParent("xymy_liren_use_gain", true)) return false;
      const gs = lib.xymyGetGainedCards(event, player);
      return Boolean(gs && gs.length > 0 && player.countMark("xymy_liren_draw") > 0);
    },
    async content(event, trigger, player) {
      const n = player.countMark("xymy_liren_draw");
      player.removeMark("xymy_liren_draw", n);
      const next = player.draw(n);
      next._xymyLirenBonusDraw = true;
      await next;
    },
  },
  // priority 250 高于全局护甲上限 _xymy_hujia_cap(200)，保证叠加后仍遵循护甲上限5
  xymy_liren_use_armor: {
    trigger: { player: "changeHujiaBefore" },
    priority: 250,
    forced: true,
    filter(event, player) {
      return event.num > 0 && player.countMark("xymy_liren_armor") > 0;
    },
    async content(event, trigger, player) {
      const n = player.countMark("xymy_liren_armor");
      player.removeMark("xymy_liren_armor", n);
      trigger.num += n;
    },
  },

  xymy_kuxiu: {
    group: ["xymy_kuxiu_dmg", "xymy_kuxiu_disc"],
  },
  xymy_kuxiu_dmg: {
    trigger: { global: "damageBegin4" },
    filter(event) {
      return event.num > 1 && !event._xymyFromKuxiu;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`苦修：是否受到1点无来源伤害以防止${get.translation(trigger.player)}此次受到的${trigger.num}点伤害？`).set("ai", () => get.attitude(player, trigger.player) > 0 && player.hp > 1).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      trigger.cancel();
      const next = player.damage(1, "nosource");
      next._xymyFromKuxiu = true;
      await next;
      if (!player.isIn()) return;
      const minHp = Math.min(...game.filterPlayer().map((p) => p.hp));
      if (player.hp === minHp) {
        await player.draw(2);
        if (player.isIn()) await player.changeHujia(1);
      }
    },
  },
  xymy_kuxiu_disc: {
    trigger: { global: "discardBefore" },
    filter(event) {
      return Boolean(event.cards && event.cards.length > 1 && lib.xymyIsPassiveDiscard(event));
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`苦修：是否受到1点无来源伤害以防止${get.translation(trigger.player)}被动弃置${trigger.cards.length}张牌？`).set("ai", () => get.attitude(player, trigger.player) > 0 && player.hp > 1).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      trigger.cancel();
      const next = player.damage(1, "nosource");
      next._xymyFromKuxiu = true;
      await next;
      if (!player.isIn()) return;
      const minHp = Math.min(...game.filterPlayer().map((p) => p.hp));
      if (player.hp === minHp) {
        await player.draw(2);
        // 止颂【苦修】被动弃置分支明写“恢复1点溢出体力”
        if (player.isIn()) await lib.xymyRecoverOverflow(player, 1);
      }
    },
  },
};

export const terraVictoriaLeithanienTranslate = {
  xymy_guanhong: "贯虹",
  xymy_guanhong_ignore: "贯虹",
  xymy_guanhong_far_mark: "贯虹",
  xymy_guanhong_far_dmg: "贯虹",
  xymy_guanhong_info: "锁定技，你使用的伤害类牌无距离限制，无视目标防具和技能，对攻击范围外的角色使用的【杀】伤害+1。",
  xymy_bolu: "跛路",
  xymy_bolu_src: "跛路",
  xymy_bolu_self: "跛路",
  xymy_bolu_info: "你造成或受到伤害时，伤害来源可以与受伤角色各同时弃置一张牌，若颜色相同，受伤角色获得其中一张，若花色相同，则伤害+1。",

  xymy_weiya: "威压之势",
  xymy_weiya_mount: "威压之势",
  xymy_weiya_weapon: "威压之势",
  xymy_weiya_info: "你对攻击范围内角色数大于1的其他角色使用【杀】无距离或次数限制，你坐骑/武器区域有牌时使用的【杀】无视防具与护甲/伤害+1。",
  xymy_dishi: "缔誓盟约",
  xymy_dishi_info: "回合技，攻击范围内含你或体力值最少的角色受到伤害后，其可摸一张牌或者获得一点护甲，然后你执行另一项。背水：你双倍执行任意一项。",

  xymy_shengyuzhufu: "“生”予祝福",
  xymy_shengyuzhufu_reset: "“生”予祝福",
  xymy_shengyu_free: "“生”予祝福",
  xymy_shengyu_watch: "“生”予祝福",
  xymy_shengyu_extra_disc: "“生”予祝福",
  xymy_shengyuzhufu_info: "出牌阶段每名角色限一次，你可展示一名角色一张手牌并令其于当前回合结束时弃置之，然后其选择一项：①无距离次数限制的使用之；②该牌被弃置时须额外弃置一张牌。",
  xymy_sifu: "“死”赋恶诅",
  xymy_sifu_info: "锁定技，每回合结束后，你获得任意张当前回合不因使用或打出而进入弃牌堆的牌，若获得数量不小于X，你须：①失去一点体力；②令X名其他角色各摸一张牌。（X为你当前手牌数）",

  xymy_buxihuo: "不息火",
  xymy_buxihuo_recv: "不息火",
  xymy_buxihuo_deal: "不息火",
  xymy_buxihuo_info: "你受到/造成火焰伤害时，可弃置一张手牌令之-1，或者摸一张牌。（修改后：你受到/造成火焰伤害时，可重铸一张手牌令之+1/-1。）",
  xymy_feiyingou: "非影偶",
  xymy_feiyingou_fire: "非影偶",
  xymy_feiyingou_track: "非影偶",
  xymy_feiyingou_info: "使命技，你的黑色牌造成伤害时，改为火焰伤害，且出牌阶段限一次，你可将一张黑色牌视为【出其不意】使用；若其他角色均受到过来源：成功，不为你的伤害，你恢复2点体力后对至多两名角色各造成一点火焰伤害；失败，为你的属性伤害，你的体力上限+1并修改『不息火』。",

  xymy_jiushi: "旧识新交",
  xymy_jiushi_reset: "旧识新交",
  xymy_jiushi_disabled: "旧识新交失效",
  xymy_jiushi_disabled_info: "旧识新交本回合已失效。",
  xymy_jiushi_seal: "旧识新交（封技）",
  xymy_jiushi_seal_info: "旧识新交：技能失效至本回合结束。",
  xymy_jiushi_info: "出牌阶段，你可令一名角色摸一张牌，其选择交给你两张牌或令其技能失效至回合结束；若你已对其发动过『旧识新交』或造成过伤害，你摸三张牌后此技能本回合失效。",
  xymy_huizhan: "挥斩敌愁",
  xymy_huizhan_dmg: "挥斩敌愁",
  xymy_huizhan_after: "挥斩敌愁",
  xymy_huizhan_info: "你对有失效技能或体力值手牌数有之一最多的角色使用牌时，可进行一次判定，若点数不小于使用牌，你可令之伤害+1或使用牌变为刺【杀】，结束后若未造成伤害，你获得判定牌。",

  xymy_yiqianfengxin: "“一千封信”",
  xymy_yiqian_round: "“一千封信”",
  xymy_yiqian_pop: "“一千封信”",
  xymy_yiqianfengxin_info: "锁定技，每轮开始时，每名角色将任意数量的牌置于你武将牌上，因此失去牌的角色摸一张牌；你的出牌或结束阶段开始时，或者你进入濒死状态时，移去你武将牌上任意数量的牌并摸其中种类数量的牌。",
  xymy_xiucheng: "虚构故事·锈城",
  xymy_xiucheng_info: "你每受到1点伤害时，若伤害来源体力值或手牌数大于你，你可令其选择一项：①失去1点体力；②将一张手牌置于你武将牌上；③摸一张牌，你观看其手牌并选择一张置于你武将牌上。",

  xymy_yuxiangaozhi: "预先告知",
  xymy_yuxiangaozhi_reset: "预先告知",
  xymy_yuxiangaozhi_info: "出牌阶段每项各限一次，你可令手牌数：①最大的角色弃置两张牌；②最小的角色摸两张牌。若技能目标为你，则可改为①交出两张牌；②获得至多两名角色各一张牌。",
  xymy_jiandingshi: "鉴定师的手段",
  xymy_jiandingshi_gain: "鉴定师的手段",
  xymy_jiandingshi_lose: "鉴定师的手段",
  xymy_jiandingshi_free: "鉴定师的手段",
  xymy_jiandingshi_free_info: "本回合使用牌无距离和次数限制。",
  xymy_jiandingshi_info: "锁定技，你在摸牌阶段外获得牌后，本回合你使用牌无距离次数限制；弃牌阶段外不因使用或打出失去牌后，恢复1点体力并摸一张牌。",

  xymy_liren: "砺刃",
  xymy_liren_dmg: "砺刃（伤害）",
  xymy_liren_dmg_info: "下次造成的伤害增加此标记数量（至多+5）。",
  xymy_liren_draw: "砺刃（摸牌）",
  xymy_liren_draw_info: "下次获得的牌数增加此标记数量（至多+5）。",
  xymy_liren_armor: "砺刃（护甲）",
  xymy_liren_armor_info: "下次获得的护甲值增加此标记数量（至多+5）。",
  xymy_liren_use_dmg: "砺刃",
  xymy_liren_use_draw: "砺刃",
  xymy_liren_use_gain: "砺刃",
  xymy_liren_use_armor: "砺刃",
  xymy_liren_info: "锁定技，你每受到1点伤害后，下次造成的伤害+1，获得牌数和护甲值+1。（至多+5）",
  xymy_kuxiu: "苦修",
  xymy_kuxiu_dmg: "苦修",
  xymy_kuxiu_disc: "苦修",
  xymy_kuxiu_info: "有角色受到大于1的伤害/须被动弃置大于1张牌时，你可受到1点无来源伤害并防止之，若此时你的体力值为全场最小，则摸两张牌并获得1点护甲/恢复1点溢出体力。",
};

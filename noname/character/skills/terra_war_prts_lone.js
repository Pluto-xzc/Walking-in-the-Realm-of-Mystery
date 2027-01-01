import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉：连绵战火 + PRTS + 独行之人（8名武将）
 * xymy_c019 伊内丝（屏息聚影、暗夜无明）
 * xymy_c020 隐德来希（独行的航船、血与泪的结晶）
 * xymy_c021 普瑞赛斯（无穷极内化、无受限演变）
 * xymy_c022 杜卡雷（沉沦之殁、鸩饮生灵）
 * xymy_c023 奎隆，摩诃萨埵权化（逐心、求行）
 * xymy_c024 奎萨图什塔（策尽权衡谋求、妄取轮回永恒）
 * xymy_c025 特雷西斯（折存续之权、染生灵之悲）
 * xymy_c026 安多恩（独行求道之途、孤葬不尽之途）
 */

function extractCards(res) {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.cards)) return res.cards;
  return [];
}

function getPrimaryType(card) {
  if (lib.xymyGetPrimaryType) return lib.xymyGetPrimaryType(card);
  if (!card) return null;
  const t = get.type(card);
  if (t === "basic") return "basic";
  if (t === "trick" || t === "delay") return "trick";
  if (t === "equip") return "equip";
  return null;
}

function getRawPrimaryType(card) {
  if (lib.xymyGetRawPrimaryType) return lib.xymyGetRawPrimaryType(card);
  if (!card || !card.name) return null;
  const t = lib.card && lib.card[card.name] ? lib.card[card.name].type : null;
  if (t === "basic") return "basic";
  if (t === "trick" || t === "delay") return "trick";
  if (t === "equip") return "equip";
  return null;
}

function isInstantCard(card) {
  if (lib.xymyIsInstantCard) return lib.xymyIsInstantCard(card);
  if (!card) return false;
  const t = get.type(card);
  return t === "basic" || t === "trick";
}

function isDamageClassCard(card) {
  if (lib.xymyIsDamageClassCard) return lib.xymyIsDamageClassCard(card);
  if (!card || get.type(card) === "xymy_blessing") return false;
  return Boolean(get.tag(card, "damage"));
}

function isYing(card, player) {
  if (lib.xymyIsYing) return lib.xymyIsYing(card, player);
  return Boolean(card && (card.name === "xymy_ying" || get.name(card, player) === "xymy_ying"));
}

function createYingCard() {
  if (lib.xymyCreateYingCard) return lib.xymyCreateYingCard();
  const c = game.createCard2("xymy_ying", "spade", 1);
  c.destroyed = "discardPile";
  c._xymyIsYing = true;
  return c;
}

async function drawCrystalCards(player, num) {
  if (!player || !player.isIn() || !num || num <= 0) return [];
  const res = await player.draw(num).forResult();
  const cards = extractCards(res);
  for (const c of cards) {
    if (get.itemtype(c) === "card" && get.owner(c) === player && get.position(c) === "h") {
      if (c.addGaintag) c.addGaintag("xymy_xueyulei_card");
      c.color = "red";
      c._xymyCrystalOwner = player;
    }
  }
  return cards;
}

function getYanbianTurnState(player) {
  const phaseNum = game.phaseNumber || 0;
  if (!player.storage.xymy_yanbian_turn || player.storage.xymy_yanbian_turn.phase !== phaseNum) {
    player.storage.xymy_yanbian_turn = { phase: phaseNum, counts: { basic: 0, trick: 0, equip: 0 } };
  }
  return player.storage.xymy_yanbian_turn;
}

function isCardConvertedOrCreated(event) {
  if (!event || !event.card) return false;
  if (event.skill) return true;
  if (!event.cards || event.cards.length === 0) return true;
  if (event.cards.length !== 1) return true;
  if (event.cards[0].name !== event.card.name) return true;
  return false;
}

async function checkDukaleiRelation(player) {
  if (!player || !player.isIn() || !player.hasSkill("xymy_chenlunzhimo")) return;
  if (player._xymyChenlunChecking) return;
  player._xymyChenlunChecking = true;
  try {
    let guard = 0;
    while (player.isIn() && guard < 12) {
      guard++;
      const exps = player.getExpansions("xymy_chenlunzhimo");
      const newRel = Math.sign(exps.length - player.hp);
      if (player.storage.xymy_chenlun_rel === undefined) {
        player.storage.xymy_chenlun_rel = newRel;
        break;
      }
      if (newRel === player.storage.xymy_chenlun_rel) break;
      player.storage.xymy_chenlun_rel = newRel;
      if (!exps.length) continue;
      game.log(player, "武将牌上牌数与体力值的关系发生变化，触发【沉沦之殁】！");
      const pick = await player.chooseCardButton(
        exps,
        [1, exps.length],
        true,
        "沉沦之殁：展示并弃置武将牌上任意数量的牌，并摸其中红色牌数量的牌"
      ).set("ai", (btn) => {
        return get.color(btn.link) === "red" ? 10 : 2;
      }).forResult();
      const chosen = (pick && pick.bool && pick.links && pick.links.length) ? pick.links.slice() : [exps[0]];
      await player.showCards(chosen, `${get.translation(player)}发动【沉沦之殁】展示`);
      const redCount = chosen.filter((c) => get.color(c) === "red").length;
      await player.loseToDiscardpile(chosen);
      if (redCount > 0 && player.isIn()) {
        await player.draw(redCount);
      }
    }
  } finally {
    player._xymyChenlunChecking = false;
  }
}

async function runQiuxingPindian(player, watchEvt) {
  if (!player || !player.isIn() || player.countCards("h") === 0) return;
  const pick = await player.chooseCard("h", true, "求行：选择一张手牌与牌堆顶拼点").set("ai", (c) => {
    return 14 - (get.number(c) || 7);
  }).forResult();
  if (!pick || !pick.bool || !pick.cards || !pick.cards.length) return;
  const c1 = pick.cards[0];
  const topArr = get.cards(1);
  if (!topArr || !topArr.length) return;
  const c2 = topArr[0];
  await player.lose([c1], ui.ordering);
  await game.cardsGotoOrdering([c2]);
  const n1 = get.number(c1) || 0;
  const n2 = get.number(c2) || 0;
  game.log(player, "发动【求行】与牌堆拼点：", c1, `(${n1})`, "vs 牌堆顶", c2, `(${n2})`);

  let gainCard = null;
  let discardCard = null;
  if (n1 < n2) {
    gainCard = c1;
    discardCard = c2;
  } else if (n2 < n1) {
    gainCard = c2;
    discardCard = c1;
  } else {
    const tie = await player.chooseCardButton([c1, c2], true, "求行：拼点点数相同，请选择获得其中一张牌").set("ai", (btn) => {
      return get.value(btn.link, player);
    }).forResult();
    gainCard = (tie && tie.links && tie.links[0]) ? tie.links[0] : c1;
    discardCard = gainCard === c1 ? c2 : c1;
  }
  if (gainCard) await player.gain([gainCard], "gain2");
  if (discardCard) await game.cardsDiscard([discardCard]);

  if (watchEvt) {
    watchEvt._xymyQiuxingWatch = player;
    watchEvt._xymyQiuxingActed = watchEvt._xymyQiuxingActed || new Set();
  }
}

function getAndoainX(player) {
  return Math.max(1, player?.storage?.xymy_andoain_dying_count || 0);
}

const PHASE_CN_MAP = {
  phaseZhunbei: "准备阶段",
  phaseJudge: "判定阶段",
  phaseDraw: "摸牌阶段",
  phaseUse: "出牌阶段",
  phaseDiscard: "弃牌阶段",
  phaseJieshu: "结束阶段",
};

function getWangquEligibleCards(event, player) {
  const list = [];
  const owners = game.filterPlayer((p) => p !== player && p.hasSkill("xymy_wangqulunhui"));
  for (const owner of owners) {
    for (const c of owner.getCards("h")) {
      if (!c.hasGaintag || !c.hasGaintag("xymy_mingzhi")) continue;
      if (isYing(c, owner)) continue;
      const vcard = {
        name: get.name(c, owner),
        suit: get.suit(c, owner),
        number: get.number(c, owner),
        nature: get.nature(c, owner),
        cards: [c],
      };
      if (event.filterCard && !event.filterCard(vcard, player, event)) continue;
      if (event.name === "chooseToUse") {
        if (!lib.filter.cardEnabled(vcard, player, event)) continue;
        if (event.type === "phase") {
          if (!lib.filter.cardUsable(vcard, player, event)) continue;
          if (!player.hasUseTarget(vcard, true, true)) continue;
        }
      }
      list.push(c);
    }
  }
  return list;
}

export const terraWarPrtsLoneSkills = {
  /* ========================================================================
   * 1. 伊内丝（xymy_c019）：屏息聚影 + 暗夜无明
   * ======================================================================== */
  xymy_bingxijuying: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      return game.hasPlayer((p) => p.countCards("h") > 0);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseTarget(
        "屏息聚影：可令一名有手牌的角色选择交给你一张【影】，或令你观看并获得其一张手牌",
        (card, p, target) => target.countCards("h") > 0
      ).set("ai", (target) => {
        if (target === player) return -10;
        const att = get.attitude(player, target);
        if (att >= 0) return -5;
        const hasYing = target.countCards("h", (c) => isYing(c, target)) > 0;
        return (hasYing ? 2 : 8) + target.countCards("h") * 0.5;
      }).forResult();
      event.result = {
        bool: Boolean(res && res.bool && res.targets && res.targets.length),
        targets: res?.targets || [],
      };
    },
    async content(event, trigger, player) {
      const target = event.targets[0];
      if (!target || !target.isIn()) return;
      const hasYing = target.countCards("h", (c) => isYing(c, target)) > 0;
      let choice = "②被观看并失去1张手牌，双方各弃1牌各获1【影】";
      if (hasYing) {
        const res = await target.chooseControl(
          "①交出一张【影】",
          "②被观看并失去1张手牌，双方各弃1牌各获1【影】"
        ).set("prompt", `屏息聚影：选择一项（来源：${get.translation(player)}）`).set("ai", () => {
          return get.attitude(target, player) < 0 ? "①交出一张【影】" : "②被观看并失去1张手牌，双方各弃1牌各获1【影】";
        }).forResult();
        if (res && res.control) choice = res.control;
      }
      if (choice.startsWith("①")) {
        const pick = await target.chooseCard("h", true, (c) => isYing(c, target), "屏息聚影：选择一张【影】交给对方").forResult();
        if (pick && pick.bool && pick.cards && pick.cards.length && target !== player) {
          await target.give(pick.cards, player);
        }
        return;
      }
      if (target !== player && target.countCards("h") > 0) {
        await player.gainPlayerCard(target, "h", true, "visible");
      }
      if (player.countCards("he") > 0) {
        await player.chooseToDiscard("he", true, "屏息聚影：弃置自己的一张牌");
      }
      if (target !== player) {
        if (target.countCards("he") > 0) {
          await player.discardPlayerCard(target, "he", true, "屏息聚影：弃置目标的一张牌");
        }
        await player.gain([createYingCard()], "gain2");
        if (target.isIn()) await target.gain([createYingCard()], "gain2");
      } else {
        if (player.countCards("he") > 0) {
          await player.chooseToDiscard("he", true, "屏息聚影：再弃置自己的一张牌");
        }
        await player.gain([createYingCard(), createYingCard()], "gain2");
      }
    },
  },

  xymy_anyewuming: {
    locked: true,
    mod: {
      ignoredHandcard(card, player) {
        if (isYing(card, player)) return true;
      },
    },
    group: ["xymy_anyewuming_draw", "xymy_anyewuming_dmg"],
  },
  xymy_anyewuming_draw: {
    trigger: { source: "damageSource" },
    forced: true,
    filter(event) {
      return event.num > 0;
    },
    async content(event, trigger, player) {
      await player.draw(trigger.num);
    },
  },
  xymy_anyewuming_dmg: {
    trigger: { player: "damageEnd" },
    forced: true,
    filter(event) {
      return Boolean(event.source && event.source.isIn() && event.num > 0);
    },
    async content(event, trigger, player) {
      const x = trigger.num;
      const discarded = [];
      if (player.countCards("he") > 0) {
        const d1 = await player.chooseToDiscard(
          "he",
          Math.min(x, player.countCards("he")),
          true,
          `暗夜无明：弃置 ${Math.min(x, player.countCards("he"))} 张牌`
        ).set("ai", (c) => (isYing(c, player) ? 1 : 9 - get.value(c, player))).forResult();
        discarded.addArray(extractCards(d1));
      }
      const src = trigger.source;
      if (src && src.isIn() && src !== player && src.countCards("he") > 0) {
        const d2 = await src.chooseToDiscard("he", Math.min(x, src.countCards("he")), true, `暗夜无明：弃置 ${Math.min(x, src.countCards("he"))} 张牌`).forResult();
        discarded.addArray(extractCards(d2));
      }
      if (!player.isIn() || !discarded.length) return;
      if (player.countCards("h", (c) => isYing(c, player)) === 0) return;

      const seen = new Set();
      const vcards = [];
      for (const c of discarded) {
        if (!c || c.name === "xymy_ying") continue;
        const nat = get.nature(c) || "";
        const key = `${c.name}|${nat}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const vcard = { name: c.name, nature: nat || undefined, isCard: true };
        const info = get.info(vcard);
        if (!info || info.enable === false) continue;
        if (!lib.filter.cardEnabled(vcard, player, "forceEnable")) continue;
        if (!lib.filter.cardUsable(vcard, player)) continue;
        if (!player.hasUseTarget(vcard, true, true)) continue;
        vcards.push([get.type(vcard), "", c.name, nat]);
      }
      if (!vcards.length) return;

      const pickV = await player.chooseButton([
        "暗夜无明：是否将一张【影】视为以下一张被弃置的牌使用？",
        [vcards, "vcard"],
      ]).set("ai", (btn) => {
        const vc = { name: btn.link[2], nature: btn.link[3] || undefined, isCard: true };
        return get.value(vc, player);
      }).forResult();
      if (!pickV || !pickV.bool || !pickV.links || !pickV.links.length) return;
      const chosenLink = pickV.links[0];
      const useVcard = { name: chosenLink[2], nature: chosenLink[3] || undefined, isCard: true };
      const pickYing = await player.chooseCard("h", 1, true, (c) => isYing(c, player), "暗夜无明：选择一张【影】作为转化牌").forResult();
      if (!pickYing || !pickYing.bool || !pickYing.cards || !pickYing.cards.length) return;
      await player.chooseUseTarget(useVcard, pickYing.cards, false);
    },
  },

  /* ========================================================================
   * 2. 隐德来希（xymy_c020）：独行的航船 + 血与泪的结晶
   * ======================================================================== */
  xymy_duxinghangchuan: {
    trigger: { player: "useCard" },
    priority: 50,
    filter(event, player) {
      if (!event.card) return false;
      if (get.color(event.card, player) !== "red") return false;
      if (!isInstantCard(event.card)) return false;
      return player.hp > 0 || player.hujia > 0;
    },
    async cost(event, trigger, player) {
      const opts = ["①造成的伤害视为流失体力", "②获得牌数/伤害值+1", "背水：①+②（额外将1体力转化为护甲）", "cancel2"];
      const isDmg = isDamageClassCard(trigger.card);
      const res = await player.chooseControl(opts).set(
        "prompt",
        `独行的航船：是否失去1点体力或护甲强化红色即时牌【${get.translation(trigger.card)}】？`
      ).set("ai", () => {
        if (player.hp + player.hujia <= 1) return "cancel2";
        if (isDmg && player.hp >= 2) return "背水：①+②（额外将1体力转化为护甲）";
        if (trigger.card.name === "wuzhong" || trigger.card.name === "xymy_yuanjiao" || trigger.card.name === "xymy_dongzhu") {
          return "②获得牌数/伤害值+1";
        }
        return isDmg ? "②获得牌数/伤害值+1" : "cancel2";
      }).forResult();
      event.result = {
        bool: Boolean(res && res.control && res.control !== "cancel2"),
        cost_data: res?.control,
      };
    },
    async content(event, trigger, player) {
      const choice = event.cost_data || "";
      const isBeishui = choice.startsWith("背水");
      const isOpt1 = isBeishui || choice.startsWith("①");
      const isOpt2 = isBeishui || choice.startsWith("②");

      // 基础代价：失去1点体力或1点护甲
      if (player.hujia > 0 && player.hp > 0) {
        const pay = await player.chooseControl("失去1点护甲", "失去1点体力").set("prompt", "独行的航船：选择失去1点体力或1点护甲").set("ai", () => {
          return player.hp <= 2 ? "失去1点护甲" : "失去1点体力";
        }).forResult();
        if (pay && pay.control === "失去1点护甲") {
          await player.changeHujia(-1).set("type", "lose");
        } else {
          await player.loseHp(1);
        }
      } else if (player.hujia > 0) {
        await player.changeHujia(-1).set("type", "lose");
      } else {
        await player.loseHp(1);
      }

      // 背水额外代价：将1点体力转化为1点护甲（不视为失去体力/受伤，视为体力值变化）
      if (isBeishui && player.isIn() && player.hp > 0) {
        game.log(player, "发动【独行的航船】背水，将1点体力转化为1点护甲");
        await player.changeHp(-1);
        await player.changeHujia(1);
        if (player.hp <= 0 && player.isIn()) {
          await player.dying(event);
        }
      }

      trigger._xymyHangchuanMode = { loseHp: isOpt1, plusOne: isOpt2 };
    },
    group: [
      "xymy_duxinghangchuan_dmg_plus",
      "xymy_duxinghangchuan_draw_plus",
      "xymy_duxinghangchuan_gain_plus",
      "xymy_duxinghangchuan_to_losehp",
    ],
  },
  xymy_duxinghangchuan_dmg_plus: {
    trigger: { global: "damageBegin1" },
    priority: 5,
    forced: true,
    silent: true,
    filter(event, player) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc.player === player && uc._xymyHangchuanMode?.plusOne);
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },
  xymy_duxinghangchuan_draw_plus: {
    trigger: { global: "drawBegin" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (event._xymyHangchuanDrawAdded) return false;
      const uc = event.getParent("useCard");
      if (!uc || uc.player !== player || !uc._xymyHangchuanMode || !uc._xymyHangchuanMode.plusOne) return false;
      const p = event.getParent();
      return Boolean(p === uc || (p && p.card === uc.card));
    },
    async content(event, trigger) {
      trigger._xymyHangchuanDrawAdded = true;
      trigger.num++;
    },
  },
  xymy_duxinghangchuan_gain_plus: {
    trigger: { global: "gainAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (event._xymyHangchuanGainExtra) return false;
      const uc = event.getParent("useCard");
      if (!uc || uc.player !== player || !uc._xymyHangchuanMode || !uc._xymyHangchuanMode.plusOne) return false;
      const p = event.getParent();
      if (!p || p.name === "draw") return false;
      const p2 = event.getParent(2);
      const isCardGain = Boolean(p.card === uc.card || (p2 && p2.card === uc.card));
      if (!isCardGain) return false;
      const cname = uc.card?.name;
      return cname === "shunshou" || cname === "xymy_zhujin" || cname === "wugu";
    },
    async content(event, trigger) {
      const uc = trigger.getParent("useCard");
      const cname = uc.card?.name;
      const gainer = trigger.player;
      if (!gainer || !gainer.isIn()) return;
      if ((cname === "shunshou" || cname === "xymy_zhujin") && trigger.source && trigger.source.isIn() && trigger.source.countCards("hej") > 0) {
        await gainer.gainPlayerCard(trigger.source, "hej", true).set("_xymyHangchuanGainExtra", true);
      } else if (cname === "wugu") {
        await gainer.draw(1).set("_xymyHangchuanDrawAdded", true);
      }
    },
  },
  xymy_duxinghangchuan_to_losehp: {
    trigger: { global: "damageBegin4" },
    priority: -100,
    forced: true,
    silent: true,
    filter(event, player) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc.player === player && uc._xymyHangchuanMode?.loseHp && event.num > 0);
    },
    async content(event, trigger) {
      const n = trigger.num;
      const victim = trigger.player;
      trigger.cancel();
      game.log(victim, "因【独行的航船】将", n, "点伤害视为流失体力");
      if (victim && victim.isIn()) {
        await victim.loseHp(n);
      }
    },
  },

  xymy_xueyulei: {
    locked: true,
    group: [
      "xymy_xueyulei_other_losehp",
      "xymy_xueyulei_self_hp",
      "xymy_xueyulei_self_hujia",
      "xymy_xueyulei_self_maxhp",
      "xymy_xueyulei_color_use",
      "xymy_xueyulei_use_choice",
      "xymy_xueyulei_dmg_minus",
      "xymy_xueyulei_dmg_zero",
      "xymy_xueyulei_lose_tag",
    ],
  },
  xymy_xueyulei_other_losehp: {
    trigger: { global: "loseHpAfter" },
    forced: true,
    filter(event, player) {
      return event.player !== player && event.num > 0;
    },
    async content(event, trigger, player) {
      await drawCrystalCards(player, trigger.num);
    },
  },
  xymy_xueyulei_self_hp: {
    trigger: { player: "changeHp" },
    forced: true,
    filter(event) {
      return event.num < 0;
    },
    async content(event, trigger, player) {
      await drawCrystalCards(player, -trigger.num);
    },
  },
  xymy_xueyulei_self_hujia: {
    trigger: { player: "changeHujiaAfter" },
    forced: true,
    filter(event) {
      return event.num < 0;
    },
    async content(event, trigger, player) {
      await drawCrystalCards(player, -trigger.num);
    },
  },
  xymy_xueyulei_self_maxhp: {
    trigger: { player: "loseMaxHpAfter" },
    forced: true,
    filter(event) {
      return event.loseHp > 0;
    },
    async content(event, trigger, player) {
      await drawCrystalCards(player, trigger.loseHp);
    },
  },
  xymy_xueyulei_color_use: {
    trigger: { player: "useCardBefore" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.cards && event.cards.some((c) => c.hasGaintag && c.hasGaintag("xymy_xueyulei_card")));
    },
    async content(event, trigger) {
      trigger._xymyIsCrystalCard = true;
      if (trigger.card) trigger.card.color = "red";
    },
  },
  xymy_xueyulei_use_choice: {
    trigger: { player: "useCard" },
    priority: 10,
    forced: true,
    filter(event) {
      return Boolean(event._xymyIsCrystalCard);
    },
    async content(event, trigger, player) {
      const res = await player.chooseControl("恢复一点体力", "摸一张牌").set("prompt", "血与泪的结晶：选择一项").set("ai", () => {
        return player.isDamaged() ? "恢复一点体力" : "摸一张牌";
      }).forResult();
      if (res && res.control === "恢复一点体力") {
        await player.recover(1);
      } else {
        await player.draw(1);
      }
    },
  },
  xymy_xueyulei_dmg_minus: {
    trigger: { source: "damageBegin1" },
    priority: 10,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.getParent("useCard")?._xymyIsCrystalCard);
    },
    async content(event, trigger) {
      trigger.num--;
    },
  },
  xymy_xueyulei_dmg_zero: {
    trigger: { source: "damageBegin4" },
    priority: -50,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.getParent("useCard")?._xymyIsCrystalCard && event.num <= 0);
    },
    async content(event, trigger) {
      trigger.cancel();
    },
  },
  xymy_xueyulei_lose_tag: {
    trigger: { player: "loseAfter", global: ["loseAsyncAfter", "equipAfter", "gainAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.hs && evtl.hs.some((c) => c._xymyCrystalOwner === player || (c.hasGaintag && c.hasGaintag("xymy_xueyulei_card"))));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      for (const c of evtl.hs || []) {
        if (c._xymyCrystalOwner === player || (c.hasGaintag && c.hasGaintag("xymy_xueyulei_card"))) {
          if (c.removeGaintag) c.removeGaintag("xymy_xueyulei_card");
          delete c.color;
          delete c._xymyCrystalOwner;
        }
      }
    },
  },

  /* ========================================================================
   * 3. 普瑞赛斯（xymy_c021）：无穷极内化 + 无受限演变
   * ======================================================================== */
  xymy_wuqiongneihua: {
    zhuanhuanji: true,
    mark: true,
    marktext: "☯",
    intro: {
      content(storage) {
        return storage
          ? "当前为阴：目标直到下个回合结束前同类型手牌视为【影】。"
          : "当前为阳：目标熔铸一半手牌（向下取整）。";
      },
    },
    trigger: { global: "useCardAfter" },
    filter(event) {
      const t = getPrimaryType(event.card);
      if (!t) return false;
      const hist = game.getGlobalHistory("useCard", (evt) => getPrimaryType(evt.card) === t);
      return hist.length > 0 && hist[0] === event;
    },
    async cost(event, trigger, player) {
      const t = getPrimaryType(trigger.card);
      const tCn = t === "basic" ? "基本牌" : (t === "trick" ? "锦囊牌" : "装备牌");
      const isYin = Boolean(player.storage.xymy_wuqiongneihua);
      const desc = isYin ? "目标直到下个回合结束前同类型手牌视为【影】" : "目标熔铸一半手牌（向下取整）";
      const res = await player.chooseBool(
        `无穷极内化（${isYin ? "阴" : "阳"}）：本回合首次使用了${tCn}，是否令使用者本回合用${tCn}须弃1牌，且${desc}？`
      ).set("ai", () => {
        const uAtt = get.attitude(player, trigger.player);
        const tAtt = (trigger.targets || []).reduce((acc, p) => acc + get.attitude(player, p), 0);
        return uAtt < 0 || tAtt < 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const t = getPrimaryType(trigger.card);
      const isYin = Boolean(player.storage.xymy_wuqiongneihua);
      const user = trigger.player;
      const targets = (trigger.targets || []).filter((p) => p && p.isIn());

      // 使用者永远执行 ①
      if (user && user.isIn()) {
        user.storage.xymy_wuqiong_cost_types = user.storage.xymy_wuqiong_cost_types || [];
        user.storage.xymy_wuqiong_cost_types.add(t);
        user.addTempSkill("xymy_wuqiong_cost", { global: "phaseAfter" });
        user.markSkill("xymy_wuqiong_cost");
      }

      // 目标依次执行 ②（阳或阴）
      for (const target of targets) {
        if (!target.isIn()) continue;
        if (!isYin) {
          // 阳：熔铸一半手牌（向下取整；无牌或仅1牌则无事发生）
          const n = Math.floor(target.countCards("h") / 2);
          if (n > 0) {
            const d = await target.chooseToDiscard("h", n, true, `无穷极内化（阳）：请熔铸 ${n} 张手牌（弃${n}摸1）`).forResult();
            if (d && d.bool && target.isIn()) {
              await target.draw(1);
            }
          }
        } else {
          // 阴：直到全场紧接着的下个回合结束前，同类型手牌视为【影】
          target.storage.xymy_wuqiong_ying_list = target.storage.xymy_wuqiong_ying_list || [];
          const expirePhaseNum = (game.phaseNumber || 0) + 1;
          target.storage.xymy_wuqiong_ying_list.push({ type: t, expirePhaseNum });
          target.addSkill("xymy_wuqiong_ying_state");
          target.markSkill("xymy_wuqiong_ying_state");
        }
      }

      player.changeZhuanhuanji("xymy_wuqiongneihua");
    },
  },
  xymy_wuqiong_cost: {
    mark: true,
    marktext: "内化",
    intro: {
      content(storage, player) {
        const map = { basic: "基本牌", trick: "锦囊牌", equip: "装备牌" };
        const list = (player.storage.xymy_wuqiong_cost_types || []).map((t) => map[t] || t);
        return `本回合使用以下类型牌前须弃置1张牌：${list.join("、")}`;
      },
    },
    mod: {
      cardEnabled(card, player) {
        if (card?.storage?.xymyBypassWuqiong) return;
        const t = getPrimaryType(card);
        if (!t || !player.storage.xymy_wuqiong_cost_types?.includes(t)) return;
        const usedCards = Array.isArray(card.cards) ? card.cards : (get.itemtype(card) === "card" ? [card] : []);
        if (player.countCards("he", (c) => !usedCards.includes(c)) < 1) return false;
      },
    },
    trigger: { player: "useCardBefore" },
    priority: 90,
    forced: true,
    filter(event, player) {
      if (event._xymyBypassWuqiong || event.card?.storage?.xymyBypassWuqiong || event._xymyWuqiongPaid) return false;
      const t = getPrimaryType(event.card);
      return Boolean(t && player.storage.xymy_wuqiong_cost_types?.includes(t));
    },
    async content(event, trigger, player) {
      const usedCards = Array.isArray(trigger.cards) ? trigger.cards : [];
      if (player.countCards("he", (c) => !usedCards.includes(c)) < 1) {
        trigger.cancel();
        return;
      }
      const res = await player.chooseToDiscard(
        "he",
        1,
        (c) => !usedCards.includes(c),
        `无穷极内化：使用【${get.translation(trigger.card)}】前须弃置一张牌，否则不能使用`
      ).set("ai", (c) => 7 - get.value(c, player)).forResult();
      if (res && res.bool) {
        trigger._xymyWuqiongPaid = true;
      } else {
        trigger.cancel();
      }
    },
    onremove(player) {
      delete player.storage.xymy_wuqiong_cost_types;
    },
  },
  xymy_wuqiong_ying_state: {
    mark: true,
    marktext: "影化",
    intro: {
      content(storage, player) {
        const map = { basic: "基本牌", trick: "锦囊牌", equip: "装备牌" };
        const types = [...new Set((player.storage.xymy_wuqiong_ying_list || []).map((x) => map[x.type] || x.type))];
        return `直到下个回合结束前，以下类型手牌视为【影】：${types.join("、")}`;
      },
    },
    mod: {
      cardname(card, player) {
        if (get.position(card) !== "h") return;
        const rt = getRawPrimaryType(card);
        if (!rt) return;
        const list = player.storage.xymy_wuqiong_ying_list;
        if (Array.isArray(list) && list.some((x) => x.type === rt)) return "xymy_ying";
      },
      cardsuit(card, player) {
        if (get.position(card) !== "h") return;
        const rt = getRawPrimaryType(card);
        if (!rt) return;
        const list = player.storage.xymy_wuqiong_ying_list;
        if (Array.isArray(list) && list.some((x) => x.type === rt)) return "spade";
      },
      cardnumber(card, player) {
        if (get.position(card) !== "h") return;
        const rt = getRawPrimaryType(card);
        if (!rt) return;
        const list = player.storage.xymy_wuqiong_ying_list;
        if (Array.isArray(list) && list.some((x) => x.type === rt)) return 1;
      },
    },
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      const cur = game.phaseNumber || 0;
      const list = (player.storage.xymy_wuqiong_ying_list || []).filter((x) => cur < x.expirePhaseNum);
      player.storage.xymy_wuqiong_ying_list = list;
      if (!list.length) {
        player.removeSkill("xymy_wuqiong_ying_state");
      } else {
        player.markSkill("xymy_wuqiong_ying_state");
      }
    },
    onremove(player) {
      delete player.storage.xymy_wuqiong_ying_list;
    },
  },

  xymy_wushouxianyanbian: {
    trigger: { global: "useCard2" },
    direct: true,
    filter(event, player) {
      if (!event.card || event._xymyYanbianUsed) return false;
      const t = getPrimaryType(event.card);
      if (!t) return false;
      const st = getYanbianTurnState(player);
      if ((st.counts[t] || 0) >= 2) return false;
      const hasMod = isDamageClassCard(event.card)
        || (event.targets && event.targets.length > 0)
        || game.hasPlayer((p) => !event.targets.includes(p) && lib.filter.targetEnabled2(event.card, event.player, p));
      if (!hasMod) return false;
      if (player.countCards("h") > 0) return true;
      return game.hasPlayer((p) => p !== player && p.countCards("h", (c) => isYing(c, p)) > 0);
    },
    async content(event, trigger, player) {
      const t = getPrimaryType(trigger.card);
      const st = getYanbianTurnState(player);
      const actors = [player, ...game.filterPlayer((p) => p !== player)];
      for (const actor of actors) {
        if (!actor.isIn() || trigger._xymyYanbianUsed) break;
        const canPay = actor === player
          ? actor.countCards("h") > 0
          : actor.countCards("h", (c) => isYing(c, actor)) > 0;
        if (!canPay) continue;

        const mods = [];
        if (isDamageClassCard(trigger.card)) {
          mods.push("伤害+1", "伤害-1");
        }
        const canAddTarget = game.hasPlayer((p) => !trigger.targets.includes(p) && lib.filter.targetEnabled2(trigger.card, trigger.player, p));
        if (canAddTarget) mods.push("目标+1");
        if (trigger.targets && trigger.targets.length > 0) mods.push("目标-1");
        if (!mods.length) continue;

        const costLabel = actor === player ? "弃置一张手牌" : "弃置一张【影】";
        const res = await actor.chooseControl([...mods, "cancel2"]).set(
          "prompt",
          `无受限演变：是否${costLabel}，修改【${get.translation(trigger.card)}】的伤害或目标？`
        ).set("ai", () => {
          if (actor === player && actor.countCards("h") <= 1) return "cancel2";
          const firstTarget = trigger.targets && trigger.targets[0];
          if (firstTarget && isDamageClassCard(trigger.card)) {
            const att = get.attitude(actor, firstTarget);
            if (att < 0 && mods.includes("伤害+1")) return "伤害+1";
            if (att > 0 && mods.includes("伤害-1")) return "伤害-1";
          }
          if (firstTarget && mods.includes("目标-1") && get.attitude(actor, firstTarget) > 0 && get.effect(firstTarget, trigger.card, trigger.player, actor) < 0) {
            return "目标-1";
          }
          return "cancel2";
        }).forResult();

        if (!res || !res.control || res.control === "cancel2") continue;

        const disc = actor === player
          ? await actor.chooseToDiscard("h", 1, true, "无受限演变：请弃置一张手牌").forResult()
          : await actor.chooseToDiscard("h", 1, true, (c) => isYing(c, actor), "无受限演变：请弃置一张【影】").forResult();
        if (!disc || !disc.bool) continue;

        player.logSkill("xymy_wushouxianyanbian");
        trigger._xymyYanbianUsed = true;
        trigger._xymyYanbianOwner = player;
        st.counts[t] = (st.counts[t] || 0) + 1;

        const modChoice = res.control;
        if (modChoice === "伤害+1") {
          trigger._xymyYanbianDmgDelta = (trigger._xymyYanbianDmgDelta || 0) + 1;
          game.log(actor, "发动【无受限演变】，令", trigger.card, "伤害+1");
        } else if (modChoice === "伤害-1") {
          trigger._xymyYanbianDmgDelta = (trigger._xymyYanbianDmgDelta || 0) - 1;
          game.log(actor, "发动【无受限演变】，令", trigger.card, "伤害-1");
        } else if (modChoice === "目标+1") {
          const pickT = await actor.chooseTarget(
            `无受限演变：为【${get.translation(trigger.card)}】增加一个额外目标`,
            true,
            (c, p, target) => !trigger.targets.includes(target) && lib.filter.targetEnabled2(trigger.card, trigger.player, target)
          ).set("ai", (target) => get.effect(target, trigger.card, trigger.player, actor)).forResult();
          if (pickT && pickT.bool && pickT.targets && pickT.targets.length) {
            trigger.targets.add(pickT.targets[0]);
            game.log(actor, "发动【无受限演变】，为", trigger.card, "增加目标", pickT.targets[0]);
          }
        } else if (modChoice === "目标-1") {
          const pickT = await actor.chooseTarget(
            `无受限演变：为【${get.translation(trigger.card)}】减少一个目标`,
            true,
            (c, p, target) => trigger.targets.includes(target)
          ).set("ai", (target) => -get.effect(target, trigger.card, trigger.player, actor)).forResult();
          if (pickT && pickT.bool && pickT.targets && pickT.targets.length) {
            trigger.targets.remove(pickT.targets[0]);
            game.log(actor, "发动【无受限演变】，为", trigger.card, "移除目标", pickT.targets[0]);
            if (!trigger.targets.length) trigger.cancel();
          }
        }
        break;
      }
    },
    group: ["xymy_wushouxianyanbian_dmg", "xymy_wushouxianyanbian_dmg_zero", "xymy_wushouxianyanbian_after"],
  },
  xymy_wushouxianyanbian_dmg: {
    trigger: { global: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event, player) {
      const uc = event.getParent("useCard");
      const d = uc?._xymyYanbianDmgDelta;
      return Boolean(uc && uc._xymyYanbianOwner === player && typeof d === "number" && d !== 0);
    },
    async content(event, trigger) {
      trigger.num += trigger.getParent("useCard")._xymyYanbianDmgDelta;
    },
  },
  xymy_wushouxianyanbian_dmg_zero: {
    trigger: { global: "damageBegin4" },
    priority: -50,
    forced: true,
    silent: true,
    filter(event, player) {
      const uc = event.getParent("useCard");
      const d = uc?._xymyYanbianDmgDelta;
      return Boolean(uc && uc._xymyYanbianOwner === player && typeof d === "number" && d < 0 && event.num <= 0);
    },
    async content(event, trigger) {
      trigger.cancel();
    },
  },
  xymy_wushouxianyanbian_after: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      if (event._xymyYanbianOwner !== player) return false;
      if (player.countCards("h", (c) => isYing(c, player)) === 0) return false;
      if (!event.card || event.card.name === "xymy_ying") return false;
      const vcard = {
        name: event.card.name,
        nature: get.nature(event.card) || undefined,
        isCard: true,
        storage: { xymyBypassWuqiong: true },
      };
      const info = get.info(vcard);
      if (!info || info.enable === false) return false;
      if (!lib.filter.cardEnabled(vcard, player, "forceEnable")) return false;
      if (!lib.filter.cardUsable(vcard, player)) return false;
      return player.hasUseTarget(vcard, true, true);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard(
        "h",
        1,
        (c) => isYing(c, player),
        `无受限演变：是否将一张【影】视为【${get.translation(trigger.card)}】使用（不受『无穷极内化』限制）？`
      ).set("ai", () => 8).forResult();
      event.result = {
        bool: Boolean(res && res.bool && res.cards && res.cards.length),
        cards: res?.cards || [],
      };
    },
    async content(event, trigger, player) {
      const vcard = {
        name: trigger.card.name,
        nature: get.nature(trigger.card) || undefined,
        isCard: true,
        storage: { xymyBypassWuqiong: true },
      };
      await player.chooseUseTarget(vcard, event.cards, false);
    },
  },

  /* ========================================================================
   * 4. 杜卡雷（xymy_c022）：沉沦之殁 + 鸩饮生灵
   * ======================================================================== */
  xymy_chenlunzhimo: {
    marktext: "沉",
    intro: {
      content: "expansion",
      markcount: "expansion",
    },
    init(player) {
      const cnt = player.getExpansions("xymy_chenlunzhimo").length;
      player.storage.xymy_chenlun_rel = Math.sign(cnt - player.hp);
      player.storage.xymy_chenlun_refuse = player.storage.xymy_chenlun_refuse || {};
    },
    group: [
      "xymy_chenlunzhimo_dmg",
      "xymy_chenlunzhimo_rel_hp",
      "xymy_chenlunzhimo_rel_exp",
      "xymy_chenlunzhimo_rel_lose",
    ],
  },
  xymy_chenlunzhimo_dmg: {
    trigger: { global: "damageEnd" },
    forced: true,
    silent: true,
    filter(event) {
      return event.player.isIn() && event.num > 0;
    },
    async content(event, trigger, player) {
      const injured = trigger.player;
      const x = Math.min(trigger.num, Math.max(0, player.hp));
      const need = x + 1;
      let responded = false;

      if (injured.countCards("he") >= need) {
        const res = await injured.chooseCard(
          "he",
          need,
          `沉沦之殁：是否将 ${need} 张牌置于${get.translation(player)}武将牌上并恢复1点体力？`
        ).set("ai", (card) => {
          if (!injured.isDamaged()) return 0;
          if (injured.hp <= 1) return 10 - get.value(card, injured);
          return need <= 2 ? 6.5 - get.value(card, injured) : 0;
        }).forResult();

        if (res && res.bool && res.cards && res.cards.length === need) {
          responded = true;
          player.logSkill("xymy_chenlunzhimo", injured);
          await player.addToExpansion(res.cards, injured, "giveAuto").set("gaintag", ["xymy_chenlunzhimo"]);
          await injured.recover(1);
          if (injured.isIn() && injured.hp >= injured.maxHp && player.isIn()) {
            await lib.xymyRealGouyu(player, 1);
          }
          await checkDukaleiRelation(player);
        }
      }

      if (!responded && injured !== player && injured.isIn()) {
        player.storage.xymy_chenlun_refuse = player.storage.xymy_chenlun_refuse || {};
        const key = injured.playerid || injured.name;
        player.storage.xymy_chenlun_refuse[key] = (player.storage.xymy_chenlun_refuse[key] || 0) + 1;
        const cnt = player.storage.xymy_chenlun_refuse[key];
        game.log(injured, `未响应【沉沦之殁】（累计 ${cnt} 次）`);
        if (cnt >= 3) {
          injured.storage.xymy_chenlun_banned_targets = injured.storage.xymy_chenlun_banned_targets || [];
          if (!injured.storage.xymy_chenlun_banned_targets.includes(player)) {
            injured.storage.xymy_chenlun_banned_targets.push(player);
            injured.addSkill("xymy_chenlun_banned");
            injured.markSkill("xymy_chenlun_banned");
            game.log(injured, "累计3次未响应【沉沦之殁】，本局内不能对", player, "使用技能！");
          }
        }
      }
    },
  },
  xymy_chenlunzhimo_rel_hp: {
    trigger: { player: "changeHp" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      await checkDukaleiRelation(player);
    },
  },
  xymy_chenlunzhimo_rel_exp: {
    trigger: { player: "addToExpansionAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      await checkDukaleiRelation(player);
    },
  },
  xymy_chenlunzhimo_rel_lose: {
    trigger: { player: "loseAfter", global: ["loseAsyncAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.xs && evtl.xs.length > 0);
    },
    async content(event, trigger, player) {
      await checkDukaleiRelation(player);
    },
  },
  xymy_chenlun_banned: {
    charlotte: true,
    superCharlotte: true,
    mark: true,
    marktext: "殁",
    intro: {
      content(storage, player) {
        const list = (player.storage.xymy_chenlun_banned_targets || []).map((p) => get.translation(p));
        return `本局内不能对以下角色使用技能：${list.join("、")}`;
      },
    },
    mod: {
      playerEnabled(card, player, target) {
        const banned = player.storage.xymy_chenlun_banned_targets;
        if (!Array.isArray(banned) || !banned.includes(target)) return;
        if (_status.event && _status.event.skill) return false;
      },
    },
    group: ["xymy_chenlun_banned_useskill", "xymy_chenlun_banned_choosetarget", "xymy_chenlun_banned_usecard"],
  },
  xymy_chenlun_banned_useskill: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useSkill" },
    forced: true,
    silent: true,
    filter(event, player) {
      const banned = player.storage.xymy_chenlun_banned_targets;
      if (!Array.isArray(banned) || !banned.length) return false;
      const ts = Array.isArray(event.targets) ? event.targets : (event.target ? [event.target] : []);
      return ts.some((t) => banned.includes(t));
    },
    async content(event, trigger, player) {
      const banned = player.storage.xymy_chenlun_banned_targets || [];
      if (Array.isArray(trigger.targets)) {
        trigger.targets = trigger.targets.filter((t) => !banned.includes(t));
        if (!trigger.targets.length) trigger.cancel();
      } else {
        trigger.cancel();
      }
      game.log(player, "因【沉沦之殁】无法对目标使用技能");
    },
  },
  xymy_chenlun_banned_choosetarget: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "chooseTargetBefore" },
    forced: true,
    silent: true,
    filter(event, player) {
      const banned = player.storage.xymy_chenlun_banned_targets;
      if (!Array.isArray(banned) || !banned.length) return false;
      const p = event.getParent();
      if (!p) return false;
      if (p.name === "xymy_chenlunzhimo" || p.name === "xymy_chenlunzhimo_dmg") return false;
      return Boolean(p.name === "useSkill" || (p.name && lib.skill[p.name] && !lib.card[p.name]) || (p.skill && lib.skill[p.skill]));
    },
    async content(event, trigger, player) {
      const banned = player.storage.xymy_chenlun_banned_targets || [];
      const orig = trigger.filterTarget;
      trigger.filterTarget = function (card, p, target) {
        if (banned.includes(target)) return false;
        if (typeof orig === "function") return orig.call(this, card, p, target);
        return true;
      };
    },
  },
  xymy_chenlun_banned_usecard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCardBefore" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (!event.skill) return false;
      const banned = player.storage.xymy_chenlun_banned_targets;
      if (!Array.isArray(banned) || !banned.length) return false;
      return Boolean(event.targets && event.targets.some((t) => banned.includes(t)));
    },
    async content(event, trigger, player) {
      const banned = player.storage.xymy_chenlun_banned_targets || [];
      trigger.targets = trigger.targets.filter((t) => !banned.includes(t));
      if (!trigger.targets.length) trigger.cancel();
    },
  },

  xymy_zhenyinshengling: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      if (player.countCards("he", { color: "red" }) === 0) return false;
      return player.hasUseTarget({ name: "xymy_zhijizhibi", isCard: true })
        || player.hasUseTarget({ name: "xymy_luojingxiashi", isCard: true });
    },
    chooseButton: {
      dialog(event, player) {
        const list = [];
        if (player.hasUseTarget({ name: "xymy_zhijizhibi", isCard: true })) {
          list.push(["trick", "", "xymy_zhijizhibi"]);
        }
        if (player.hasUseTarget({ name: "xymy_luojingxiashi", isCard: true })) {
          list.push(["trick", "", "xymy_luojingxiashi"]);
        }
        return ui.create.dialog("鸩饮生灵：选择要转化的牌", [list, "vcard"]);
      },
      check(button) {
        const player = _status.event.player;
        if (button.link[2] === "xymy_luojingxiashi") {
          const dmgCount = game.countPlayer((p) => p !== player && p.isDamaged());
          return dmgCount >= 2 ? 10 : 6;
        }
        return 5;
      },
      backup(links, player) {
        const cardName = links[0][2];
        return {
          filterCard: { color: "red" },
          position: "he",
          selectCard: [1, Infinity],
          viewAs: { name: cardName, storage: { xymyZhenyin: true } },
          check(card) {
            return ui.selected.cards.length === 0 ? 7 - get.value(card) : 0;
          },
        };
      },
      prompt(links) {
        return `鸩饮生灵：将任意张红色牌视为【${get.translation(links[0][2])}】使用`;
      },
    },
    ai: {
      order: 8,
      result: { player: 1.5 },
    },
    group: ["xymy_zhenyinshengling_expand", "xymy_zhenyinshengling_steal"],
  },
  xymy_zhenyinshengling_expand: {
    trigger: { player: "useCard2" },
    forced: true,
    filter(event, player) {
      if (!event.card || !event.card.storage || !event.card.storage.xymyZhenyin) return false;
      const usedCount = event.cards ? event.cards.length : 0;
      return event.targets && event.targets.length > usedCount;
    },
    async content(event, trigger, player) {
      await lib.xymyRealGouyu(player, -1);
      if (!player.isIn()) return;
      trigger.targets = game.filterPlayer((p) => p !== player);
      trigger._xymyZhenyinSteal = true;
      game.log(player, "发动【鸩饮生灵】，令", trigger.card, "的目标变为全体其他角色！");
    },
  },
  xymy_zhenyinshengling_steal: {
    trigger: { player: ["xymy_luojingxiashiAfter", "xymy_zhijizhibiAfter"] },
    forced: true,
    filter(event, player) {
      const parent = event.getParent();
      if (!parent || !parent._xymyZhenyinSteal) return false;
      const t = event.target;
      return Boolean(t && t !== player && t.isIn() && t.countCards("hej") > 0);
    },
    async content(event, trigger, player) {
      const t = trigger.target;
      const parent = trigger.getParent();
      const viewed = Boolean(parent.xymyViewedTargets && parent.xymyViewedTargets.has(t));
      if (viewed) {
        const redHand = t.getCards("h", (c) => get.color(c) === "red");
        const areaCards = t.getCards("hej");
        if (redHand.length > 0 && areaCards.length > 0) {
          const pick = await player.chooseControl("获得其区域内一张牌", "获得其手牌中一张红色牌", "cancel2").set(
            "prompt",
            `鸩饮生灵：选择获得${get.translation(t)}的牌`
          ).set("ai", () => "获得其手牌中一张红色牌").forResult();
          if (!pick || pick.control === "cancel2") return;
          if (pick.control === "获得其手牌中一张红色牌") {
            const btn = await player.chooseCardButton(redHand, "鸩饮生灵：选择获得其中一张红色手牌").set("ai", (b) => get.value(b.link, player)).forResult();
            if (btn && btn.bool && btn.links && btn.links.length) {
              await player.gain(btn.links, t, "giveAuto");
            }
            return;
          }
        }
      }
      await player.gainPlayerCard(t, "hej", false, `鸩饮生灵：可获得${get.translation(t)}区域内一张牌`);
    },
  },

  /* ========================================================================
   * 5. 奎隆，摩诃萨埵权化（xymy_c023）：逐心 + 求行
   * ======================================================================== */
  xymy_zhuxin: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      const useEvt = event.getParent();
      if (!event.card || !useEvt || useEvt._xymyZhuxinDone) return false;
      return get.color(event.card) === "black" && player.countCards("he") > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseToDiscard(
        "he",
        [1, Infinity],
        `逐心：成为黑色【${get.translation(trigger.card)}】目标，是否熔铸任意数量的牌（弃置后摸1张）？`
      ).set("ai", (card) => {
        if (ui.selected.cards.length >= trigger.targets.length) return 0;
        const eff = get.effect(player, trigger.card, trigger.player, player);
        return eff < 0 ? 9 - get.value(card, player) : 0;
      }).forResult();
      event.result = {
        bool: Boolean(res && res.bool && res.cards && res.cards.length),
        cards: res?.cards || [],
      };
    },
    async content(event, trigger, player) {
      const useEvt = trigger.getParent();
      if (!useEvt) return;
      useEvt._xymyZhuxinDone = true;
      const n = event.cards.length;
      await player.draw(1);
      if (!player.isIn() || !useEvt.targets || !useEvt.targets.length) return;
      const maxT = Math.min(n, useEvt.targets.length);
      const pick = await player.chooseTarget(
        [1, maxT],
        true,
        `逐心：选择至多 ${maxT} 名目标角色，将其结算改为特殊【决斗】`,
        (c, p, target) => useEvt.targets.includes(target)
      ).set("ai", (target) => {
        return get.attitude(player, target) > 0 ? 5 : 2;
      }).forResult();
      if (pick && pick.bool && pick.targets && pick.targets.length) {
        useEvt._xymyZhuxinTargets = new Set(pick.targets);
        useEvt._xymyZhuxinOwner = player;
        for (const t of pick.targets) {
          useEvt.excluded.add(t);
        }
      }
    },
    group: ["xymy_zhuxin_replace"],
  },
  xymy_zhuxin_replace: {
    trigger: { global: "useCardToExcluded" },
    priority: 50,
    forced: true,
    silent: true,
    filter(event, player) {
      const parent = event.getParent();
      return Boolean(parent && parent._xymyZhuxinOwner === player && parent._xymyZhuxinTargets && parent._xymyZhuxinTargets.has(event.target));
    },
    async content(event, trigger, player) {
      const parent = trigger.getParent();
      const duelUser = parent.player;
      const duelTarget = trigger.target;
      if (!duelUser || !duelUser.isIn() || !duelTarget || !duelTarget.isIn()) return;

      game.log(duelTarget, "对", parent.card, "的结算被【逐心】改为与", duelUser, "的特殊【决斗】！");

      // 此处属于结算时转化/创造牌，若奎隆存活且有手牌且本牌尚未触发过【求行】，可触发【求行】
      if (!parent._xymyQiuxingTriggered && player.hasSkill("xymy_qiuxing") && player.countCards("h") > 0) {
        const okQ = await player.chooseBool("求行：牌结算被转化，是否与牌堆拼点？").set("ai", () => true).forResult();
        if (okQ && okQ.bool) {
          parent._xymyQiuxingTriggered = true;
          await runQiuxingPindian(player, parent);
        }
      }

      const origNum = get.number(parent.card);
      let minNum = (typeof origNum === "number" && origNum > 0) ? origNum : 14;
      let turn = 0; // 0: duelTarget responds, 1: duelUser responds
      let safety = 0;

      while (duelUser.isIn() && duelTarget.isIn() && safety < 40) {
        safety++;
        const cur = turn % 2 === 0 ? duelTarget : duelUser;
        const opp = turn % 2 === 0 ? duelUser : duelTarget;
        const lowerCards = cur.getCards("h", (c) => {
          const num = get.number(c, cur);
          return typeof num === "number" && num > 0 && num < minNum;
        });

        let survived = false;
        if (lowerCards.length > 0) {
          const choice = await cur.chooseControl(
            "打出【杀】",
            `明置手牌代替【杀】（点数<${minNum}）`,
            "cancel2"
          ).set("prompt", `逐心【决斗】：须打出【杀】或明置一张点数小于 ${minNum} 的手牌`).set("ai", () => {
            if (cur.countCards("h", { name: "sha" }) > 0 && lowerCards.length === 0) return "打出【杀】";
            return `明置手牌代替【杀】（点数<${minNum}）`;
          }).forResult();

          if (choice && choice.control && choice.control.startsWith("明置")) {
            const pickC = await cur.chooseCard(
              "h",
              1,
              true,
              (c) => {
                const num = get.number(c, cur);
                return typeof num === "number" && num > 0 && num < minNum;
              },
              `逐心【决斗】：选择一张点数小于 ${minNum} 的手牌明置`
            ).set("ai", (c) => 14 - (get.number(c, cur) || 13)).forResult();
            if (pickC && pickC.bool && pickC.cards && pickC.cards.length) {
              const rc = pickC.cards[0];
              lib.xymyRevealHand(cur, [rc]);
              await cur.showCards([rc], `${get.translation(cur)}明置牌代替【杀】`);
              const rNum = get.number(rc, cur);
              if (typeof rNum === "number" && rNum > 0) minNum = Math.min(minNum, rNum);
              survived = true;
            }
          } else if (choice && choice.control === "打出【杀】") {
            const r = await cur.chooseToRespond({ name: "sha" }, "逐心【决斗】：请打出一张【杀】").forResult();
            if (r && r.bool) {
              survived = true;
              if (parent._xymyQiuxingActed) parent._xymyQiuxingActed.add(cur);
              for (const pc of extractCards(r)) {
                const pNum = get.number(pc);
                if (typeof pNum === "number" && pNum > 0) minNum = Math.min(minNum, pNum);
              }
            }
          }
        } else {
          const r = await cur.chooseToRespond({ name: "sha" }, "逐心【决斗】：请打出一张【杀】").forResult();
          if (r && r.bool) {
            survived = true;
            if (parent._xymyQiuxingActed) parent._xymyQiuxingActed.add(cur);
            for (const pc of extractCards(r)) {
              const pNum = get.number(pc);
              if (typeof pNum === "number" && pNum > 0) minNum = Math.min(minNum, pNum);
            }
          }
        }

        if (!survived) {
          await cur.damage(1, opp);
          break;
        }
        turn++;
      }
    },
  },

  xymy_qiuxing: {
    group: [
      "xymy_qiuxing_use",
      "xymy_qiuxing_respond",
      "xymy_qiuxing_track_use",
      "xymy_qiuxing_track_resp",
      "xymy_qiuxing_after",
    ],
  },
  xymy_qiuxing_use: {
    trigger: { global: "useCard" },
    filter(event, player) {
      if (event._xymyQiuxingTriggered || player.countCards("h") === 0) return false;
      return isCardConvertedOrCreated(event);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(
        `求行：【${get.translation(trigger.card)}】被转化或创造，是否与牌堆拼点并令未出牌的目标结算后进行【浮雷】判定？`
      ).set("ai", () => {
        return (trigger.targets || []).some((t) => get.attitude(player, t) < 0);
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      trigger._xymyQiuxingTriggered = true;
      await runQiuxingPindian(player, trigger);
    },
  },
  xymy_qiuxing_respond: {
    trigger: { global: "respond" },
    filter(event, player) {
      if (player.countCards("h") === 0) return false;
      if (!isCardConvertedOrCreated(event)) return false;
      const parentUse = event.getParent("useCard");
      if (parentUse && parentUse._xymyQiuxingTriggered) return false;
      if (!parentUse && event._xymyQiuxingTriggered) return false;
      return true;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(
        `求行：打出的【${get.translation(trigger.card)}】被转化或创造，是否与牌堆拼点？`
      ).set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const watchEvt = trigger.getParent("useCard") || trigger;
      watchEvt._xymyQiuxingTriggered = true;
      await runQiuxingPindian(player, watchEvt);
    },
  },
  xymy_qiuxing_track_use: {
    trigger: { global: "useCard" },
    forced: true,
    silent: true,
    filter(event) {
      const parent = event.getParent("useCard");
      return Boolean(parent && parent !== event && parent._xymyQiuxingWatch);
    },
    async content(event, trigger) {
      const parent = trigger.getParent("useCard");
      if (parent && parent._xymyQiuxingActed) {
        parent._xymyQiuxingActed.add(trigger.player);
      }
    },
  },
  xymy_qiuxing_track_resp: {
    trigger: { global: "respond" },
    forced: true,
    silent: true,
    filter(event) {
      const parent = event.getParent("useCard");
      return Boolean(parent && parent._xymyQiuxingWatch);
    },
    async content(event, trigger) {
      const parent = trigger.getParent("useCard");
      if (parent && parent._xymyQiuxingActed) {
        parent._xymyQiuxingActed.add(trigger.player);
      }
    },
  },
  xymy_qiuxing_after: {
    trigger: { global: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return event._xymyQiuxingWatch === player && event.targets && event.targets.length > 0;
    },
    async content(event, trigger, player) {
      const acted = trigger._xymyQiuxingActed || new Set();
      for (const t of trigger.targets) {
        if (!t || !t.isIn() || acted.has(t)) continue;
        game.log(t, "在", trigger.card, "结算中未使用或打出牌，因【求行】进行【浮雷】判定！");
        const j = await t.judge("xymy_fulei", (c) => (get.suit(c) === "spade" ? -4 : 1)).forResult();
        if (j && j.suit === "spade" && t.isIn()) {
          await t.damage(1, "thunder", "nosource");
        }
      }
    },
  },

  /* ========================================================================
   * 6. 奎萨图什塔（xymy_c024）：策尽权衡谋求 + 妄取轮回永恒
   * ======================================================================== */
  xymy_cejinquanheng: {
    mod: {
      ignoredHandcard(card) {
        if (card && card.hasGaintag && card.hasGaintag("xymy_cejin_card")) return true;
      },
    },
    group: ["xymy_cejinquanheng_dmg", "xymy_cejinquanheng_gain", "xymy_cejinquanheng_dying"],
  },
  xymy_cejinquanheng_dmg: {
    trigger: { source: "damageBegin1" },
    filter(event, player) {
      return Math.max(player.hp, player.getDamagedHp()) > 0;
    },
    async cost(event, trigger, player) {
      const x = Math.max(player.hp, player.getDamagedHp());
      const res = await player.chooseBool(
        `策尽权衡谋求：是否摸 ${x} 张牌并明置之（不计入手牌上限），同时令此次伤害 +1？`
      ).set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const x = Math.max(player.hp, player.getDamagedHp());
      trigger.num++;
      const d = await player.draw(x).forResult();
      const cards = extractCards(d);
      for (const c of cards) {
        if (c.addGaintag) c.addGaintag("xymy_cejin_card");
      }
      lib.xymyRevealHand(player, cards);
    },
  },
  xymy_cejinquanheng_gain: {
    trigger: { player: "gainAfter" },
    filter(event, player) {
      if (event._xymyCejinExtra) return false;
      if (!event.source || event.source === player || !event.source.isIn()) return false;
      if (!event.cards || !event.cards.length) return false;
      return Math.max(player.hp, player.getDamagedHp()) > 0;
    },
    async cost(event, trigger, player) {
      const x = Math.max(player.hp, player.getDamagedHp());
      const res = await player.chooseBool(
        `策尽权衡谋求：获得了${get.translation(trigger.source)}的牌，是否摸 ${x} 张牌并令获得牌数+1，全部明置且不计入手牌上限？`
      ).set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const x = Math.max(player.hp, player.getDamagedHp());
      const allMarked = [];
      for (const c of trigger.cards || []) {
        if (get.owner(c) === player && get.position(c) === "h") allMarked.push(c);
      }
      const d = await player.draw(x).forResult();
      allMarked.addArray(extractCards(d));

      const src = trigger.source;
      if (src && src.isIn() && src.countCards("hej") > 0) {
        const uc = trigger.getParent("useCard");
        const pos = (uc && (uc.card?.name === "shunshou" || uc.card?.name === "xymy_zhujin"))
          ? "hej"
          : (src.countCards("h") > 0 ? "h" : "he");
        if (src.countCards(pos) > 0) {
          const g = await player.gainPlayerCard(src, pos, true).set("_xymyCejinExtra", true).forResult();
          allMarked.addArray(extractCards(g));
        }
      }

      for (const c of allMarked) {
        if (get.owner(c) === player && get.position(c) === "h") {
          if (c.addGaintag) c.addGaintag("xymy_cejin_card");
        }
      }
      lib.xymyRevealHand(player, allMarked.filter((c) => get.owner(c) === player && get.position(c) === "h"));
    },
  },
  xymy_cejinquanheng_dying: {
    trigger: { player: "dying" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      const tagged = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_cejin_card"));
      for (const c of tagged) {
        if (c.removeGaintag) c.removeGaintag("xymy_cejin_card");
      }
      if (tagged.length) {
        lib.xymyConcealHand(player, tagged);
      }
    },
  },

  xymy_wangqulunhui: {
    locked: true,
    global: "xymy_wangqu_use_other",
    group: ["xymy_wangqu_after_use", "xymy_wangqu_after_resp", "xymy_wangqu_dying"],
  },
  xymy_wangqu_use_other: {
    enable: ["chooseToUse", "chooseToRespond"],
    usable: 1,
    filter(event, player) {
      return getWangquEligibleCards(event, player).length > 0;
    },
    chooseButton: {
      dialog(event, player) {
        const cards = getWangquEligibleCards(event, player);
        return ui.create.dialog("妄取轮回永恒：选择一张明置牌使用或打出", cards);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        const c = button.link;
        const owner = get.owner(c);
        if (!owner) return false;
        const vcard = {
          name: get.name(c, owner),
          suit: get.suit(c, owner),
          number: get.number(c, owner),
          nature: get.nature(c, owner),
          cards: [c],
        };
        if (evt.filterCard && !evt.filterCard(vcard, player, evt)) return false;
        if (evt.name === "chooseToUse") {
          if (!lib.filter.cardEnabled(vcard, player, evt)) return false;
          if (evt.type === "phase") {
            if (!lib.filter.cardUsable(vcard, player, evt)) return false;
            if (!player.hasUseTarget(vcard, true, true)) return false;
          }
        }
        return true;
      },
      check(button) {
        const player = _status.event.player;
        return get.value(button.link, player);
      },
      backup(links, player) {
        const card = links[0];
        const owner = get.owner(card);
        return {
          filterCard: () => false,
          selectCard: -1,
          viewAs: {
            name: get.name(card, owner),
            suit: get.suit(card, owner),
            number: get.number(card, owner),
            nature: get.nature(card, owner),
            cards: [card],
            storage: { xymyWangquOwner: owner, xymyWangquCard: card },
          },
          precontent() {
            event.result.cards = [card];
          },
        };
      },
      prompt(links) {
        const card = links[0];
        const owner = get.owner(card);
        return `妄取轮回永恒：使用或打出${get.translation(owner)}的明置牌【${get.translation(card)}】`;
      },
    },
    ai: {
      order: 6.5,
      result: { player: 1 },
    },
  },
  xymy_wangqu_after_use: {
    trigger: { global: "useCard" },
    forced: true,
    filter(event, player) {
      return Boolean(event.card && event.card.storage && event.card.storage.xymyWangquOwner === player && !event._xymyWangquHandled);
    },
    async content(event, trigger, player) {
      trigger._xymyWangquHandled = true;
      const actor = trigger.player;
      const targets = trigger.targets || [];

      // 若因此失去最后一种花色的明置牌（即不再有任何明置牌），失去1点体力上限
      const remainingMingzhi = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
      if (remainingMingzhi.length === 0) {
        game.log(player, "因【妄取轮回永恒】失去了最后一种花色的明置牌，失去1点体力上限！");
        await player.loseMaxHp(1);
      }

      // 只要目标不包含奎萨图什塔或使用牌的角色，即触发受伤与夺牌
      if (player.isIn() && !targets.includes(player) && !targets.includes(actor)) {
        await player.damage(1, "nosource");
        if (player.isIn() && actor && actor.isIn() && actor.countCards("h") > 0) {
          await actor.showHandcards();
          const g = await player.gainPlayerCard(actor, "h", true, "visible").forResult();
          lib.xymyRevealHand(player, extractCards(g));
        }
      }
    },
  },
  xymy_wangqu_after_resp: {
    trigger: { global: "respond" },
    forced: true,
    filter(event, player) {
      return Boolean(event.card && event.card.storage && event.card.storage.xymyWangquOwner === player && !event._xymyWangquHandled);
    },
    async content(event, trigger, player) {
      trigger._xymyWangquHandled = true;
      const actor = trigger.player;

      const remainingMingzhi = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
      if (remainingMingzhi.length === 0) {
        game.log(player, "因【妄取轮回永恒】失去了最后一种花色的明置牌，失去1点体力上限！");
        await player.loseMaxHp(1);
      }

      // 打出牌无目标（不包含奎萨图什塔或打出牌的人），触发受伤与夺牌
      if (player.isIn()) {
        await player.damage(1, "nosource");
        if (player.isIn() && actor && actor.isIn() && actor.countCards("h") > 0) {
          await actor.showHandcards();
          const g = await player.gainPlayerCard(actor, "h", true, "visible").forResult();
          lib.xymyRevealHand(player, extractCards(g));
        }
      }
    },
  },
  xymy_wangqu_dying: {
    trigger: { player: "dying" },
    forced: true,
    async content(event, trigger, player) {
      await player.loseMaxHp(1);
    },
  },

  /* ========================================================================
   * 7. 特雷西斯（xymy_c025）：折存续之权 + 染生灵之悲
   * ======================================================================== */
  xymy_zhecunxu: {
    trigger: { player: "phaseUseBegin" },
    filter(event, player) {
      return player.hasUseTarget({ name: "xymy_diaobing", isCard: true });
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool("折存续之权：是否视为使用一张【调兵遣将】？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const targets = game.filterPlayer((p) => p === player || p.countCards("h") > 0);
      const next = player.useCard({ name: "xymy_diaobing", isCard: true }, targets, false);
      await next;
      if (!player.isIn()) return;
      const swapped = next.xymyDiaobingSwapped || new Set();
      let drawCount = 0;
      const unswapped = [];
      for (const t of next.targets || []) {
        if (swapped.has(t)) {
          drawCount++;
        } else if (t !== player && t.isIn()) {
          unswapped.push(t);
        }
      }
      if (drawCount > 0) {
        await player.draw(drawCount);
      }
      if (unswapped.length > 0) {
        player.storage.xymy_zhecunxu_targets = unswapped;
        player.addTempSkill("xymy_zhecunxu_buff", { player: "phaseAfter" });
        player.markSkill("xymy_zhecunxu_buff");
      }
    },
  },
  xymy_zhecunxu_buff: {
    mark: true,
    marktext: "折权",
    intro: {
      content(storage, player) {
        const list = (player.storage.xymy_zhecunxu_targets || []).map((p) => get.translation(p));
        return `本回合对以下角色使用牌不受距离和次数限制：${list.join("、")}`;
      },
    },
    mod: {
      targetInRange(card, player, target) {
        if (player.storage.xymy_zhecunxu_targets?.includes(target)) return true;
      },
      cardUsableTarget(card, player, target) {
        if (player.storage.xymy_zhecunxu_targets?.includes(target)) return true;
      },
    },
    onremove(player) {
      delete player.storage.xymy_zhecunxu_targets;
    },
  },

  xymy_ranshengling: {
    trigger: { player: "useCard2" },
    filter(event, player) {
      if (!event.card || !isDamageClassCard(event.card)) return false;
      if (get.type(event.card) === "equip") return false;
      return Boolean(event.targets && event.targets.length === 1 && event.targets[0] !== player);
    },
    async cost(event, trigger, player) {
      const target = trigger.targets[0];
      const res = await player.chooseBool(
        `染生灵之悲：是否与${get.translation(target)}同时秘密各选择一项强化【${get.translation(trigger.card)}】？`
      ).set("ai", () => {
        return get.attitude(player, target) < 0 && player.maxHp > 2;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const target = trigger.targets[0];
      const opts = ["①伤害+1", "②目标+1", "③不可被响应"];

      // 双方独立秘密选择（对对方不可见），均选完后一同展示
      const pickP = await player.chooseControl(opts).set(
        "prompt",
        "染生灵之悲（秘密选择）：选择一项（双方重复不叠加）"
      ).set("ai", () => {
        if (target.countCards("h") >= 2) return "③不可被响应";
        return "①伤害+1";
      }).forResult();

      const pickT = await target.chooseControl(opts).set(
        "prompt",
        `染生灵之悲（秘密选择）：${get.translation(player)}发动技能，选择一项（双方重复不叠加）`
      ).set("ai", () => {
        if (target.countCards("h", { name: "shan" }) > 0) return "②目标+1";
        return "②目标+1";
      }).forResult();

      const cP = (pickP && pickP.control) ? pickP.control : opts[0];
      const cT = (pickT && pickT.control) ? pickT.control : opts[1];
      game.log("【染生灵之悲】亮出选择：", player, `选「${cP}」，`, target, `选「${cT}」`);

      const chosen = new Set([cP, cT]);
      if (chosen.has("②目标+1")) {
        const canAdd = game.hasPlayer((p) => !trigger.targets.includes(p) && lib.filter.targetEnabled2(trigger.card, player, p));
        if (canAdd) {
          const addRes = await player.chooseTarget(
            `染生灵之悲：为【${get.translation(trigger.card)}】选择一名额外目标`,
            true,
            (c, p, t) => !trigger.targets.includes(t) && lib.filter.targetEnabled2(trigger.card, player, t)
          ).set("ai", (t) => get.effect(t, trigger.card, player, player)).forResult();
          if (addRes && addRes.bool && addRes.targets && addRes.targets.length) {
            trigger.targets.add(addRes.targets[0]);
            game.log(player, "为", trigger.card, "增加了额外目标", addRes.targets[0]);
          }
        }
      }
      if (chosen.has("①伤害+1")) {
        trigger._xymyRanshenglingDmg = true;
      }
      if (chosen.has("③不可被响应")) {
        if (!trigger.directHit) trigger.directHit = [];
        trigger.directHit.addArray(trigger.targets.slice());
      }
      trigger._xymyRanshenglingOwner = player;
    },
    group: ["xymy_ranshengling_dmg", "xymy_ranshengling_track", "xymy_ranshengling_after"],
  },
  xymy_ranshengling_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.getParent("useCard")?._xymyRanshenglingDmg);
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },
  xymy_ranshengling_track: {
    trigger: { source: "damageSource" },
    forced: true,
    silent: true,
    filter(event, player) {
      return event.getParent("useCard")?._xymyRanshenglingOwner === player && event.num > 0;
    },
    async content(event, trigger) {
      trigger.getParent("useCard")._xymyRanshenglingDealt = true;
    },
  },
  xymy_ranshengling_after: {
    trigger: { player: "useCardAfter" },
    forced: true,
    filter(event, player) {
      return event._xymyRanshenglingOwner === player && Boolean(event._xymyRanshenglingDealt);
    },
    async content(event, trigger, player) {
      await player.loseMaxHp(1);
      if (player.isIn()) await player.draw(1);
    },
  },

  /* ========================================================================
   * 8. 安多恩（xymy_c026）：独行求道之途 + 孤葬不尽之途
   * ======================================================================== */
  xymy_duxingqiudao: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      return (player.countCards("he") >= 2 || player.hp > 0) && game.hasPlayer((p) => p !== player);
    },
    async content(event, trigger, player) {
      const payOpts = [];
      if (player.countCards("he") >= 2) payOpts.push("弃置两张牌");
      if (player.hp > 0) payOpts.push("流失1点体力");
      let payChoice = payOpts[0];
      if (payOpts.length > 1) {
        const res = await player.chooseControl(payOpts).set("prompt", "独行求道之途：选择发动代价").set("ai", () => {
          return player.hp > 2 || player.countCards("he") < 3 ? "流失1点体力" : "弃置两张牌";
        }).forResult();
        if (res && res.control) payChoice = res.control;
      }
      if (payChoice === "弃置两张牌") {
        await player.chooseToDiscard("he", 2, true, "独行求道之途：请弃置两张牌");
      } else {
        await player.loseHp(1);
      }
      if (!player.isIn()) return;

      const others = game.filterPlayer((p) => p !== player);
      for (const target of others) {
        if (!target.isIn() || !player.isIn()) continue;
        const x = getAndoainX(player);
        const opt1 = "①与牌堆【决斗】（黑色牌均视为【杀】）";
        const opt2 = `②令${get.translation(player)}摸${x}张牌`;
        const choice = await target.chooseControl(opt1, opt2).set(
          "prompt",
          `独行求道之途：选择一项`
        ).set("ai", () => {
          if (get.attitude(target, player) > 0) return opt2;
          const blackOrSha = target.countCards("h", (c) => c.name === "sha" || get.color(c) === "black");
          return blackOrSha >= 2 || target.hp >= 2 ? opt1 : opt2;
        }).forResult();

        if (choice && choice.control === opt2) {
          await player.draw(x);
          continue;
        }

        // ① 与牌堆决斗：打出【杀】（黑牌均视为【杀】）→ 翻牌堆顶，为【杀】或黑牌则重复，否则胜利；不出【杀】则受1点无来源伤害
        let safety = 0;
        while (target.isIn() && safety < 40) {
          safety++;
          target.addSkill("xymy_andoain_black_sha");
          const resp = await target.chooseToRespond(
            { name: "sha" },
            "独行求道之途：打出一张【杀】（黑色牌均视为【杀】），否则受到1点无来源伤害"
          ).forResult();
          target.removeSkill("xymy_andoain_black_sha");
          if (!resp || !resp.bool) {
            await target.damage(1, "nosource");
            break;
          }
          const topArr = get.cards(1);
          if (!topArr || !topArr.length) break;
          const top = topArr[0];
          await game.cardsGotoOrdering([top]);
          game.log("【独行求道之途】牌堆顶翻开了", top);
          const cont = top.name === "sha" || get.color(top) === "black";
          await game.cardsDiscard([top]);
          if (!cont) {
            game.log(target, "与牌堆的【决斗】胜利！");
            break;
          }
        }
      }
    },
    group: ["xymy_andoain_dying_counter"],
  },
  xymy_andoain_dying_counter: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dyingBegin" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_andoain_dying_count = (player.storage.xymy_andoain_dying_count || 0) + 1;
    },
  },
  xymy_andoain_black_sha: {
    charlotte: true,
    superCharlotte: true,
    enable: "chooseToRespond",
    filterCard(card) {
      return get.color(card) === "black";
    },
    position: "h",
    viewAs: { name: "sha" },
    viewAsFilter(player) {
      return player.countCards("h", (c) => get.color(c) === "black") > 0;
    },
    prompt: "独行求道之途：将一张黑色手牌视为【杀】打出",
    check(card) {
      return 7 - get.value(card);
    },
    ai: {
      respondSha: true,
      skillTagFilter(player) {
        return player.countCards("h", (c) => get.color(c) === "black") > 0;
      },
    },
  },

  xymy_guzangbujin: {
    juexingji: true,
    skillAnimation: true,
    animationColor: "gold",
    trigger: { player: "dyingBegin" },
    priority: 100,
    forced: true,
    filter(event, player) {
      return !player.awakenedSkills?.includes("xymy_guzangbujin");
    },
    async content(event, trigger, player) {
      player.awakenSkill("xymy_guzangbujin");
      trigger.cancel();

      // 跳过求桃，直接回复体力至3（超出体力上限按溢出转护甲）并减1点体力上限
      if (player.hp < 3) {
        const need = 3 - player.hp;
        const canHp = Math.max(0, player.maxHp - player.hp);
        if (canHp > 0) {
          await player.recover(Math.min(need, canHp));
        }
        if (need > canHp) {
          await player.changeHujia(need - canHp);
        }
        if (player.hp < Math.min(3, player.maxHp)) {
          player.hp = Math.min(3, player.maxHp);
          player.update();
        }
      }
      await player.loseMaxHp(1);
      if (!player.isIn()) return;

      const x = getAndoainX(player);
      const phaseEvt = event.getParent("phase");

      for (let i = 0; i < x; i++) {
        if (!player.isIn()) break;
        const opts = [];

        // ① 可重置的自身技能
        const resettable = [];
        for (const sk of (player.awakenedSkills || [])) {
          if (!resettable.includes(sk)) resettable.push(sk);
        }
        const skillStat = player.getStat("skill") || {};
        for (const sk of Object.keys(skillStat)) {
          if (skillStat[sk] > 0 && !resettable.includes(sk)) resettable.push(sk);
        }
        if (player.marks) {
          for (const mk of Object.keys(player.marks)) {
            if (mk.endsWith("_roundcount")) {
              const base = mk.slice(0, -"_roundcount".length);
              if (!resettable.includes(base)) resettable.push(base);
            }
          }
        }
        if (resettable.length > 0) opts.push("①重置自己的一个技能");

        // ② 本回合未执行阶段
        const availPhases = [];
        if (phaseEvt && Array.isArray(phaseEvt.phaseList)) {
          const curIdx = typeof phaseEvt.num === "number" ? phaseEvt.num : -1;
          const hijacked = phaseEvt._xymyAndoainHijack || {};
          for (let idx = curIdx + 1; idx < phaseEvt.phaseList.length; idx++) {
            const raw = (phaseEvt.phaseList[idx] || "").split("|")[0];
            if (raw.startsWith("skip") || hijacked[idx]) continue;
            availPhases.push({ idx, raw, label: `${PHASE_CN_MAP[raw] || raw}(#${idx + 1})` });
          }
        }
        if (availPhases.length > 0) opts.push("②令本回合一未执行阶段变为你的出牌阶段");

        opts.push("③令所有角色摸牌阶段额定摸牌数+1", "cancel2");

        const res = await player.chooseControl(opts).set(
          "prompt",
          `孤葬不尽之途（第 ${i + 1}/${x} 次，可重复选择）：选择一项`
        ).set("ai", () => {
          if (opts.includes("①重置自己的一个技能") && player.awakenedSkills?.includes("xymy_guzangbujin")) {
            return "①重置自己的一个技能";
          }
          if (opts.includes("②令本回合一未执行阶段变为你的出牌阶段")) return "②令本回合一未执行阶段变为你的出牌阶段";
          return "③令所有角色摸牌阶段额定摸牌数+1";
        }).forResult();

        if (!res || !res.control || res.control === "cancel2") break;

        if (res.control.startsWith("①")) {
          const labels = resettable.map((sk) => `${get.translation(sk)}`);
          let chosenIdx = 0;
          if (resettable.length > 1) {
            const pickSk = await player.chooseControl(labels).set("prompt", "孤葬不尽之途：选择要重置的自身技能").set("ai", () => {
              const gIdx = resettable.indexOf("xymy_guzangbujin");
              return gIdx >= 0 ? labels[gIdx] : labels[0];
            }).forResult();
            if (pickSk && typeof pickSk.index === "number") chosenIdx = pickSk.index;
          }
          const sk = resettable[chosenIdx];
          if (player.restoreSkill) player.restoreSkill(sk);
          if (skillStat[sk] !== undefined) skillStat[sk] = 0;
          const rk = `${sk}_roundcount`;
          if (player.marks && player.marks[rk]) {
            delete player.storage[rk];
            player.unmarkSkill(rk);
          }
          game.log(player, "通过【孤葬不尽之途】重置了技能", `#g【${get.translation(sk)}】`);
        } else if (res.control.startsWith("②")) {
          const pLabels = availPhases.map((item) => item.label);
          let chosenP = availPhases[0];
          if (availPhases.length > 1) {
            const pickP = await player.chooseControl(pLabels).set("prompt", "孤葬不尽之途：选择本回合一个未执行阶段变为你的出牌阶段").set("ai", () => pLabels[0]).forResult();
            if (pickP && typeof pickP.index === "number") chosenP = availPhases[pickP.index];
          }
          phaseEvt._xymyAndoainHijack = phaseEvt._xymyAndoainHijack || {};
          phaseEvt._xymyAndoainHijack[chosenP.idx] = player;
          game.log(player, "令本回合的", chosenP.label, "变为自己的出牌阶段！");
        } else if (res.control.startsWith("③")) {
          game._xymyAndoainDrawBonus = (game._xymyAndoainDrawBonus || 0) + 1;
          game.log(player, `令本局所有角色摸牌阶段额定摸牌数+1（累计 +${game._xymyAndoainDrawBonus}）！`);
        }
      }
    },
  },
  _xymy_andoain_phase_hijack: {
    charlotte: true,
    superCharlotte: true,
    trigger: {
      player: [
        "phaseZhunbeiBefore",
        "phaseJudgeBefore",
        "phaseDrawBefore",
        "phaseUseBefore",
        "phaseDiscardBefore",
        "phaseJieshuBefore",
      ],
    },
    priority: 100,
    forced: true,
    silent: true,
    filter(event) {
      const phaseEvt = event.getParent("phase");
      if (!phaseEvt || !phaseEvt._xymyAndoainHijack) return false;
      const hijacker = phaseEvt._xymyAndoainHijack[event.phaseIndex];
      return Boolean(hijacker && hijacker.isIn());
    },
    async content(event, trigger) {
      const phaseEvt = trigger.getParent("phase");
      const hijacker = phaseEvt._xymyAndoainHijack[trigger.phaseIndex];
      delete phaseEvt._xymyAndoainHijack[trigger.phaseIndex];
      trigger.cancel();
      game.log(hijacker, "因【孤葬不尽之途】执行转化后的出牌阶段！");
      await hijacker.phaseUse();
    },
  },
  _xymy_andoain_draw_bonus: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseDrawBegin2" },
    forced: true,
    silent: true,
    filter(event) {
      return !event.numFixed && (game._xymyAndoainDrawBonus || 0) > 0;
    },
    async content(event, trigger) {
      trigger.num += game._xymyAndoainDrawBonus;
    },
  },
};

export const terraWarPrtsLoneTranslate = {
  // 伊内丝
  xymy_bingxijuying: "屏息聚影",
  xymy_bingxijuying_info: "每回合结束后，你可令一名有手牌的角色选择一项：①交给你一张【影】；②令你观看其手牌并获得一张，然后你弃置自己与其各一张牌并各获得一张【影】。",
  xymy_anyewuming: "暗夜无明",
  xymy_anyewuming_info: "锁定技，你的【影】不计入手牌上限；你造成伤害后摸X张牌；你受到有来源的伤害后与伤害来源各弃置X张牌，然后你可将一张【影】视为其中一张被弃置的牌使用（X为伤害值）。",
  xymy_anyewuming_draw: "暗夜无明",
  xymy_anyewuming_dmg: "暗夜无明",

  // 隐德来希
  xymy_duxinghangchuan: "独行的航船",
  xymy_duxinghangchuan_info: "你使用红色即时牌时，可失去1点体力或护甲令之：①造成的伤害视为流失体力；②获得牌数/伤害值+1。背水：额外将1点体力转化为护甲。",
  xymy_duxinghangchuan_dmg_plus: "独行的航船",
  xymy_duxinghangchuan_draw_plus: "独行的航船",
  xymy_duxinghangchuan_gain_plus: "独行的航船",
  xymy_duxinghangchuan_to_losehp: "独行的航船",
  xymy_xueyulei: "血与泪的结晶",
  xymy_xueyulei_info: "锁定技，有角色体力流失或你体力/护甲减少后，你摸等量牌；这些牌颜色均视为红色、造成的伤害-1，且你使用时选择一项：①恢复1点体力；②摸1张牌（离开手牌区后清除标记）。",
  xymy_xueyulei_other_losehp: "血与泪的结晶",
  xymy_xueyulei_self_hp: "血与泪的结晶",
  xymy_xueyulei_self_hujia: "血与泪的结晶",
  xymy_xueyulei_self_maxhp: "血与泪的结晶",
  xymy_xueyulei_color_use: "血与泪的结晶",
  xymy_xueyulei_use_choice: "血与泪的结晶",
  xymy_xueyulei_dmg_minus: "血与泪的结晶",
  xymy_xueyulei_dmg_zero: "血与泪的结晶",
  xymy_xueyulei_lose_tag: "血与泪的结晶",
  xymy_xueyulei_card: "结晶",

  // 普瑞赛斯
  xymy_wuqiongneihua: "无穷极内化",
  xymy_wuqiongneihua_info: "转换技，一个一级类型的牌（基本/锦囊/装备）每回合首次被使用后，你可令使用者本回合使用同类牌须弃1张牌，并令目标依次执行：阳：熔铸一半手牌（向下取整）；阴：直到下个回合结束前同类型手牌视为【影】。",
  xymy_wuqiong_cost: "内化约束",
  xymy_wuqiong_cost_info: "本回合使用对应类型的牌前须弃置一张牌。",
  xymy_wuqiong_ying_state: "内化影化",
  xymy_wuqiong_ying_state_info: "直到下个回合结束前，对应类型的手牌均视为【影】。",
  xymy_wushouxianyanbian: "无受限演变",
  xymy_wushouxianyanbian_info: "每回合每个类型（基本/锦囊/装备）限两次且每张牌限一次，有牌结算时，你可弃置1张手牌 / 其他角色可弃置1张【影】，令其伤害或目标增减1；结算后你可将1张【影】视为那张牌，不受『无穷极内化』限制使用之。",
  xymy_wushouxianyanbian_dmg: "无受限演变",
  xymy_wushouxianyanbian_dmg_zero: "无受限演变",
  xymy_wushouxianyanbian_after: "无受限演变",

  // 杜卡雷
  xymy_chenlunzhimo: "沉沦之殁",
  xymy_chenlunzhimo_info: "有角色受到伤害后，其可将X+1张牌置于你武将牌上并恢复1点体力（X为伤害值，至多为你体力值），若其回满体力则你增加1点实勾玉；你武将牌上牌数与体力值的关系变化时，你展示并弃置其中任意张并摸其中红色牌数量的牌；累计3次未响应此技能的其他角色本局内不能对你使用技能。",
  xymy_chenlunzhimo_dmg: "沉沦之殁",
  xymy_chenlunzhimo_rel_hp: "沉沦之殁",
  xymy_chenlunzhimo_rel_exp: "沉沦之殁",
  xymy_chenlunzhimo_rel_lose: "沉沦之殁",
  xymy_chenlun_banned: "沉沦封禁",
  xymy_chenlun_banned_info: "因累计3次未响应【沉沦之殁】，本局内不能对杜卡雷使用技能。",
  xymy_chenlun_banned_useskill: "沉沦封禁",
  xymy_chenlun_banned_choosetarget: "沉沦封禁",
  xymy_chenlun_banned_usecard: "沉沦封禁",
  xymy_zhenyinshengling: "鸩饮生灵",
  xymy_zhenyinshengling_info: "出牌阶段限一次，你可将任意张红色牌视为一张【知己知彼】或【落井下石】使用；若指定目标数大于转化牌数，你失去1点实勾玉后令该牌目标变为全体其他角色，且于结算时可获得每名角色至多一张其区域内牌（或观看手牌中的红色牌）。",
  xymy_zhenyinshengling_backup: "鸩饮生灵",
  xymy_zhenyinshengling_expand: "鸩饮生灵",
  xymy_zhenyinshengling_steal: "鸩饮生灵",

  // 奎隆，摩诃萨埵权化
  xymy_zhuxin: "逐心",
  xymy_zhuxin_info: "你成为黑色牌的目标时可熔铸任意数量的牌，于结算时令至多等量目标角色的结算改为一张可明置比结算中出现牌点数均小的手牌代替【杀】的特殊【决斗】。",
  xymy_zhuxin_replace: "逐心",
  xymy_qiuxing: "求行",
  xymy_qiuxing_info: "有牌在使用或结算时被转化或创造时，你可与牌堆拼点并获得点数较小的拼点牌（点数相同自选），令那张牌结算中未使用或打出牌的目标角色于结算后各进行一次【浮雷】判定（黑桃受到1点雷电伤害）。",
  xymy_qiuxing_use: "求行",
  xymy_qiuxing_respond: "求行",
  xymy_qiuxing_track_use: "求行",
  xymy_qiuxing_track_resp: "求行",
  xymy_qiuxing_after: "求行",

  // 奎萨图什塔
  xymy_cejinquanheng: "策尽权衡谋求",
  xymy_cejinquanheng_info: "你造成伤害时或获得其他角色的牌时，可摸X张牌并令伤害或获得牌数+1，以此法获得的牌直到你下次濒死前不计入手牌上限并明置之（X为你体力值与已损体力值取高）。",
  xymy_cejinquanheng_dmg: "策尽权衡谋求",
  xymy_cejinquanheng_gain: "策尽权衡谋求",
  xymy_cejinquanheng_dying: "策尽权衡谋求",
  xymy_cejin_card: "权衡",
  xymy_wangqulunhui: "妄取轮回永恒",
  xymy_wangqulunhui_info: "锁定技，其他角色每回合可至多一次使用或打出你的明置牌；只要该牌目标不包含你或使用/打出牌者，你受到1点无来源伤害后展示其手牌并获得其中1张明置之；你因此失去最后一种花色的明置牌或进入濒死状态时，失去1点体力上限。",
  xymy_wangqu_use_other: "妄取轮回永恒",
  xymy_wangqu_use_other_backup: "妄取轮回永恒",
  xymy_wangqu_after_use: "妄取轮回永恒",
  xymy_wangqu_after_resp: "妄取轮回永恒",
  xymy_wangqu_dying: "妄取轮回永恒",

  // 特雷西斯
  xymy_zhecunxu: "折存续之权",
  xymy_zhecunxu_info: "出牌阶段开始时，你可视为使用一张【调兵遣将】；每有1名目标角色换牌你摸1张牌，每有1名目标角色未换牌你本回合对其使用牌不受距离和次数限制。",
  xymy_zhecunxu_buff: "折存续之权",
  xymy_zhecunxu_buff_info: "本回合对未换牌目标使用牌不受距离和次数限制。",
  xymy_ranshengling: "染生灵之悲",
  xymy_ranshengling_info: "你使用非装备伤害类牌指定唯一其他目标时，可与其同时秘密各选一项：①伤害+1；②目标+1；③不可被响应（重复不叠加）。若结算后造成过伤害，你失去1点体力上限并摸1张牌。",
  xymy_ranshengling_dmg: "染生灵之悲",
  xymy_ranshengling_track: "染生灵之悲",
  xymy_ranshengling_after: "染生灵之悲",

  // 安多恩
  xymy_duxingqiudao: "独行求道之途",
  xymy_duxingqiudao_info: "出牌阶段限一次，你可弃置2张牌或流失1点体力，令所有其他角色依次选择：①成为与牌堆【决斗】的目标（结算中黑色牌均视为【杀】，不出【杀】受1点无来源伤害）；②令你摸X张牌（X为你本局濒死次数，至少为1）。",
  xymy_andoain_dying_counter: "独行求道之途",
  xymy_andoain_black_sha: "独行求道之途",
  xymy_guzangbujin: "孤葬不尽之途",
  xymy_guzangbujin_info: "觉醒技，你进入濒死状态时跳过求桃直接回复体力至3并减1点体力上限，然后可执行共X次（可重复）：①重置自己的一个技能；②令本回合一个未执行阶段变为你的出牌阶段；③令本局所有角色摸牌阶段额定摸牌数+1（X同『独行求道之途』）。",
  _xymy_andoain_phase_hijack: "孤葬不尽之途",
  _xymy_andoain_draw_bonus: "孤葬不尽之途",
};

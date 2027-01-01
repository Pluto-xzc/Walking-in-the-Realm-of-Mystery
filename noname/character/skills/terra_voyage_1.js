/**
 * 再探泰拉 · 无休航行（上）：11 名武将技能实现
 * 凯尔希(c063)、伊芙利特(c064)、妮芙(c065)、逻各斯(c066)、维什戴尔(c067)、
 * 桃金娘(c068)、九色鹿(c069)、尤里卡(c070)、阿斯卡纶(c071)、Mon3tr(c072)、巫恋(c073)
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

function getAllRevealedEntries() {
  const out = [];
  for (const p of game.filterPlayer((x) => x.isIn())) {
    for (const c of getRevealedHand(p)) {
      out.push({ owner: p, card: c });
    }
  }
  return out;
}

function syncWulianCurses() {
  const wulian = game.findPlayer((p) => p.isIn() && p.hasSkill("xymy_wuzizuzhou"));
  for (const t of game.filterPlayer((x) => x.isIn())) {
    const shouldCurse = Boolean(wulian && t !== wulian && t.countCards("h") > 0 && getRevealedHand(t).length * 2 >= t.countCards("h"));
    const hasCurse = t.hasSkill("xymy_wzzz_cursed", null, true, false);
    if (!shouldCurse && hasCurse) {
      t.removeSkill("xymy_wzzz_cursed");
    }
  }
}

export const terraVoyage1Skills = {
  /* ========================================================================
   * 1. 凯尔希（xymy_c063）：传语 + 谋世
   * ======================================================================== */
  xymy_chuanyu: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      if (!getUnrevealedHand(player).length) return false;
      const eligibleOthers = game.filterPlayer((p) => p.isIn() && p !== player && getUnrevealedHand(p).length > 0);
      return eligibleOthers.length > 0 || getUnrevealedHand(player).length >= 2;
    },
    async content(event, trigger, player) {
      const ownUnrev = getUnrevealedHand(player);
      const otherElig = game.filterPlayer((p) => p.isIn() && p !== player && getUnrevealedHand(p).length > 0);
      // 若包含自己，则明置后自己仍须至少留 1 张暗置牌才算有可明置牌
      const maxX = Math.min(ownUnrev.length, otherElig.length + (ownUnrev.length >= 2 ? 1 : 0));
      if (maxX <= 0) return;

      const cRes = await player.chooseCard("h", [1, maxX], true, (card) => !(card.hasGaintag && card.hasGaintag("xymy_mingzhi"))).set(
        "prompt",
        `传语：选择 1~${maxX} 张暗置手牌明置，然后选择等量有可明置手牌的角色`
      ).set("ai", (card) => 6 - get.value(card)).forResult();
      if (!cRes || !cRes.bool || !cRes.cards?.length) return;

      lib.xymyRevealHand(player, cRes.cards);
      game.log(player, "发动【传语】，明置了", cRes.cards);

      const x = cRes.cards.length;
      const eligNow = game.filterPlayer((p) => p.isIn() && getUnrevealedHand(p).length > 0);
      const pickCount = Math.min(x, eligNow.length);
      if (pickCount <= 0) return;

      const tRes = await player.chooseTarget(
        pickCount,
        `传语：选择 ${pickCount} 名有暗置手牌的角色`,
        (card, p, target) => getUnrevealedHand(target).length > 0,
        true
      ).set("ai", (target) => {
        if (target === player) return -5;
        return -get.attitude(player, target) + (target.hp <= 2 ? 2 : 0);
      }).forResult();
      if (!tRes || !tRes.bool || !tRes.targets?.length) return;

      const targets = tRes.targets.slice().sortBySeat(player);
      for (const t of targets) {
        if (!t.isIn()) continue;
        const tUnrev = getUnrevealedHand(t);
        if (!tUnrev.length) continue;

        const kalTypes = new Set(getRevealedHand(player).map((c) => lib.xymyGetPrimaryType(c)));
        const diffCards = tUnrev.filter((c) => !kalTypes.has(lib.xymyGetPrimaryType(c)));
        const opts = [];
        if (diffCards.length) opts.push("明置一张与凯尔希明置牌类型均不同的牌");
        opts.push("失去1点体力并明置一张牌，然后凯尔希暗置一张牌");

        const pick = await t.chooseControl(opts).set("prompt", "传语：选择一项").set("ai", () => {
          if (diffCards.length) return opts[0];
          return opts[opts.length - 1];
        }).forResult();

        if (pick && pick.control === "明置一张与凯尔希明置牌类型均不同的牌" && diffCards.length) {
          const r1 = await t.chooseCard("h", 1, true, (c) => diffCards.includes(c)).set("prompt", "传语：选择一张暗置手牌明置").forResult();
          if (r1 && r1.bool && r1.cards?.length) {
            lib.xymyRevealHand(t, r1.cards);
            game.log(t, "明置了", r1.cards);
          }
        } else {
          await t.loseHp(1);
          if (t.isIn() && getUnrevealedHand(t).length) {
            const r2 = await t.chooseCard("h", 1, true, (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))).set("prompt", "传语：选择一张暗置手牌明置").forResult();
            if (r2 && r2.bool && r2.cards?.length) {
              lib.xymyRevealHand(t, r2.cards);
              game.log(t, "明置了", r2.cards);
            }
          }
          if (player.isIn() && getRevealedHand(player).length) {
            const r3 = await player.chooseCard("h", 1, true, (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")).set("prompt", "传语：选择一张明置手牌暗置").forResult();
            if (r3 && r3.bool && r3.cards?.length) {
              await lib.xymyConcealHand(player, r3.cards);
              game.log(player, "暗置了1张明置牌");
            }
          }
        }
      }
    },
    ai: {
      order: 7,
      result: { player: 1 },
    },
  },
  xymy_moushi: {
    locked: true,
    group: ["xymy_moushi_less_lose", "xymy_moushi_less_conceal", "xymy_moushi_gain"],
  },
  xymy_moushi_less_lose: {
    trigger: { global: ["loseAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event) {
      if (event._xymyKeepStateSwap) return false;
      if (!Array.isArray(event._xymyLostRevealed) || !event._xymyLostRevealed.length) return false;
      if (event.type === "use" || event.getParent("useCard", true)) return false;
      return true;
    },
    async content(event, trigger, player) {
      const next = player.draw(1);
      next._xymyMoushiDraw = true;
      await next;
    },
  },
  xymy_moushi_less_conceal: {
    trigger: { global: "xymyConcealAfter" },
    forced: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.length > 0;
    },
    async content(event, trigger, player) {
      const next = player.draw(1);
      next._xymyMoushiDraw = true;
      await next;
    },
  },
  xymy_moushi_gain: {
    trigger: { player: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      const got = lib.xymyGetGainedCards(event, player);
      if (!got.length) return false;
      if (event._xymyMoushiDraw) return false;
      if (event.getParent("xymy_moushi_less_lose", true) || event.getParent("xymy_moushi_less_conceal", true)) return false;
      return true;
    },
    async content(event, trigger, player) {
      const tRes = await player.chooseTarget(1, "谋世：选择一名角色，令其本回合内不能使用或打出明置或暗置牌", true).set("ai", (t) => {
        if (t === player) return -10;
        return -get.attitude(player, t) * (1 + t.countCards("h"));
      }).forResult();
      if (!tRes || !tRes.bool || !tRes.targets?.length) return;
      const t = tRes.targets[0];
      const openCnt = getRevealedHand(t).length;
      const closedCnt = getUnrevealedHand(t).length;
      const cRes = await player.chooseControl(["不能使用或打出明置牌", "不能使用或打出暗置牌"]).set(
        "prompt",
        `谋世：选择封锁${get.translation(t)}本回合的牌状态`
      ).set("ai", () => (openCnt > closedCnt ? "不能使用或打出明置牌" : "不能使用或打出暗置牌")).forResult();
      const banOpen = cRes && cRes.control === "不能使用或打出明置牌";
      t.addTempSkill(banOpen ? "xymy_moushi_ban_open" : "xymy_moushi_ban_closed", { global: "phaseAfter" });
      game.log(player, "令", t, "本回合不能使用或打出", banOpen ? "明置牌" : "暗置牌");
    },
  },
  xymy_moushi_ban_open: {
    charlotte: true,
    mark: true,
    marktext: "禁明",
    intro: { content: "本回合内不能使用或打出明置手牌。" },
    mod: {
      cardEnabled(card) {
        if (card && Array.isArray(card.cards) && card.cards.some((c) => get.position(c) === "h" && c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) return false;
      },
      cardRespondable(card) {
        if (card && Array.isArray(card.cards) && card.cards.some((c) => get.position(c) === "h" && c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) return false;
      },
    },
  },
  xymy_moushi_ban_closed: {
    charlotte: true,
    mark: true,
    marktext: "禁暗",
    intro: { content: "本回合内不能使用或打出暗置手牌。" },
    mod: {
      cardEnabled(card) {
        if (card && Array.isArray(card.cards) && card.cards.some((c) => get.position(c) === "h" && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")))) return false;
      },
      cardRespondable(card) {
        if (card && Array.isArray(card.cards) && card.cards.some((c) => get.position(c) === "h" && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")))) return false;
      },
    },
  },

  /* ========================================================================
   * 2. 伊芙利特（xymy_c064）：狂热 + 精神溶解
   * ======================================================================== */
  xymy_kuangre: {
    group: ["xymy_kuangre_ignite", "xymy_kuangre_use", "xymy_kuangre_dmg_watch", "xymy_kuangre_nodmg"],
  },
  xymy_kuangre_ignite: {
    enable: "phaseUse",
    filter(event, player) {
      if (!player.getCards("h").some((c) => !lib.xymyIsIgnited(c))) return false;
      return game.hasPlayer((p) => p !== player && p.isIn() && p.getCards("h").some((c) => !lib.xymyIsIgnited(c)));
    },
    filterTarget(card, player, target) {
      return target !== player && target.getCards("h").some((c) => !lib.xymyIsIgnited(c));
    },
    async content(event, trigger, player) {
      const ownUnign = player.getCards("h").filter((c) => !lib.xymyIsIgnited(c));
      lib.xymyIgnite(player, ownUnign);
      const t = event.target;
      const tUnign = t.getCards("h").filter((c) => !lib.xymyIsIgnited(c));
      if (tUnign.length) {
        const cnt = Math.min(2, tUnign.length);
        const picked = tUnign.randomGets(cnt);
        lib.xymyIgnite(t, picked);
      }
    },
    ai: {
      order: 8,
      result: {
        target(player, target) {
          return -get.attitude(player, target) * 1.5;
        },
      },
    },
  },
  xymy_kuangre_use: {
    enable: "phaseUse",
    filterCard(card) {
      return lib.xymyIsIgnited(card);
    },
    position: "h",
    selectCard: 1,
    viewAs: { name: "xymy_chuqibuyi" },
    viewAsFilter(player) {
      return player.getCards("h").some((c) => lib.xymyIsIgnited(c));
    },
    check(card) {
      return 6 - get.value(card);
    },
    ai: { order: 6 },
  },
  xymy_kuangre_dmg_watch: {
    trigger: { global: "damageAfter" },
    forced: true,
    silent: true,
    filter(event) {
      const u = event.getParent("useCard", true);
      return Boolean(u && u.skill === "xymy_kuangre_use");
    },
    async content(event, trigger) {
      const u = trigger.getParent("useCard", true);
      if (u) u._xymyKuangreDealtDmg = true;
    },
  },
  xymy_kuangre_nodmg: {
    trigger: { player: "useCardAfter" },
    forced: true,
    filter(event, player) {
      return event.skill === "xymy_kuangre_use" && !event._xymyKuangreDealtDmg && player.getCards("h").some((c) => lib.xymyIsIgnited(c));
    },
    async content(event, trigger, player) {
      lib.xymyExtinguish(player);
    },
  },
  xymy_jingshenrongjie: {
    group: ["xymy_jingshenrongjie_dmg", "xymy_jingshenrongjie_heal"],
  },
  xymy_jingshenrongjie_dmg: {
    trigger: { player: "damageEnd" },
    forced: true,
    getIndex(event) {
      return event.num;
    },
    filter(event) {
      return Boolean(event.source && event.source.isIn());
    },
    async content(event, trigger, player) {
      const src = trigger.source;
      const unign = src.getCards("h").filter((c) => !lib.xymyIsIgnited(c));
      if (unign.length) {
        lib.xymyIgnite(src, unign.randomGets(Math.min(2, unign.length)));
      }
      player.addTempSkill("xymy_jingshenrongjie_immune", { global: "phaseAfter" });
    },
  },
  xymy_jingshenrongjie_immune: {
    charlotte: true,
    mark: true,
    marktext: "融解",
    intro: { content: "本回合内不能成为点燃牌的目标。" },
    mod: {
      targetEnabled(card) {
        if (card && Array.isArray(card.cards) && card.cards.some((c) => lib.xymyIsIgnited(c))) return false;
        if (card && lib.xymyIsIgnited(card)) return false;
      },
    },
  },
  xymy_jingshenrongjie_heal: {
    trigger: { global: "xymyIgniteDiscardAfter" },
    forced: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.length > 0;
    },
    async content(event, trigger, player) {
      player.storage._xymyJsrjCnt = (player.storage._xymyJsrjCnt || 0) + trigger.cards.length;
      const times = Math.floor(player.storage._xymyJsrjCnt / 2);
      if (times > 0) {
        player.storage._xymyJsrjCnt -= times * 2;
        await player.recover(times);
      }
    },
  },

  /* ========================================================================
   * 3. 妮芙（xymy_c065）：答心之魔 + 构想之刻
   * ======================================================================== */
  xymy_daxinzhimo: {
    enable: "phaseUse",
    group: ["xymy_daxinzhimo_clear"],
    filter(event, player) {
      const used = player.storage.xymy_daxin_used || [];
      return game.hasPlayer((p) => p !== player && p.isIn() && p.countCards("h") > 0 && !used.includes(p));
    },
    filterTarget(card, player, target) {
      const used = player.storage.xymy_daxin_used || [];
      return target !== player && target.countCards("h") > 0 && !used.includes(target);
    },
    async content(event, trigger, player) {
      const t = event.target;
      player.storage.xymy_daxin_used = player.storage.xymy_daxin_used || [];
      player.storage.xymy_daxin_used.add(t);

      const hs = t.getCards("h").slice();
      if (!hs.length) return;
      player.viewHandcards(t);

      const reds = hs.filter((c) => lib.xymyMatchColor(c, "red", t));
      const blacks = hs.filter((c) => lib.xymyMatchColor(c, "black", t));
      const redPairs = Math.floor(reds.length / 2);
      const blackPairs = Math.floor(blacks.length / 2);

      const toReveal = [];
      const unrevReds = reds.filter((c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
      if (redPairs > 0 && unrevReds.length) {
        const cnt = Math.min(redPairs, unrevReds.length);
        const r = await player.chooseCardButton(unrevReds, cnt, true, `答心之魔：选择${get.translation(t)}的 ${cnt} 张红牌明置`).set("ai", (b) => get.value(b.link)).forResult();
        if (r && r.bool && r.links) toReveal.addArray(r.links);
      }
      const unrevBlacks = blacks.filter((c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")) && !toReveal.includes(c));
      if (blackPairs > 0 && unrevBlacks.length) {
        const cnt = Math.min(blackPairs, unrevBlacks.length);
        const r = await player.chooseCardButton(unrevBlacks, cnt, true, `答心之魔：选择${get.translation(t)}的 ${cnt} 张黑牌明置`).set("ai", (b) => get.value(b.link)).forResult();
        if (r && r.bool && r.links) toReveal.addArray(r.links);
      }
      if (toReveal.length) {
        lib.xymyRevealHand(t, toReveal);
        game.log(player, "明置了", t, "的", toReveal);
      }

      const suitCounts = {};
      let hasDupSuit = false;
      for (const c of hs) {
        const s = get.suit(c, t);
        if (s && s !== "none") {
          suitCounts[s] = (suitCounts[s] || 0) + 1;
          if (suitCounts[s] >= 2) hasDupSuit = true;
        }
      }
      if (hasDupSuit && t.isIn()) {
        await t.damage(1, player);
      }
    },
    ai: {
      order: 7.5,
      result: {
        target(player, target) {
          return -get.attitude(player, target) * (target.countCards("h") >= 2 ? 2 : 0.5);
        },
      },
    },
  },
  xymy_daxinzhimo_clear: {
    trigger: { player: ["phaseUseEnd", "phaseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_daxin_used = [];
    },
  },
  xymy_gouxiangzhike: {
    enable: ["chooseToUse", "chooseToRespond"],
    group: ["xymy_gouxiangzhike_chain"],
    filter(event, player) {
      const revList = getAllRevealedEntries();
      if (!revList.length) return false;
      const hs = player.getCards("h");
      if (!hs.length) return false;
      const matchColors = hs.some((hc) => revList.some((r) => lib.xymySameColor(hc, r.card, player)));
      if (!matchColors) return false;
      const pool = lib.xymyGetPrintableCards().filter((row) => lib.xymyIsInstantCard({ name: row[2] }));
      return pool.some((row) => event.filterCard({ name: row[2], nature: row[3], isCard: true }, player, event));
    },
    chooseButton: {
      dialog(event, player) {
        const pool = lib.xymyGetPrintableCards().filter((row) => {
          if (!lib.xymyIsInstantCard({ name: row[2] })) return false;
          return event.filterCard({ name: row[2], nature: row[3], isCard: true }, player, event);
        });
        return ui.create.dialog("构想之刻：选择视为使用或打出的即时牌", [pool, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        return evt.filterCard({ name: button.link[2], nature: button.link[3], isCard: true }, player, evt);
      },
      check(button) {
        const p = _status.event.player;
        const name = button.link[2];
        if (name === "tao" && p.hp < p.maxHp) return 8;
        if (name === "wuzhong") return 7;
        if (name === "sha") return 5;
        return 3;
      },
      backup(links, player) {
        const name = links[0][2];
        const nature = links[0][3];
        return {
          filterCard(card, p) {
            return get.position(card) === "h" && getAllRevealedEntries().some((r) => lib.xymySameColor(card, r.card, p));
          },
          position: "h",
          selectCard: 1,
          popname: true,
          viewAs: { name, nature },
          check(card) {
            return 6 - get.value(card);
          },
          onuse(result, p) {
            if (result && result.cards?.length) {
              p.storage._xymyGouxiangLastCard = result.cards[0];
            }
          },
        };
      },
      prompt(links) {
        const title = (links[0][3] ? get.translation(links[0][3]) : "") + get.translation(links[0][2]);
        return `选择一张与场上明置牌颜色相同的手牌，视为【${title}】使用或打出`;
      },
    },
    ai: { order: 4, result: { player: 1 } },
  },
  xymy_gouxiangzhike_chain: {
    trigger: { player: ["useCardAfter", "respondAfter"] },
    forced: true,
    filter(event, player) {
      return event.skill === "xymy_gouxiangzhike_backup" && !event._xymyGouxiangChained && event.cards?.length > 0;
    },
    async content(event, trigger, player) {
      const usedCard = trigger.cards[0];
      const matches = getAllRevealedEntries().filter((r) => lib.xymySameColor(usedCard, r.card, player));
      if (!matches.length) return;
      const owners = [];
      for (const m of matches) owners.add(m.owner);
      let sourceOwner = owners[0];
      if (owners.length > 1) {
        const tRes = await player.chooseTarget(1, "构想之刻：选择一名参照明置牌的持有者，其可如此使用一张牌", (card, p, t) => owners.includes(t), true).set("ai", (t) => get.attitude(player, t)).forResult();
        if (tRes && tRes.bool && tRes.targets?.length) sourceOwner = tRes.targets[0];
      }
      if (!sourceOwner || !sourceOwner.isIn()) return;
      const ownerMatches = matches.filter((m) => m.owner === sourceOwner);
      const validHand = sourceOwner.getCards("h").filter((hc) => ownerMatches.some((m) => lib.xymySameColor(hc, m.card, sourceOwner)));
      if (!validHand.length) return;

      const ask = await sourceOwner.chooseBool(`构想之刻：是否将一张同色手牌视为任意即时牌使用？`).set("ai", () => true).forResult();
      if (!ask || !ask.bool) return;

      const hcRes = await sourceOwner.chooseCard("h", 1, false, (c) => validHand.includes(c)).set("prompt", "构想之刻：选择一张同色手牌").forResult();
      if (!hcRes || !hcRes.bool || !hcRes.cards?.length) return;
      const baseCard = hcRes.cards[0];

      const pool = lib.xymyGetPrintableCards().filter((row) => {
        if (!lib.xymyIsInstantCard({ name: row[2] })) return false;
        if (["shan", "wuxie", "xymy_jinchan"].includes(row[2])) return false;
        const vc = get.autoViewAs({ name: row[2], nature: row[3] }, [baseCard]);
        return lib.filter.cardEnabled(vc, sourceOwner, "forceEnable") && sourceOwner.hasUseTarget(vc, false);
      });
      if (!pool.length) return;

      const pick = await sourceOwner.chooseButton(["构想之刻：选择要视为使用的即时牌", [pool, "vcard"]]).set("ai", (b) => {
        if (b.link[2] === "tao" && sourceOwner.hp < sourceOwner.maxHp) return 8;
        if (b.link[2] === "wuzhong") return 7;
        return 4;
      }).forResult();
      if (!pick || !pick.bool || !pick.links?.length) return;

      const vc = get.autoViewAs({ name: pick.links[0][2], nature: pick.links[0][3] }, [baseCard]);
      const useNext = sourceOwner.chooseUseTarget(vc, [baseCard], true, false);
      useNext._xymyGouxiangChained = true;
      await useNext;
    },
  },

  /* ========================================================================
   * 4. 逻各斯（xymy_c066）：语汇演化 + 剜魂具辞
   * ======================================================================== */
  xymy_yuhuiyanhua: {
    enable: "phaseUse",
    usable: 1,
    filter() {
      return game.countPlayer() >= 2;
    },
    selectTarget: 2,
    filterTarget: true,
    multitarget: true,
    targetprompt: ["声明牌名", "视为使用"],
    async content(event, trigger, player) {
      const [declarer, user] = event.targets;
      if (!declarer || !user || !declarer.isIn() || !user.isIn()) return;
      const containsSelf = declarer === player || user === player;

      const pool = lib.xymyGetPrintableCards().filter((row) => {
        if (!lib.xymyIsInstantCard({ name: row[2] })) return false;
        if (["shan", "wuxie", "xymy_jinchan"].includes(row[2])) return false;
        if (containsSelf) return true;
        const vc = { name: row[2], nature: row[3], isCard: true };
        return lib.filter.cardEnabled(vc, user, "forceEnable") && user.hasUseTarget(vc, false);
      });
      if (!pool.length) return;

      const pick = await declarer.chooseButton(["语汇演化：声明一个即时牌名", [pool, "vcard"]], true).set("ai", (b) => {
        const nm = b.link[2];
        if (containsSelf) {
          const goodForBoth = get.attitude(declarer, declarer) > 0 && get.attitude(declarer, user) > 0;
          if (goodForBoth && (nm === "wuzhong" || nm === "tao")) return 9;
          if (!goodForBoth && (nm === "sha" || nm === "juedou" || nm === "huogong")) return 8;
        } else {
          if (nm === "wuzhong") return 7;
          if (nm === "sha") return 6;
        }
        return 3;
      }).forResult();
      if (!pick || !pick.bool || !pick.links?.length) return;

      const vcard = { name: pick.links[0][2], nature: pick.links[0][3], isCard: true };
      game.log(declarer, "声明了", vcard, "，令", user, "视为使用之");
      if (containsSelf) {
        await user.useCard(vcard, [declarer, user], false);
      } else {
        await user.chooseUseTarget(vcard, true, false);
      }
    },
    ai: {
      order: 7,
      result: {
        player: 1,
      },
    },
  },
  xymy_wanhunjuci: {
    locked: true,
    forced: true,
    trigger: { global: "useCardAfter" },
    filter(event) {
      if (!event.player || !event.player.isIn() || !event.card) return false;
      const isVirtual = !Array.isArray(event.cards) || event.cards.length === 0;
      const isConverted = Array.isArray(event.cards) && event.cards.length > 0 && (
        event.cards.length !== 1 ||
        get.name(event.card) !== event.cards[0].name ||
        (event.card.nature || "") !== (event.cards[0].nature || "")
      );
      return isVirtual || isConverted;
    },
    async content(event, trigger, player) {
      const u = trigger.player;
      const usedName = get.name(trigger.card);
      const usedType = lib.xymyGetPrimaryType(trigger.card);
      const canDisc = u.getCards("he").some((c) => get.name(c) === usedName || lib.xymyGetPrimaryType(c) === usedType);
      let discarded = null;
      if (canDisc) {
        const res = await u.chooseToDiscard("he", 1, (c) => get.name(c) === usedName || lib.xymyGetPrimaryType(c) === usedType).set(
          "prompt",
          `剜魂具辞：弃置一张【${get.translation(usedName)}】或同类牌，否则失去1点体力`
        ).set("ai", (c) => (u.hp <= 2 ? 7 - get.value(c) : 5 - get.value(c))).forResult();
        if (res && res.bool && res.cards?.length) discarded = res.cards[0];
      }
      if (!discarded) {
        await u.loseHp(1);
      } else if (lib.xymyGetPrimaryType(discarded) === usedType && player.isIn()) {
        await player.draw(1);
      }
    },
  },

  /* ========================================================================
   * 5. 维什戴尔（xymy_c067）：独行路 + 余残念
   * ======================================================================== */
  xymy_duxinglu: {
    trigger: { player: "phaseUseEnd" },
    filter(event, player) {
      const czSuits = new Set(lib.xymyGetCentralZone().map((c) => get.suit(c)).filter((s) => s && s !== "none"));
      return player.getCards("he").some((c) => !czSuits.has(get.suit(c, player)));
    },
    async content(event, trigger, player) {
      const czSuits = new Set(lib.xymyGetCentralZone().map((c) => get.suit(c)).filter((s) => s && s !== "none"));
      const dRes = await player.chooseToDiscard("he", 1, (c) => !czSuits.has(get.suit(c, player))).set(
        "prompt",
        "独行路：是否弃置一张花色与中央区均不同的牌，对一名攻击范围外角色（若无则所有其他角色）造成1点火焰伤害？"
      ).set("ai", (c) => 9 - get.value(c)).forResult();
      if (!dRes || !dRes.bool || !dRes.cards?.length) return;

      const outOfRange = game.filterPlayer((p) => p !== player && p.isIn() && !player.inRange(p));
      if (outOfRange.length > 0) {
        const tRes = await player.chooseTarget(1, "独行路：选择一名攻击范围外的角色造成1点火焰伤害", (c, p, t) => outOfRange.includes(t), true).set("ai", (t) => -get.attitude(player, t)).forResult();
        if (tRes && tRes.bool && tRes.targets?.length) {
          await tRes.targets[0].damage(1, "fire", player);
        }
      } else {
        const allOthers = game.filterPlayer((p) => p !== player && p.isIn()).sortBySeat(player);
        for (const t of allOthers) {
          if (t.isIn()) await t.damage(1, "fire", player);
        }
      }
    },
  },
  xymy_yucannian: {
    locked: true,
    group: ["xymy_yucannian_src", "xymy_yucannian_got", "xymy_yucannian_mod", "xymy_yucannian_boost"],
  },
  xymy_yucannian_card: {
    charlotte: true,
    marktext: "念",
    intro: { name: "余残念", content: "expansion", markcount: "expansion" },
  },
  xymy_yucannian_src: {
    trigger: { source: "damageSource" },
    forced: true,
    filter(event, player) {
      return event.player && event.player.isIn();
    },
    async content(event, trigger) {
      const cards = get.cards(1);
      if (cards.length) {
        const next = trigger.player.addToExpansion(cards, "draw");
        next.gaintag.add("xymy_yucannian_card");
        await next;
      }
    },
  },
  xymy_yucannian_got: {
    trigger: { player: "damageEnd" },
    forced: true,
    filter(event) {
      return Boolean(event.source && event.source.isIn());
    },
    async content(event, trigger) {
      const cards = get.cards(1);
      if (cards.length) {
        const next = trigger.source.addToExpansion(cards, "draw");
        next.gaintag.add("xymy_yucannian_card");
        await next;
      }
    },
  },
  xymy_yucannian_mod: {
    mod: {
      inRange(from, to) {
        if (to && to.getExpansions("xymy_yucannian_card").length > 0) return true;
      },
    },
  },
  xymy_yucannian_boost: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) {
      return event.hasNature && event.hasNature() && event.player && event.player.getExpansions("xymy_yucannian_card").length > 0;
    },
    async content(event, trigger) {
      const exp = trigger.player.getExpansions("xymy_yucannian_card");
      if (!exp.length) return;
      await trigger.player.loseToDiscardpile([exp[0]]);
      trigger.num += 1;
      game.log(trigger.player, "弃置了1张【余残念】牌，本次属性伤害+1");
    },
  },

  /* ========================================================================
   * 6. 桃金娘（xymy_c068）：干员的好帮手 + 小小的“大”将军
   * ======================================================================== */
  xymy_ganyuanbangshou: {
    group: ["xymy_ganyuanbangshou_draw", "xymy_ganyuanbangshou_end"],
  },
  xymy_ganyuanbangshou_draw: {
    trigger: { global: "phaseDrawBefore" },
    filter(event) {
      return event.player && event.player.isIn();
    },
    async content(event, trigger, player) {
      const t = trigger.player;
      const optHp = `调整至其体力值(${t.hp})`;
      const optMax = `调整至其体力上限(${t.maxHp})`;
      const res = await player.chooseControl(["不发动", optHp, optMax]).set(
        "prompt",
        `干员的好帮手：是否令${get.translation(t)}将手牌数调整至体力值或体力上限？`
      ).set("ai", () => {
        const att = get.attitude(player, t);
        if (att > 0 && t.countCards("h") < t.maxHp) return optMax;
        if (att < 0 && t.countCards("h") > t.hp) return optHp;
        return "不发动";
      }).forResult();
      if (!res || res.control === "不发动") return;

      const targetNum = res.control === optHp ? t.hp : t.maxHp;
      await lib.xymyAdjustHand(t, targetNum);
      player.storage.xymy_gybs_watch = t;
    },
  },
  xymy_ganyuanbangshou_end: {
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return player.storage.xymy_gybs_watch === event.player;
    },
    async content(event, trigger, player) {
      const t = player.storage.xymy_gybs_watch;
      player.storage.xymy_gybs_watch = null;
      const dealt = t.getHistory("sourceDamage").reduce((s, e) => s + (e.num || 0), 0);
      if (dealt > 0 && player.isIn()) {
        await player.draw(dealt);
      }
    },
  },
  xymy_xiaoxiaodajiangjun: {
    group: ["xymy_xxdjj_give", "xymy_xxdjj_use"],
  },
  xymy_xxdjj_give: {
    enable: "phaseUse",
    filter(event, player) {
      return player.countCards("h") >= 2 && game.hasPlayer((p) => p !== player && p.isIn());
    },
    filterCard: true,
    position: "h",
    selectCard: [2, Infinity],
    filterTarget(card, player, target) {
      return target !== player;
    },
    async content(event, trigger, player) {
      const t = event.target;
      const cards = event.cards.slice();
      await player.give(cards, t);
      const gainArmor = Math.ceil(cards.length / 2);
      if (player.isIn() && gainArmor > 0) {
        await player.changeHujia(gainArmor);
      }
      player.storage.xymy_xxdjj_queue = player.storage.xymy_xxdjj_queue || [];
      player.storage.xymy_xxdjj_queue.add(t);
    },
    ai: {
      order: 3,
      result: {
        target(player, target) {
          return get.attitude(player, target) > 0 ? 2 : -1;
        },
      },
    },
  },
  xymy_xxdjj_use: {
    trigger: { player: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return Array.isArray(player.storage.xymy_xxdjj_queue) && player.storage.xymy_xxdjj_queue.length > 0;
    },
    async content(event, trigger, player) {
      const queue = player.storage.xymy_xxdjj_queue.splice(0);
      for (const t of queue) {
        if (!t || !t.isIn()) continue;
        for (let i = 0; i < 2; i++) {
          if (!t.isIn() || !t.countCards("h")) break;
          const res = await t.chooseToUse(`小小的“大”将军：可使用一张手牌（第 ${i + 1}/2 张）`, (card, p, ev) => {
            if (get.position(card) !== "h") return false;
            return lib.filter.cardEnabled(card, p, "forceEnable") && lib.filter.filterCard(card, p, ev);
          }).forResult();
          if (!res || !res.bool) break;
        }
      }
    },
  },

  /* ========================================================================
   * 7. 九色鹿（xymy_c069）：祥瑞浮云 + 渡苦
   * ======================================================================== */
  xymy_xiangruifuyun: {
    locked: true,
    forced: true,
    trigger: { player: "recoverAfter" },
    filter(event) {
      return Boolean(event.card);
    },
    async content(event, trigger, player) {
      const noArmor = game.filterPlayer((p) => p.isIn() && p.hujia <= 0);
      const tRes = await player.chooseTarget(
        [1, 2],
        "祥瑞浮云：选择至多两名角色（须优先没有护甲的角色）",
        (card, p, target) => {
          const sel = ui.selected.targets || [];
          if (noArmor.length >= 2) return noArmor.includes(target);
          if (noArmor.length === 1) {
            if (sel.length === 0) return true;
            if (!sel.includes(noArmor[0])) return target === noArmor[0];
            return true;
          }
          return true;
        },
        true
      ).set("targetprompt", (t) => (t.hujia <= 0 ? "得1甲" : "1甲/摸1")).set("ai", (t) => get.attitude(player, t) + (t.hujia <= 0 ? 1 : 0)).forResult();
      if (!tRes || !tRes.bool || !tRes.targets?.length) return;

      let picked = tRes.targets.slice();
      // 若恰有 1 名无甲角色但玩家只选了 1 名有甲角色，强制修正保证满足“须优先无护甲”
      if (noArmor.length === 1 && !picked.includes(noArmor[0])) {
        picked = [noArmor[0]];
      }
      for (const t of picked) {
        if (!t.isIn()) continue;
        if (t.hujia <= 0) {
          await t.changeHujia(1);
        } else {
          const cRes = await player.chooseControl(["获得1点护甲", "摸一张牌"]).set("prompt", `祥瑞浮云：为${get.translation(t)}选择效果`).set("ai", () => (t.hujia >= 4 ? "摸一张牌" : "获得1点护甲")).forResult();
          if (cRes && cRes.control === "摸一张牌") await t.draw(1);
          else await t.changeHujia(1);
        }
      }
    },
  },
  xymy_duku: {
    trigger: { player: "phaseEnd" },
    async content(event, trigger, player) {
      await player.recover(1);
      if (!player.isIn()) return;

      const alive = game.filterPlayer((p) => p.isIn());
      const curHp = player.hp;
      const maxHpVal = Math.max(...alive.map((p) => p.hp));
      const maxCnt = alive.filter((p) => p.hp === maxHpVal).length;
      const isMax = curHp === maxHpVal;
      const isUniqueMax = isMax && maxCnt === 1;

      if (curHp === 2) {
        const allCards = player.getCards("he");
        if (allCards.length) {
          await player.recast(allCards);
        }
      }
      if (isMax && player.isIn()) {
        const curAlive = game.filterPlayer((p) => p.isIn());
        const minHpVal = Math.min(...curAlive.map((p) => p.hp));
        const minTargets = curAlive.filter((p) => p.hp === minHpVal);
        let chosen = minTargets[0];
        if (minTargets.length > 1) {
          const r = await player.chooseTarget(1, "渡苦：选择一名体力值最小的角色令其回复1点体力", (c, p, t) => minTargets.includes(t), true).set("ai", (t) => get.attitude(player, t)).forResult();
          if (r && r.bool && r.targets?.length) chosen = r.targets[0];
        }
        if (chosen && chosen.isIn()) await chosen.recover(1);
      }
      if (isUniqueMax && player.isIn()) {
        const x = game.countPlayer();
        const dr = await player.draw(x).forResult();
        const drawn = Array.isArray(dr) ? dr : (dr?.cards || []);
        if (drawn.length && player.isIn()) {
          await lib.xymyDistributeCards(player, drawn);
        }
      }
    },
    check(event, player) {
      return player.hp < player.maxHp || player.hujia < 5;
    },
  },

  /* ========================================================================
   * 8. 尤里卡（xymy_c070）：Wonder of You + 全能系美少女
   * ======================================================================== */
  xymy_wonderofyou: {
    locked: true,
    group: ["xymy_woy_dmg", "xymy_woy_discard"],
  },
  xymy_woy_dmg: {
    trigger: { player: "damageEnd" },
    forced: true,
    getIndex(event) {
      return event.num;
    },
    filter(event) {
      return Boolean(event.source && event.source.isIn());
    },
    async content(event, trigger) {
      const src = trigger.source;
      const unrev = getUnrevealedHand(src);
      let revealed = false;
      if (unrev.length >= 2) {
        const res = await src.chooseCard("h", 2, (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))).set(
          "prompt",
          "Wonder of You：明置两张手牌，否则须弃置区域内至少一半的可见牌"
        ).set("ai", () => 5).forResult();
        if (res && res.bool && res.cards?.length === 2) {
          lib.xymyRevealHand(src, res.cards);
          game.log(src, "明置了", res.cards);
          revealed = true;
        }
      }
      if (!revealed && src.isIn()) {
        const visible = [...getRevealedHand(src), ...src.getCards("ej")];
        const need = Math.floor(visible.length / 2);
        if (need > 0) {
          const dRes = await src.chooseCard("hej", [need, visible.length], true, (c) => visible.includes(c)).set(
            "prompt",
            `Wonder of You：弃置区域内至少 ${need} 张可见牌（明置手牌、装备区、判定区）`
          ).set("ai", (c) => 6 - get.value(c)).forResult();
          if (dRes && dRes.bool && dRes.cards?.length) {
            await src.discard(dRes.cards);
          }
        }
      }
    },
  },
  xymy_woy_discard: {
    trigger: { global: ["loseAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event) {
      return Array.isArray(event._xymyLostRevealed) && event._xymyLostRevealed.some((c) => get.position(c) === "d");
    },
    async content(event, trigger, player) {
      const inD = trigger._xymyLostRevealed.filter((c) => get.position(c) === "d");
      if (!inD.length) return;
      const cRes = await player.chooseControl(["获得其中一张明置牌", "获得1点护甲"]).set("prompt", "Wonder of You：选择一项").set("ai", () => (player.hujia < 3 ? "获得1点护甲" : "获得其中一张明置牌")).forResult();
      if (cRes && cRes.control === "获得1点护甲") {
        await player.changeHujia(1);
      } else {
        let pick = inD[0];
        if (inD.length > 1) {
          const r = await player.chooseCardButton(inD, 1, true, "Wonder of You：选择获得一张进入弃牌堆的明置牌").set("ai", (b) => get.value(b.link)).forResult();
          if (r && r.bool && r.links?.length) pick = r.links[0];
        }
        if (pick && get.position(pick) === "d") await player.gain(pick, "gain2");
      }
    },
  },
  xymy_quannengmeishaonv: {
    enable: ["chooseToUse", "chooseToRespond"],
    group: ["xymy_qn_reset", "xymy_qn_after"],
    mod: {
      targetInRange(card, player) {
        if (card && card._xymyQnUnlimited) return true;
      },
      cardUsable(card, player) {
        if (card && card._xymyQnUnlimited) return Infinity;
      },
    },
    filter(event, player) {
      const limit = 2 + (player.storage.xymy_qn_extra || 0);
      if ((player.storage.xymy_qn_used || 0) >= limit) return false;
      if (!player.countCards("he")) return false;
      const revList = getAllRevealedEntries();
      if (!revList.length) return false;
      return revList.some((r) => {
        const name = get.name(r.card, r.owner);
        if (name === "xymy_shanshan" || name === "xymy_ying") return false;
        const vc = { name, nature: r.card.nature, isCard: true };
        const sameColorExists = player.getCards("he").some((hc) => lib.xymySameColor(hc, r.card, player));
        if (sameColorExists) vc._xymyQnUnlimited = true;
        return event.filterCard(vc, player, event);
      });
    },
    chooseButton: {
      dialog(event, player) {
        const revList = getAllRevealedEntries().filter((r) => {
          const name = get.name(r.card, r.owner);
          if (name === "xymy_shanshan" || name === "xymy_ying") return false;
          const vc = { name, nature: r.card.nature, isCard: true };
          if (player.getCards("he").some((hc) => lib.xymySameColor(hc, r.card, player))) vc._xymyQnUnlimited = true;
          return event.filterCard(vc, player, event);
        });
        return ui.create.dialog("全能系美少女：选择一张场上明置牌复制使用或打出", [revList.map((r) => r.card), "card"]);
      },
      filter(button, player) {
        const c = button.link;
        const evt = _status.event.getParent();
        const vc = { name: get.name(c), nature: c.nature, isCard: true };
        if (player.getCards("he").some((hc) => lib.xymySameColor(hc, c, player))) vc._xymyQnUnlimited = true;
        return evt.filterCard(vc, player, evt);
      },
      check(button) {
        return get.value(button.link);
      },
      backup(links, player) {
        const refCard = links[0];
        const name = get.name(refCard);
        const nature = refCard.nature;
        return {
          filterCard: true,
          position: "he",
          selectCard: 1,
          popname: true,
          viewAs(cards, p) {
            const vc = { name, nature };
            if (cards && cards[0] && lib.xymySameColor(cards[0], refCard, p)) {
              vc._xymyQnUnlimited = true;
            }
            return vc;
          },
          check(card) {
            return 6 - get.value(card) + (lib.xymySameColor(card, refCard, player) ? 2 : 0);
          },
          onuse(result, p) {
            p.storage.xymy_qn_used = (p.storage.xymy_qn_used || 0) + 1;
            p.storage._xymyQnRefCard = refCard;
            if (result && result.card && result.card._xymyQnUnlimited) {
              result.addCount = false;
            }
          },
          onrespond(result, p) {
            p.storage.xymy_qn_used = (p.storage.xymy_qn_used || 0) + 1;
            p.storage._xymyQnRefCard = refCard;
          },
        };
      },
      prompt(links) {
        return `选择一张手牌或装备牌，视为【${get.translation(links[0])}】使用或打出`;
      },
    },
    ai: { order: 4.5, result: { player: 1 } },
  },
  xymy_qn_reset: {
    trigger: { global: "phaseBeginStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_qn_used = 0;
      player.storage.xymy_qn_extra = 0;
    },
  },
  xymy_qn_after: {
    trigger: { player: ["useCard", "respond"] },
    forced: true,
    filter(event, player) {
      if (event.skill !== "xymy_quannengmeishaonv_backup") return false;
      const ref = player.storage._xymyQnRefCard;
      const used = event.cards && event.cards[0];
      return Boolean(ref && used && lib.xymyGetPrimaryType(used) === lib.xymyGetPrimaryType(ref));
    },
    async content(event, trigger, player) {
      if (trigger.card && trigger.card._xymyQnUnlimited) {
        trigger.addCount = false;
      }
      const res = await player.chooseControl(["本回合该技能使用次数+1", "摸一张牌"]).set("prompt", "全能系美少女：两牌类型相同，选择一项").set("ai", () => "摸一张牌").forResult();
      if (res && res.control === "本回合该技能使用次数+1") {
        player.storage.xymy_qn_extra = (player.storage.xymy_qn_extra || 0) + 1;
      } else {
        await player.draw(1);
      }
    },
  },

  /* ========================================================================
   * 9. 阿斯卡纶（xymy_c071）：刽子手 + 潜影者
   * ======================================================================== */
  xymy_guizishou: {
    enable: ["chooseToUse", "chooseToRespond"],
    group: ["xymy_guizishou_targeted"],
    mod: {
      cardUsable(card, player) {
        if (card && card._xymyGuizishouFree) return Infinity;
      },
    },
    filter(event, player) {
      if (!getUnrevealedHand(player).length) return false;
      const isAppearRound = player.storage.xymy_askalon_appear_round === game.roundNumber;
      const shaVc = { name: "sha", nature: "stab", isCard: true };
      if (isAppearRound) shaVc._xymyGuizishouFree = true;
      const shanVc = { name: "shan", isCard: true };
      return event.filterCard(shaVc, player, event) || event.filterCard(shanVc, player, event);
    },
    chooseButton: {
      dialog(event, player) {
        const isAppearRound = player.storage.xymy_askalon_appear_round === game.roundNumber;
        const list = [];
        const shaVc = { name: "sha", nature: "stab", isCard: true };
        if (isAppearRound) shaVc._xymyGuizishouFree = true;
        if (event.filterCard(shaVc, player, event)) list.push(["基本", "", "sha", "stab"]);
        if (event.filterCard({ name: "shan", isCard: true }, player, event)) list.push(["基本", "", "shan"]);
        return ui.create.dialog("刽子手：明置任意张暗置手牌视为使用或打出", [list, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        const vc = { name: button.link[2], nature: button.link[3], isCard: true };
        if (player.storage.xymy_askalon_appear_round === game.roundNumber) vc._xymyGuizishouFree = true;
        return evt.filterCard(vc, player, evt);
      },
      check(button) {
        return button.link[2] === "shan" ? 6 : 5;
      },
      backup(links, player) {
        const name = links[0][2];
        const nature = links[0][3];
        const isAppearRound = player.storage.xymy_askalon_appear_round === game.roundNumber;
        const vc = { name, nature, isCard: true };
        if (isAppearRound) vc._xymyGuizishouFree = true;
        return {
          filterCard: () => false,
          selectCard: -1,
          popname: true,
          viewAs: vc,
          async precontent(event, trigger, p) {
            const unrev = getUnrevealedHand(p);
            if (!unrev.length) {
              event.result = null;
              return;
            }
            const r = await p.chooseCard("h", [1, unrev.length], true, (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))).set(
              "prompt",
              "刽子手：选择任意张暗置手牌明置"
            ).set("ai", (c) => (ui.selected.cards.length === 0 ? 6 : 0)).forResult();
            if (!r || !r.bool || !r.cards?.length) {
              event.result = null;
              return;
            }
            lib.xymyRevealHand(p, r.cards);
            game.log(p, "明置了", r.cards);
            const suits = new Set(r.cards.map((c) => get.suit(c, p)).filter((s) => s && s !== "none"));
            event.result.card._xymyGuizishouSuits = suits;
            if (isAppearRound) event.result.addCount = false;
          },
        };
      },
      prompt(links) {
        return links[0][2] === "shan" ? "确认发动【刽子手】视为使用或打出【闪】" : "确认发动【刽子手】视为使用或打出刺【杀】";
      },
    },
    ai: { order: 4, result: { player: 1 } },
  },
  xymy_guizishou_targeted: {
    trigger: { player: "useCardToPlayered" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && event.card._xymyGuizishouSuits);
    },
    async content(event, trigger) {
      const t = trigger.target;
      const useEvt = trigger.getParent();
      t.storage.xymy_guizishou_lock_info = {
        suits: trigger.card._xymyGuizishouSuits,
        useEvt,
      };
      t.addTempSkill("xymy_guizishou_lock", { global: "useCardAfter" });
    },
  },
  xymy_guizishou_lock: {
    charlotte: true,
    mark: true,
    marktext: "刽",
    intro: { content: "响应此牌时不能使用与阿斯卡纶当次明置牌同花色的牌，且须同时明置一张暗置手牌。" },
    mod: {
      cardEnabled(card, player) {
        const info = player.storage.xymy_guizishou_lock_info;
        if (!info || !card) return;
        const ev = _status.event;
        if (!ev || ev.getParent("useCard", true) !== info.useEvt) return;
        if (!getUnrevealedHand(player).length) return false;
        const s = get.suit(card, player);
        if (s && info.suits && info.suits.has(s)) return false;
      },
      cardRespondable(card, player) {
        const info = player.storage.xymy_guizishou_lock_info;
        if (!info || !card) return;
        const ev = _status.event;
        if (!ev || ev.getParent("useCard", true) !== info.useEvt) return;
        if (!getUnrevealedHand(player).length) return false;
        const s = get.suit(card, player);
        if (s && info.suits && info.suits.has(s)) return false;
      },
    },
    trigger: { player: ["useCardBefore", "respondBefore"] },
    forced: true,
    filter(event, player) {
      const info = player.storage.xymy_guizishou_lock_info;
      if (!info) return false;
      return event.getParent("useCard", true) === info.useEvt && !event._xymyGuizishouPaid;
    },
    async content(event, trigger, player) {
      const unrev = getUnrevealedHand(player);
      if (!unrev.length) {
        trigger.cancel();
        return;
      }
      const r = await player.chooseCard("h", 1, true, (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))).set("prompt", "刽子手：响应须同时明置一张手牌").forResult();
      if (r && r.bool && r.cards?.length) {
        lib.xymyRevealHand(player, r.cards);
        game.log(player, "明置了", r.cards);
        trigger._xymyGuizishouPaid = true;
      } else {
        trigger.cancel();
      }
    },
    onremove(player) {
      delete player.storage.xymy_guizishou_lock_info;
    },
  },
  xymy_qianyingzhe: {
    locked: true,
    group: ["xymy_qyz_dmg", "xymy_qyz_hide_lose", "xymy_qyz_hide_conceal", "xymy_qyz_appear"],
  },
  xymy_qyz_dmg: {
    trigger: { player: "damageEnd" },
    forced: true,
    filter(event, player) {
      return getRevealedHand(player).length > 0;
    },
    async content(event, trigger, player) {
      const rev = getRevealedHand(player);
      const cRes = await player.chooseControl(["暗置所有手牌", `摸${rev.length}张牌`]).set("prompt", "潜影者：选择一项").set("ai", () => (rev.length >= 2 ? "暗置所有手牌" : `摸${rev.length}张牌`)).forResult();
      if (cRes && cRes.control === "暗置所有手牌") {
        await lib.xymyConcealHand(player);
      } else {
        await player.draw(rev.length);
      }
    },
  },
  xymy_qyz_hide_lose: {
    trigger: { global: ["loseAfter", "loseAsyncAfter"] },
    filter(event, player) {
      if (!Array.isArray(event._xymyLostRevealed) || event._xymyLostRevealed.length < 2) return false;
      const pName = event.getParent()?.name || "";
      return event.type === "use" || event.type === "discard" || pName === "useCard" || pName === "discard" || pName === "chooseToDiscard";
    },
    check(event, player) {
      return !player.hasSkill("xymy_yinni_state");
    },
    async content(event, trigger, player) {
      player.addSkill("xymy_yinni_state");
      await player.draw(1);
      game.log(player, "发动【潜影者】，进入隐匿状态并摸了一张牌");
    },
  },
  xymy_qyz_hide_conceal: {
    trigger: { global: "xymyConcealAfter" },
    filter(event) {
      return Array.isArray(event.cards) && event.cards.length >= 2;
    },
    check(event, player) {
      return !player.hasSkill("xymy_yinni_state");
    },
    async content(event, trigger, player) {
      player.addSkill("xymy_yinni_state");
      await player.draw(1);
      game.log(player, "发动【潜影者】，进入隐匿状态并摸了一张牌");
    },
  },
  xymy_qyz_appear: {
    trigger: { player: "xymyYinniAppear" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_askalon_appear_round = game.roundNumber;
    },
  },

  /* ========================================================================
   * 10. Mon3tr（xymy_c072）：解离重构 + 负载新生
   * ======================================================================== */
  xymy_jielichonggou: {
    group: ["xymy_jlcg_open", "xymy_jlcg_close"],
  },
  xymy_jlcg_open: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      if (!getUnrevealedHand(player).length) return false;
      const pool = [...lib.xymyGetCentralZone(), ...getAllRevealedEntries().map((r) => r.card)];
      return pool.some((c) => {
        const name = get.name(c);
        if (name === "xymy_shanshan" || name === "xymy_ying") return false;
        const vc = { name, nature: c.nature, isCard: true };
        return lib.filter.cardEnabled(vc, player, "forceEnable") && player.hasUseTarget(vc, false);
      });
    },
    async content(event, trigger, player) {
      const cRes = await player.chooseCard("h", 1, true, (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))).set("prompt", "解离重构：选择一张暗置手牌明置").set("ai", (c) => 6 - get.value(c)).forResult();
      if (!cRes || !cRes.bool || !cRes.cards?.length) return;
      lib.xymyRevealHand(player, cRes.cards);

      const seen = new Set();
      const pool = [];
      for (const c of [...lib.xymyGetCentralZone(), ...getAllRevealedEntries().map((r) => r.card)]) {
        if (!c || seen.has(c)) continue;
        seen.add(c);
        const name = get.name(c);
        if (name === "xymy_shanshan" || name === "xymy_ying") continue;
        const vc = { name, nature: c.nature, isCard: true };
        if (lib.filter.cardEnabled(vc, player, "forceEnable") && player.hasUseTarget(vc, false)) {
          pool.push(c);
        }
      }
      if (!pool.length) return;
      const pick = await player.chooseCardButton(pool, 1, true, "解离重构：选择一张中央区牌或角色明置牌视为使用").set("ai", (b) => get.value(b.link)).forResult();
      if (!pick || !pick.bool || !pick.links?.length) return;
      const ref = pick.links[0];
      await player.chooseUseTarget({ name: get.name(ref), nature: ref.nature, isCard: true }, true, false);
    },
    ai: { order: 6.5, result: { player: 1 } },
  },
  xymy_jlcg_close: {
    enable: "phaseUse",
    usable: 1,
    filter(event, player) {
      return getRevealedHand(player).some((c) => {
        const name = get.name(c, player);
        if (name === "xymy_shanshan" || name === "xymy_ying") return false;
        const vc = { name, nature: c.nature, isCard: true };
        return lib.filter.cardEnabled(vc, player, "forceEnable") && player.hasUseTarget(vc, false);
      });
    },
    async content(event, trigger, player) {
      const cRes = await player.chooseCard("h", 1, true, (c) => {
        if (!(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) return false;
        const name = get.name(c, player);
        if (name === "xymy_shanshan" || name === "xymy_ying") return false;
        const vc = { name, nature: c.nature, isCard: true };
        return lib.filter.cardEnabled(vc, player, "forceEnable") && player.hasUseTarget(vc, false);
      }).set("prompt", "解离重构：选择一张明置手牌暗置并视为使用之").set("ai", (c) => get.value(c)).forResult();
      if (!cRes || !cRes.bool || !cRes.cards?.length) return;
      const card = cRes.cards[0];
      await lib.xymyConcealHand(player, [card]);
      await player.chooseUseTarget({ name: get.name(card, player), nature: card.nature, isCard: true }, true, false);
    },
    ai: { order: 6, result: { player: 1 } },
  },
  xymy_fuzaixinsheng: {
    locked: true,
    group: ["xymy_fzxs_reset", "xymy_fzxs_cap", "xymy_fzxs_track", "xymy_fzxs_src", "xymy_fzxs_got"],
  },
  xymy_fzxs_reset: {
    trigger: { global: "phaseBeginStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_fzxs_dealt = 0;
    },
  },
  xymy_fzxs_cap: {
    trigger: { source: "damageBegin4" },
    priority: -50,
    forced: true,
    filter(event, player) {
      const cap = player.getDamagedHp() + 1;
      const dealt = player.storage.xymy_fzxs_dealt || 0;
      return dealt + event.num > cap;
    },
    async content(event, trigger, player) {
      const cap = player.getDamagedHp() + 1;
      const dealt = player.storage.xymy_fzxs_dealt || 0;
      const rem = Math.max(0, cap - dealt);
      trigger.num = rem;
      if (trigger.num <= 0) trigger.cancel();
    },
  },
  xymy_fzxs_track: {
    trigger: { source: "damageEnd" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_fzxs_dealt = (player.storage.xymy_fzxs_dealt || 0) + (trigger.num || 0);
    },
  },
  xymy_fzxs_src: {
    trigger: { source: "damageSource" },
    filter(event, player) {
      const maxH = typeof player.storage._xymyMaxHujia === "number" ? player.storage._xymyMaxHujia : 5;
      return (player.hp > 0 && player.hujia < maxH) || (player.hujia > 0 && player.hp < player.maxHp);
    },
    async content(event, trigger, player) {
      const maxH = typeof player.storage._xymyMaxHujia === "number" ? player.storage._xymyMaxHujia : 5;
      const opts = ["不转化"];
      if (player.hp > 0 && player.hujia < maxH) opts.push("1点体力转化为1点护甲并摸1");
      if (player.hujia > 0 && player.hp < player.maxHp) opts.push("1点护甲转化为1点体力并摸1");
      const res = await player.chooseControl(opts).set("prompt", "负载新生：选择转化项").set("ai", () => {
        if (player.hujia > 0 && player.hp < player.maxHp) return "1点护甲转化为1点体力并摸1";
        if (player.hp >= 2 && player.hujia < maxH) return "1点体力转化为1点护甲并摸1";
        return "不转化";
      }).forResult();
      if (!res || res.control === "不转化") return;
      if (res.control === "1点体力转化为1点护甲并摸1") {
        await player.changeHp(-1, false);
        await player.changeHujia(1);
        if (player.isIn()) await player.draw(1);
        if (player.hp <= 0 && player.isIn()) await player.dying();
      } else {
        await player.changeHujia(-1);
        await player.changeHp(1, false);
        if (player.isIn()) await player.draw(1);
      }
    },
  },
  xymy_fzxs_got: {
    trigger: { player: "damageEnd" },
    filter(event, player) {
      const maxH = typeof player.storage._xymyMaxHujia === "number" ? player.storage._xymyMaxHujia : 5;
      return (player.hp > 0 && player.hujia < maxH) || (player.hujia > 0 && player.hp < player.maxHp);
    },
    async content(event, trigger, player) {
      const maxH = typeof player.storage._xymyMaxHujia === "number" ? player.storage._xymyMaxHujia : 5;
      const opts = ["不转化"];
      if (player.hp > 0 && player.hujia < maxH) opts.push("1点体力转化为1点护甲并摸1");
      if (player.hujia > 0 && player.hp < player.maxHp) opts.push("1点护甲转化为1点体力并摸1");
      const res = await player.chooseControl(opts).set("prompt", "负载新生：选择转化项").set("ai", () => {
        if (player.hujia > 0 && player.hp < player.maxHp) return "1点护甲转化为1点体力并摸1";
        if (player.hp >= 2 && player.hujia < maxH) return "1点体力转化为1点护甲并摸1";
        return "不转化";
      }).forResult();
      if (!res || res.control === "不转化") return;
      if (res.control === "1点体力转化为1点护甲并摸1") {
        await player.changeHp(-1, false);
        await player.changeHujia(1);
        if (player.isIn()) await player.draw(1);
        if (player.hp <= 0 && player.isIn()) await player.dying();
      } else {
        await player.changeHujia(-1);
        await player.changeHp(1, false);
        if (player.isIn()) await player.draw(1);
      }
    },
  },

  /* ========================================================================
   * 11. 巫恋（xymy_c073）：溃败暗示 + 无字诅咒
   * ======================================================================== */
  xymy_kuibaiaishi: {
    trigger: { global: "useCardToPlayer" },
    usable: 1,
    filter(event, player) {
      if (!event.isFirstTarget || !event.player || event.player === player || !event.player.isIn()) return false;
      if (!lib.xymyMatchColor(event.card, "black", event.player)) return false;
      return getUnrevealedHand(player).length > 0 && getUnrevealedHand(event.player).length > 0;
    },
    check(event, player) {
      return get.attitude(player, event.player) < 0;
    },
    async content(event, trigger, player) {
      const user = trigger.player;
      const r1 = await player.chooseCard("h", 1, true, (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))).set("prompt", "溃败暗示：明置自己一张暗置手牌").forResult();
      if (!r1 || !r1.bool || !r1.cards?.length) return;
      lib.xymyRevealHand(player, r1.cards);

      const uUnrev = getUnrevealedHand(user);
      if (!uUnrev.length) return;
      const uPick = uUnrev.randomGet();
      lib.xymyRevealHand(user, [uPick]);
      game.log(player, "明置了", r1.cards, "与", user, "的", uPick);

      const jres = await player.judge().forResult();
      const jcard = jres && jres.card;
      if (jcard) {
        const jName = get.name(jcard);
        const allRev = getAllRevealedEntries();
        if (allRev.some((e) => get.name(e.card, e.owner) === jName)) {
          const useEvt = trigger.getParent();
          const newTargets = game.filterPlayer((p) => p.isIn() && p !== player).sortBySeat(user);
          useEvt.card = get.autoViewAs({ name: "sha", suit: useEvt.card.suit, number: useEvt.card.number }, useEvt.cards || []);
          useEvt.targets.length = 0;
          useEvt.targets.addArray(newTargets);
          game.log(useEvt.card, "因【溃败暗示】变为对", newTargets, "使用的【杀】！");
        }
        if (lib.xymyMatchColor(jcard, "red", player) && player.isIn()) {
          await player.changeHujia(1);
        }
      }
    },
  },
  xymy_wuzizuzhou: {
    locked: true,
    group: ["xymy_wzzz_sync"],
    onremove() {
      syncWulianCurses();
    },
  },
  xymy_wzzz_sync: {
    trigger: { global: ["gainAfter", "loseAfter", "loseAsyncAfter", "xymyConcealAfter", "useCardAfter", "phaseBegin", "dieAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      syncWulianCurses();
      for (const t of game.filterPlayer((x) => x.isIn() && x !== player)) {
        const hs = t.countCards("h");
        const rev = getRevealedHand(t).length;
        if (hs > 0 && rev * 2 >= hs && !t.hasSkill("xymy_wzzz_cursed", null, true, false)) {
          const candSkills = (t.getSkills(null, false, false) || []).filter((sk) => {
            if (!sk || sk.startsWith("_") || sk.startsWith("xymy_wzzz")) return false;
            const info = lib.skill[sk];
            return info && !info.charlotte && !info.superCharlotte && !info.equipSkill;
          });
          let sealed = null;
          if (candSkills.length === 1) {
            sealed = candSkills[0];
          } else if (candSkills.length > 1) {
            const list = candSkills.map((sk) => [sk, get.translation(sk)]);
            const pick = await t.chooseButton(["无字诅咒：明置牌达半数，选择令一个技能失效", [list, "textbutton"]], true).set("ai", () => 1).forResult();
            if (pick && pick.bool && pick.links?.length) sealed = pick.links[0];
          }
          t.storage.xymy_wzzz_sealed = sealed;
          t.addSkill("xymy_wzzz_cursed");
          game.log(t, "触发【无字诅咒】，不能使用暗置手牌", sealed ? `且【${get.translation(sealed)}】失效` : "");
        }
      }
    },
  },
  xymy_wzzz_cursed: {
    charlotte: true,
    mark: true,
    marktext: "咒",
    intro: {
      content(storage, player) {
        const sk = player.storage.xymy_wzzz_sealed;
        return `明置手牌占比达到一半：不能使用暗置手牌${sk ? `，且【${get.translation(sk)}】失效` : ""}，直到占比小于一半。`;
      },
    },
    init(player) {
      player.addSkillBlocker("xymy_wzzz_cursed");
    },
    onremove(player) {
      player.removeSkillBlocker("xymy_wzzz_cursed");
      delete player.storage.xymy_wzzz_sealed;
    },
    skillBlocker(skill, player) {
      if (!skill || skill.startsWith("xymy_wzzz")) return false;
      return skill === player.storage.xymy_wzzz_sealed;
    },
    mod: {
      cardEnabled(card) {
        if (card && Array.isArray(card.cards) && card.cards.some((c) => get.position(c) === "h" && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")))) {
          return false;
        }
      },
    },
  },
};

export const terraVoyage1Translate = {
  // 凯尔希
  xymy_chuanyu: "传语",
  xymy_chuanyu_info: "出牌阶段限一次，你可以明置任意张暗置手牌（不超过存活人数）并选择等量有可明置牌的角色，他们依次选择一项：1.明置一张与你当前全部明置牌类型均不同的牌；2.失去1点体力并明置一张牌，然后你暗置一张牌。",
  xymy_moushi: "谋世",
  xymy_moushi_info: "锁定技，场上的明置牌不因使用而变少后，你摸一张牌；你不因此技能获得牌时，令一名角色本回合内不能使用或打出明置或暗置的牌。",
  xymy_moushi_less_lose: "谋世",
  xymy_moushi_less_conceal: "谋世",
  xymy_moushi_gain: "谋世",
  xymy_moushi_ban_open: "谋世·禁明",
  xymy_moushi_ban_closed: "谋世·禁暗",

  // 伊芙利特
  xymy_kuangre: "狂热",
  xymy_kuangre_info: "出牌阶段，你可点燃自己的所有未点燃手牌和一名其他角色的两张手牌；你可将自己被点燃的牌视为【出其不意】使用，若未造成伤害，则你熄灭自己所有点燃的牌。",
  xymy_kuangre_ignite: "狂热·点燃",
  xymy_kuangre_use: "狂热·出其不意",
  xymy_kuangre_dmg_watch: "狂热",
  xymy_kuangre_nodmg: "狂热",
  xymy_jingshenrongjie: "精神溶解",
  xymy_jingshenrongjie_info: "你每受到1点伤害后，点燃伤害来源两张手牌，且本回合内你不能成为点燃牌的目标；每有两张点燃牌不因使用或打出而弃置后，你恢复1点体力。",
  xymy_jingshenrongjie_dmg: "精神溶解",
  xymy_jingshenrongjie_heal: "精神溶解",
  xymy_jingshenrongjie_immune: "精神溶解",

  // 妮芙
  xymy_daxinzhimo: "答心之魔",
  xymy_daxinzhimo_info: "出牌阶段每名角色各限一次，你可观看一名其他角色的手牌，其中每有两张颜色相同，则你明置二者之一；若有花色相同，其受到1点伤害。",
  xymy_daxinzhimo_clear: "答心之魔",
  xymy_gouxiangzhike: "构想之刻",
  xymy_gouxiangzhike_info: "你可将一张颜色与明置牌颜色相同的手牌视为任意即时牌使用或打出，结算后明置牌的来源也可如此使用一张牌。",
  xymy_gouxiangzhike_backup: "构想之刻",
  xymy_gouxiangzhike_chain: "构想之刻",

  // 逻各斯
  xymy_yuhuiyanhua: "语汇演化",
  xymy_yuhuiyanhua_info: "出牌阶段限一次，你可以依次选择两名不同角色，前者声明一个可用的即时牌名并令后者视为使用之，若二者之中含你，该牌目标改为你选择的两个角色。",
  xymy_wanhunjuci: "剜魂具辞",
  xymy_wanhunjuci_info: "锁定技，有角色使用虚拟或转化牌后，其须弃置一张同名或同类牌，若其未弃置，失去1点体力；若弃置同类牌（含同名），你摸一张牌。",

  // 维什戴尔
  xymy_duxinglu: "独行路",
  xymy_duxinglu_info: "你的出牌阶段结束时，可弃置一张花色与中央区均不同的牌，并对一名攻击范围外的角色造成1点火焰伤害，若没有可选目标，则改为所有其他角色。",
  xymy_yucannian: "余残念",
  xymy_yucannian_info: "锁定技，你造成/受到伤害后，将牌堆顶的1张牌置于受伤角色/伤害来源的武将牌上，武将牌上有【余残念】牌的角色始终视为在你的攻击范围内，且受到你的属性伤害时弃置其中1张令伤害+1。",
  xymy_yucannian_card: "余残念",
  xymy_yucannian_src: "余残念",
  xymy_yucannian_got: "余残念",
  xymy_yucannian_mod: "余残念",
  xymy_yucannian_boost: "余残念",

  // 桃金娘
  xymy_ganyuanbangshou: "干员的好帮手",
  xymy_ganyuanbangshou_info: "有角色的摸牌阶段开始前，你可令其将手牌数调整至其体力值或体力上限，这个回合结束时其本回合每造成过1点伤害，你摸一张牌。",
  xymy_ganyuanbangshou_draw: "干员的好帮手",
  xymy_ganyuanbangshou_end: "干员的好帮手",
  xymy_xiaoxiaodajiangjun: "小小的“大”将军",
  xymy_xiaoxiaodajiangjun_info: "出牌阶段，你可将至少两张手牌交给一名其他角色并获得一半值的护甲（向上取整），以此法获得牌的角色可依次于本回合结束时使用至多两张手牌。",
  xymy_xxdjj_give: "小小的“大”将军",
  xymy_xxdjj_use: "小小的“大”将军",

  // 九色鹿
  xymy_xiangruifuyun: "祥瑞浮云",
  xymy_xiangruifuyun_info: "锁定技，你因牌恢复体力后令至多两名角色（须优先没有护甲的角色）各获得1点护甲，若目标已有护甲可改为令其摸一张牌。",
  xymy_duku: "渡苦",
  xymy_duku_info: "你的回合结束时，可以恢复1点体力，若此时你的体力值为：2，重铸自己所有手牌和装备牌；全场最大，令一名体力值最小的角色恢复1点体力；全场唯一最大，摸X张牌并分发。（X为存活人数）",

  // 尤里卡
  xymy_wonderofyou: "Wonder of You",
  xymy_wonderofyou_info: "锁定技，你每受到1点伤害后，来源须明置两张手牌，否则其弃置其区域内至少一半的可见牌；有明置牌进入弃牌堆时，你获得其中一张或1点护甲。",
  xymy_woy_dmg: "Wonder of You",
  xymy_woy_discard: "Wonder of You",
  xymy_quannengmeishaonv: "全能系美少女",
  xymy_quannengmeishaonv_info: "每回合限两次，你可以将一张牌视为一张明置牌使用或打出，若两牌：颜色相同，则不受距离与次数限制；类型相同，则本回合该技能使用次数+1或你摸一张牌。",
  xymy_quannengmeishaonv_backup: "全能系美少女",
  xymy_qn_reset: "全能系美少女",
  xymy_qn_after: "全能系美少女",

  // 阿斯卡纶
  xymy_guizishou: "刽子手",
  xymy_guizishou_info: "你可明置任意张手牌以视为使用或打出一张刺【杀】或【闪】，该牌目标不能使用与你当次明置牌同花色的牌响应，且响应时须同时明置一张牌；你登场的轮次内该技能使用的牌无次数限制。",
  xymy_guizishou_backup: "刽子手",
  xymy_guizishou_targeted: "刽子手",
  xymy_guizishou_lock: "刽子手",
  xymy_qianyingzhe: "潜影者",
  xymy_qianyingzhe_info: "锁定技，你受到伤害后暗置所有手牌或摸你明置手牌数张牌；有2张以上的明置牌同时被使用、弃置、暗置后，你可进入隐匿状态并摸一张牌。",
  xymy_qyz_dmg: "潜影者",
  xymy_qyz_hide_lose: "潜影者",
  xymy_qyz_hide_conceal: "潜影者",
  xymy_qyz_appear: "潜影者",

  // Mon3tr
  xymy_jielichonggou: "解离重构",
  xymy_jielichonggou_info: "出牌阶段各限一次，你可明置一张手牌以视为使用一张中央区的牌/一名角色的明置牌；可暗置一张手牌并视为使用之。",
  xymy_jlcg_open: "解离重构·明置",
  xymy_jlcg_close: "解离重构·暗置",
  xymy_fuzaixinsheng: "负载新生",
  xymy_fuzaixinsheng_info: "锁定技，你每回合造成的伤害至多为X（X为你已损体力值+1）；你造成或受到伤害后，可将1点体力/护甲转化为护甲/体力以摸一张牌。",
  xymy_fzxs_reset: "负载新生",
  xymy_fzxs_cap: "负载新生",
  xymy_fzxs_track: "负载新生",
  xymy_fzxs_src: "负载新生",
  xymy_fzxs_got: "负载新生",

  // 巫恋
  xymy_kuibaiaishi: "溃败暗示",
  xymy_kuibaiaishi_info: "回合技，其他角色使用黑色牌指定目标时，你可明置你与其各一张手牌并进行一次判定，若判定牌牌名存在于角色明置牌中，则此牌变为不包含你、包含其在内的所有其他角色的【杀】；若判定牌为红色，你获得1点护甲。",
  xymy_wuzizuzhou: "无字诅咒",
  xymy_wuzizuzhou_info: "锁定技，有明置牌的角色在技能结算中有关颜色的描述变为全颜色；其他角色的明置手牌占手牌数一半以上时，其不能使用暗置手牌且须令一个技能失效，直到明置手牌数占比小于一半。",
  xymy_wzzz_sync: "无字诅咒",
  xymy_wzzz_cursed: "无字诅咒",
};

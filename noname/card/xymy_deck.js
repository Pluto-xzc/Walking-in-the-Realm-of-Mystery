import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 行于迷域 · 196 张魔改牌堆（4副扑克牌基准，预留12张特殊机制牌位）
 * 包含全部自定义基本/锦囊/装备牌，以及按扩展规则魔改的标准/军争牌与技能
 */
const XYMY_DECK_LIST = [
  // ================= 基本牌 (104) =================
  // 刺杀 (5)
  ["spade", 2, "sha", "stab"],
  ["spade", 3, "sha", "stab"],
  ["club", 4, "sha", "stab"],
  ["spade", 5, "sha", "stab"],
  ["club", 12, "sha", "stab"],

  // 火杀 (10)
  ["diamond", 3, "sha", "fire"],
  ["heart", 3, "sha", "fire"],
  ["heart", 3, "sha", "fire"],
  ["heart", 4, "sha", "fire"],
  ["heart", 4, "sha", "fire"],
  ["diamond", 4, "sha", "fire"],
  ["diamond", 7, "sha", "fire"],
  ["diamond", 9, "sha", "fire"],
  ["diamond", 10, "sha", "fire"],
  ["heart", 11, "sha", "fire"],

  // 雷杀 (10)
  ["club", 1, "sha", "thunder"],
  ["club", 2, "sha", "thunder"],
  ["club", 2, "sha", "thunder"],
  ["club", 3, "sha", "thunder"],
  ["club", 3, "sha", "thunder"],
  ["spade", 4, "sha", "thunder"],
  ["club", 5, "sha", "thunder"],
  ["spade", 8, "sha", "thunder"],
  ["spade", 10, "sha", "thunder"],
  ["spade", 10, "sha", "thunder"],

  // 普杀 (25)
  ["spade", 3, "sha"],
  ["spade", 4, "sha"],
  ["club", 4, "sha"],
  ["spade", 5, "sha"],
  ["club", 5, "sha"],
  ["heart", 5, "sha"],
  ["diamond", 5, "sha"],
  ["spade", 6, "sha"],
  ["club", 6, "sha"],
  ["club", 6, "sha"],
  ["diamond", 6, "sha"],
  ["spade", 7, "sha"],
  ["spade", 7, "sha"],
  ["club", 7, "sha"],
  ["club", 7, "sha"],
  ["diamond", 7, "sha"],
  ["spade", 8, "sha"],
  ["club", 8, "sha"],
  ["diamond", 8, "sha"],
  ["spade", 9, "sha"],
  ["club", 9, "sha"],
  ["diamond", 9, "sha"],
  ["club", 10, "sha"],
  ["heart", 10, "sha"],
  ["spade", 12, "sha"],

  // 闪 (30)
  ["club", 1, "shan"],
  ["diamond", 1, "shan"],
  ["heart", 1, "shan"],
  ["diamond", 2, "shan"],
  ["diamond", 2, "shan"],
  ["heart", 2, "shan"],
  ["diamond", 3, "shan"],
  ["heart", 3, "shan"],
  ["diamond", 4, "shan"],
  ["diamond", 4, "shan"],
  ["heart", 5, "shan"],
  ["diamond", 6, "shan"],
  ["diamond", 7, "shan"],
  ["heart", 7, "shan"],
  ["heart", 7, "shan"],
  ["heart", 7, "shan"],
  ["diamond", 8, "shan"],
  ["heart", 8, "shan"],
  ["heart", 8, "shan"],
  ["heart", 9, "shan"],
  ["heart", 9, "shan"],
  ["club", 10, "shan"],
  ["diamond", 10, "shan"],
  ["club", 11, "shan"],
  ["diamond", 11, "shan"],
  ["diamond", 11, "shan"],
  ["heart", 11, "shan"],
  ["club", 12, "shan"],
  ["heart", 13, "shan"],
  ["heart", 13, "shan"],

  // 闪闪 (1)
  ["spade", 11, "xymy_shanshan"],

  // 桃 (14)
  ["diamond", 1, "tao"],
  ["heart", 1, "tao"],
  ["diamond", 2, "tao"],
  ["heart", 2, "tao"],
  ["heart", 4, "tao"],
  ["diamond", 5, "tao"],
  ["diamond", 5, "tao"],
  ["heart", 6, "tao"],
  ["heart", 6, "tao"],
  ["diamond", 7, "tao"],
  ["heart", 9, "tao"],
  ["diamond", 10, "tao"],
  ["heart", 11, "tao"],
  ["diamond", 12, "tao"],

  // 酒 (9)
  ["spade", 2, "jiu"],
  ["club", 3, "jiu"],
  ["spade", 4, "jiu"],
  ["club", 6, "jiu"],
  ["club", 7, "jiu"],
  ["club", 9, "jiu"],
  ["spade", 10, "jiu"],
  ["club", 13, "jiu"],
  ["diamond", 13, "jiu"],

  // ================= 锦囊牌 (62) =================
  ["heart", 1, "taoyuan"],
  ["heart", 1, "taoyuan"],
  ["diamond", 1, "wanjian"],
  ["heart", 2, "wanjian"],
  ["spade", 1, "juedou"],
  ["club", 3, "juedou"],
  ["diamond", 5, "juedou"],
  ["heart", 7, "juedou"],
  ["diamond", 12, "wugu"],
  ["heart", 13, "wugu"],
  ["club", 8, "shunshou"],
  ["heart", 8, "shunshou"],
  ["spade", 9, "shunshou"],
  ["diamond", 9, "shunshou"],
  ["spade", 6, "guohe"],
  ["spade", 7, "guohe"],
  ["spade", 8, "guohe"],
  ["club", 9, "guohe"],
  ["spade", 6, "xymy_zhujin"],
  ["heart", 10, "xymy_zhujin"],
  ["diamond", 2, "lebu"],
  ["diamond", 10, "lebu"],
  ["diamond", 11, "lebu"],
  ["spade", 2, "nanman"],
  ["spade", 2, "nanman"],
  ["club", 11, "nanman"],
  ["spade", 12, "nanman"],
  ["heart", 3, "wuzhong"],
  ["heart", 8, "wuzhong"],
  ["heart", 10, "wuzhong"],
  ["diamond", 3, "xymy_dongzhu"],
  ["club", 4, "xymy_zengbing"],
  ["club", 8, "jiedao"],
  ["club", 13, "jiedao"],
  ["heart", 5, "huogong"],
  ["diamond", 9, "huogong"],
  ["club", 2, "bingliang"],
  ["club", 7, "bingliang"],
  ["spade", 1, "tiesuo"],
  ["club", 1, "tiesuo"],
  ["spade", 3, "tiesuo"],
  ["club", 12, "tiesuo"],
  ["spade", 11, "shandian"],
  ["spade", 11, "xymy_fulei"],
  ["club", 12, "wuxie"],
  ["diamond", 12, "wuxie"],
  ["diamond", 12, "wuxie"],
  ["heart", 12, "wuxie"],
  ["heart", 12, "wuxie"],
  ["spade", 13, "wuxie"],
  ["spade", 13, "wuxie"],
  ["club", 13, "wuxie"],
  ["diamond", 13, "wuxie"],
  ["club", 10, "xymy_shushang"],
  ["spade", 4, "xymy_shuiyan"],
  ["diamond", 6, "xymy_xieling"],
  ["heart", 5, "xymy_shezhan"],
  ["diamond", 13, "xymy_diaobing"],
  ["spade", 9, "xymy_chuqibuyi"],
  ["heart", 9, "xymy_huoshaolianying"],
  ["spade", 13, "xymy_jinchan"],
  ["heart", 12, "xymy_yuanjiao"],

  // ================= 装备牌 (30) =================
  ["spade", 1, "zhuge"],
  ["diamond", 1, "zhuge"],
  ["club", 1, "cixiong"],
  ["spade", 6, "qinggang"],
  ["spade", 9, "guanshi"],
  ["heart", 6, "zhangba"],
  ["heart", 12, "qilin"],
  ["club", 8, "hanbing"],
  ["spade", 7, "guding"],
  ["diamond", 6, "zhuque"],
  ["spade", 10, "xymy_yitianjian"],
  ["club", 6, "xymy_jingyinjia"],
  ["heart", 4, "xymy_huxinjing"],
  ["spade", 3, "bagua"],
  ["club", 2, "bagua"],
  ["club", 5, "renwang"],
  ["spade", 8, "renwang"],
  ["spade", 5, "baiyin"],
  ["club", 10, "tengjia"],
  ["diamond", 4, "tengjia"],
  ["spade", 13, "xymy_weishengzhang"],
  ["club", 11, "chitu"],
  ["club", 13, "xymy_canyanchangren"],
  ["heart", 13, "xymy_huangjinchuan"],
  ["spade", 11, "xymy_xiaolimao"],
  ["spade", 12, "xymy_ningjiedemeng"],
  ["diamond", 11, "xymy_miyu"],
  ["heart", 11, "xymy_luoxinnante"],
  ["diamond", 8, "muniu"],
  ["club", 5, "xymy_tianjitu"],
];

const cards = {
  // ---------------- 衍生牌：瑕（望） ----------------
  xymy_xia: {
    fullskin: true,
    image: "../images/excards/瑕.webp",
    type: "delay",
    noEffect: true,
    enable: false,
    notarget: true,
    async content() {},
  },

  // ---------------- 闪闪 ----------------
  xymy_shanshan: {
    fullskin: true,
    type: "basic",
    enable: false,
    notarget: true,
    async content() {},
    ai: {
      basic: {
        useful: [6.5, 4, 2],
        value: [7.5, 5, 3],
      },
    },
  },

  // ---------------- 逐近弃远 ----------------
  xymy_zhujin: {
    fullskin: true,
    type: "trick",
    enable: true,
    filterTarget(card, player, target) {
      return player !== target && target.countCards("hej") > 0;
    },
    async content(event, trigger, player) {
      const target = event.target;
      if (!target.countCards("hej")) return;
      const dist = get.distance(player, target);
      if (dist <= 1) {
        await player.gainPlayerCard(target, "hej", true);
      } else {
        await player.discardPlayerCard(target, "hej", true);
      }
    },
    ai: {
      basic: {
        order: 9.2,
        useful: 5.5,
        value: 7.5,
      },
      result: {
        target(player, target) {
          if (!target.countCards("hej")) return 0;
          const att = get.attitude(player, target);
          if (att <= 0) {
            return get.distance(player, target) <= 1 ? -1.9 : -1.5;
          }
          if (target.countCards("j") > 0) return 1.5;
          return 0;
        },
        player(player, target) {
          if (get.distance(player, target) <= 1 && get.attitude(player, target) <= 0) return 0.9;
          return 0;
        },
      },
      tag: {
        loseCard: 1,
        discard: 1,
      },
    },
  },

  // ---------------- 洞烛先机 ----------------
  xymy_dongzhu: {
    fullskin: true,
    type: "trick",
    enable: true,
    selectTarget: -1,
    toself: true,
    filterTarget(card, player, target) {
      return target === player;
    },
    modTarget: true,
    async content(event, trigger, player) {
      const target = event.target;
      const plus = event.getParent()?._xymyRedNumPlus || 0;
      await target.chooseToGuanxing(2 + plus);
      await target.draw(2);
    },
    ai: {
      basic: {
        order: 7.6,
        useful: 5.5,
        value: 8.8,
      },
      result: {
        target: 2.4,
      },
      tag: {
        draw: 2,
      },
    },
  },

  // ---------------- 增兵减灶 ----------------
  xymy_zengbing: {
    fullskin: true,
    type: "trick",
    enable: true,
    filterTarget: true,
    async content(event, trigger, player) {
      const target = event.target;
      const plus = event.getParent()?._xymyRedNumPlus || 0;
      await target.draw(3);
      const hasNonBasic = target.countCards("he", (c) => get.type(c) !== "basic") > 0;
      const discNonBasic = 1 + plus;
      const discAny = 2 + plus;
      if (hasNonBasic) {
        const res = await target.chooseControl(`弃置${get.cnNumber(discNonBasic)}张非基本牌`, `弃置${get.cnNumber(discAny)}张牌`).set("prompt", "增兵减灶：请选择一项").set("ai", () => {
          const nb = target.getCards("he", (c) => get.type(c) !== "basic");
          const minNb = Math.min(...nb.map((c) => get.value(c, target)));
          return minNb <= 6.5 ? `弃置${get.cnNumber(discNonBasic)}张非基本牌` : `弃置${get.cnNumber(discAny)}张牌`;
        }).forResult();
        if (res.control && res.control.includes("非基本牌")) {
          const nbCnt = target.countCards("he", (c) => get.type(c) !== "basic");
          await target.chooseToDiscard("he", Math.min(discNonBasic, nbCnt), true, (c) => get.type(c) !== "basic");
          return;
        }
      }
      if (target.countCards("he") > 0) {
        await target.chooseToDiscard("he", Math.min(discAny, target.countCards("he")), true);
      }
    },
    ai: {
      basic: {
        order: 7.4,
        useful: 5,
        value: 8.2,
      },
      result: {
        target(player, target) {
          return target.countCards("he", (c) => get.type(c) !== "basic") ? 2.1 : 1.3;
        },
      },
      tag: {
        draw: 3,
      },
    },
  },

  // ---------------- 浮雷 ----------------
  xymy_fulei: {
    fullskin: true,
    type: "delay",
    enable: true,
    selectTarget: -1,
    toself: true,
    filterTarget(card, player, target) {
      return lib.filter.judge(card, player, target) && player === target;
    },
    judge(card) {
      if (get.suit(card) === "spade") return -4;
      return 1;
    },
    judge2(result) {
      return result.bool === false;
    },
    async effect(event, trigger, player, result) {
      const jres = result || event.result;
      if (jres && jres.bool === false) {
        const vcard = event.card;
        const realCard = (event.cards && event.cards[0]) || vcard;
        if (realCard) {
          realCard.storage = realCard.storage || {};
          realCard.storage.xymy_fulei_count = (realCard.storage.xymy_fulei_count || 0) + 1;
        }
        const dmg = (realCard && realCard.storage && realCard.storage.xymy_fulei_count) || 1;
        await player.damage(dmg, "thunder", "nosource");
      }
      if (event.cards && event.cards.length) {
        await player.addJudgeNext(event.card, event.cards);
      }
    },
    cancel(event, trigger, player) {
      if (event.cards && event.cards.length) {
        player.addJudgeNext(event.card, event.cards);
      }
    },
    ai: {
      basic: {
        order: 1,
        useful: 0.5,
        value: 2.5,
      },
      result: {
        target(player, target) {
          return lib.card.shandian.ai.result.target(player, target);
        },
      },
      tag: {
        damage: 1,
        thunderDamage: 1,
        natureDamage: 1,
      },
    },
  },

  // ---------------- 树上开花 ----------------
  xymy_shushang: {
    fullskin: true,
    type: "trick",
    enable: true,
    selectTarget: -1,
    toself: true,
    filterTarget(card, player, target) {
      return target === player;
    },
    modTarget: true,
    async content(event, trigger, player) {
      const target = event.target;
      if (!target.countCards("he")) return;
      const plus = event.getParent()?._xymyRedNumPlus || 0;
      const res = await target.chooseToDiscard("he", [1, 2 + plus], `树上开花：弃置至多${get.cnNumber(2 + plus)}张牌并摸等量牌（弃置装备牌额外摸${get.cnNumber(2 + plus)}张）`).set("ai", (card) => {
        if (get.type(card) === "equip") return 9 - get.value(card, target) * 0.4;
        return 6.5 - get.value(card, target);
      }).forResult();
      if (res && res.bool && res.cards && res.cards.length) {
        const hasEquip = res.cards.some((c) => get.type(c) === "equip");
        await target.draw(res.cards.length + (hasEquip ? 2 + plus : 0));
      }
    },
    ai: {
      basic: {
        order: 7.2,
        useful: 4.5,
        value: 7.8,
      },
      result: {
        target(player, target) {
          if (target.countCards("he", (c) => get.type(c) === "equip")) return 2.4;
          if (target.countCards("he") >= 1) return 0.8;
          return 0;
        },
      },
      tag: {
        draw: 2,
      },
    },
  },

  // ---------------- 水淹七军 ----------------
  xymy_shuiyan: {
    fullskin: true,
    type: "trick",
    enable: true,
    filterTarget(card, player, target) {
      return target !== player;
    },
    async content(event, trigger, player) {
      const target = event.target;
      const equipsE = target.getCards("e");
      const equipsAll = target.getCards("he", (c) => get.type(c) === "equip");
      let choseDiscard = false;
      if (equipsE.length >= 1 && equipsAll.length >= 2) {
        const res = await target.chooseToDiscard(
          "he",
          [2, Infinity],
          "水淹七军：弃置包含装备区在内的至少两张装备牌，否则受到1点雷电伤害",
          (card) => get.type(card) === "equip"
        ).set("filterOk", () => {
          const sel = ui.selected.cards || [];
          return sel.length >= 2 && sel.some((c) => get.position(c) === "e");
        }).set("ai", (card) => {
          if (get.damageEffect(target, player, target, "thunder") >= 0) return 0;
          if (target.hp <= 1) return 10 - get.value(card, target);
          return 4.5 - get.value(card, target);
        }).forResult();
        if (res && res.bool && res.cards && res.cards.length >= 2) {
          choseDiscard = true;
        }
      }
      if (!choseDiscard) {
        await target.damage(1, "thunder");
      }
    },
    ai: {
      basic: {
        order: 6.8,
        useful: 4.5,
        value: 7.5,
      },
      result: {
        target(player, target) {
          return get.damageEffect(target, player, target, "thunder");
        },
      },
      tag: {
        damage: 1,
        thunderDamage: 1,
        natureDamage: 1,
      },
    },
  },

  // ---------------- 挟令 ----------------
  xymy_xieling: {
    fullskin: true,
    type: "trick",
    enable: true,
    selectTarget: -1,
    toself: true,
    filterTarget(card, player, target) {
      return target === player;
    },
    modTarget: true,
    async content(event, trigger, player) {
      const target = event.target;
      const phaseUse = event.getParent("phaseUse");
      const res = await target.chooseBool("挟令：是否立即结束出牌阶段，并于回合结束时获得额外阶段？").set("ai", () => {
        return target.countCards("h") <= 2 || !target.hasCard((c) => get.value(c) > 6 && target.canUse(c, target));
      }).forResult();
      if (res && res.bool) {
        if (phaseUse) phaseUse.skipped = true;
        target.addTempSkill("xymy_xieling_pending", { player: "phaseAfter" });
      }
    },
    ai: {
      basic: {
        order: 1.5,
        useful: 4,
        value: 6.8,
      },
      result: {
        target: 1.6,
      },
    },
  },

  // ---------------- 舌战群儒 ----------------
  xymy_shezhan: {
    fullskin: true,
    type: "trick",
    enable: true,
    selectTarget: -1,
    toself: true,
    filterTarget(card, player, target) {
      return target === player;
    },
    modTarget: true,
    async content(event, trigger, player) {
      const target = event.target;
      await target.draw(1);
      const others = game.filterPlayer((cur) => cur !== target && cur.countCards("h") > 0);
      const challengers = [];
      for (const cur of others) {
        const ans = await cur.chooseCard("h", `舌战群儒：是否打出一张手牌与${get.translation(target)}同时拼点？`).set("ai", (card) => {
          if (get.attitude(cur, target) > 0) return 0; // 队友不拼点
          return get.number(card) >= 10 ? get.number(card) - get.value(card) * 0.4 : 0;
        }).forResult();
        if (ans && ans.bool && ans.cards && ans.cards.length) {
          challengers.push({ player: cur, card: ans.cards[0] });
        }
      }
      if (!challengers.length) {
        await target.draw(2);
        return;
      }
      if (!target.countCards("h")) {
        // 弃置挑战者出的牌
        for (const ch of challengers) {
          await ch.player.discard(ch.card);
        }
        return;
      }
      const myRes = await target.chooseCard("h", true, "舌战群儒：请选择一张手牌进行同时拼点").set("ai", (card) => {
        return get.number(card) - get.value(card) * 0.25;
      }).forResult();
      const myCard = myRes.cards[0];
      const allEntries = [{ player: target, card: myCard }, ...challengers];
      for (const entry of allEntries) {
        await entry.player.showCards([entry.card], `${get.translation(entry.player)} 的拼点牌`);
      }
      const myNum = get.number(myCard);
      const maxNum = Math.max(...allEntries.map((e) => get.number(e.card)));
      for (const entry of allEntries) {
        await entry.player.discard(entry.card);
      }
      if (myNum >= maxNum) {
        await target.draw(2);
      }
    },
    ai: {
      basic: {
        order: 7.1,
        useful: 4.5,
        value: 7.2,
      },
      result: {
        target: 2,
      },
      tag: {
        draw: 2,
      },
    },
  },

  // ---------------- 调兵遣将 ----------------
  xymy_diaobing: {
    fullskin: true,
    type: "trick",
    enable: true,
    selectTarget: -1,
    filterTarget(card, player, target) {
      return target === player || target.countCards("h") > 0;
    },
    async contentBefore(event, trigger, player) {
      await player.draw(1);
      const x = Math.max(1, Math.ceil(game.countPlayer() / 2));
      const shown = get.cards(x);
      await game.cardsGotoOrdering(shown);
      event.getParent().xymyDiaobingCards = shown;
      const dialog = ui.create.dialog("调兵遣将 · 亮出牌堆顶", shown, true);
      dialog.videoId = lib.status.videoId++;
      event.getParent().xymyDiaobingDialogId = dialog.videoId;
      game.broadcast((cs, id) => {
        const d = ui.create.dialog("调兵遣将 · 亮出牌堆顶", cs, true);
        d.videoId = id;
      }, shown, dialog.videoId);
      // 佩拉【数据采集】：展示时（换牌前）获得其中一张黑色牌
      if (event.getParent().card?.storage?.xymyPelaDataCollect && player.isIn()) {
        const blacks = shown.filter((c) => get.color(c) === "black");
        if (blacks.length) {
          let chosen = blacks[0];
          if (blacks.length > 1) {
            const pickB = await player.chooseButton(["数据采集：选择展示牌中的一张黑色牌获得", blacks], true)
              .set("ai", (b) => get.value(b.link, player)).forResult();
            if (pickB?.links?.[0]) chosen = pickB.links[0];
          }
          shown.remove(chosen);
          await player.gain([chosen], "gain2");
          game.log(player, "通过【数据采集】获得了展示牌中的黑色牌", chosen);
        }
      }
    },
    async content(event, trigger, player) {
      const target = event.target;
      const parent = event.getParent();
      const shown = parent.xymyDiaobingCards;
      if (!shown || !shown.length || !target.countCards("h")) return;
      const pick = await target.chooseCardButton(shown, "调兵遣将：是否选择一张亮出牌与你的一张手牌交换？").set("ai", (btn) => {
        const minH = Math.min(...target.getCards("h").map((c) => get.value(c, target)));
        return get.value(btn.link, target) - minH;
      }).forResult();
      if (!pick || !pick.bool || !pick.links || !pick.links.length) return;
      const takeCard = pick.links[0];
      const give = await target.chooseCard("h", true, "调兵遣将：选择一张手牌与该亮出牌交换").set("ai", (c) => 10 - get.value(c, target)).forResult();
      if (!give || !give.bool || !give.cards || !give.cards.length) return;
      const giveCard = give.cards[0];
      const idx = shown.indexOf(takeCard);
      await target.lose([giveCard], ui.ordering);
      await target.gain([takeCard], "gain2");
      if (idx >= 0) shown[idx] = giveCard;
      if (!parent.xymyDiaobingSwapped) parent.xymyDiaobingSwapped = new Set();
      parent.xymyDiaobingSwapped.add(target);
    },
    async contentAfter(event, trigger, player) {
      const parent = event.getParent();
      if (parent.xymyDiaobingDialogId !== undefined) {
        game.broadcastAll("closeDialog", parent.xymyDiaobingDialogId);
      }
      const shown = parent.xymyDiaobingCards || [];
      if (shown.length) {
        const res = await player.chooseToMove("调兵遣将：将亮出牌按任意顺序放回牌堆顶或牌堆底", true)
          .set("list", [["牌堆顶", shown], ["牌堆底", []]])
          .set("filterMove", () => true)
          .set("processAI", (list) => [list[0][1], []])
          .forResult();
        const topCards = (res && res.moved && res.moved[0]) ? res.moved[0] : shown;
        const bottomCards = (res && res.moved && res.moved[1]) ? res.moved[1] : [];
        for (let i = topCards.length - 1; i >= 0; i--) {
          ui.cardPile.insertBefore(topCards[i], ui.cardPile.firstChild);
        }
        for (let i = 0; i < bottomCards.length; i++) {
          ui.cardPile.appendChild(bottomCards[i]);
        }
      }
    },
    ai: {
      basic: {
        order: 7.3,
        useful: 4.5,
        value: 7.4,
      },
      result: {
        player: 1.5,
        target: 0.4,
      },
      tag: {
        draw: 1,
      },
    },
  },

  // ---------------- 出其不意 ----------------
  xymy_chuqibuyi: {
    fullskin: true,
    type: "trick",
    enable: true,
    filterTarget(card, player, target) {
      return target !== player;
    },
    async content(event, trigger, player) {
      const target = event.target;
      const judgeRes = await target.judge().forResult();
      const suit = judgeRes && judgeRes.suit;
      let dodged = false;
      if (suit && target.countCards("h", { suit }) > 0) {
        const disc = await target.chooseToDiscard("h", { suit }, `出其不意：弃置一张${get.translation(suit)}手牌，否则受到1点无来源伤害`).set("ai", (c) => {
          if (target.hp <= 1) return 10 - get.value(c, target);
          return 7 - get.value(c, target);
        }).forResult();
        if (disc && disc.bool) dodged = true;
      }
      if (!dodged) {
        await target.damage(1, "nosource");
      }
    },
    ai: {
      basic: {
        order: 6.9,
        useful: 4.5,
        value: 7.4,
      },
      result: {
        target(player, target) {
          return get.damageEffect(target, target, target);
        },
      },
      tag: {
        damage: 1,
      },
    },
  },

  // ---------------- 火烧连营 ----------------
  xymy_huoshaolianying: {
    fullskin: true,
    type: "trick",
    enable: true,
    selectTarget: -1,
    filterTarget(card, player, target) {
      if (target === player) return false;
      const minDist = Math.min(...game.filterPlayer((p) => p !== player).map((p) => get.distance(player, p)));
      return get.distance(player, target) === minDist;
    },
    async content(event, trigger, player) {
      await event.target.damage(1, "fire", "nosource");
    },
    ai: {
      basic: {
        order: 6.4,
        useful: 3.5,
        value: 6.5,
      },
      result: {
        target(player, target) {
          return get.damageEffect(target, target, target, "fire");
        },
      },
      tag: {
        damage: 1,
        fireDamage: 1,
        natureDamage: 1,
      },
    },
  },

  // ---------------- 金蝉脱壳 ----------------
  xymy_jinchan: {
    fullskin: true,
    type: "trick",
    enable: false,
    notarget: true,
    async content() {},
    ai: {
      basic: {
        useful: [9, 7, 5],
        value: [8.5, 6.5, 5],
      },
    },
  },

  // ---------------- 远交近攻 ----------------
  xymy_yuanjiao: {
    fullskin: true,
    type: "trick",
    enable: true,
    filterTarget(card, player, target) {
      if (target === player) return false;
      const score = (p) => p.countCards("h") + p.hp;
      const minScore = Math.min(...game.filterPlayer((p) => p !== player).map(score));
      return score(target) === minScore;
    },
    async content(event, trigger, player) {
      await event.target.draw(1);
      await player.draw(3);
    },
    ai: {
      basic: {
        order: 8.2,
        useful: 5.5,
        value: 8.5,
      },
      result: {
        player: 3,
        target: 1,
      },
      tag: {
        draw: 3,
      },
    },
  },

  // ---------------- 衍生牌：影（基本牌，始终黑桃A，不可使用/打出，入弃牌堆销毁） ----------------
  xymy_ying: {
    fullskin: true,
    type: "basic",
    enable: false,
    notarget: true,
    destroy: "discardPile",
    async content() {},
    ai: {
      basic: { order: 0, useful: 0, value: 0.5 },
    },
  },

  // ---------------- 衍生牌：知己知彼（凛御银灰 / 杜卡雷共用） ----------------
  xymy_zhijizhibi: {
    fullskin: true,
    type: "trick",
    enable: true,
    filterTarget(card, player, target) {
      return target !== player;
    },
    async content(event, trigger, player) {
      const target = event.target;
      if (target.countCards("h") > 0) {
        await player.viewHandcards(target);
        const parent = event.getParent();
        if (!parent.xymyViewedTargets) parent.xymyViewedTargets = new Set();
        parent.xymyViewedTargets.add(target);
      }
      await player.draw(1);
    },
    ai: {
      basic: { order: 7.5, useful: 4.5, value: 6.5 },
      result: { player: 1.5 },
    },
  },

  // ---------------- 衍生牌：落井下石（杜卡雷专用） ----------------
  xymy_luojingxiashi: {
    fullskin: true,
    type: "trick",
    enable: true,
    selectTarget: -1,
    filterTarget(card, player, target) {
      return target !== player && target.isDamaged();
    },
    async content(event, trigger, player) {
      await event.target.damage(1, player);
    },
    ai: {
      basic: { order: 7.2, useful: 4.5, value: 7.2 },
      result: {
        target(player, target) {
          return get.damageEffect(target, player, target);
        },
      },
      tag: { damage: 1 },
    },
  },

  // ---------------- 衍生装备：弑君者【硝焰遮目】武器/空栏明置装备 ----------------
  xymy_xiaoyan_equip_weapon: {
    fullskin: true,
    type: "equip",
    subtype: "equip1",
    distance: { attackFrom: -1 },
    skills: ["xymy_xiaoyan_weapon_skill"],
    ai: { basic: { equipValue: 5 } },
  },
  xymy_xiaoyan_equip_blank: {
    fullskin: true,
    type: "equip",
    subtype: "equip5",
    skills: [],
    ai: { basic: { equipValue: 2 } },
  },

  // ---------------- 倚天剑（武器，范围2） ----------------
  xymy_yitianjian: {
    fullskin: true,
    type: "equip",
    subtype: "equip1",
    distance: { attackFrom: -1 },
    skills: ["xymy_yitianjian_skill"],
    ai: {
      basic: {
        equipValue: 5.5,
      },
    },
  },

  // ---------------- 精银甲（防具，不可被无效与无视） ----------------
  xymy_jingyinjia: {
    fullskin: true,
    type: "equip",
    subtype: "equip2",
    skills: ["xymy_jingyinjia_skill"],
    ai: {
      basic: {
        equipValue: 7.5,
      },
    },
  },

  // ---------------- 护心镜（防具，可对其他角色使用） ----------------
  xymy_huxinjing: {
    fullskin: true,
    type: "equip",
    subtype: "equip2",
    selectTarget: 1,
    filterTarget: true,
    modTarget: true,
    skills: ["xymy_huxinjing_skill"],
    ai: {
      basic: {
        order: 6,
        equipValue: 7,
      },
      result: {
        target(player, target) {
          if (target.getEquip(2)) return 0.5;
          return 2;
        },
      },
    },
  },

  // ---------------- 天机图（宝物） ----------------
  xymy_tianjitu: {
    fullskin: true,
    type: "equip",
    subtype: "equip5",
    skills: ["xymy_tianjitu_enter", "xymy_tianjitu_leave"],
    ai: {
      basic: {
        equipValue: 6.5,
      },
    },
  },

  // ---------------- 4 张 -1马（进攻马，标准 -1 距离） ----------------
  xymy_weishengzhang: {
    fullskin: true,
    type: "equip",
    subtype: "equip4",
    distance: { globalFrom: -1 },
    ai: { basic: { equipValue: 4 } },
  },
  xymy_canyanchangren: {
    fullskin: true,
    type: "equip",
    subtype: "equip4",
    distance: { globalFrom: -1 },
    ai: { basic: { equipValue: 4 } },
  },
  xymy_huangjinchuan: {
    fullskin: true,
    type: "equip",
    subtype: "equip4",
    distance: { globalFrom: -1 },
    ai: { basic: { equipValue: 4 } },
  },

  // ---------------- 4 张 +1马（防御马，标准 +1 距离） ----------------
  xymy_xiaolimao: {
    fullskin: true,
    type: "equip",
    subtype: "equip3",
    distance: { globalTo: 1 },
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_ningjiedemeng: {
    fullskin: true,
    type: "equip",
    subtype: "equip3",
    distance: { globalTo: 1 },
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_miyu: {
    fullskin: true,
    type: "equip",
    subtype: "equip3",
    distance: { globalTo: 1 },
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_luoxinnante: {
    fullskin: true,
    type: "equip",
    subtype: "equip3",
    distance: { globalTo: 1 },
    ai: { basic: { equipValue: 7.5 } },
  },

  // ---------------- 魔改：火攻（同花色重铸 或 同颜色弃置） ----------------
  huogong: {
    audio: true,
    fullskin: true,
    type: "trick",
    enable: true,
    cardnature: "fire",
    filterTarget(card, player, target) {
      return target.hasCards("h");
    },
    async content(event, trigger, player) {
      const target = event.target;
      if (!target.hasCards("h")) return;
      let showCards;
      if (target.countCards("h") === 1) {
        showCards = target.getCards("h");
      } else {
        const sr = await target.chooseCard(true, "h", "请选择【火攻】要展示的一张手牌").set("ai", (c) => get.value(c)).forResult();
        showCards = sr.cards;
      }
      const shown = showCards[0];
      await target.showCards(showCards, `${get.translation(target)}因【火攻】展示的牌`);
      const suit = get.suit(shown);
      const color = get.color(shown);
      const canRecast = player.countCards("h", { suit }) > 0;
      const canDiscard = player.countCards("h", { color }) > 0;
      if (!canRecast && !canDiscard) return;

      const choices = [];
      if (canRecast) choices.push(`重铸同花色(${get.translation(suit)})手牌`);
      if (canDiscard) choices.push(`弃置同颜色(${get.translation(color)})手牌`);
      choices.push("cancel2");

      const pick = await player.chooseControl(choices).set("prompt", `火攻：选择一项对${get.translation(target)}造成1点火焰伤害`).set("ai", () => {
        if (get.damageEffect(target, player, player, "fire") <= 0) return "cancel2";
        if (canRecast) return choices[0];
        return choices[0];
      }).forResult();

      if (!pick || pick.control === "cancel2") return;
      if (pick.control.startsWith("重铸")) {
        const cr = await player.chooseCard("h", { suit }, `选择一张${get.translation(suit)}手牌重铸`).set("ai", (c) => 8 - get.value(c, player)).forResult();
        if (cr && cr.bool && cr.cards && cr.cards.length) {
          await player.recast(cr.cards);
          await target.damage(1, "fire");
        }
      } else {
        const dr = await player.chooseToDiscard("h", { color }, `选择一张${get.translation(color)}手牌弃置`).set("ai", (c) => 7 - get.value(c, player)).forResult();
        if (dr && dr.bool) {
          await target.damage(1, "fire");
        }
      }
    },
    ai: {
      basic: {
        order: 9.2,
        value: [5.5, 2],
        useful: 2,
      },
      result: {
        target(player, target) {
          if (player === target) return 0;
          return get.damageEffect(target, player, target, "fire") * 0.85;
        },
      },
      tag: {
        damage: 1,
        fireDamage: 1,
        natureDamage: 1,
      },
    },
  },
};

const skills = {
  // ---------------- 闪闪：可当闪（结算后拿杀），也可当不可被无懈的无懈（结算后拿被抵消的锦囊/无懈） ----------------
  // 若被抵消的是实体牌或带实体底牌的转化牌，获得其底牌；纯虚空虚拟牌则不获得
  _xymy_shanshan_shan: {
    enable: ["chooseToRespond", "chooseToUse"],
    filterCard(card) {
      return card.name === "xymy_shanshan";
    },
    viewAs: { name: "shan", storage: { fromShanshan: true } },
    viewAsFilter(player) {
      return player.countCards("h", { name: "xymy_shanshan" }) > 0;
    },
    prompt: "将【闪闪】当【闪】使用或打出（抵消【杀】后获得该【杀】）",
    check() { return 1; },
    ai: {
      respondShan: true,
      skillTagFilter(player) {
        return player.countCards("h", { name: "xymy_shanshan" }) > 0;
      },
    },
  },
  _xymy_shanshan_wuxie: {
    enable: ["chooseToUse"],
    filter(event, player) {
      if (event.type !== "wuxie") return false;
      return player.countCards("h", { name: "xymy_shanshan" }) > 0;
    },
    viewAsFilter(player) {
      return player.countCards("h", { name: "xymy_shanshan" }) > 0;
    },
    filterCard(card) {
      return card.name === "xymy_shanshan";
    },
    viewAs: { name: "wuxie", storage: { nowuxie: true, fromShanshan: true } },
    prompt: "将【闪闪】当不可被无懈的【无懈可击】使用（结算后获得被抵消的牌）",
    check() { return 1; },
  },
  _xymy_shanshan_gain_sha: {
    trigger: { target: "shaMiss" },
    forced: true,
    silent: true,
    filter(event, player) {
      const respCard = event.responded?.card || event._result?.card || event._result?.result?.card;
      return Boolean(respCard?.storage?.fromShanshan && ((event.cards && event.cards.length) || (event.card?.cards && event.card.cards.length)));
    },
    async content(event, trigger, player) {
      const raw = (trigger.cards && trigger.cards.length) ? trigger.cards.slice() : (trigger.card?.cards || []).slice();
      const toGain = raw.filter((c) => get.itemtype(c) === "card");
      if (toGain.length) {
        await player.gain(toGain, "gain2");
      }
    },
  },
  _xymy_shanshan_gain_wuxie: {
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.name === "wuxie" && event.card.storage?.fromShanshan && event.respondTo && event.respondTo[1]);
    },
    async content(event, trigger, player) {
      let rawCards = [];
      const targetCard = trigger.respondTo[1];
      if (targetCard && Array.isArray(targetCard.cards) && targetCard.cards.length) {
        rawCards = targetCard.cards.slice();
      } else if (get.itemtype(targetCard) === "card") {
        rawCards = [targetCard];
      } else {
        const wuxieEvt = trigger.getParent("_wuxie");
        const parentCards = wuxieEvt?.getParent()?.cards;
        if (Array.isArray(parentCards) && parentCards.length) rawCards = parentCards.slice();
      }
      const toGain = rawCards.filter((c) => get.itemtype(c) === "card");
      if (toGain.length) {
        await player.gain(toGain, "gain2");
      }
    },
  },

  // ---------------- 金蝉脱壳：成为即时牌目标时弃置无效；任何弃置途径（含重铸/熔铸/过河/弃牌阶段）均摸1（最后手牌摸2） ----------------
  _xymy_jinchan_dodge: {
    trigger: { target: "useCardToTarget" },
    filter(event, player) {
      const t = get.type(event.card);
      if (t !== "basic" && t !== "trick") return false;
      return player.countCards("h", { name: "xymy_jinchan" }) > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseToDiscard(
        "h",
        { name: "xymy_jinchan" },
        `金蝉脱壳：是否弃置【金蝉脱壳】令${get.translation(trigger.card)}对你无效？`
      ).set("ai", () => {
        const eff = get.effect(player, trigger.card, trigger.player, player);
        return eff < -0.5 ? 10 : 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      if (typeof lib.xymyPayTyphonCounterCost === "function") {
        const ok = await lib.xymyPayTyphonCounterCost(player, trigger.player, []);
        if (!ok) return;
      }
      trigger.excluded.add(player);
      game.log(player, "弃置【金蝉脱壳】，令", trigger.card, "对其无效");
    },
  },
  _xymy_jinchan_discard_draw: {
    trigger: { player: "loseAfter", global: ["loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      const cards = evtl ? evtl.cards2 : [];
      if (!cards || !cards.length) return false;
      if (!cards.some((c) => c.name === "xymy_jinchan")) return false;
      // 涵盖一切弃置途径：弃牌阶段、自身弃置、重铸、熔铸、过河拆桥、逐近弃远、技能弃置等
      const pname = event.getParent()?.name || "";
      const isDiscard = event.type === "discard" || pname === "discard" || pname === "recast" || pname === "chooseToDiscard" || pname === "discardPlayerCard" || event.stock;
      return Boolean(isDiscard || event.type === "discard");
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl ? trigger.getl(player) : null;
      const cnt = (evtl?.cards2 || []).filter((c) => c.name === "xymy_jinchan").length;
      const isLast = player.countCards("h") === 0;
      for (let i = 0; i < cnt; i++) {
        await player.draw(isLast ? 2 : 1);
      }
    },
  },

  // ---------------- 共享蓄谋机制（罗宾、玛恩纳等武将通用：判定阶段按后进先出依次使用） ----------------
  xymy_xumou_zone: {
    marktext: "谋",
    intro: {
      name: "蓄谋牌",
      content(st, p) {
        const list = p.storage.xymy_xumou || [];
        return list.length ? `共 ${list.length} 张（扣置于判定区，不可观看、不可移动，判定阶段按后进先出使用）` : "无";
      },
    },
  },
  _xymy_xumou_prepare: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseJudgeBegin" },
    priority: -10,
    forced: true,
    filter(event, player) {
      return Array.isArray(player.storage.xymy_xumou) && player.storage.xymy_xumou.length > 0;
    },
    async content(event, trigger, player) {
      const stack = player.storage.xymy_xumou;
      const usedNames = new Set();
      while (stack.length > 0 && player.isIn()) {
        const c = stack.pop();
        if (!c) continue;
        const canUseNow = !usedNames.has(c.name) && lib.filter.cardEnabled(c, player, "forceEnable") && player.hasUseTarget(c);
        if (!canUseNow) {
          // 同名限用1次或无法使用 → 弃置此牌及所有剩余蓄谋牌
          const toDisc = [c, ...stack.splice(0)];
          for (const dc of toDisc) {
            delete dc._xymyFromXumou;
            delete dc._xymyXumouOwner;
          }
          await game.cardsDiscard(toDisc);
          game.log(player, "无法继续使用蓄谋牌，弃置了剩余", toDisc.length, "张蓄谋牌");
          break;
        }
        usedNames.add(c.name);
        c._xymyFromXumou = true;
        c._xymyXumouOwner = player;
        const u = await player.chooseUseTarget(c, true).forResult();
        delete c._xymyFromXumou;
        delete c._xymyXumouOwner;
        if (!u || !u.bool) {
          const toDisc = [c, ...stack.splice(0)];
          for (const dc of toDisc) {
            delete dc._xymyFromXumou;
            delete dc._xymyXumouOwner;
          }
          await game.cardsDiscard(toDisc);
          break;
        }
      }
      if (!stack.length) player.unmarkSkill("xymy_xumou_zone");
    },
  },

  // ---------------- 全局衍生牌【瑕】离场/阵亡销毁及侧牌进弃牌堆 ----------------
  _xymy_xia_lose: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter" },
    forced: true,
    silent: true,
    filter(event) {
      if (event.type === "equip" || event.type === "addJudge") return false;
      const cs = event.cards || [];
      return cs.some((c) => c && c.name === "xymy_xia");
    },
    async content(event, trigger) {
      const xias = (trigger.cards || []).filter((c) => c && c.name === "xymy_xia");
      for (const c of xias) {
        await lib.xymyDestroyXia(c);
      }
    },
  },
  _xymy_xia_gain: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "gainAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return (event.cards || []).some((c) => c && c.name === "xymy_xia" && player.getCards("h").includes(c));
    },
    async content(event, trigger, player) {
      const xias = (trigger.cards || []).filter((c) => c && c.name === "xymy_xia" && player.getCards("h").includes(c));
      if (!xias.length) return;
      await player.lose(xias, ui.special);
      for (const c of xias) {
        await lib.xymyDestroyXia(c);
      }
    },
  },
  _xymy_xia_die: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dieAfter" },
    forced: true,
    silent: true,
    forceDie: true,
    filter(event, player) {
      return lib.xymyHasXia(player);
    },
    async content(event, trigger, player) {
      const seen = new Set();
      const all = [...player.getVCards("e"), ...player.getCards("e"), ...player.getCards("j")];
      for (const c of all) {
        if (!c || c.name !== "xymy_xia") continue;
        const raw = (c.cards && c.cards[0]) || c;
        if (seen.has(raw)) continue;
        seen.add(raw);
        await lib.xymyDestroyXia(c);
      }
    },
  },

  // ---------------- 全局共享追踪：本回合真实体力值变化（供余【染尘烟】读取） ----------------
  _xymy_track_turn_hp_change: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "changeHpAfter" },
    priority: 250,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      if (trigger.num !== 0 && player.hp !== trigger.originalHp) {
        const key = `${_status.currentPhase?.playerid || "none"}_${_status.currentPhase?.phaseNumber ?? 0}`;
        _status.xymyTurnHpChangedKey = key;
      }
    },
  },

  // ---------------- 全局共享扩展机制：除外区 / 明置转移 / 调离 / 溢出体力转护甲 ----------------
  xymy_exile_zone: {
    marktext: "除",
    intro: {
      name: "除外区",
      content(storage, player) {
        const list = player.storage.xymy_exile || [];
        if (!list.length) return "当前无除外牌";
        if (player === game.me || !game.me) {
          return `共 ${list.length} 张：` + list.map((c) => get.translation(c)).join("、");
        }
        return `共 ${list.length} 张（仅持有者可见具体内容）`;
      },
    },
  },
  _xymy_exile_on_die: {
    trigger: { player: "dieAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Array.isArray(player.storage.xymy_exile) && player.storage.xymy_exile.length > 0;
    },
    async content(event, trigger, player) {
      const cards = player.storage.xymy_exile.splice(0);
      player.unmarkSkill("xymy_exile_zone");
      if (cards.length) {
        await game.cardsDiscard(cards);
        game.log(player, "阵亡，除外区的", cards, "置入弃牌堆");
      }
    },
  },
  // ---------------- 全局：明置/点燃失牌前快照、转移处理、点燃弃置火伤、中央区与回合牌追踪 ----------------
  xymy_dianran_mod: {
    charlotte: true,
    superCharlotte: true,
    mod: {
      targetInRange(card) {
        if (card && Array.isArray(card.cards) && card.cards.some((c) => c && c.hasGaintag && c.hasGaintag("xymy_dianran"))) return true;
        if (card && card.hasGaintag && card.hasGaintag("xymy_dianran")) return true;
      },
      cardUsable(card) {
        if (card && Array.isArray(card.cards) && card.cards.some((c) => c && c.hasGaintag && c.hasGaintag("xymy_dianran"))) return Infinity;
        if (card && card.hasGaintag && card.hasGaintag("xymy_dianran")) return Infinity;
      },
    },
  },
  _xymy_tag_snapshot: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseBefore" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.length > 0;
    },
    async content(event, trigger, player) {
      const rev = [];
      const ign = [];
      for (const c of trigger.cards) {
        if (!c || get.position(c) !== "h") continue;
        const isRev = Boolean(c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
        const isIgn = Boolean(c.hasGaintag && c.hasGaintag("xymy_dianran"));
        if (isRev) rev.push(c);
        if (isIgn) ign.push(c);
      }
      if (rev.length) {
        trigger._xymyLostRevealed = rev;
        trigger._xymyLostRevealedOwner = player;
      }
      if (ign.length) {
        trigger._xymyLostIgnited = ign;
        trigger._xymyLostIgnitedOwner = player;
      }
    },
  },
  _xymy_dianran_discard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter" },
    priority: 10,
    forced: true,
    silent: true,
    filter(event, player) {
      if (!Array.isArray(event._xymyLostIgnited) || !event._xymyLostIgnited.length) return false;
      if (event._xymyKeepStateSwap) return false;
      const p1 = event.getParent();
      const p1Name = p1?.name || "";
      const isDiscard = event.type === "discard" || p1Name === "discard" || p1Name === "chooseToDiscard" || p1Name === "recast" || Boolean(event.getParent("recast", true)) || Boolean(event._xymyIsRecastOrRongzhu) || Boolean(p1?._xymyIsRecastOrRongzhu);
      return isDiscard;
    },
    async content(event, trigger, player) {
      const list = trigger._xymyLostIgnited || [];
      if (!list.length) return;
      player.storage._xymyIgniteDiscardCnt = (player.storage._xymyIgniteDiscardCnt || 0) + list.length;
      const dmgTimes = Math.floor(player.storage._xymyIgniteDiscardCnt / 2);
      if (dmgTimes > 0) {
        player.storage._xymyIgniteDiscardCnt -= dmgTimes * 2;
        for (let i = 0; i < dmgTimes; i++) {
          if (!player.isIn()) break;
          game.log(player, "因弃置两张点燃牌，受到1点火焰伤害");
          await player.damage(1, "fire", "nosource");
        }
      }
      // 派发自定义事件供伊芙利特【精神溶解】等监听全场非使用/打出弃置点燃牌（使用 emptyEvent 直接派发）
      const ev = game.createEvent("xymyIgniteDiscardAfter", false);
      ev.setContent("emptyEvent");
      ev.player = player;
      ev.cards = list.slice();
      await ev;
    },
  },
  _xymy_central_and_turn_track: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseBeginStart" },
    priority: 200,
    forced: true,
    silent: true,
    async content() {
      if (Array.isArray(_status.xymyCentralZone) && _status.xymyCentralZone.length) {
        _status.xymyPrevCentralZone = _status.xymyCentralZone.filter((c) => c && get.itemtype(c) === "card" && get.position(c) === "d");
      }
      _status.xymyCentralZone = [];
      _status.xymyTurnUsedSuits = new Set();
      _status.xymyTurnUsedTypes = new Set();
      _status.xymyTurnUsedNames = new Set();
      _status.xymyTurnSuitRuns = [];
      _status.xymyTurnCardCount = 0;
    },
  },
  _xymy_prev_central_snapshot: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseAfter" },
    priority: -180,
    forced: true,
    silent: true,
    async content() {
      _status.xymyPrevCentralZone = (_status.xymyCentralZone || []).filter((c) => c && get.itemtype(c) === "card" && get.position(c) === "d");
    },
  },
  _xymy_central_zone_add: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["loseAfter", "judgeAfter"] },
    priority: 150,
    forced: true,
    silent: true,
    async content(event, trigger) {
      _status.xymyCentralZone = _status.xymyCentralZone || [];
      const candidates = [];
      if (Array.isArray(trigger.cards)) candidates.push(...trigger.cards);
      if (trigger.result && trigger.result.card && get.itemtype(trigger.result.card) === "card") candidates.push(trigger.result.card);
      for (const c of candidates) {
        if (c && get.itemtype(c) === "card" && get.position(c) === "d") {
          _status.xymyCentralZone.add(c);
        }
      }
    },
  },
  _xymy_central_zone_add_global: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["cardsDiscardAfter", "loseAsyncAfter"] },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      return player === game.players[0];
    },
    async content(event, trigger) {
      _status.xymyCentralZone = _status.xymyCentralZone || [];
      const candidates = Array.isArray(trigger.cards) ? trigger.cards : [];
      for (const c of candidates) {
        if (c && get.itemtype(c) === "card" && get.position(c) === "d") {
          _status.xymyCentralZone.add(c);
        }
      }
    },
  },
  _xymy_turn_use_track: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCard" },
    priority: 150,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      _status.xymyTurnUsedSuits = _status.xymyTurnUsedSuits || new Set();
      _status.xymyTurnUsedTypes = _status.xymyTurnUsedTypes || new Set();
      _status.xymyTurnUsedNames = _status.xymyTurnUsedNames || new Set();
      _status.xymyGameUsedNames = _status.xymyGameUsedNames || new Set();
      _status.xymyTurnSuitRuns = _status.xymyTurnSuitRuns || [];
      _status.xymyTurnCardCount = (_status.xymyTurnCardCount || 0) + 1;
      const s = get.suit(trigger.card, player);
      if (s && s !== "none") {
        _status.xymyTurnUsedSuits.add(s);
        const lastRun = _status.xymyTurnSuitRuns[_status.xymyTurnSuitRuns.length - 1];
        if (lastRun && lastRun.suit === s) {
          lastRun.count += 1;
          lastRun.players.add(player);
        } else {
          _status.xymyTurnSuitRuns.push({ suit: s, count: 1, players: new Set([player]) });
        }
      } else {
        _status.xymyTurnSuitRuns.push({ suit: "none", count: 0, players: new Set() });
      }
      if (Array.isArray(trigger.cards)) {
        for (const c of trigger.cards) {
          const cs = get.suit(c, player);
          if (cs && cs !== "none") _status.xymyTurnUsedSuits.add(cs);
        }
      }
      const pt = lib.xymyGetPrimaryType ? lib.xymyGetPrimaryType(trigger.card) : get.type(trigger.card);
      if (pt) _status.xymyTurnUsedTypes.add(pt);
      const nm = get.name(trigger.card, player);
      if (nm) {
        _status.xymyTurnUsedNames.add(nm);
        _status.xymyGameUsedNames.add(nm);
      }
    },
  },
  // ---------------- 共享机制：横置牌（H.md：被弃置/被他角获得时一并弃置/获得手牌中其余横置牌） ----------------
  _xymy_hengzhi_snapshot_lose: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseBefore" },
    priority: 250,
    forced: true,
    silent: true,
    filter(event, player) {
      if (event._xymyHengzhiCascade) return false;
      return Array.isArray(event.cards) && event.cards.some((c) => get.position(c) === "h" && c.hasGaintag && c.hasGaintag("xymy_hengzhi"));
    },
    async content(event, trigger, player) {
      trigger._xymyHadHengzhi = true;
      trigger._xymyHengzhiOwner = player;
    },
  },
  _xymy_hengzhi_cascade_discard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter" },
    priority: 180,
    forced: true,
    silent: true,
    filter(event, player) {
      if (!event._xymyHadHengzhi || event._xymyHengzhiCascade) return false;
      const pname = event.getParent()?.name || "";
      const isDisc = event.type === "discard" || pname === "discard" || pname === "chooseToDiscard" || pname === "discardPlayerCard";
      if (!isDisc) return false;
      return player.getCards("h").some((c) => c.hasGaintag && c.hasGaintag("xymy_hengzhi"));
    },
    async content(event, trigger, player) {
      const rest = player.getCards("h").filter((c) => c.hasGaintag && c.hasGaintag("xymy_hengzhi"));
      if (!rest.length) return;
      for (const c of rest) c.removeGaintag("xymy_hengzhi");
      const d = player.discard(rest);
      d._xymyHengzhiCascade = true;
      await d;
      game.log(player, "其余横置手牌因联动一并被弃置：", rest);
    },
  },
  _xymy_hengzhi_cascade_gain: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "gainAfter" },
    priority: 180,
    forced: true,
    silent: true,
    filter(event, player) {
      if (event._xymyHengzhiCascade) return false;
      const relLose = event.relatedLose;
      if (!relLose || !relLose._xymyHadHengzhi) return false;
      const owner = relLose._xymyHengzhiOwner;
      if (!owner || owner === player || !owner.isIn()) return false;
      return owner.getCards("h").some((c) => c.hasGaintag && c.hasGaintag("xymy_hengzhi"));
    },
    async content(event, trigger, player) {
      const owner = trigger.relatedLose._xymyHengzhiOwner;
      const rest = owner.getCards("h").filter((c) => c.hasGaintag && c.hasGaintag("xymy_hengzhi"));
      if (!rest.length) return;
      for (const c of rest) c.removeGaintag("xymy_hengzhi");
      const g = player.gain(rest, owner, "giveAuto");
      g._xymyHengzhiCascade = true;
      await g;
      game.log(player, "因横置牌联动一并获得了", owner, "其余横置手牌：", rest);
    },
  },
  _xymy_mingzhi_transfer: {
    trigger: { player: "loseAfter", global: ["loseAsyncAfter", "gainAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      if (event._xymyKeepStateSwap) return false;
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.hs && evtl.hs.some((c) => c.hasGaintag && (c.hasGaintag("xymy_mingzhi") || c.hasGaintag("xymy_dianran") || c.hasGaintag("xymy_hengzhi"))));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      for (const c of evtl.hs) {
        if (get.owner(c) !== player) {
          if (c.hasGaintag && c.hasGaintag("xymy_mingzhi")) c.removeGaintag("xymy_mingzhi");
          if (c.hasGaintag && c.hasGaintag("xymy_dianran")) c.removeGaintag("xymy_dianran");
          if (c.hasGaintag && c.hasGaintag("xymy_hengzhi")) c.removeGaintag("xymy_hengzhi");
        }
      }
    },
  },
  xymy_diaoli_state: {
    charlotte: true,
    mark: true,
    marktext: "离",
    intro: { content: "已被调离：不参与距离结算、不能成为牌的目标、不能使用牌，直到被调回。" },
    init(player) {
      player.classList.add("out");
      player._xymyDiaoli = true;
    },
    onremove(player) {
      player.classList.remove("out");
      delete player._xymyDiaoli;
    },
    mod: {
      targetEnabled() { return false; },
      cardEnabled() { return false; },
      cardRespondable() { return false; },
    },
  },
  _xymy_diaoli_auto_return: {
    charlotte: true,
    superCharlotte: true,
    forceOut: true,
    trigger: { global: "phaseAfter" },
    priority: -20,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(player._xymyDiaoli && player.storage._xymyDiaoliReturnAtPhaseAfter);
    },
    async content(event, trigger, player) {
      delete player.storage._xymyDiaoliReturnAtPhaseAfter;
      await lib.xymyDiaoliReturn(player);
    },
  },
  // ---------------- 共享机制：牌堆顶明置（三角初华等：获得时保留明置） ----------------
  _xymy_deck_revealed_gain: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "gainAfter" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      return Array.isArray(event.cards) && event.cards.some((c) => c && c._xymyDeckRevealed && player.getCards("h").includes(c));
    },
    async content(event, trigger, player) {
      const rev = trigger.cards.filter((c) => c && c._xymyDeckRevealed && player.getCards("h").includes(c));
      for (const c of rev) delete c._xymyDeckRevealed;
      if (rev.length) lib.xymyRevealHand(player, rev);
    },
  },
  _xymy_deck_revealed_clear: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["cardsDiscardAfter", "judgeAfter"] },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      return player === game.players[0];
    },
    async content(event, trigger) {
      const cs = Array.isArray(trigger.cards) ? trigger.cards.slice() : [];
      if (trigger.result?.card) cs.push(trigger.result.card);
      for (const c of cs) {
        if (c && c._xymyDeckRevealed) delete c._xymyDeckRevealed;
      }
    },
  },
  // ---------------- 共享机制：命运回合调度器（所有额定回合结束后按座次依次执行） ----------------
  _xymy_fate_turn_runner: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "roundEnd" },
    priority: 10,
    forced: true,
    silent: true,
    filter(event, player) {
      return player === game.players[0] && game.hasPlayer((p) => p.isIn() && (p.storage._xymyFateTurns || 0) > 0);
    },
    async content() {
      let guard = 0;
      while (guard < 40) {
        guard++;
        const ring = lib.xymyGetSeatRing();
        let ranAny = false;
        for (const cur of ring) {
          if (!cur.isIn()) continue;
          if ((cur.storage._xymyFateTurns || 0) > 0) {
            cur.storage._xymyFateTurns -= 1;
            ranAny = true;
            game.log(cur, "开始了额外的【命运回合】！");
            const nextPhase = cur.phase();
            nextPhase._xymyIsFateTurn = true;
            nextPhase.skill = "xymy_fate_turn";
            await nextPhase;
            break; // 每执行完一个命运回合重检座次与剩余次数
          }
        }
        if (!ranAny) break;
      }
    },
  },
  // ---------------- 共享机制：入幻 / 入魔 形态标记与魔形态每轮未造伤失血 ----------------
  xymy_form_huan: {
    charlotte: true,
    mark: true,
    marktext: "幻",
    intro: { content: "处于「幻形态」：体力/上限与本态不共享，区域牌共享。" },
  },
  xymy_form_mo: {
    charlotte: true,
    mark: true,
    marktext: "魔",
    intro: { content: "处于「魔形态」：每轮结束后若本轮未造成伤害则流失1点体力；退魔时换回原形态并流失1点体力摸两张牌。" },
  },
  _xymy_mo_dmg_track: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageSource" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      return player.storage._xymyCurForm === "mo";
    },
    async content(event, trigger, player) {
      player.storage._xymyMoDealtDmgRound = true;
    },
  },
  _xymy_mo_round_reset: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "roundStart" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(player.storage._xymyMoDealtDmgRound);
    },
    async content(event, trigger, player) {
      player.storage._xymyMoDealtDmgRound = false;
    },
  },
  _xymy_mo_round_end: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "roundEnd" },
    priority: 0,
    forced: true,
    silent: true,
    filter(event, player) {
      return player.isIn() && player.storage._xymyCurForm === "mo" && !player.storage._xymyMoDealtDmgRound;
    },
    async content(event, trigger, player) {
      game.log(player, "处于魔形态且本轮未造成伤害，流失1点体力");
      await player.loseHp(1);
    },
  },
  // ---------------- 共享机制：跳过之后的所有询问（T.md：牌不可响应/不可求桃 + 非锁定触发技封锁） ----------------
  xymy_skip_all_prompts: {
    charlotte: true,
    mark: true,
    marktext: "默",
    intro: { content: "跳过之后的所有询问：不能响应牌、不能在他人濒死时使用牌、不能发动需要询问的触发类技能。" },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      if (!skill || skill === "xymy_skip_all_prompts" || skill.startsWith("xymy_jingyinjia")) return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte || info.forced || info.locked) return false;
      return Boolean(info.trigger);
    },
    mod: {
      cardRespondable() {
        return false;
      },
      cardEnabled(card, player) {
        const ev = _status.event;
        if (!ev) return;
        if (ev.name === "chooseToRespond") return false;
        if (ev.name === "chooseToUse" && (ev.type === "wuxie" || ev.type === "dying" || ev.type === "respondShan" || ev.getParent("_save", true))) {
          return false;
        }
      },
    },
  },
  _xymy_skip_prompts_use: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCard2" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event.targets) && event.targets.some((t) => t && t.hasSkill("xymy_skip_all_prompts", null, true, false));
    },
    async content(event, trigger) {
      for (const t of trigger.targets || []) {
        if (t && t.hasSkill("xymy_skip_all_prompts", null, true, false)) {
          trigger.directHit.add(t);
        }
      }
    },
  },
  // ---------------- 全局规则：默认护甲上限为5（未特殊声明上限时生效） ----------------
  _xymy_hujia_cap: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "changeHujiaBefore" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event, player) {
      if (event.num <= 0) return false;
      const cap = typeof player.storage._xymyMaxHujia === "number" ? player.storage._xymyMaxHujia : 5;
      return player.hujia + event.num > cap;
    },
    async content(event, trigger, player) {
      const cap = typeof player.storage._xymyMaxHujia === "number" ? player.storage._xymyMaxHujia : 5;
      const allowed = Math.max(0, cap - player.hujia);
      trigger.num = allowed;
      if (trigger.num <= 0) {
        trigger.cancel();
      }
    },
  },
  _xymy_overflow_hp_armor: {
    trigger: { player: "recoverBefore" },
    priority: 50,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event._xymyOverflowRecover) && event.num > 0 && player.hp + event.num > player.maxHp;
    },
    async content(event, trigger, player) {
      trigger._xymyReachedMaxHp = true;
      const overflow = player.hp + trigger.num - player.maxHp;
      trigger.num = Math.max(0, player.maxHp - player.hp);
      if (overflow > 0) {
        await player.changeHujia(overflow);
      }
      if (trigger.num <= 0) {
        trigger.cancel();
      }
    },
  },

  // ---------------- 挟令：回合结束时额外阶段 ----------------
  xymy_xieling_pending: {
    trigger: { player: "phaseEnd" },
    forced: true,
    async content(event, trigger, player) {
      const opts = ["获得一个额外阶段"];
      if (player.countCards("he") > 0) opts.push("弃置一张牌，获得两个不同的额外阶段");
      const pick = await player.chooseControl(opts).set("prompt", "挟令：选择额外阶段方案").set("ai", () => {
        if (opts.length > 1 && player.countCards("h") >= 2) return opts[1];
        return opts[0];
      }).forResult();

      const phaseMap = { 判定阶段: "phaseJudge", 摸牌阶段: "phaseDraw", 出牌阶段: "phaseUse", 弃牌阶段: "phaseDiscard" };
      const allLabels = Object.keys(phaseMap);

      if (pick.control.startsWith("弃置")) {
        const disc = await player.chooseToDiscard("he", true, "挟令：弃置一张牌以获得两个不同的额外阶段").forResult();
        if (disc && disc.bool) {
          const p1 = await player.chooseControl(allLabels).set("prompt", "挟令：选择第 1 个额外阶段").set("ai", () => "摸牌阶段").forResult();
          const rest = allLabels.filter((l) => l !== p1.control);
          const p2 = await player.chooseControl(rest).set("prompt", "挟令：选择第 2 个额外阶段").set("ai", () => "出牌阶段").forResult();
          await player[phaseMap[p1.control]]();
          await player[phaseMap[p2.control]]();
          return;
        }
      }
      const p1 = await player.chooseControl(allLabels).set("prompt", "挟令：选择一个额外阶段").set("ai", () => "摸牌阶段").forResult();
      await player[phaseMap[p1.control]]();
    },
  },

  // ---------------- 魔改装备：雌雄双股剑 ----------------
  cixiong_skill: {
    equipSkill: true,
    trigger: { player: "useCardToPlayered" },
    logTarget: "target",
    filter(event, player) {
      if (event.card.name !== "sha") return false;
      return player.differentSexFrom(event.target);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(`是否发动【雌雄双股剑】令${get.translation(trigger.target)}弃置一张手牌并让你摸一张牌？`).set("ai", () => {
        return get.attitude(player, trigger.target) <= 0 || player.countCards("h") < 3;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      if (trigger.target.countCards("h") > 0) {
        await trigger.target.chooseToDiscard("h", true);
      }
      await player.draw(1);
    },
  },

  // ---------------- 魔改装备：青钢剑（范围3；无视防具[除精银甲]、护甲与首行技能） ----------------
  // 按 special.md：无视技能仅限首行（指定/成为目标、使用牌时），进入造成/受到伤害等次行阶段即自动解除
  qinggang_skill: {
    equipSkill: true,
    trigger: { player: "useCardToPlayered" },
    forced: true,
    filter(event) {
      return event.card.name === "sha";
    },
    async content(event, trigger, player) {
      const target = trigger.target;
      // 1. 无视除【精银甲】外的防具
      if (!target.hasSkill("xymy_jingyinjia_skill")) {
        target.addTempSkill("qinggang2");
        target.storage.qinggang2 = target.storage.qinggang2 || [];
        target.storage.qinggang2.add(trigger.card);
        target.markSkill("qinggang2");
      }
      // 2. 仅首行无视目标技能（进入伤害/命中/未命中/用牌后立刻解除，不封卖血技）
      target.addTempSkill("xymy_qinggang_noskill", { global: ["damageBefore", "shaHit", "shaMiss", "useCardAfter"] });
      // 3. 标记此杀无视护甲
      trigger.getParent().xymyIgnoreHujia = true;
    },
    ai: {
      unequip_ai: true,
      skillTagFilter(player, tag, arg) {
        if (arg && arg.name === "sha") return true;
        return false;
      },
    },
  },
  xymy_qinggang_noskill: {
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      if (skill === "xymy_jingyinjia_skill" || skill === "xymy_qinggang_noskill") return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte) return false;
      return !info.equipSkill || skill !== "xymy_jingyinjia_skill";
    },
    mark: true,
    intro: { content: "青钢剑：防具与技能暂时失效（【精银甲】除外）" },
  },
  _xymy_qinggang_hujia: {
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      return event.getParent("sha")?.xymyIgnoreHujia || event.getParent("useCard")?.xymyIgnoreHujia;
    },
    async content(event, trigger) {
      trigger.nohujia = true;
    },
  },

  // ---------------- 魔改装备：八卦阵（红判视为闪；红桃或黑桃获得判定牌） ----------------
  bagua_skill: {
    equipSkill: true,
    trigger: { player: ["chooseToRespondBegin", "chooseToUseBegin"] },
    filter(event, player) {
      if (event.responded) return false;
      if (event.bagua_skill) return false;
      if (!event.filterCard || !event.filterCard({ name: "shan" }, player, event)) return false;
      if (event.name === "chooseToRespond" && !lib.filter.cardRespondable({ name: "shan" }, player, event)) return false;
      if (player.hasSkillTag("unequip2")) return false;
      const evt = event.getParent();
      if (evt.player && evt.player.hasSkillTag("unequip", false, { name: evt.card ? evt.card.name : null, target: player, card: evt.card })) {
        return false;
      }
      return true;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool("是否发动【八卦阵】进行判定？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      if (typeof lib.xymyPayTyphonCounterCost === "function") {
        const src = trigger.getParent()?.player;
        const ok = await lib.xymyPayTyphonCounterCost(player, src, []);
        if (!ok) return;
      }
      trigger.bagua_skill = true;
      const j = await player.judge("bagua", (card) => (get.color(card) === "red" ? 2 : -1)).forResult();
      if (j && j.card && (j.suit === "heart" || j.suit === "spade")) {
        await player.gain(j.card, "gain2");
      }
      if (j && j.color === "red") {
        trigger.untrigger();
        trigger.set("responded", true);
        trigger.result = { bool: true, card: { name: "shan", isCard: true } };
      }
    },
    ai: {
      respondShan: true,
      effect: {
        target(card, player, target, effect) {
          if (player.hasSkillTag("unequip", false, { name: card ? card.name : null, target, card })) return;
          if (card.name === "sha" || card.name === "wanjian") return 0.5;
        },
      },
    },
  },

  // ---------------- 魔改装备：白银狮子（伤>1降为1；失去后回复1体力并摸1牌） ----------------
  baiyin_skill: {
    equipSkill: true,
    trigger: { player: "damageBegin4" },
    forced: true,
    filter(event, player) {
      if (event.num <= 1) return false;
      if (player.hasSkillTag("unequip2")) return false;
      if (event.source && event.source.hasSkillTag("unequip", false, { name: event.card ? event.card.name : null, target: player, card: event.card })) {
        return false;
      }
      return true;
    },
    async content(event, trigger) {
      trigger.num = 1;
    },
  },
  baiyin_skill_lose: {
    equipSkill: true,
    trigger: {
      player: "loseAfter",
      global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
    },
    forced: true,
    silent: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.es && evtl.es.some((c) => c.name === "baiyin"));
    },
    async content(event, trigger, player) {
      if (player.isDamaged()) await player.recover(1);
      await player.draw(1);
    },
  },

  // ---------------- 魔改装备：古锭刀（无手牌或无装备牌时杀伤害+1） ----------------
  guding_skill: {
    equipSkill: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) {
      if (!event.card || event.card.name !== "sha") return false;
      return event.player.countCards("h") === 0 || event.player.countCards("e") === 0;
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },

  // ---------------- 魔改装备：贯石斧（杀被抵消时熔铸两张牌：弃2摸1，令杀依然造成伤害） ----------------
  guanshi_skill: {
    equipSkill: true,
    trigger: { player: "shaMiss" },
    filter(event, player) {
      const equipCard = player.getEquip("guanshi");
      return player.countCards("he", (c) => c !== equipCard) >= 2;
    },
    async cost(event, trigger, player) {
      const equipCard = player.getEquip("guanshi");
      const res = await player.chooseToDiscard(
        "he",
        2,
        "贯石斧：是否熔铸两张牌（弃置两张牌并摸一张牌），令此【杀】依然造成伤害？",
        (c) => c !== equipCard
      ).set("ai", (card) => {
        if (get.damageEffect(trigger.target, player, player, get.nature(trigger.card)) <= 0) return 0;
        return 7.5 - get.value(card, player);
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      await player.draw(1);
      trigger.untrigger();
      trigger.trigger("shaHit");
      trigger._result.bool = false;
      trigger._result.result = null;
    },
  },

  // ---------------- 魔改装备：麒麟弓（杀造成伤害时弃置目标装备区任意一张牌） ----------------
  qilin_skill: {
    equipSkill: true,
    trigger: { source: "damageBegin2" },
    filter(event) {
      return event.card && event.card.name === "sha" && event.player.countCards("e") > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(`麒麟弓：是否弃置${get.translation(trigger.player)}装备区里的一张牌？`).set("ai", () => {
        return get.attitude(player, trigger.player) <= 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      await player.discardPlayerCard(trigger.player, "e", true);
    },
  },

  // ---------------- 魔改装备：仁王盾（黑杀无效 + 轮次技：黑锦囊无效） ----------------
  renwang_skill: {
    equipSkill: true,
    trigger: { target: "shaBefore" },
    forced: true,
    filter(event, player) {
      if (player.hasSkillTag("unequip2")) return false;
      if (event.player.hasSkillTag("unequip", false, { name: event.card ? event.card.name : null, target: player, card: event.card })) {
        return false;
      }
      return event.card.name === "sha" && get.color(event.card) === "black";
    },
    async content(event, trigger) {
      trigger.cancel();
    },
    group: ["xymy_renwang_trick"],
  },
  xymy_renwang_trick: {
    equipSkill: true,
    round: 1,
    trigger: { target: "useCardToTarget" },
    filter(event, player) {
      if (player.hasSkillTag("unequip2")) return false;
      if (event.player.hasSkillTag("unequip", false, { name: event.card ? event.card.name : null, target: player, card: event.card })) {
        return false;
      }
      const t = get.type(event.card);
      return (t === "trick" || t === "delay") && get.color(event.card) === "black";
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(`仁王盾（轮次技）：是否令黑色锦囊【${get.translation(trigger.card)}】对你无效？`).set("ai", () => {
        return get.effect(player, trigger.card, trigger.player, player) < 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      trigger.excluded.add(player);
    },
  },

  // ---------------- 魔改装备：藤甲（普杀/南蛮/万箭无效，不无效刺杀；火伤+1锁定，然后可弃藤甲摸1） ----------------
  tengjia1: {
    equipSkill: true,
    trigger: { target: ["useCardToBefore", "shaBefore"] },
    forced: true,
    filter(event, player) {
      if (player.hasSkillTag("unequip2")) return false;
      if (event.player.hasSkillTag("unequip", false, { name: event.card ? event.card.name : null, target: player, card: event.card })) {
        return false;
      }
      if (event.card.name === "nanman" || event.card.name === "wanjian") return true;
      // 仅无效普【杀】，不无效火杀、雷杀、刺杀
      if (event.card.name === "sha" && !game.hasNature(event.card)) return true;
      return false;
    },
    async content(event, trigger) {
      trigger.cancel();
    },
  },
  tengjia2: {
    equipSkill: true,
    trigger: { player: "damageBegin3" },
    forced: true,
    filter(event, player) {
      if (!event.hasNature("fire")) return false;
      if (player.hasSkillTag("unequip2")) return false;
      if (event.source && event.source.hasSkillTag("unequip", false, { name: event.card ? event.card.name : null, target: player, card: event.card })) {
        return false;
      }
      return true;
    },
    async content(event, trigger, player) {
      trigger.num++;
      trigger.xymyTengjiaFired = true;
    },
  },
  tengjia3: {
    equipSkill: true,
    trigger: { player: "damageEnd" },
    filter(event, player) {
      return Boolean(event.xymyTengjiaFired && player.getEquip("tengjia"));
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool("藤甲：是否弃置装备区里的【藤甲】并摸一张牌？").set("ai", () => player.hp <= 2).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const tj = player.getEquip("tengjia");
      if (tj) {
        await player.discard(tj);
        await player.draw(1);
      }
    },
  },

  // ---------------- 魔改装备：丈八蛇矛（范围3；两张同类型牌转化的杀伤害+1） ----------------
  zhangba_skill: {
    equipSkill: true,
    enable: ["chooseToUse", "chooseToRespond"],
    filterCard: true,
    selectCard: 2,
    position: "hs",
    viewAs: { name: "sha" },
    complexCard: true,
    filter(event, player) {
      return player.countCards("hs") >= 2;
    },
    prompt: "将两张手牌当作【杀】使用或打出（两张同类型牌转化的【杀】伤害+1）",
    check(card) {
      return 6 - get.value(card);
    },
    onuse(result, player) {
      if (result.cards && result.cards.length === 2) {
        const t1 = lib.xymyGetPrimaryType ? lib.xymyGetPrimaryType(result.cards[0]) : get.type(result.cards[0], "trick");
        const t2 = lib.xymyGetPrimaryType ? lib.xymyGetPrimaryType(result.cards[1]) : get.type(result.cards[1], "trick");
        if (t1 && t1 === t2) {
          result.card.storage = result.card.storage || {};
          result.card.storage.xymyZhangbaBonus = true;
        }
      }
    },
    ai: {
      respondSha: true,
      skillTagFilter(player) {
        return player.countCards("hs") >= 2;
      },
    },
  },
  _xymy_zhangba_bonus: {
    trigger: { source: "damageBegin1" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && event.card.storage && event.card.storage.xymyZhangbaBonus);
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },

  // ---------------- 魔改装备：朱雀羽扇（范围4；可将杀改为火杀或雷杀） ----------------
  zhuque_skill: {
    equipSkill: true,
    trigger: { player: "useCard1" },
    filter(event) {
      return event.card.name === "sha";
    },
    async cost(event, trigger, player) {
      const res = await player.chooseControl("火【杀】", "雷【杀】", "cancel2").set("prompt", "朱雀羽扇：是否将此【杀】改为火【杀】或雷【杀】？").set("ai", () => {
        const t = trigger.targets && trigger.targets[0];
        if (t && t.getEquip("tengjia")) return "火【杀】";
        if (t && t.isLinked()) return "雷【杀】";
        return "cancel2";
      }).forResult();
      event.result = { bool: Boolean(res && res.control && res.control !== "cancel2"), cost_data: res?.control };
    },
    async content(event, trigger, player) {
      const nat = event.cost_data === "火【杀】" ? "fire" : "thunder";
      game.setNature(trigger.card, nat);
      game.log(player, "发动【朱雀羽扇】，将", trigger.card, "改为", get.translation(nat) + "【杀】");
    },
  },

  // ---------------- 新装备：倚天剑 ----------------
  xymy_yitianjian_skill: {
    equipSkill: true,
    trigger: { source: "damageSource" },
    filter(event, player) {
      return event.card && event.card.name === "sha" && (player.countCards("h") > 0 || player.countCards("he") > 0);
    },
    async cost(event, trigger, player) {
      const opts = [];
      if (player.countCards("h") > 0 && player.isDamaged()) opts.push("弃置一张手牌并回复1点体力");
      if (player.countCards("he") > 0) opts.push("重铸一张牌并获得1点护甲");
      opts.push("cancel2");
      const res = await player.chooseControl(opts).set("prompt", "倚天剑：选择一项").set("ai", () => {
        if (player.isDamaged() && opts.includes("弃置一张手牌并回复1点体力")) return "弃置一张手牌并回复1点体力";
        if (opts.includes("重铸一张牌并获得1点护甲")) return "重铸一张牌并获得1点护甲";
        return "cancel2";
      }).forResult();
      event.result = { bool: Boolean(res && res.control !== "cancel2"), cost_data: res?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data && event.cost_data.startsWith("弃置")) {
        const d = await player.chooseToDiscard("h", true, "倚天剑：弃置一张手牌以回复1点体力").forResult();
        if (d && d.bool) await player.recover(1);
      } else {
        const r = await player.chooseCard("he", true, "倚天剑：选择一张牌重铸并获得1点护甲").forResult();
        if (r && r.bool && r.cards && r.cards.length) {
          await player.recast(r.cards);
          if (player.hujia < 5) await player.changeHujia(1);
        }
      }
    },
  },

  // ---------------- 新装备：精银甲（不可无效且不可无视） ----------------
  xymy_jingyinjia_skill: {
    equipSkill: true,
    charlotte: true,
    superCharlotte: true,
    enable: ["chooseToUse", "chooseToRespond"],
    filterCard: true,
    position: "h",
    viewAs: { name: "shan" },
    viewAsFilter(player) {
      return player.countCards("h") > 0;
    },
    prompt: "精银甲：将一张手牌视为【闪】使用或打出",
    check(card) { return 6 - get.value(card); },
    group: ["xymy_jingyinjia_draw"],
    ai: {
      respondShan: true,
      skillTagFilter(player) {
        return player.countCards("h") > 0;
      },
    },
  },
  xymy_jingyinjia_draw: {
    equipSkill: true,
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["useCard", "respond"] },
    forced: true,
    filter(event) {
      // 使用或打出非转化【闪】
      return event.card && event.card.name === "shan" && event.cards && event.cards.length === 1 && event.cards[0].name === "shan" && !event.skill;
    },
    async content(event, trigger, player) {
      await player.draw(1);
    },
  },

  // ---------------- 新装备：护心镜 ----------------
  xymy_huxinjing_skill: {
    equipSkill: true,
    trigger: { player: "damageBegin4" },
    filter(event, player) {
      if (player.hasSkillTag("unequip2")) return false;
      if (event.source && event.source.hasSkillTag("unequip", false, { name: event.card ? event.card.name : null, target: player, card: event.card })) {
        return false;
      }
      const isFatal = event.num >= player.hp + (event.nohujia ? 0 : player.hujia);
      return (event.num > 1 || isFatal) && Boolean(player.getEquip("xymy_huxinjing"));
    },
    async cost(event, trigger, player) {
      const res = await player.chooseBool(`护心镜：是否弃置【护心镜】防止此次 ${trigger.num} 点伤害并摸 ${trigger.num} 张牌？`).set("ai", () => true).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      const eq = player.getEquip("xymy_huxinjing");
      const n = trigger.num;
      trigger.cancel();
      if (eq) await player.discard(eq);
      await player.draw(n);
    },
  },

  // ---------------- 新装备：天机图 ----------------
  xymy_tianjitu_enter: {
    equipSkill: true,
    trigger: { player: "equipAfter" },
    forced: true,
    filter(event, player) {
      if (!event.card || event.card.name !== "xymy_tianjitu") return false;
      const tj = player.getEquip("xymy_tianjitu");
      return player.countCards("he", (c) => c !== tj) > 0;
    },
    async content(event, trigger, player) {
      const tj = player.getEquip("xymy_tianjitu");
      await player.chooseToDiscard("he", true, (c) => c !== tj, "天机图：请弃置一张其他牌");
    },
  },
  xymy_tianjitu_leave: {
    equipSkill: true,
    trigger: { player: "loseAfter", global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"] },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.es && evtl.es.some((c) => c.name === "xymy_tianjitu"));
    },
    async content(event, trigger, player) {
      const need = 7 - player.countCards("h");
      if (need > 0) await player.draw(need);
    },
  },

  // ---------------- 全局衍生牌【影】基础规则：不能主动使用或打出（通过 lib.skill.global 生效 mod） ----------------
  xymy_ying_rule: {
    charlotte: true,
    superCharlotte: true,
    mod: {
      cardEnabled(card, player) {
        if (get.name(card, player) === "xymy_ying") return false;
      },
      cardRespondable(card, player) {
        if (get.name(card, player) === "xymy_ying") return false;
      },
    },
  },

  // ---------------- 共享状态：单件装备失效（海沫【回首，断舍】等；离开装备区自动解除，精银甲技能不可无效） ----------------
  xymy_equip_disable_state: {
    mark: true,
    marktext: "废",
    intro: {
      content(st, player) {
        const list = (player.storage.xymy_disabled_equips || []).filter((c) => player.getVCards("e").includes(c) || player.getCards("e").includes(c));
        return list.length ? `已失效的装备：${list.map((c) => `【${get.translation(c.name || c)}】`).join("、")}` : "无失效装备";
      },
    },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      if (skill === "xymy_equip_disable_state" || skill === "xymy_jingyinjia_skill" || skill === "xymy_jingyinjia_draw") return false;
      const info = lib.skill[skill];
      if (!info || info.superCharlotte || !info.equipSkill) return false;
      const dis = player.storage.xymy_disabled_equips || [];
      if (!dis.length) return false;
      for (const c of dis) {
        const cinfo = lib.card[c.name];
        if (!cinfo) continue;
        const sks = cinfo.skills || [];
        if (sks.includes(skill)) return true;
        for (const s of sks) {
          const g = lib.skill[s]?.group;
          if (Array.isArray(g) && g.includes(skill)) return true;
          if (typeof g === "string" && g === skill) return true;
        }
      }
      return false;
    },
    mod: {
      attackRange(player, num) {
        const dis = (player.storage.xymy_disabled_equips || []).filter((c) => player.getVCards("e").includes(c) || player.getCards("e").includes(c));
        for (const c of dis) {
          const af = lib.card[c.name]?.distance?.attackFrom;
          if (typeof af === "number" && af < 0) {
            num += af; // attackFrom=-2 表示原+2范围，失效则扣回2
          }
        }
        return Math.max(1, num);
      },
      globalFrom(from, to, dist) {
        const dis = (from.storage.xymy_disabled_equips || []).filter((c) => from.getVCards("e").includes(c) || from.getCards("e").includes(c));
        for (const c of dis) {
          const gf = lib.card[c.name]?.distance?.globalFrom;
          if (typeof gf === "number" && gf !== 0) dist -= gf;
        }
        return dist;
      },
      globalTo(from, to, dist) {
        const dis = (to.storage.xymy_disabled_equips || []).filter((c) => to.getVCards("e").includes(c) || to.getCards("e").includes(c));
        for (const c of dis) {
          const gt = lib.card[c.name]?.distance?.globalTo;
          if (typeof gt === "number" && gt !== 0) dist -= gt;
        }
        return dist;
      },
    },
    trigger: { player: "loseAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (event.type === "equip") return false;
      const dis = player.storage.xymy_disabled_equips;
      if (!dis || !dis.length) return false;
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && ((evtl.es && evtl.es.length) || (evtl.vs && evtl.vs.length)));
    },
    async content(event, trigger, player) {
      const curE = new Set([...player.getVCards("e"), ...player.getCards("e")]);
      player.storage.xymy_disabled_equips = (player.storage.xymy_disabled_equips || []).filter((c) => curE.has(c));
      if (!player.storage.xymy_disabled_equips.length) {
        player.removeSkill("xymy_equip_disable_state");
      } else {
        player.markSkill("xymy_equip_disable_state");
      }
    },
  },

  // ---------------- 全局共享追踪器（单行动者触发，避免 global 重复执行） ----------------
  // 1. 记录明置手牌被使用前的明置标记与花色（供左乐/惊蛰/录武官读取）
  _xymy_track_mingzhi_use: {
    trigger: { player: "useCardBefore" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      const cards = trigger.cards || [];
      const openCards = cards.filter((c) => c && c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
      if (openCards.length) {
        trigger._xymyFromMingzhi = true;
      }
      const allOpenSuits = new Set();
      for (const c of openCards) {
        const s = get.suit(c);
        if (s) allOpenSuits.add(s);
      }
      for (const c of player.getCards("h")) {
        if (c.hasGaintag && c.hasGaintag("xymy_mingzhi")) {
          const s = get.suit(c);
          if (s) allOpenSuits.add(s);
        }
      }
      trigger._xymyMingzhiSuits = [...allOpenSuits];
    },
  },
  // 2. 记录某次 useCard 是否造成过伤害（供提丰/戴菲恩等判定）
  _xymy_track_card_dmg: {
    trigger: { player: "damageAfter" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger) {
      const u = trigger.getParent("useCard");
      if (u) u._xymyDealtDamage = true;
    },
  },
  // 3. 无来源虚拟牌伤害（供阿【爆发剂·γ型】等无来源【杀】）
  _xymy_nosource_card_dmg: {
    trigger: { player: "damageBegin1" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && event.card.storage && event.card.storage.xymyNoSource);
    },
    async content(event, trigger) {
      trigger.source = null;
    },
  },
  // 4. 记录上一张被使用的非装备伤害类牌（供录武官【触类旁通】）
  _xymy_track_last_dmg_card: {
    trigger: { player: "useCard" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && lib.xymyIsDamageClassCard(event.card) && lib.xymyGetPrimaryType(event.card) !== "equip");
    },
    async content(event, trigger) {
      const rawCard = (trigger.cards && trigger.cards.length === 1) ? trigger.cards[0] : null;
      _status.xymyLastDamageCard = {
        name: trigger.card.name,
        nature: trigger.card.nature || "",
        type: lib.xymyGetPrimaryType(trigger.card),
        color: get.color(trigger.card),
        number: get.number(trigger.card) || (rawCard ? rawCard.number : 0) || 0,
      };
    },
  },
  // 5. 记录本回合不因使用或打出而进入弃牌堆的牌（供死芒【“死”赋恶诅】等）
  _xymy_track_nonuse_discards_lose: {
    trigger: { player: "loseAfter" },
    priority: 180,
    forced: true,
    silent: true,
    filter(event) {
      if (event._xymyNonuseTracked) return false;
      if (event.type === "use" || event.type === "respond" || event.type === "equip") return false;
      const pname = event.getParent()?.name || "";
      if (pname === "useCard" || pname === "respond") return false;
      return Boolean(event.cards && event.cards.length && event.toStorage !== true);
    },
    async content(event, trigger) {
      trigger._xymyNonuseTracked = true;
      _status.xymyTurnNonUseDiscards = _status.xymyTurnNonUseDiscards || [];
      const isDiscLike = trigger.type === "discard" || trigger.type === "loseToDiscardpile" || ["discard", "chooseToDiscard", "discardPlayerCard", "recast", "loseToDiscardpile"].includes(trigger.getParent()?.name || "");
      for (const c of trigger.cards) {
        // loseAfter 时被弃置的牌仍在 ui.ordering/todiscard 中，稍后入弃牌堆，故先登记并在回合末校验是否在 discardPile
        if (isDiscLike || get.position(c) === "d" || get.position(c) === "o" || (ui.discardPile && ui.discardPile.contains(c))) {
          _status.xymyTurnNonUseDiscards.add(c);
        }
      }
    },
  },
  _xymy_track_nonuse_discards_cd: {
    trigger: { player: "phaseBeginStart" },
    priority: 300,
    forced: true,
    silent: true,
    async content() {
      _status.xymyTurnNonUseDiscards = [];
    },
  },
  _xymy_track_nonuse_judge: {
    trigger: { player: "judgeAfter" },
    priority: 180,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.result && event.result.card);
    },
    async content(event, trigger) {
      const c = trigger.result.card;
      if (c && (get.position(c) === "d" || (ui.discardPile && ui.discardPile.contains(c)))) {
        _status.xymyTurnNonUseDiscards = _status.xymyTurnNonUseDiscards || [];
        _status.xymyTurnNonUseDiscards.add(c);
      }
    },
  },

  // ---------------- 共享机制：当前结算出现过的花色追踪 + 「同一结算」延迟濒死（白金磷子等） ----------------
  _xymy_res_suit_use: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["useCard", "respond"] },
    priority: 250,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      if (typeof lib.xymyNoteResolutionSuits === "function") {
        lib.xymyNoteResolutionSuits(trigger.card, player, trigger);
        if (Array.isArray(trigger.cards) && trigger.cards.length) {
          lib.xymyNoteResolutionSuits(trigger.cards, player, trigger);
        }
      }
    },
  },
  _xymy_res_suit_judge: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "judgeAfter" },
    priority: 250,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      if (trigger.result?.card && typeof lib.xymyNoteResolutionSuits === "function") {
        lib.xymyNoteResolutionSuits(trigger.result.card, player, trigger);
      }
    },
  },
  _xymy_res_suit_show: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "showCardsAfter" },
    priority: 250,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      if (Array.isArray(trigger.cards) && trigger.cards.length && typeof lib.xymyNoteResolutionSuits === "function") {
        lib.xymyNoteResolutionSuits(trigger.cards, player, trigger);
      }
    },
  },
  _xymy_res_suit_discard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "loseAfter" },
    priority: 250,
    forced: true,
    silent: true,
    filter(event) {
      return event.type === "discard" && Array.isArray(event.cards) && event.cards.length > 0;
    },
    async content(event, trigger, player) {
      if (typeof lib.xymyNoteResolutionSuits === "function") {
        lib.xymyNoteResolutionSuits(trigger.cards, player, trigger);
      }
    },
  },
  _xymy_res_suit_pindian: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "chooseToCompareAfter" },
    priority: 250,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      if (typeof lib.xymyNoteResolutionSuits === "function") {
        if (trigger.result?.card1) lib.xymyNoteResolutionSuits(trigger.result.card1, player, trigger);
        if (trigger.result?.card2) lib.xymyNoteResolutionSuits(trigger.result.card2, trigger.target, trigger);
      }
    },
  },
  _xymy_same_res_defer_dying: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dyingBefore" },
    priority: 250,
    forced: true,
    silent: true,
    filter() {
      return (_status._xymySameResDepth || 0) > 0;
    },
    async content(event, trigger, player) {
      _status._xymyDeferredDying = _status._xymyDeferredDying || [];
      if (!_status._xymyDeferredDying.includes(player)) {
        _status._xymyDeferredDying.push(player);
      }
      if (Array.isArray(_status.dying)) {
        _status.dying.remove(player);
        game.broadcast((list) => {
          _status.dying = list;
        }, _status.dying);
      }
      trigger.nodying = true;
      trigger.cancel();
    },
  },

  // ---------------- 共享机制：本回合临时技能失效 / 可见牌失效（八幡海铃等） ----------------
  xymy_temp_skill_disable: {
    charlotte: true,
    mark: true,
    marktext: "封",
    intro: {
      content(st, player) {
        const list = (player.storage.xymy_temp_disabled_skills || []).filter(Boolean);
        return list.length ? `本回合失效的技能：${list.map((s) => `【${get.translation(s)}】`).join("、")}` : "无临时失效技能";
      },
    },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
      player.storage.xymy_temp_disabled_skills = [];
    },
    skillBlocker(skill, player) {
      if (!skill || skill === "xymy_temp_skill_disable" || skill.startsWith("xymy_jingyinjia")) return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte) return false;
      const list = player.storage.xymy_temp_disabled_skills || [];
      if (list.includes(skill)) return true;
      for (const main of list) {
        const g = lib.skill[main]?.group;
        if (Array.isArray(g) && g.includes(skill)) return true;
        if (typeof g === "string" && g === skill) return true;
      }
      return false;
    },
  },
  xymy_visible_card_disabled: {
    charlotte: true,
    mark: true,
    marktext: "效",
    intro: {
      content(st, player) {
        const js = (player.getCards("j") || []).filter((c) => c._xymyDisabledThisTurn);
        const hs = (player.getCards("h") || []).filter((c) => c._xymyDisabledThisTurn);
        const all = [...js, ...hs];
        return all.length ? `本回合失效的可见牌：${all.map((c) => get.translation(c)).join("、")}` : "无";
      },
    },
  },
  _xymy_disabled_judge_skip: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "phaseJudge" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && event.card._xymyDisabledThisTurn);
    },
    async content(event, trigger, player) {
      trigger.cancelled = true;
      trigger.nojudge = true;
      trigger.excluded = true;
      if (trigger.card && player.isIn()) {
        await player.addJudge(trigger.card);
      }
      game.log(player, "判定区的", trigger.card, "本回合已失效，跳过判定");
    },
  },
  _xymy_disabled_rev_use: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCard2" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.some((c) => c && c._xymyDisabledThisTurn);
    },
    async content(event, trigger, player) {
      trigger.excluded.addArray(trigger.targets || []);
      trigger.nowuxie = true;
      trigger._xymyNullified = true;
      game.log(player, "使用的", trigger.card, "本回合已失效，不产生效果");
    },
  },
  _xymy_disabled_rev_wuxie: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "wuxieBefore" },
    priority: 200,
    forced: true,
    silent: true,
    filter(event) {
      return Array.isArray(event.cards) && event.cards.some((c) => c && c._xymyDisabledThisTurn);
    },
    async content(event, trigger) {
      trigger.cancel();
    },
  },
  _xymy_disabled_cards_clear: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseAfter" },
    priority: -50,
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(
        (player.storage.xymy_temp_disabled_equips && player.storage.xymy_temp_disabled_equips.length) ||
        (player.storage.xymy_disabled_judges && player.storage.xymy_disabled_judges.length) ||
        (player.storage.xymy_disabled_revealed && player.storage.xymy_disabled_revealed.length) ||
        player.hasSkill("xymy_visible_card_disabled", null, true, false)
      );
    },
    async content(event, trigger, player) {
      const tempEqs = (player.storage.xymy_temp_disabled_equips || []).splice(0);
      for (const eq of tempEqs) {
        lib.xymyRestoreEquip(player, eq);
      }
      for (const c of (player.storage.xymy_disabled_judges || []).splice(0)) {
        if (c) delete c._xymyDisabledThisTurn;
      }
      for (const c of (player.storage.xymy_disabled_revealed || []).splice(0)) {
        if (c) delete c._xymyDisabledThisTurn;
      }
      if (player.hasSkill("xymy_visible_card_disabled", null, true, false)) {
        player.removeSkill("xymy_visible_card_disabled");
      }
    },
  },
};

const translate = {
  xymy_deck: "行于迷域牌堆",
  xymy_shanshan: "闪闪",
  xymy_shanshan_info: "可以抵消【杀】，也可以如【无懈可击】般抵消任意锦囊牌（且不能被【无懈可击】抵消）；结算后，你获得被抵消的牌。",
  xymy_zhujin: "逐近弃远",
  xymy_zhujin_info: "出牌阶段，对一名其他角色使用。若你与其的距离大于1，你弃置其区域里的一张牌；若你与其的距离为1，你获得其区域里的一张牌。",
  xymy_dongzhu: "洞烛先机",
  xymy_dongzhu_info: "出牌阶段，对你使用。目标角色卜算2，然后摸两张牌。",
  xymy_zengbing: "增兵减灶",
  xymy_zengbing_info: "出牌阶段，对一名角色使用。目标角色摸三张牌，然后选择一项：1.弃置一张非基本牌；2.弃置两张牌。",
  xymy_fulei: "浮雷",
  xymy_fulei_info: "出牌阶段，对你使用。将【浮雷】置入你的判定区。若判定结果为黑桃，目标角色受到X点雷电伤害（X为此【浮雷】判定为黑桃的累计次数）。判定完成后将之置入下家的判定区。",
  xymy_shushang: "树上开花",
  xymy_shushang_info: "出牌阶段，对你使用。你弃置至多两张牌，然后摸等量的牌；若你以此法弃置了装备牌，则多摸两张牌。",
  xymy_shuiyan: "水淹七军",
  xymy_shuiyan_info: "出牌阶段，对一名其他角色使用。目标角色选择一项：1.弃置包含装备区在内的至少两张装备牌；2.受到你造成的1点雷电伤害。",
  xymy_xieling: "挟令",
  xymy_xieling_info: "出牌阶段，对你使用。目标角色可结束出牌阶段并于回合结束时选择一项：1.获得一个额外阶段；2.弃置一张牌，获得两个不同的额外阶段（可选判定/摸牌/出牌/弃牌）。",
  xymy_shezhan: "舌战群儒",
  xymy_shezhan_info: "出牌阶段，对你使用。目标角色摸一张牌后，所有其他角色选择是否与你同时拼点，若你的拼点牌点数最大（含并列）或无人拼点，你摸两张牌。",
  xymy_diaobing: "调兵遣将",
  xymy_diaobing_info: "出牌阶段，对你与所有有手牌的其他角色使用。你摸一张牌，亮出牌堆顶X张牌（X为存活人数一半向上取整），依次可用一张手牌交换亮出牌，最后你将亮出牌按任意顺序放回牌堆顶或牌堆底。",
  xymy_chuqibuyi: "出其不意",
  xymy_chuqibuyi_info: "出牌阶段，对一名其他角色使用。目标角色进行判定，若不弃置一张与判定牌同花色的手牌，则受到1点无来源伤害。",
  xymy_huoshaolianying: "火烧连营",
  xymy_huoshaolianying_info: "出牌阶段，对与你距离最小的所有其他角色使用。目标角色各受到1点无来源火焰伤害。",
  xymy_jinchan: "金蝉脱壳",
  xymy_jinchan_info: "你成为即时牌的目标时，可弃置此牌令之对你无效（不算使用，不能被无懈）。此牌被弃置时，你摸一张牌；若为你的最后一张手牌，改为摸两张。",
  xymy_yuanjiao: "远交近攻",
  xymy_yuanjiao_info: "出牌阶段，对手牌数与体力值之和最小的一名其他角色使用。目标角色摸一张牌，然后你摸三张牌。",

  // 魔改与新装备译名与描述
  wugu_info: "出牌阶段，对所有角色使用。亮出牌堆顶（目标数+2）张牌，每名目标角色依次选择并获得其中一张，余下牌置入弃牌堆。",
  huogong_info: "出牌阶段，对一名有手牌的角色使用。目标角色展示一张手牌，然后你可重铸一张同花色手牌或弃置一张同颜色手牌，对其造成1点火焰伤害。",
  cixiong_info: "当你使用【杀】指定一名与你性别不同的角色为目标后，你可令其弃置一张手牌，然后你摸一张牌。",
  qinggang: "青钢剑",
  qinggang_skill: "青钢剑",
  qinggang_info: "攻击范围3。锁定技，你的【杀】无视目标的防具、护甲与技能（【精银甲】除外）。",
  bagua_info: "当你需要使用或打出【闪】时，可进行判定：若为红色，视为使用或打出一张【闪】；若为红桃或黑桃，你获得判定牌。",
  baiyin_info: "锁定技，你受到大于1点的伤害时将伤害改为1；当你失去装备区里的【白银狮子】后，你回复1点体力并摸一张牌。",
  guding_info: "锁定技，当你使用【杀】对目标造成伤害时，若其没有手牌或没有装备牌，此伤害+1。",
  guanshi_info: "你使用的【杀】被抵消时，你可以熔铸两张牌（弃置两张其他牌并摸一张牌），令此【杀】依然造成伤害。",
  hanbing_info: "攻击范围3。当你因执行【杀】的效果造成伤害时，若目标有可弃置的牌，可防止此伤害并依次弃置其两张牌。",
  qilin_info: "当你使用【杀】对目标造成伤害时，你可以弃置其装备区里的一张牌。",
  renwang_info: "锁定技，黑色【杀】对你无效。轮次技，你成为黑色锦囊牌的目标时，可令之对你无效。",
  tengjia_info: "锁定技，【南蛮入侵】【万箭齐发】和普【杀】对你无效（不无效刺杀）；受到火焰伤害时伤害+1，然后可弃置此牌摸一张牌。",
  zhangba_info: "攻击范围3。你可将两张手牌当【杀】使用或打出，用两张类型相同的牌转化的【杀】造成的伤害+1。",
  zhuque_info: "攻击范围4。当你使用【杀】时，你可将此【杀】改为火【杀】或雷【杀】。",

  xymy_yitianjian: "倚天剑",
  xymy_yitianjian_skill: "倚天剑",
  xymy_yitianjian_info: "攻击范围2。当你使用【杀】造成伤害后，你可弃置一张手牌并回复1点体力，或重铸一张牌并获得1点护甲。",
  xymy_jingyinjia: "精银甲",
  xymy_jingyinjia_skill: "精银甲",
  xymy_jingyinjia_info: "你可将一张手牌视为【闪】打出；你打出非转化【闪】时摸一张牌。【精银甲】的技能不会无效且不能被无视。",
  xymy_huxinjing: "护心镜",
  xymy_huxinjing_skill: "护心镜",
  xymy_huxinjing_info: "防具（可对其他角色使用）。当你受到致命或大于1点的伤害时，可弃置此牌防止之，然后摸伤害值张牌。",
  xymy_tianjitu: "天机图",
  xymy_tianjitu_enter: "天机图",
  xymy_tianjitu_leave: "天机图",
  xymy_tianjitu_info: "宝物。锁定技，此牌进入你的装备区时，你弃置一张其他牌；此牌离开你的装备区时，你将手牌摸至七张。",

  // 技能与标记完整中文译名（避免界面出现英文内部ID）
  xymy_exile_zone: "除外区",
  xymy_xumou_zone: "蓄谋牌",
  xymy_xiaoyan_equip_weapon: "硝焰明置武器",
  xymy_xiaoyan_equip_weapon_info: "由【硝焰遮目】置入武器栏的手牌：攻击范围2，每轮首次造成伤害后摸一张牌。",
  xymy_xiaoyan_equip_blank: "硝焰明置牌",
  xymy_xiaoyan_equip_blank_info: "由【硝焰遮目】置入空置装备栏的手牌（不保留原牌技能）。",
  _xymy_hujia_cap: "护甲上限",
  xymy_ying: "影",
  xymy_ying_info: "衍生基本牌（始终为黑桃A）。不能使用或打出；离开区域进入弃牌堆时销毁。",
  xymy_ying_rule: "影",
  xymy_xia: "瑕",
  xymy_xia_info: "衍生牌（望）：可替换原区域的牌；判定区、装备区任意一栏各仅能存在1张【瑕】（不参与判定）；【瑕】上侧的牌视为智囊牌；每次有【瑕】一侧牌数增加且那张【瑕】下侧牌数大于上侧后，“望”弃置一张牌；离开区域或持有者阵亡时销毁，其上下侧牌置入弃牌堆。",
  xymy_attr: "通用",
  xymy_equip_disable_state: "装备失效",
  xymy_equip_disable_state_info: "部分装备当前失效，离开装备区或被恢复后解除。",
  xymy_temp_skill_disable: "技能失效",
  xymy_temp_skill_disable_info: "部分技能本回合暂时失效。",
  xymy_visible_card_disabled: "可见牌失效",
  xymy_visible_card_disabled_info: "部分判定区牌或明置手牌本回合暂时失效。",
  xymy_zhijizhibi: "知己知彼",
  xymy_zhijizhibi_info: "出牌阶段，对一名其他角色使用。你观看其手牌，然后你摸一张牌。",
  xymy_luojingxiashi: "落井下石",
  xymy_luojingxiashi_info: "出牌阶段，对所有其他已受伤的角色使用。你对目标角色各造成1点伤害。",
  xymy_diaoli_state: "调离",
  xymy_diaoli_state_info: "已被调离：不参与距离结算、不能成为牌的目标、不能使用牌，直到被调回。",
  xymy_form_huan: "幻形态",
  xymy_form_huan_info: "处于幻形态，体力值与体力上限与原形态不共享，区域牌共享。",
  xymy_form_mo: "魔形态",
  xymy_form_mo_info: "处于魔形态，每轮结束未造成伤害则流失1点体力，退魔时换回原形态并失1体力摸2牌。",
  xymy_skip_all_prompts: "跳过所有询问",
  xymy_skip_all_prompts_info: "跳过之后的所有询问：不能响应牌、不能在他人濒死时使用牌、不能发动非锁定触发类技能。",
  xymy_fate_turn: "命运回合",
  xymy_hengzhi: "横置",
  xymy_xieling_pending: "挟令",
  xymy_xieling_pending_info: "本回合结束时可获得额外阶段。",
  xymy_qinggang_noskill: "青钢剑封技",
  xymy_qinggang_noskill_info: "青钢剑：首行结算期间防具与技能暂时失效（【精银甲】除外）。",
  xymy_renwang_trick: "仁王盾",
  xymy_renwang_trick_info: "轮次技，你成为黑色锦囊牌的目标时，可令之对你无效。",
  xymy_renwang_trick_roundcount: "仁王盾（本轮已发动）",
  xymy_renwang_trick_roundcount_info: "仁王盾的轮次技（无效黑色锦囊）本轮已发动过。",
  xymy_jingyinjia_draw: "精银甲",
  baiyin_skill_lose: "白银狮子",
  tengjia1: "藤甲",
  tengjia2: "藤甲",
  tengjia3: "藤甲",
  _xymy_shanshan_shan: "闪闪",
  _xymy_shanshan_wuxie: "闪闪",

  xymy_weishengzhang: "未声张的怒火",
  xymy_weishengzhang_info: "进攻坐骑（-1马）：你计算与其他角色的距离-1。",
  xymy_canyanchangren: "灿焰长刃",
  xymy_canyanchangren_info: "进攻坐骑（-1马）：你计算与其他角色的距离-1。",
  xymy_huangjinchuan: "黄金船",
  xymy_huangjinchuan_info: "进攻坐骑（-1马）：你计算与其他角色的距离-1。",
  xymy_xiaolimao: "小栗帽",
  xymy_xiaolimao_info: "防御坐骑（+1马）：其他角色计算与你的距离+1。",
  xymy_ningjiedemeng: "凝结的梦",
  xymy_ningjiedemeng_info: "防御坐骑（+1马）：其他角色计算与你的距离+1。",
  xymy_miyu: "米浴",
  xymy_miyu_info: "防御坐骑（+1马）：其他角色计算与你的距离+1。",
  xymy_luoxinnante: "罗辛南特",
  xymy_luoxinnante_info: "防御坐骑（+1马）：其他角色计算与你的距离+1。",
};

// 注册全局共享扩展机制工具函数（供轮换牌与后续214名武将统一复用）
if (typeof lib !== "undefined") {
  const XYMY_DAMAGE_CLASS_NAMES = new Set([
    "sha", "jiu", "juedou", "nanman", "wanjian", "jiedao", "shandian", "huogong",
    "xymy_fulei", "xymy_huoshaolianying", "xymy_shuiyan", "xymy_chuqibuyi", "xymy_luojingxiashi",
    "xymy_rot_chenhuodajie", "xymy_rot_xiaolicangdao", "xymy_rot_dajiang", "xymy_rot_zhushenhuanghun",
  ]);

  // 一级类型：basic / trick（含普通与延时锦囊）/ equip；星神赐福不计入常规牌类型统计（返回 null）
  lib.xymyGetPrimaryType = function (card) {
    if (!card) return null;
    const t = get.type(card);
    if (t === "basic") return "basic";
    if (t === "trick" || t === "delay") return "trick";
    if (t === "equip") return "equip";
    return null;
  };

  // 安全读取原始一级类型（不触发 mod.cardname，专供 mod.cardname/suit/number 内部防递归使用）
  lib.xymyGetRawPrimaryType = function (card) {
    if (!card || !card.name) return null;
    const t = lib.card && lib.card[card.name] ? lib.card[card.name].type : null;
    if (t === "basic") return "basic";
    if (t === "trick" || t === "delay") return "trick";
    if (t === "equip") return "equip";
    return null;
  };

  // 即时牌：基本牌 + 普通锦囊牌（不含延时锦囊、装备、星神赐福）
  lib.xymyIsInstantCard = function (card) {
    if (!card) return false;
    const t = get.type(card);
    return t === "basic" || t === "trick";
  };

  // 伤害类牌（遵循 special.md，星神赐福不计入）
  lib.xymyIsDamageClassCard = function (card) {
    if (!card) return false;
    if (get.type(card) === "xymy_blessing") return false;
    const name = get.name(card);
    if (XYMY_DAMAGE_CLASS_NAMES.has(name)) return true;
    const sub = get.subtype(card);
    if (sub === "equip1" || sub === "equip4") return true;
    return Boolean(get.tag(card, "damage"));
  };

  // 按目标数区分（遵循 special.md：single / all / allOthers / variable / none）
  const XYMY_TARGET_CAT_ALL = new Set(["wugu", "taoyuan", "xymy_diaobing", "xymy_rot_zhengshangji", "xymy_rot_weijuebaoshi"]);
  const XYMY_TARGET_CAT_ALL_OTHERS = new Set(["nanman", "wanjian", "xymy_luojingxiashi"]);
  const XYMY_TARGET_CAT_VARIABLE = new Set(["jiedao", "tiesuo", "xymy_huoshaolianying", "xymy_rot_hanchuangzhi", "xymy_rot_zhushenhuanghun"]);
  const XYMY_TARGET_CAT_NONE = new Set(["wuxie", "xymy_jinchan", "shan", "xymy_shanshan", "xymy_ying", "xymy_xia", "xymy_rot_du", "xymy_rot_meiyun", "xymy_rot_yuxing"]);
  lib.xymyGetTargetCategory = function (card, useRaw = false) {
    if (!card) return "none";
    const name = useRaw ? (card.name || "") : (get.name(card) || card.name || "");
    if (!name) return "none";
    if (XYMY_TARGET_CAT_NONE.has(name)) return "none";
    if (XYMY_TARGET_CAT_ALL.has(name)) return "all";
    if (XYMY_TARGET_CAT_ALL_OTHERS.has(name)) return "allOthers";
    if (XYMY_TARGET_CAT_VARIABLE.has(name)) return "variable";
    return "single";
  };

  // 获取本局牌堆中可印（视为使用/打出）的卡牌列表：默认排除【闪闪】、【影】、【金蝉脱壳】、星神赐福、诅咒牌
  const XYMY_UNPRINTABLE_NAMES = new Set([
    "xymy_shanshan", "xymy_ying", "xymy_xia", "xymy_jinchan",
    "xymy_rot_du", "xymy_rot_meiyun", "xymy_rot_yuxing",
  ]);
  lib.xymyGetPrintableCards = function (opts = {}) {
    const { onlyNormalTricks = false, excludeNames = null } = opts;
    const seen = new Set();
    const out = [];
    const addEntry = (name, nature = "") => {
      if (!name || XYMY_UNPRINTABLE_NAMES.has(name)) return;
      if (excludeNames && excludeNames.has(name)) return;
      const info = lib.card && lib.card[name];
      if (!info || info.type === "xymy_blessing") return;
      if (onlyNormalTricks && info.type !== "trick") return;
      const key = `${name}|${nature || ""}`;
      if (seen.has(key)) return;
      seen.add(key);
      const tLabel = info.type === "basic" ? "基本" : (info.type === "trick" ? "锦囊" : (info.type === "delay" ? "延时" : "装备"));
      out.push(nature ? [tLabel, "", name, nature] : [tLabel, "", name]);
    };
    // 1. 常驻牌堆
    for (const row of XYMY_DECK_LIST) {
      addEntry(row[2], row[3] || "");
    }
    // 2. 本局激活的轮换牌组（如有）
    if (Array.isArray(lib.card.list)) {
      for (const row of lib.card.list) {
        if (row && row[2]) addEntry(row[2], row[3] || "");
      }
    }
    return out;
  };

  // 共享“恢复溢出体力”：仅当技能/牌明确写明“溢出体力”或“多余回复值转护甲”时调用；常规回复体力（桃/桃园/药师/九色鹿等）不触发溢出转护甲
  lib.xymyRecoverOverflow = async function (player, num = 1) {
    if (!player || !player.isIn() || num <= 0) return;
    const next = player.recover(num);
    next._xymyOverflowRecover = true;
    return await next;
  };

  // 共享“体力调整”：不超过自身体力上限、不转溢出护甲、不视为回复/失去/受伤
  lib.xymyAdjustHp = async function (player, targetHp) {
    if (!player || !player.isIn()) return { before: 0, after: 0, delta: 0 };
    const before = player.hp;
    const clamped = Math.min(player.maxHp, targetHp);
    const delta = clamped - before;
    if (delta !== 0) {
      await player.changeHp(delta, false);
      if (player.hp <= 0 && player.isIn()) {
        await player.dying();
      }
    }
    return { before, after: player.hp, delta };
  };

  // 共享“手牌数调整”：少则摸，多则弃
  lib.xymyAdjustHand = async function (player, targetCount) {
    if (!player || !player.isIn()) return { before: 0, after: 0, drew: 0, discarded: 0 };
    const before = player.countCards("h");
    const target = Math.max(0, targetCount);
    let drew = 0;
    let discarded = 0;
    if (before < target) {
      const r = await player.draw(target - before).forResult();
      const got = Array.isArray(r) ? r : (r?.cards || []);
      drew = got.length;
    } else if (before > target) {
      const d = await player.chooseToDiscard("h", before - target, true).forResult();
      discarded = (d && d.cards) ? d.cards.length : 0;
    }
    return { before, after: player.countCards("h"), drew, discarded };
  };

  // 共享“单件装备失效 / 恢复”
  lib.xymyDisableEquip = function (player, equipCard) {
    if (!player || !equipCard) return false;
    player.storage.xymy_disabled_equips = player.storage.xymy_disabled_equips || [];
    if (!player.storage.xymy_disabled_equips.includes(equipCard)) {
      player.storage.xymy_disabled_equips.push(equipCard);
    }
    if (!player.hasSkill("xymy_equip_disable_state", null, true, false)) {
      player.addSkill("xymy_equip_disable_state");
    }
    player.markSkill("xymy_equip_disable_state");
    return true;
  };
  lib.xymyRestoreEquip = function (player, equipCard) {
    if (!player || !player.storage.xymy_disabled_equips) return false;
    const idx = player.storage.xymy_disabled_equips.indexOf(equipCard);
    if (idx < 0) return false;
    player.storage.xymy_disabled_equips.splice(idx, 1);
    if (!player.storage.xymy_disabled_equips.length) {
      player.removeSkill("xymy_equip_disable_state");
    } else {
      player.markSkill("xymy_equip_disable_state");
    }
    return true;
  };
  lib.xymyGetDisabledEquips = function (player) {
    if (!player || !player.storage.xymy_disabled_equips) return [];
    const curE = new Set([...player.getVCards("e"), ...player.getCards("e")]);
    player.storage.xymy_disabled_equips = player.storage.xymy_disabled_equips.filter((c) => curE.has(c));
    return player.storage.xymy_disabled_equips.slice();
  };

  // 共享查询角色当前失效的技能列表（被 skillBlocker 封锁或带专属失效标记的技能）
  const XYMY_SKILL_DISABLE_TEMP_MAP = {
    xymy_rongxin_disabled: "xymy_rongxin",
    xymy_shijing_disabled: "xymy_shijing",
    xymy_jiushi_disabled: "xymy_jiushi",
    xymy_heisuo_disabled: "xymy_heisuo",
  };
  lib.xymyGetDisabledSkills = function (player) {
    if (!player) return [];
    const out = [];
    const rawSkills = player.getSkills(null, false, false) || [];
    for (const sk of rawSkills) {
      if (!sk || sk.startsWith("_")) continue;
      const info = lib.skill[sk];
      if (!info || info.charlotte || info.superCharlotte || info.equipSkill) continue;
      if (get.is.blocked(sk, player)) out.add(sk);
    }
    for (const [tempSk, origSk] of Object.entries(XYMY_SKILL_DISABLE_TEMP_MAP)) {
      if (player.hasSkill(tempSk, null, true, false) && player.hasSkill(origSk, null, true, false)) {
        out.add(origSk);
      }
    }
    // 兼顾莫斯提马等通过 storage 记录失效技能的方式
    if (Array.isArray(player.storage.xymy_baishi_sealed)) {
      for (const sk of player.storage.xymy_baishi_sealed) out.add(sk);
    }
    if (Array.isArray(player.storage.xymy_temp_disabled_skills)) {
      for (const sk of player.storage.xymy_temp_disabled_skills) {
        if (player.hasSkill(sk, null, true, false)) out.add(sk);
      }
    }
    return out;
  };

  // 共享恢复角色 1 项失效技能
  lib.xymyRestoreSkill = function (player, sk) {
    if (!player || !sk) return false;
    for (const [tempSk, origSk] of Object.entries(XYMY_SKILL_DISABLE_TEMP_MAP)) {
      if (origSk === sk && player.hasSkill(tempSk, null, true, false)) {
        player.removeSkill(tempSk);
        return true;
      }
    }
    if (Array.isArray(player.storage.xymy_baishi_sealed) && player.storage.xymy_baishi_sealed.includes(sk)) {
      player.storage.xymy_baishi_sealed.remove(sk);
      return true;
    }
    if (Array.isArray(player.storage.xymy_temp_disabled_skills) && player.storage.xymy_temp_disabled_skills.includes(sk)) {
      player.storage.xymy_temp_disabled_skills.remove(sk);
      if (!player.storage.xymy_temp_disabled_skills.length) {
        player.removeSkill("xymy_temp_skill_disable");
      } else {
        player.markSkill("xymy_temp_skill_disable");
      }
      return true;
    }
    const blockers = (player.storage.skill_blocker || []).slice();
    for (const b of blockers) {
      if (b === "xymy_equip_disable_state") continue;
      const fn = lib.skill[b]?.skillBlocker;
      if (typeof fn === "function" && fn(sk, player)) {
        player.removeSkill(b);
        return true;
      }
    }
    return false;
  };

  // 共享本回合令指定技能失效（派发 xymySkillDisabled 供八幡海铃【第十三的到访者】与若叶睦【非同心的演者】联动）
  lib.xymyDisableSkillTemp = async function (player, skillName, expire = { global: "phaseAfter" }) {
    if (!player || !player.isIn() || !skillName) return false;
    player.storage.xymy_temp_disabled_skills = player.storage.xymy_temp_disabled_skills || [];
    const already = player.storage.xymy_temp_disabled_skills.includes(skillName);
    if (!already) player.storage.xymy_temp_disabled_skills.push(skillName);
    if (!player.hasSkill("xymy_temp_skill_disable", null, true, false)) {
      player.addTempSkill("xymy_temp_skill_disable", expire);
    }
    player.markSkill("xymy_temp_skill_disable");
    const ev = game.createEvent("xymySkillDisabled", false);
    ev.setContent("emptyEvent");
    ev.player = player;
    ev.skill = skillName;
    await ev;
    if (!already && typeof lib.xymyEmitStateChange === "function") {
      await lib.xymyEmitStateChange({
        type: "skillDisable",
        player,
        skill: skillName,
        label: `【${get.translation(skillName)}】本回合失效`,
        revert: async () => {
          lib.xymyRestoreSkill(player, skillName);
        },
      });
    }
    return true;
  };

  // 共享本回合令指定可见牌（装备/判定/明置手牌）失效
  lib.xymyDisableVisibleCardTemp = function (owner, card) {
    if (!owner || !owner.isIn() || !card) return false;
    const isEquip = owner.getVCards("e").includes(card) || owner.getCards("e").includes(card);
    if (isEquip) {
      lib.xymyDisableEquip(owner, card);
      owner.storage.xymy_temp_disabled_equips = owner.storage.xymy_temp_disabled_equips || [];
      owner.storage.xymy_temp_disabled_equips.add(card);
      return true;
    }
    if (owner.getCards("j").includes(card)) {
      card._xymyDisabledThisTurn = true;
      owner.storage.xymy_disabled_judges = owner.storage.xymy_disabled_judges || [];
      owner.storage.xymy_disabled_judges.add(card);
      if (!owner.hasSkill("xymy_visible_card_disabled", null, true, false)) {
        owner.addSkill("xymy_visible_card_disabled");
      }
      owner.markSkill("xymy_visible_card_disabled");
      return true;
    }
    if (owner.getCards("h").includes(card) && card.hasGaintag && card.hasGaintag("xymy_mingzhi")) {
      card._xymyDisabledThisTurn = true;
      owner.storage.xymy_disabled_revealed = owner.storage.xymy_disabled_revealed || [];
      owner.storage.xymy_disabled_revealed.add(card);
      if (!owner.hasSkill("xymy_visible_card_disabled", null, true, false)) {
        owner.addSkill("xymy_visible_card_disabled");
      }
      owner.markSkill("xymy_visible_card_disabled");
      return true;
    }
    return false;
  };
  lib.xymyHasDisabledCard = function (player) {
    if (!player || !player.isIn()) return false;
    if (lib.xymyGetDisabledEquips(player).length > 0) return true;
    if ((player.getCards("j") || []).some((c) => c && c._xymyDisabledThisTurn)) return true;
    if ((player.getCards("h") || []).some((c) => c && c._xymyDisabledThisTurn)) return true;
    return false;
  };

  // 共享“非出牌阶段/非当前行动者”安全校验能否使用牌（避开 player.canUse 内部不传 "forceEnable" 的坑）
  lib.xymyCanUseForce = function (player, card, ignoreDistance = false) {
    if (!player || !card) return false;
    const info = get.info(card);
    if (!info || info.enable === false) return false;
    if (info.multicheck && !info.multicheck(card, player)) return false;
    if (!lib.filter.cardEnabled(card, player, "forceEnable")) return false;
    if (info.notarget) return true;
    return game.hasPlayer((t) => {
      if (!t.isIn()) return false;
      if (!ignoreDistance && !lib.filter.targetInRange(card, player, t)) return false;
      return Boolean(lib.filter.targetEnabled(card, player, t));
    });
  };

  // 共享“视为未受伤”判定（佑天寺若麦“冠以假面”）
  lib.xymyIsUninjured = function (player) {
    if (!player || !player.isIn()) return false;
    if (player.hasSkill("xymy_guanyijiamian")) return true;
    return !player.isDamaged();
  };

  // 共享“状态改变”自定义事件派发（供若叶睦【非同心的演者】监听与回退）
  lib.xymyEmitStateChange = async function (info) {
    if (!info || _status._xymyRevertMute) return;
    const ev = game.createEvent("xymyStateChange", false);
    ev.setContent("emptyEvent");
    ev.player = info.player;
    ev.stateInfo = info;
    await ev;
  };

  // 共享“全局韵律技注册表”（供今井莉莎【焰红的玫瑰】转韵与若叶睦【非同心的演者】联动）
  lib.xymyYunlvRegistry = lib.xymyYunlvRegistry || {};
  lib.xymyRegisterYunlv = function (skillId, spec) {
    if (!skillId || !spec) return;
    lib.xymyYunlvRegistry[skillId] = spec;
  };
  lib.xymyRegisterYunlv("xymy_yingxiongzange", {
    label: "英雄赞歌",
    getState(p) { return p.storage.xymy_yinyun_state ? 1 : 0; },
    async toggle(p) {
      p.storage.xymy_yinyun_state = p.storage.xymy_yinyun_state ? 0 : 1;
      p.markSkill("xymy_yingxiongzange");
    },
  });
  lib.xymyRegisterYunlv("xymy_shezhi", {
    label: "盾用摄制模块",
    getState(p) { return p.storage.xymy_aurora_rhythm ? 1 : 0; },
    async toggle(p) {
      const next = p.storage.xymy_aurora_rhythm ? 0 : 1;
      p.storage.xymy_aurora_rhythm = next;
      p.storage.xymy_aurora_opt1_disabled = next === 1;
      p.storage.xymy_aurora_opt2_disabled = next === 0;
      p.markSkill("xymy_shezhi");
    },
  });
  lib.xymyGetAllYunlvOnField = function () {
    const out = [];
    for (const p of game.filterPlayer((cur) => cur.isIn())) {
      for (const [skillId, spec] of Object.entries(lib.xymyYunlvRegistry || {})) {
        if (p.hasSkill(skillId, null, true, false)) {
          out.push({ owner: p, skill: skillId, label: spec.label || get.translation(skillId), state: spec.getState(p) });
        }
      }
    }
    return out;
  };
  lib.xymyTurnYunlv = async function (owner, skillId, opts = {}) {
    const spec = lib.xymyYunlvRegistry && lib.xymyYunlvRegistry[skillId];
    if (!spec || !owner || !owner.isIn()) return false;
    const before = spec.getState(owner);
    await spec.toggle(owner, opts);
    const after = spec.getState(owner);
    if (!opts.silentStateChange && before !== after) {
      await lib.xymyEmitStateChange({
        type: "yunlv",
        player: owner,
        skill: skillId,
        label: `【${spec.label || get.translation(skillId)}】转韵`,
        revert: async () => {
          await spec.toggle(owner, { silentStateChange: true, isRevert: true });
        },
      });
    }
    return true;
  };

  // 共享“同一结算”块与“当前结算出现过的花色”追踪（白金磷子【怯懦的琴键】/【前行的决心】）
  const XYMY_PHASE_STOP = new Set([
    "phase", "phaseLoop", "phaseUse", "phaseDraw", "phaseJudge", "phaseDiscard",
    "phaseBegin", "phaseEnd", "phaseBefore", "phaseAfter", "loop", "game",
  ]);
  const XYMY_IDLE_CHOOSE = new Set(["chooseToUse", "chooseToRespond", "chooseToDiscard"]);
  lib.xymyGetResolutionRoot = function (evt) {
    let cur = evt || _status.event;
    let best = null;
    let guard = 0;
    while (cur && guard < 60) {
      if (XYMY_PHASE_STOP.has(cur.name)) break;
      if (cur.name !== "trigger") best = cur;
      cur = typeof cur.getParent === "function" ? cur.getParent() : cur.parent;
      guard++;
    }
    if (best && XYMY_IDLE_CHOOSE.has(best.name)) return null;
    return best;
  };
  lib.xymyNoteResolutionSuits = function (cardOrCards, player, evt) {
    const list = Array.isArray(cardOrCards) ? cardOrCards : (cardOrCards ? [cardOrCards] : []);
    if (!list.length) return;
    const suits = [];
    for (const c of list) {
      if (!c) continue;
      const s = get.suit(c, player);
      if (s && s !== "none") suits.push(s);
    }
    if (!suits.length) return;
    const root = lib.xymyGetResolutionRoot(evt);
    if (root) {
      if (!root._xymyResSuits) root._xymyResSuits = new Set();
      for (const s of suits) root._xymyResSuits.add(s);
    }
    if ((_status._xymySameResDepth || 0) > 0) {
      if (!_status._xymySameResSuits) _status._xymySameResSuits = new Set();
      for (const s of suits) _status._xymySameResSuits.add(s);
    }
  };
  lib.xymyGetCurrentResSuits = function (evt) {
    const out = new Set();
    if ((_status._xymySameResDepth || 0) > 0 && _status._xymySameResSuits) {
      for (const s of _status._xymySameResSuits) out.add(s);
    }
    const root = lib.xymyGetResolutionRoot(evt);
    if (root && root._xymyResSuits) {
      for (const s of root._xymyResSuits) out.add(s);
    }
    return out;
  };
  lib.xymyBeginSameResolution = function () {
    _status._xymySameResDepth = (_status._xymySameResDepth || 0) + 1;
    if (_status._xymySameResDepth === 1) {
      _status._xymySameResSuits = new Set();
      _status._xymyDeferredDying = [];
    }
  };
  lib.xymyEndSameResolution = async function () {
    if (!(_status._xymySameResDepth > 0)) return;
    _status._xymySameResDepth -= 1;
    if (_status._xymySameResDepth === 0) {
      const queue = (_status._xymyDeferredDying || []).splice(0);
      _status._xymySameResSuits = null;
      for (const p of queue) {
        if (p && p.isIn() && p.hp <= 0) {
          await p.dying();
        }
      }
    }
  };

  // 真正“标记”白名单（用户确认口径：年“鉴”、双月“月”、棘刺“毒”、深靛“柔光”、惊蛰“疑雷”、冰川纱夜“伞”、永恒的缘分锁链“指”；不含艾拉地雷及UI临时计数）
  lib.xymyTrueMarkKeys = new Set([
    "xymy_jian",
    "xymy_yue_mark",
    "xymy_du",
    "xymy_rouguang",
    "xymy_yilei",
    "xymy_san",
    "xymy_rot_suolian_mark",
  ]);

  lib.xymyHasTrueMark = function (player) {
    if (!player) return false;
    if ((player.storage?.xymy_zhi || 0) > 0) return true;
    if ((player.storage?.xymy_yue || 0) > 0) return true;
    for (const k of lib.xymyTrueMarkKeys) {
      if (k === "xymy_yue_mark" || k === "xymy_rot_suolian_mark") continue;
      if (player.countMark(k) > 0) return true;
    }
    return false;
  };

  // 共享标记上限判定与移去所有标记（统一触发 onMarkRemoved 回调：毒、柔光、月等）
  lib.xymyHasCappedMark = function (player) {
    if (!player) return false;
    if ((player.storage?.xymy_zhi || 0) >= 3) return true;
    for (const k of lib.xymyTrueMarkKeys) {
      if (k === "xymy_yue_mark" || k === "xymy_rot_suolian_mark") continue;
      const cap = lib.skill[k]?.xymyMarkCap;
      if (typeof cap === "number" && player.countMark(k) >= cap) return true;
    }
    return false;
  };
  lib.xymyCountAllMarks = function (player) {
    if (!player) return 0;
    let total = 0;
    if ((player.storage?.xymy_zhi || 0) > 0) total += player.storage.xymy_zhi;
    if ((player.storage?.xymy_yue || 0) > 0) total += player.storage.xymy_yue;
    for (const k of lib.xymyTrueMarkKeys) {
      if (k === "xymy_yue_mark" || k === "xymy_rot_suolian_mark") continue;
      const cnt = player.countMark(k);
      if (cnt > 0) total += cnt;
    }
    return total;
  };
  lib.xymyRemoveAllMarks = async function (target, actor) {
    if (!target || !target.isIn()) return 0;
    let totalRemoved = 0;
    if ((target.storage?.xymy_zhi || 0) > 0) {
      totalRemoved += target.storage.xymy_zhi;
      target.storage.xymy_zhi = 0;
      target.unmarkSkill("xymy_rot_suolian_mark");
    }
    if ((target.storage?.xymy_yue || 0) > 0) {
      totalRemoved += target.storage.xymy_yue;
      delete target.storage.xymy_yue;
      target.removeSkill("xymy_yue_mark");
      const yueCards = target.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_yue_revealed"));
      for (const c of yueCards) {
        if (c.removeGaintag) c.removeGaintag("xymy_yue_revealed");
      }
      if (yueCards.length) await lib.xymyConcealHand(target, yueCards);
    }
    for (const k of lib.xymyTrueMarkKeys) {
      if (k === "xymy_yue_mark" || k === "xymy_rot_suolian_mark") continue;
      const cnt = target.countMark(k);
      if (cnt > 0) {
        target.removeMark(k, cnt);
        totalRemoved += cnt;
        const hook = lib.skill[k]?.xymyOnMarkRemoved;
        if (typeof hook === "function" && target.isIn()) {
          await hook(target, cnt, actor);
        }
      }
    }
    return totalRemoved;
  };

  // 属性伤害统一判定（含火/雷/冰/神及余【化权清】的通用属性伤害 xymy_attr）
  lib.xymyIsElementalDamage = function (event) {
    if (!event) return false;
    if (typeof event.hasNature === "function" && event.hasNature("linked")) return true;
    const nat = String(event.nature || "");
    if (!nat) return false;
    return nat.split(lib.natureSeparator || "|").some((n) => (lib.linked || ["fire", "thunder", "kami", "ice", "xymy_attr"]).includes(n));
  };

  // 智囊牌统一判定（默认无中/过拆/无懈 + 位于【瑕】上侧或从【瑕】上侧使用的牌）
  const XYMY_DEFAULT_ZHINANG = new Set(["wuzhong", "guohe", "wuxie"]);
  lib.xymyIsZhinang = function (card, player) {
    if (!card) return false;
    if (card._xymyXiaSide === "up" || card._xymyFromXiaUp || card.storage?.xymyFromXiaUp) return true;
    const name = get.name(card, player) || card.name;
    return XYMY_DEFAULT_ZHINANG.has(name);
  };

  // 衍生牌【瑕】全局查询、失气判定与销毁
  lib.xymyGetAllXias = function () {
    const out = [];
    const seenData = new Set();
    for (const p of game.filterPlayer((x) => x.isIn())) {
      const eVcards = p.getVCards("e") || [];
      for (const vc of eVcards) {
        if (!vc || vc.name !== "xymy_xia") continue;
        const raw = (vc.cards && vc.cards[0]) || vc;
        const data = vc._xymyXia || raw._xymyXia;
        if (!data || seenData.has(data)) continue;
        seenData.add(data);
        out.push({ owner: p, card: raw, vcard: vc, slot: data.slot || vc._xymyVulcanSlot || "equip1", data });
      }
      const jCards = p.getCards("j") || [];
      for (const jc of jCards) {
        if (!jc || jc.name !== "xymy_xia") continue;
        const data = jc._xymyXia;
        if (!data || seenData.has(data)) continue;
        seenData.add(data);
        out.push({ owner: p, card: jc, vcard: jc, slot: "judge", data });
      }
    }
    return out;
  };
  lib.xymyHasXia = function (player) {
    if (!player || !player.isIn()) return false;
    return (player.getVCards("e") || []).some((c) => c && c.name === "xymy_xia") ||
      (player.getCards("j") || []).some((c) => c && c.name === "xymy_xia");
  };
  lib.xymyIsShiqi = function (target) {
    if (!target || !target.isIn()) return false;
    const prev = target.getPrevious();
    const next = target.getNext();
    if (!prev || !next || prev === target || next === target) return false;
    return lib.xymyHasXia(prev) && lib.xymyHasXia(next);
  };
  lib.xymyDestroyXia = async function (xiaCard) {
    if (!xiaCard) return;
    const raw = (xiaCard.cards && xiaCard.cards[0]) || xiaCard;
    const data = xiaCard._xymyXia || raw._xymyXia;
    if (data && !data._destroyed) {
      data._destroyed = true;
      const toDisc = [...(data.up || []), ...(data.down || [])].filter((c) => get.itemtype(c) === "card");
      data.up = [];
      data.down = [];
      for (const c of toDisc) {
        delete c._xymyXiaRef;
        delete c._xymyXiaSide;
      }
      if (toDisc.length) {
        await game.cardsDiscard(toDisc);
      }
    }
    delete raw._xymyVulcanSlot;
    delete raw._xymyXia;
    if (raw.delete) raw.delete();
    if (raw.parentNode) raw.parentNode.removeChild(raw);
  };

  // 共享被动弃置判定（其他角色令该角色弃置牌）
  lib.xymyIsPassiveDiscard = function (event) {
    if (!event || !event.player) return false;
    if (event.notBySelf) return true;
    if (event.discarder && event.discarder !== event.player) return true;
    const p1 = event.getParent();
    if (p1 && p1.player && p1.player !== event.player) return true;
    const p2 = event.getParent(2);
    if (p1 && p1.name === "chooseToDiscard" && p2 && p2.player && p2.player !== event.player) return true;
    return false;
  };

  // 共享获得牌读取（兼容 gainAfter 的 event.cards 与 loseAsyncAfter 的 event.getg）
  lib.xymyGetGainedCards = function (event, player) {
    if (!event || !player) return [];
    if (typeof event.getg === "function") return event.getg(player) || [];
    if (event.player === player && Array.isArray(event.cards)) return event.cards;
    return [];
  };

  // 判断是否为“虚拟伤害牌”（无实体底牌的伤害类牌）
  lib.xymyIsVirtualDamageCard = function (event) {
    if (!event || !event.card) return false;
    if (event.cards && event.cards.length > 0) return false;
    return lib.xymyIsDamageClassCard(event.card);
  };

  // 获取当前存活角色的顺时针座次环
  lib.xymyGetSeatRing = function () {
    const alive = game.filterPlayer((p) => p.isIn());
    if (!alive.length) return [];
    const ring = [];
    let cur = alive[0];
    for (let i = 0; i < alive.length && cur; i++) {
      if (ring.includes(cur)) break;
      ring.push(cur);
      let nxt = cur.next;
      let guard = 0;
      while (nxt && !nxt.isIn() && guard < 20) {
        nxt = nxt.next;
        guard++;
      }
      cur = nxt;
    }
    for (const p of alive) {
      if (!ring.includes(p)) ring.push(p);
    }
    return ring;
  };

  // 计算座次环上 fromPlayer 到 toPlayer 的最短路径（返回候选中间节点列表数组，等长时返回 2 条）
  lib.xymyGetShortestPaths = function (fromPlayer, toPlayer) {
    const ring = lib.xymyGetSeatRing();
    const n = ring.length;
    const ia = ring.indexOf(fromPlayer);
    const ib = ring.indexOf(toPlayer);
    if (ia < 0 || ib < 0) return [[]];
    if (ia === ib) return [[]];
    const cw = [];
    for (let k = 1; k < n; k++) {
      const idx = (ia + k) % n;
      if (idx === ib) break;
      cw.push(ring[idx]);
    }
    const ccw = [];
    for (let k = 1; k < n; k++) {
      const idx = (ia - k + n) % n;
      if (idx === ib) break;
      ccw.push(ring[idx]);
    }
    if (cw.length < ccw.length) return [cw];
    if (ccw.length < cw.length) return [ccw];
    return [cw, ccw];
  };

  // 让技能发动者选择最短路径（等长自选一条，且自选是否包含起点A与终点B）
  lib.xymyChooseShortestPath = async function (actor, fromPlayer, toPlayer, skillLabel, scoreFn) {
    const candidates = lib.xymyGetShortestPaths(fromPlayer, toPlayer);
    let mid = candidates[0] || [];
    if (candidates.length > 1) {
      const label0 = `顺时针（经：${candidates[0].map((p) => get.translation(p)).join("、") || "无"}）`;
      const label1 = `逆时针（经：${candidates[1].map((p) => get.translation(p)).join("、") || "无"}）`;
      const s0 = scoreFn ? scoreFn([fromPlayer, ...candidates[0], toPlayer]) : 0;
      const s1 = scoreFn ? scoreFn([fromPlayer, ...candidates[1], toPlayer]) : 0;
      const dirRes = await actor.chooseControl(label0, label1).set(
        "prompt",
        `${skillLabel}：${get.translation(fromPlayer)}→${get.translation(toPlayer)} 两条最短路径等长，请选择一条`
      ).set("ai", () => (s1 > s0 ? label1 : label0)).forResult();
      mid = dirRes && dirRes.control === label1 ? candidates[1] : candidates[0];
    }

    if (fromPlayer === toPlayer) {
      const opts = ["包含该角色", "不包含该角色"];
      const sIn = scoreFn ? scoreFn([fromPlayer]) : 0;
      const sOut = scoreFn ? scoreFn([]) : 0;
      const r = await actor.chooseControl(opts).set("prompt", `${skillLabel}：是否包含${get.translation(fromPlayer)}本身？`).set("ai", () => (sIn >= sOut ? opts[0] : opts[1])).forResult();
      return r && r.control === opts[0] ? [fromPlayer] : [];
    }

    const builds = [
      { label: "包含起点与终点", list: [fromPlayer, ...mid, toPlayer] },
      { label: "仅包含起点", list: [fromPlayer, ...mid] },
      { label: "仅包含终点", list: [...mid, toPlayer] },
      { label: "均不包含", list: mid.slice() },
    ];
    let best = builds[0];
    if (scoreFn) {
      let bestScore = -Infinity;
      for (const b of builds) {
        const sc = scoreFn(b.list);
        if (sc > bestScore) {
          bestScore = sc;
          best = b;
        }
      }
    }
    const endRes = await actor.chooseControl(builds.map((b) => b.label)).set(
      "prompt",
      `${skillLabel}：选择最短路径是否包含起点(${get.translation(fromPlayer)})与终点(${get.translation(toPlayer)})`
    ).set("ai", () => best.label).forResult();
    const picked = builds.find((b) => b.label === endRes?.control) || best;
    return picked.list;
  };

  // 创建衍生牌【影】（基本牌、黑桃A、入弃牌堆销毁）
  lib.xymyCreateYingCard = function () {
    const c = game.createCard2("xymy_ying", "spade", 1);
    c.destroyed = "discardPile";
    c._xymyIsYing = true;
    return c;
  };

  // 判断一张牌在角色视角下是否为【影】（含真实【影】与技能视为【影】）
  lib.xymyIsYing = function (card, player) {
    if (!card) return false;
    if (card.name === "xymy_ying") return true;
    return get.name(card, player) === "xymy_ying";
  };

  // 实勾玉：直接增加/减少 n 点体力上限并令体力值增加/减少 n，不触发恢复/失去体力事件
  lib.xymyRealGouyu = async function (player, num = 1) {
    if (!player || !player.isIn() || !num) return;
    if (num > 0) {
      game.log(player, `增加了${get.cnNumber(num)}点实勾玉`);
      await player.gainMaxHp(num);
      await player.changeHp(num, false);
    } else {
      const dec = -num;
      const targetHp = player.hp - dec;
      game.log(player, `失去了${get.cnNumber(dec)}点实勾玉`);
      await player.loseMaxHp(dec);
      if (player.isIn()) {
        const delta = targetHp - player.hp;
        if (delta !== 0) {
          await player.changeHp(delta, false);
        }
        if (player.hp <= 0 && player.isIn()) {
          await player.dying();
        }
      }
    }
  };

  lib.xymyExileCards = async function (player, cards) {
    const list = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card");
    if (!list.length) return [];
    player.storage.xymy_exile = player.storage.xymy_exile || [];
    await player.lose(list, ui.special);
    for (const c of list) {
      player.storage.xymy_exile.add(c);
    }
    player.markSkill("xymy_exile_zone");
    game.log(player, "除外了", list.length, "张牌");
    return list;
  };

  lib.xymyXumou = async function (target, cards) {
    const list = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card");
    if (!list.length) return [];
    target.storage.xymy_xumou = target.storage.xymy_xumou || [];
    const byOwner = new Map();
    const unowned = [];
    for (const c of list) {
      const own = get.owner(c);
      if (own) {
        if (!byOwner.has(own)) byOwner.set(own, []);
        byOwner.get(own).push(c);
      } else {
        unowned.push(c);
      }
    }
    for (const [own, arr] of byOwner.entries()) {
      await own.lose(arr, ui.special);
    }
    if (unowned.length) {
      if (typeof game.cardsGotoSpecial === "function") {
        await game.cardsGotoSpecial(unowned);
      } else {
        for (const c of unowned) ui.special.appendChild(c);
      }
    }
    for (const c of list) {
      if (c.removeGaintag) c.removeGaintag("xymy_mingzhi");
      c._xymyFromXumou = true;
      c._xymyXumouOwner = target;
      target.storage.xymy_xumou.push(c);
    }
    target.markSkill("xymy_xumou_zone");
    game.log(target, "蓄谋了", list.length, "张牌");
    return list;
  };

  lib.xymyRevealHand = function (player, cards) {
    const list = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card");
    for (const c of list) {
      if (c.addGaintag) c.addGaintag("xymy_mingzhi");
    }
    return list;
  };

  lib.xymyConcealHand = async function (player, cards) {
    const src = cards ? (Array.isArray(cards) ? cards : [cards]) : player.getCards("h");
    const changed = [];
    for (const c of src) {
      if (c && c.hasGaintag && c.hasGaintag("xymy_mingzhi")) {
        c.removeGaintag("xymy_mingzhi");
        changed.push(c);
      }
    }
    if (changed.length) {
      const ev = game.createEvent("xymyConcealAfter", false);
      ev.setContent("emptyEvent");
      ev.player = player;
      ev.cards = changed;
      await ev;
    }
    return changed;
  };

  // 共享“点燃 / 熄灭”手牌机制
  lib.xymyIsIgnited = function (card) {
    return Boolean(card && card.hasGaintag && card.hasGaintag("xymy_dianran"));
  };
  lib.xymyIgnite = function (player, cards) {
    const list = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card" && !lib.xymyIsIgnited(c));
    for (const c of list) {
      if (c.addGaintag) c.addGaintag("xymy_dianran");
    }
    if (list.length) game.log(player, "点燃了", list.length, "张手牌");
    return list;
  };
  lib.xymyExtinguish = function (player, cards) {
    const src = cards ? (Array.isArray(cards) ? cards : [cards]) : player.getCards("h");
    const list = [];
    for (const c of src) {
      if (c && c.hasGaintag && c.hasGaintag("xymy_dianran")) {
        c.removeGaintag("xymy_dianran");
        list.push(c);
      }
    }
    if (list.length) game.log(player, "熄灭了", list.length, "张点燃牌");
    return list;
  };

  // 共享“中央区”查询（本回合进入弃牌堆且仍在弃牌堆中的牌）及上回合中央区
  lib.xymyGetCentralZone = function () {
    const list = _status.xymyCentralZone || [];
    const alive = list.filter((c) => c && get.itemtype(c) === "card" && get.position(c) === "d");
    _status.xymyCentralZone = alive;
    return alive.slice();
  };
  lib.xymyGetPrevCentralZone = function () {
    const list = _status.xymyPrevCentralZone || [];
    const alive = list.filter((c) => c && get.itemtype(c) === "card" && get.position(c) === "d");
    _status.xymyPrevCentralZone = alive;
    return alive.slice();
  };

  // 共享“横置牌”工具（H.md）
  lib.xymyIsLinkedCard = function (card) {
    return Boolean(card && card.hasGaintag && card.hasGaintag("xymy_hengzhi"));
  };
  lib.xymyGetLinkedHandCards = function (player) {
    if (!player || !player.isIn()) return [];
    return player.getCards("h").filter((c) => lib.xymyIsLinkedCard(c));
  };
  lib.xymyLinkHandCards = function (player, cards) {
    const list = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card" && !lib.xymyIsLinkedCard(c));
    for (const c of list) {
      if (c.addGaintag) c.addGaintag("xymy_hengzhi");
    }
    if (list.length) game.log(player, "横置了", list.length, "张手牌");
    return list;
  };
  lib.xymyUnlinkHandCards = function (player, cards) {
    const src = cards ? (Array.isArray(cards) ? cards : [cards]) : player.getCards("h");
    const list = [];
    for (const c of src) {
      if (c && lib.xymyIsLinkedCard(c)) {
        c.removeGaintag("xymy_hengzhi");
        list.push(c);
      }
    }
    return list;
  };

  // 全部 12 张星神赐福牌名（供阮·梅总背水等跨轮换组调用）
  lib.xymyAllBlessingNames = [
    "xymy_rot_ix", "xymy_rot_aha", "xymy_rot_aoboluosi", "xymy_rot_boshizun",
    "xymy_rot_fuli", "xymy_rot_kelipo", "xymy_rot_lan", "xymy_rot_misi",
    "xymy_rot_nanuke", "xymy_rot_tayiziyuluosi", "xymy_rot_xipei", "xymy_rot_yaoshi",
  ];

  // 重置某角色“本回合使用牌”记录（大黑塔【庸人总自扰】等）
  lib.xymyResetPlayerTurnUsed = function (target) {
    if (!target || !target.isIn()) return;
    if (target.actionHistory && target.actionHistory.length) {
      const cur = target.actionHistory[target.actionHistory.length - 1];
      if (cur && Array.isArray(cur.useCard)) cur.useCard.length = 0;
    }
    if (target.stat && target.stat.length) {
      const curStat = target.stat[target.stat.length - 1];
      if (curStat && curStat.card) curStat.card = {};
    }
    delete target.storage._xymyBigHertaFirstShown;
    game.log(target, "视为本回合未使用过牌");
  };

  // 共享“分发”机制（F.md）：尽可能平均分给 actor 以外的所有其他存活角色；余数再任选不同其他角色各分 1 张
  lib.xymyDistributeCards = async function (actor, cards) {
    const pool = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card");
    const others = game.filterPlayer((p) => p !== actor && p.isIn());
    if (!pool.length || !others.length) return [];
    const given = [];
    const fullRounds = Math.floor(pool.length / others.length);
    const rem = pool.length % others.length;
    let cursor = 0;
    for (let r = 0; r < fullRounds; r++) {
      for (const t of others) {
        const c = pool[cursor++];
        if (!c) break;
        const owner = get.owner(c);
        if (owner && owner === actor) {
          await actor.give(c, t);
        } else {
          await t.gain(c, "gain2");
        }
        given.push({ target: t, card: c });
      }
    }
    if (rem > 0) {
      const remCards = pool.slice(cursor);
      let pickTargets = others.slice(0, rem);
      if (rem < others.length) {
        const res = await actor.chooseTarget(rem, `分发：选择${get.cnNumber(rem)}名其他角色分别获得余下的${get.cnNumber(rem)}张牌`, (card, p, t) => t !== p, true).set("ai", (t) => get.attitude(actor, t)).forResult();
        if (res && res.bool && res.targets && res.targets.length) pickTargets = res.targets;
      }
      for (let i = 0; i < remCards.length && i < pickTargets.length; i++) {
        const c = remCards[i];
        const t = pickTargets[i];
        const owner = get.owner(c);
        if (owner && owner === actor) {
          await actor.give(c, t);
        } else {
          await t.gain(c, "gain2");
        }
        given.push({ target: t, card: c });
      }
    }
    return given;
  };

  // 共享“巫恋【无字诅咒】全颜色”判定：有明置牌的角色在技能结算中有关颜色的描述变为全颜色
  lib.xymyHasFullColor = function (player) {
    if (!player || !player.isIn()) return false;
    const wulianAlive = game.hasPlayer((p) => p.isIn() && p.hasSkill("xymy_wuzizuzhou"));
    if (!wulianAlive) return false;
    return player.getCards("h").some((c) => c && c.hasGaintag && c.hasGaintag("xymy_mingzhi"));
  };
  lib.xymyMatchColor = function (card, wantColor, actor) {
    if (!card || !wantColor) return false;
    const owner = actor || get.owner(card);
    if (owner && lib.xymyHasFullColor(owner)) return true;
    return get.color(card, owner) === wantColor;
  };
  lib.xymySameColor = function (c1, c2, actor) {
    if (!c1 || !c2) return false;
    if (actor && lib.xymyHasFullColor(actor)) return true;
    return get.color(c1, actor) === get.color(c2, actor);
  };

  // 共享“A 重铸/熔铸 B 的牌”：摸牌归原持有者 B（Q21 全局规则）
  lib.xymyRecastOther = async function (actor, target, cards) {
    const list = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card");
    if (!list.length || !target || !target.isIn()) return [];
    const disc = target.discard(list);
    disc._xymyIsRecastOrRongzhu = true;
    await disc;
    game.log(actor, "重铸了", target, "的", list);
    const dr = await target.draw(list.length).forResult();
    return Array.isArray(dr) ? dr : (dr?.cards || []);
  };
  lib.xymyRongzhuOther = async function (actor, target, cards) {
    const list = (Array.isArray(cards) ? cards : [cards]).filter((c) => get.itemtype(c) === "card");
    if (!list.length || !target || !target.isIn()) return [];
    const disc = target.discard(list);
    disc._xymyIsRecastOrRongzhu = true;
    await disc;
    game.log(actor, "熔铸了", target, "的", list);
    const dr = await target.draw(1).forResult();
    return Array.isArray(dr) ? dr : (dr?.cards || []);
  };

  lib.xymyDiaoli = function (player, expire = { global: "phaseAfter" }) {
    if (!player || !player.isIn()) return;
    if (expire === false || expire === null) {
      delete player.storage._xymyDiaoliReturnAtPhaseAfter;
      player.addSkill("xymy_diaoli_state");
    } else if (expire && expire.global === "phaseAfter") {
      player.storage._xymyDiaoliReturnAtPhaseAfter = true;
      player.addSkill("xymy_diaoli_state");
    } else {
      player.addTempSkill("xymy_diaoli_state", expire);
    }
    game.log(player, "被调离了当前牌局");
  };

  lib.xymyDiaoliReturn = async function (player) {
    if (!player || !player.isAlive()) return false;
    if (!player.hasSkill("xymy_diaoli_state", null, true, false) && !player._xymyDiaoli) return false;
    delete player.storage._xymyDiaoliReturnAtPhaseAfter;
    player.removeSkill("xymy_diaoli_state");
    game.log(player, "调回当前牌局登场！");
    const ev = game.createEvent("xymyDiaoliReturn", false);
    ev.setContent("emptyEvent");
    ev.player = player;
    await ev;
    return true;
  };

  // 共享“牌堆顶明置”工具（三角初华【隐语繁星】等）
  lib.xymyRevealDeckTop = function (card) {
    if (!card) return false;
    card._xymyDeckRevealed = true;
    return true;
  };
  lib.xymyIsDeckRevealed = function (card) {
    return Boolean(card && card._xymyDeckRevealed);
  };
  lib.xymyGetDeckRevealedCards = function () {
    const out = [];
    if (ui.cardPile && ui.cardPile.childNodes) {
      for (const c of ui.cardPile.childNodes) {
        if (c && c._xymyDeckRevealed) out.push(c);
      }
    }
    return out;
  };

  // 共享“命运回合”授予工具
  lib.xymyGrantFateTurn = function (player, num = 1) {
    if (!player || !player.isIn() || num <= 0) return;
    player.storage._xymyFateTurns = (player.storage._xymyFateTurns || 0) + num;
    game.log(player, `于本轮获得了 ${num} 个命运回合（当前共 ${player.storage._xymyFateTurns} 个）`);
  };

  // 共享“非装备伤害类牌名集合”（结城理魔态失败条件等）
  lib.xymyGetNonEquipDamageNames = function () {
    const names = new Set();
    const scan = (row) => {
      if (!row || !row[2]) return;
      const name = row[2];
      const info = lib.card && lib.card[name];
      if (!info || info.type === "equip" || info.type === "xymy_blessing") return;
      if (lib.xymyIsDamageClassCard({ name })) names.add(name);
    };
    for (const row of XYMY_DECK_LIST) scan(row);
    if (Array.isArray(lib.card.list)) {
      for (const row of lib.card.list) scan(row);
    }
    return names;
  };

  // 共享“入幻 / 入魔”形态切换系统（遵循 R.md：不共享体力上限，共享区域牌，退回原形态恢复离开前体力）
  lib.xymyEnterForm = async function (player, formKey, specs) {
    if (!player || !player.isIn() || !specs || !specs[formKey]) return false;
    player.storage._xymyFormSpecs = specs;
    player.storage._xymyFormSaved = player.storage._xymyFormSaved || {};
    player.storage._xymyFormStack = player.storage._xymyFormStack || [];
    const curKey = player.storage._xymyCurForm || "base";
    if (curKey === formKey) return false;
    // 保存当前形态的体力/上限/护甲
    player.storage._xymyFormSaved[curKey] = {
      hp: player.hp,
      maxHp: player.maxHp,
      hujia: player.hujia,
    };
    player.storage._xymyFormStack.push(curKey);
    const oldSpec = specs[curKey] || { skills: [] };
    const newSpec = specs[formKey];
    player.storage._xymyCurForm = formKey;
    if (formKey === "huan") {
      player.addSkill("xymy_form_huan");
      player.removeSkill("xymy_form_mo");
    } else if (formKey === "mo") {
      player.storage._xymyMoDealtDmgRound = false;
      player.addSkill("xymy_form_mo");
      player.removeSkill("xymy_form_huan");
    }
    // 替换技能
    await player.changeSkills(newSpec.skills || [], oldSpec.skills || []);
    // 恢复目标形态上次剩余体力，或按初始值设定
    const saved = player.storage._xymyFormSaved[formKey];
    if (saved) {
      player.maxHp = saved.maxHp;
      player.hp = saved.hp;
      player.hujia = saved.hujia;
    } else {
      player.maxHp = newSpec.maxHp;
      player.hp = newSpec.hp;
      player.hujia = newSpec.hujia || 0;
    }
    if (newSpec.img && player.node && player.node.avatar && typeof player.node.avatar.setBackgroundImage === "function") {
      player.node.avatar.setBackgroundImage(newSpec.img);
    }
    player.update();
    game.log(player, `切换至「${formKey === "huan" ? "幻形态" : (formKey === "mo" ? "魔形态" : "本态")}」（体力 ${player.hp}/${player.maxHp}${player.hujia ? `，护甲 ${player.hujia}` : ""}）！`);
    const ev = game.createEvent("xymyEnterFormAfter", false);
    ev.setContent("emptyEvent");
    ev.player = player;
    ev.form = formKey;
    ev.fromForm = curKey;
    await ev;
    return true;
  };

  lib.xymyExitForm = async function (player, formKey) {
    if (!player || !player.isIn()) return false;
    const specs = player.storage._xymyFormSpecs;
    const curKey = player.storage._xymyCurForm || "base";
    if (!specs || curKey !== formKey) return false;
    player.storage._xymyFormSaved = player.storage._xymyFormSaved || {};
    player.storage._xymyFormSaved[curKey] = {
      hp: player.hp,
      maxHp: player.maxHp,
      hujia: player.hujia,
    };
    const stack = player.storage._xymyFormStack || [];
    const prevKey = stack.pop() || "base";
    const oldSpec = specs[curKey] || { skills: [] };
    const newSpec = specs[prevKey] || specs.base;
    player.storage._xymyCurForm = prevKey;
    if (prevKey === "huan") {
      player.addSkill("xymy_form_huan");
      player.removeSkill("xymy_form_mo");
    } else if (prevKey === "mo") {
      player.addSkill("xymy_form_mo");
      player.removeSkill("xymy_form_huan");
    } else {
      player.removeSkill("xymy_form_huan");
      player.removeSkill("xymy_form_mo");
    }
    await player.changeSkills(newSpec.skills || [], oldSpec.skills || []);
    const saved = player.storage._xymyFormSaved[prevKey];
    if (saved) {
      player.maxHp = saved.maxHp;
      player.hp = saved.hp;
      player.hujia = saved.hujia;
    } else if (newSpec) {
      player.maxHp = newSpec.maxHp;
      player.hp = newSpec.hp;
      player.hujia = newSpec.hujia || 0;
    }
    if (newSpec && newSpec.img && player.node && player.node.avatar && typeof player.node.avatar.setBackgroundImage === "function") {
      player.node.avatar.setBackgroundImage(newSpec.img);
    }
    player.update();
    game.log(player, `退出「${formKey === "huan" ? "幻形态" : "魔形态"}」，换回「${prevKey === "huan" ? "幻形态" : (prevKey === "mo" ? "魔形态" : "本态")}」（体力 ${player.hp}/${player.maxHp}）！`);
    const ev = game.createEvent("xymyExitFormAfter", false);
    ev.setContent("emptyEvent");
    ev.player = player;
    ev.exitedForm = formKey;
    ev.newForm = prevKey;
    await ev;
    // 按 R.md：退魔后流失1点体力并摸两张牌
    if (formKey === "mo" && player.isIn()) {
      await player.loseHp(1);
      if (player.isIn()) await player.draw(2);
    }
    return true;
  };

  lib.xymyIsPublicHandLeave = function (event, player, card) {
    if (!event) return false;
    const pname = event.getParent()?.name || "";
    if (["discard", "useCard", "respond", "recast", "chooseToDiscard", "discardPlayerCard", "chooseToCompare", "judge"].includes(pname)) {
      return true;
    }
    if (event.type === "discard" || event.type === "use" || event.type === "respond" || event.visible) {
      return true;
    }
    if (card && card.hasGaintag && card.hasGaintag("xymy_mingzhi")) {
      return true;
    }
    return false;
  };

  // 通用“须支付 Cost 否则不能使用/打出”技能工厂（供塔伊兹育罗斯及后续武将复用）
  lib.xymyCreateUseCostSkill = function ({ checkCanPay, payCost, markText = "限", intro = "使用或打出牌前须支付额外代价" }) {
    return {
      mark: true,
      marktext: markText,
      intro: { content: intro },
      mod: {
        cardEnabled(card, player) {
          if (checkCanPay && !checkCanPay(player, card)) return false;
        },
        cardRespondable(card, player) {
          if (checkCanPay && !checkCanPay(player, card)) return false;
        },
      },
      trigger: { player: ["useCardBefore", "respondBefore"] },
      priority: 100,
      forced: true,
      filter(event, player) {
        return !event._xymyCostPaid;
      },
      async content(event, trigger, player) {
        const ok = await payCost(player, trigger);
        if (ok) {
          trigger._xymyCostPaid = true;
        } else {
          trigger.cancel();
        }
      },
    };
  };
}

if (typeof lib !== "undefined" && Array.isArray(lib.arenaReady)) {
  lib.arenaReady.push(function () {
    // 确保魔改牌、技能与译文始终覆盖 standard/extra 原版定义
    if (lib.nature && typeof lib.nature.set === "function") {
      lib.nature.set("xymy_attr", 5);
    }
    if (Array.isArray(lib.linked)) {
      lib.linked.add("xymy_attr");
    }
    if (lib.natureAudio) {
      if (lib.natureAudio.damage) lib.natureAudio.damage.xymy_attr = "normal";
      if (lib.natureAudio.hujia_damage) lib.natureAudio.hujia_damage.xymy_attr = "normal";
    }
    if (lib.card) {
      Object.assign(lib.card, cards);
      if (lib.card.shan) lib.card.shan.noEffect = true;
      if (lib.card.qinggang) lib.card.qinggang.distance = { attackFrom: -2 };
      if (lib.card.hanbing) lib.card.hanbing.distance = { attackFrom: -2 };
      if (lib.card.zhangba) lib.card.zhangba.distance = { attackFrom: -2 };
      if (lib.card.zhuque) lib.card.zhuque.distance = { attackFrom: -3 };
      // 防御性包装标准【无懈可击】content/contentBefore：避免技能自发起的【无懈】响应（如埃拉托拂弦、卡夫卡注意力误导）缺少 _wuxie 父触发事件时报错
      if (lib.card.wuxie) {
        const origWuxieBefore = lib.card.wuxie.contentBefore;
        if (typeof origWuxieBefore === "function" && !origWuxieBefore._xymyGuarded) {
          lib.card.wuxie.contentBefore = async function (event, trigger, player) {
            if (!event.getParent(2)?._trigger) return;
            return await origWuxieBefore.call(this, event, trigger, player);
          };
          lib.card.wuxie.contentBefore._xymyGuarded = true;
        }
        const origWuxieContent = lib.card.wuxie.content;
        if (typeof origWuxieContent === "function" && !origWuxieContent._xymyGuarded) {
          lib.card.wuxie.content = async function (event, trigger, player) {
            if (!event.getParent(2)?._trigger) return;
            return await origWuxieContent.call(this, event, trigger, player);
          };
          lib.card.wuxie.content._xymyGuarded = true;
        }
      }
    }
    if (lib.skill) {
      Object.assign(lib.skill, skills);
      if (Array.isArray(lib.skill.global)) {
        lib.skill.global.add("xymy_ying_rule");
        lib.skill.global.add("xymy_dianran_mod");
      }
    }
    // 仅当显式标记 _xymyOverflowRecover（“恢复溢出体力”）时放行满血 recover 进入 recoverBefore 转护甲；常规回复保持原版满血拦截
    if (lib.element && lib.element.Player && typeof lib.element.Player.prototype.recover === "function" && !lib.element.Player.prototype.recover._xymyOverflowWrapped) {
      const origRecover = lib.element.Player.prototype.recover;
      lib.element.Player.prototype.recover = function (...args) {
        const next = origRecover.apply(this, args);
        if (next && typeof next.filterStop === "function") {
          next.filterStop = function () {
            if (this.num <= 0 || (this.player.isHealthy() && !this._xymyOverflowRecover)) {
              this.num = 0;
              delete this.filterStop;
              this.finish();
              this._triggered = null;
              return true;
            }
          };
        }
        return next;
      };
      lib.element.Player.prototype.recover._xymyOverflowWrapped = true;
    }
    if (lib.translate) Object.assign(lib.translate, translate);
  });
}

const type = "card";
const xymy_deck = {
  name: "xymy_deck",
  connect: true,
  card: cards,
  skill: skills,
  translate,
  list: XYMY_DECK_LIST,
};
export { xymy_deck as default, type };

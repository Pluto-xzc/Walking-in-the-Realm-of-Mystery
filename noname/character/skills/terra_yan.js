import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉 · 炎律灼灼（左乐、孑、仇白、惊蛰、阿、录武官、老鲤、林、赤刃明霄陈）
 * 共 9 名武将：xymy_c046 ~ xymy_c054
 */

// 孑【市井之道】共享次数查询与递增
function getShijingUsed(player) {
  return player?.storage?.xymy_shijing_used || 0;
}
function canUseShijing(player) {
  if (!player || !player.isIn()) return false;
  if (player.hasSkill("xymy_shijing_disabled", null, true, false)) return false;
  return getShijingUsed(player) < 2 && player.countCards("he") > 0;
}
function getHeNumberSum(player) {
  return player.getCards("he").reduce((acc, c) => acc + (get.number(c) || 0), 0);
}

// 仇白【善恶难断】当前模式辅助
function getQiubaiMode(player) {
  return player?.storage?.xymy_shane_mode || "default"; // "default" | "yang_normal" | "yin_enhanced"
}

// 录武官【触类旁通】判断单张牌是否为明置手牌（严禁调用 get.name/get.type 防 mod 递归）
function getRawRevealedHandCard(card, player) {
  if (!card || !player) return null;
  if (card.hasGaintag && card.hasGaintag("xymy_mingzhi")) {
    const hs = player.getCards("h");
    if (hs.includes(card)) return card;
  }
  if (Array.isArray(card.cards) && card.cards.length === 1) {
    const c0 = card.cards[0];
    if (c0 && c0.hasGaintag && c0.hasGaintag("xymy_mingzhi") && player.getCards("h").includes(c0)) {
      return c0;
    }
  }
  return null;
}
function getRawCardColor(rawCard) {
  if (!rawCard) return "none";
  if (rawCard.color === "red" || rawCard.color === "black") return rawCard.color;
  const s = rawCard.suit;
  if (s === "heart" || s === "diamond") return "red";
  if (s === "spade" || s === "club") return "black";
  return "none";
}

// 阿【爆发剂·γ型】连续无来源虚拟【杀】结算
async function resolveNoSourceShas(actor, target, count) {
  for (let i = 0; i < count; i++) {
    if (!target.isIn()) break;
    const vsha = { name: "sha", isCard: false, storage: { xymyNoSource: true } };
    await actor.useCard(vsha, [target], false);
  }
}

// 惊蛰【炎律】共用让目标明置与你明置牌花色均不同的牌
async function runYanlvRevealCheck(jingzhe, target, openSuits) {
  const X = target.countMark("xymy_yilei");
  if (X <= 0) return { X: 0, revealed: 0, miss: 0 };
  const suitSet = new Set(openSuits || []);
  const elig = target.getCards("h", (c) => {
    if (c.hasGaintag && c.hasGaintag("xymy_mingzhi")) return false;
    const s = get.suit(c);
    return !suitSet.has(s);
  });
  let revealed = 0;
  if (elig.length > 0) {
    const maxN = Math.min(X, elig.length);
    const res = await target.chooseCard(
      "h",
      [1, maxN],
      (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")) && !suitSet.has(get.suit(c)),
      `炎律：可明置至多${maxN}张与惊蛰所有明置牌花色均不同的手牌（每少明置1张则增强+1）`
    ).set("ai", (c) => 7 - get.value(c, target)).forResult();
    if (res && res.bool && res.cards && res.cards.length) {
      lib.xymyRevealHand(target, res.cards);
      revealed = res.cards.length;
    }
  }
  // 无论明置几张都移去1枚“疑雷”
  if (target.countMark("xymy_yilei") > 0) {
    target.removeMark("xymy_yilei", 1);
  }
  return { X, revealed, miss: Math.max(0, X - revealed) };
}

export const terraYanSkills = {
  /* ========================================================================
   * 7. 左乐（xymy_c046）：行险 + 自明
   * ======================================================================== */
  xymy_xingxian: {
    zhuanhuanji: true,
    mark: true,
    marktext: "险",
    intro: {
      content(st, player) {
        return player.storage.xymy_xingxian
          ? "转换技（当前：阴）：摸当前体力值张牌，并明置本次摸到的牌中任意张。"
          : "转换技（当前：阳）：摸已损体力值张牌，并使用本次摸到的牌中任意张。";
      },
    },
    trigger: { global: "phaseBegin" },
    filter(event, player) {
      const maxHujia = player.storage._xymyMaxHujia || 5;
      const canHpToArmor = player.hp >= 1 && player.hujia < maxHujia;
      const canArmorToHp = player.hujia >= 1 && player.hp < player.maxHp;
      return canHpToArmor || canArmorToHp;
    },
    async cost(event, trigger, player) {
      const maxHujia = player.storage._xymyMaxHujia || 5;
      const opts = [];
      if (player.hp >= 1 && player.hujia < maxHujia) opts.push("1点体力转化为1点护甲");
      if (player.hujia >= 1 && player.hp < player.maxHp) opts.push("1点护甲转化为1点体力");
      opts.push("cancel2");
      const modeText = player.storage.xymy_xingxian ? "阴（摸当前体力张并明置）" : "阳（摸已损体力张并使用）";
      const pick = await player.chooseControl(opts).set("prompt", `行险（当前${modeText}）：是否转化1点体力与护甲？`).set("ai", () => {
        if (player.hp > 1 && opts.includes("1点体力转化为1点护甲")) return "1点体力转化为1点护甲";
        if (player.hp <= 1 && opts.includes("1点护甲转化为1点体力")) return "1点护甲转化为1点体力";
        return "cancel2";
      }).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data === "1点体力转化为1点护甲") {
        await player.changeHp(-1, false);
        if (player.isIn()) await player.changeHujia(1);
        if (player.hp <= 0 && player.isIn()) await player.dying();
      } else if (event.cost_data === "1点护甲转化为1点体力") {
        await player.changeHujia(-1);
        if (player.isIn()) await player.changeHp(1, false);
      }
      if (!player.isIn()) return;

      const isYin = Boolean(player.storage.xymy_xingxian);
      const drawN = isYin ? Math.max(0, player.hp) : Math.max(0, player.getDamagedHp());
      const ok = await player.chooseBool(
        isYin
          ? `行险（阴）：是否摸${drawN}张牌并明置其中任意张？`
          : `行险（阳）：是否摸${drawN}张牌并使用其中任意张？`
      ).set("ai", () => drawN > 0).forResult();
      if (!ok || !ok.bool) return;

      player.changeZhuanhuanji("xymy_xingxian");
      if (drawN <= 0) return;
      const dr = await player.draw(drawN).forResult();
      const drawn = (Array.isArray(dr) ? dr : (dr?.cards || [])).filter((c) => player.getCards("h").includes(c));
      if (!drawn.length || !player.isIn()) return;

      if (!isYin) {
        // 阳：使用本次摸到的牌中任意张
        const pool = new Set(drawn);
        let guard = 0;
        while (player.isIn() && guard < 10) {
          guard++;
          const avail = [...pool].filter((c) => player.getCards("h").includes(c));
          if (!avail.length) break;
          const u = await player.chooseToUse(
            (c, p) => pool.has(c) && get.position(c) === "h" && lib.filter.cardEnabled(c, p, "forceEnable"),
            "行险（阳）：可使用本次摸到的牌中任意张（点取消结束）"
          ).forResult();
          if (!u || !u.bool) break;
        }
      } else {
        // 阴：明置本次摸到的牌中任意张（至少1张）
        const pool = new Set(drawn);
        const r = await player.chooseCard(
          "h",
          [1, drawn.length],
          (c) => pool.has(c) && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")),
          "行险（阴）：可明置本次摸到的牌中任意张"
        ).set("ai", (c) => (lib.xymyIsDamageClassCard(c) ? 8 : 5)).forResult();
        if (r && r.bool && r.cards && r.cards.length) {
          lib.xymyRevealHand(player, r.cards);
        }
      }
    },
  },
  xymy_ziming: {
    locked: true,
    mod: {
      targetInRange(card, player) {
        if (player.hp >= player.hujia) return true;
      },
      cardUsable(card, player) {
        if (player.hujia >= player.hp) return Infinity;
      },
    },
    group: ["xymy_ziming_nodraw", "xymy_ziming_open_resp", "xymy_ziming_open_dmg"],
  },
  // Q7：天生少一个摸牌阶段（不是跳过摸牌阶段，一字落与凛御银灰均不触发）
  xymy_ziming_nodraw: {
    trigger: { player: "phaseBeginStart" },
    priority: 200,
    forced: true,
    silent: true,
    async content(event, trigger) {
      if (Array.isArray(trigger.phaseList)) {
        trigger.phaseList = trigger.phaseList.filter((p) => !String(p).startsWith("phaseDraw"));
      }
    },
  },
  xymy_ziming_open_resp: {
    trigger: { player: "useCard" },
    forced: true,
    filter(event, player) {
      return Boolean(player.hp >= player.hujia && event._xymyFromMingzhi && event.card);
    },
    async content(event, trigger) {
      const nm = trigger.card.name;
      trigger.customArgs = trigger.customArgs || {};
      trigger.customArgs.default = trigger.customArgs.default || {};
      if (nm === "sha" || nm === "wanjian") {
        trigger.customArgs.default.shanRequired = (trigger.customArgs.default.shanRequired || 1) + 1;
      } else if (nm === "nanman") {
        trigger.customArgs.default.shaRequired = (trigger.customArgs.default.shaRequired || 1) + 1;
      } else if (nm === "juedou") {
        trigger.customArgs.default.shaReq = trigger.customArgs.default.shaReq || {};
        for (const t of (trigger.targets || [])) {
          trigger.customArgs.default.shaReq[t.playerid] = (trigger.customArgs.default.shaReq[t.playerid] || 1) + 1;
        }
      }
    },
  },
  xymy_ziming_open_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event, player) {
      return Boolean(player.hujia >= player.hp && event.getParent("useCard")?._xymyFromMingzhi);
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },

  /* ========================================================================
   * 8. 孑（xymy_c047）：市井之道 + 摊贩经济
   * ======================================================================== */
  xymy_shijing: {
    enable: "phaseUse",
    filter(event, player) {
      return canUseShijing(player) && getHeNumberSum(player) >= 8;
    },
    async content(event, trigger, player) {
      const sel = await player.chooseCard(
        "he",
        [1, Infinity],
        true,
        "市井之道：选择要弃置的任意张牌（按点数和解锁对应效果：8杀闪/11桃酒/15决斗拆顺/20无懈无中/24其他锦囊/28双伤/34借技）"
      ).set("filterOk", () => {
        const sum = (ui.selected.cards || []).reduce((a, c) => a + (get.number(c) || 0), 0);
        return sum >= 8;
      }).set("ai", (c) => {
        const curSum = (ui.selected.cards || []).reduce((a, x) => a + (get.number(x) || 0), 0);
        if (curSum >= 20) return 0;
        return (get.number(c) || 0) - get.value(c, player) * 0.6;
      }).forResult();
      if (!sel || !sel.bool || !sel.cards || !sel.cards.length) return;
      const sum = sel.cards.reduce((a, c) => a + (get.number(c) || 0), 0);
      if (sum < 8) return;

      const opts = [];
      if (sum >= 8) opts.push("①使用普【杀】(≥8)");
      if (sum >= 11) opts.push("②使用【桃】或【酒】(≥11)");
      if (sum >= 15) opts.push("③使用【决斗】/【过河拆桥】/【顺手牵羊】(≥15)");
      if (sum >= 20) opts.push("④使用【无中生有】(≥20)");
      if (sum >= 24) opts.push("⑦使用未标明的普通锦囊牌(≥24)");
      if (sum >= 28) opts.push("⑤对两名角色各造成1点伤害(≥28)");
      if (sum >= 34) opts.push("⑥下回合开始前获得场上一个技能(≥34)");
      opts.push("cancel2");

      const pick = await player.chooseControl(opts).set("prompt", `市井之道（点数和 = ${sum}）：选择执行的效果`).set("ai", () => {
        if (sum >= 28) return "⑤对两名角色各造成1点伤害(≥28)";
        if (sum >= 20) return "④使用【无中生有】(≥20)";
        if (sum >= 15) return "③使用【决斗】/【过河拆桥】/【顺手牵羊】(≥15)";
        return opts[0];
      }).forResult();
      if (!pick || !pick.control || pick.control === "cancel2") return;

      await player.discard(sel.cards);
      player.storage.xymy_shijing_used = getShijingUsed(player) + 1;
      if (!player.isIn()) return;

      const ch = pick.control;
      if (ch.startsWith("①")) {
        await player.chooseUseTarget({ name: "sha", isCard: false }, false, true);
      } else if (ch.startsWith("②")) {
        const list = [["基本", "", "tao"], ["基本", "", "jiu"]].filter((e) => player.hasUseTarget({ name: e[2], isCard: false }, true));
        if (!list.length) return;
        const b = await player.chooseButton(["市井之道 ②：选择使用【桃】或【酒】", [list, "vcard"]], true).set("ai", () => 1).forResult();
        if (b && b.links && b.links.length) await player.chooseUseTarget({ name: b.links[0][2], isCard: false }, false, true);
      } else if (ch.startsWith("③")) {
        const list = [["锦囊", "", "juedou"], ["锦囊", "", "guohe"], ["锦囊", "", "shunshou"]].filter((e) => player.hasUseTarget({ name: e[2], isCard: false }, true));
        if (!list.length) return;
        const b = await player.chooseButton(["市井之道 ③：选择使用锦囊", [list, "vcard"]], true).set("ai", () => 1).forResult();
        if (b && b.links && b.links.length) await player.chooseUseTarget({ name: b.links[0][2], isCard: false }, false, true);
      } else if (ch.startsWith("④")) {
        await player.useCard({ name: "wuzhong", isCard: false }, player, false);
      } else if (ch.startsWith("⑦")) {
        const excluded = new Set(["juedou", "guohe", "shunshou", "wuxie", "wuzhong"]);
        const list = lib.xymyGetPrintableCards({ onlyNormalTricks: true, excludeNames: excluded }).filter((e) => player.hasUseTarget({ name: e[2], isCard: false }, true));
        if (!list.length) return;
        const b = await player.chooseButton(["市井之道 ⑦：选择使用一张未标明的普通锦囊牌", [list, "vcard"]], true).set("ai", () => 1).forResult();
        if (b && b.links && b.links.length) await player.chooseUseTarget({ name: b.links[0][2], isCard: false }, false, true);
      } else if (ch.startsWith("⑤")) {
        const maxT = Math.min(2, game.countPlayer());
        const tRes = await player.chooseTarget(maxT, true, "市井之道 ⑤：选择两名角色，各对其造成1点伤害").set("ai", (t) => get.damageEffect(t, player, player)).forResult();
        if (tRes && tRes.targets) {
          for (const t of tRes.targets) {
            if (t.isIn()) await t.damage(1, player);
          }
        }
      } else if (ch.startsWith("⑥")) {
        // 任意场上技能都能选（排除装备技和内部 _ 技能）
        const pool = [];
        for (const p of game.filterPlayer()) {
          for (const sk of p.getSkills(null, false, false)) {
            if (!sk || sk.startsWith("_")) continue;
            const info = lib.skill[sk];
            if (!info || info.equipSkill || info.charlotte || info.superCharlotte) continue;
            if (!lib.translate[sk]) continue;
            if (!player.hasSkill(sk, null, true, false)) pool.add(sk);
          }
        }
        if (!pool.length) return;
        const optsSk = pool.map((sk) => [sk, `${get.translation(sk)}：${(lib.translate[sk + "_info"] || "").slice(0, 32)}`]);
        const pickSk = await player.chooseButton(["市井之道 ⑥：选择场上一个技能获得至你下回合开始前", [optsSk, "textbutton"]], true).set("ai", () => 1).forResult();
        const chosenSk = pickSk?.links?.[0];
        if (chosenSk) {
          player.storage.xymy_shijing_copied = player.storage.xymy_shijing_copied || [];
          player.storage.xymy_shijing_copied.add(chosenSk);
          await player.addSkill(chosenSk);
          game.log(player, "通过【市井之道】获得技能【", get.translation(chosenSk), "】至下回合开始前");
        }
      }
    },
    group: ["xymy_shijing_resp", "xymy_shijing_reset", "xymy_shijing_unborrow"],
    ai: {
      order: 6,
      result: {
        player(player) {
          return player.countCards("he") >= 3 ? 1 : 0;
        },
      },
    },
  },
  // 响应式市井之道（回合外/求桃/无懈/响应杀闪）
  xymy_shijing_resp: {
    enable: ["chooseToUse", "chooseToRespond"],
    filter(event, player) {
      if (event.type === "phase") return false;
      if (!canUseShijing(player)) return false;
      const sum = getHeNumberSum(player);
      const reqs = [
        { name: "sha", need: 8 },
        { name: "shan", need: 8 },
        { name: "tao", need: 11 },
        { name: "jiu", need: 11 },
        { name: "wuxie", need: 20 },
      ];
      return reqs.some((r) => sum >= r.need && event.filterCard && event.filterCard({ name: r.name, isCard: false }, player, event));
    },
    viewAsFilter(player) {
      return canUseShijing(player) && getHeNumberSum(player) >= 8;
    },
    chooseButton: {
      dialog(event, player) {
        const sum = getHeNumberSum(player);
        const reqs = [
          { entry: ["基本", "", "sha"], need: 8 },
          { entry: ["基本", "", "shan"], need: 8 },
          { entry: ["基本", "", "tao"], need: 11 },
          { entry: ["基本", "", "jiu"], need: 11 },
          { entry: ["锦囊", "", "wuxie"], need: 20 },
        ];
        const list = reqs.filter((r) => sum >= r.need && event.filterCard && event.filterCard({ name: r.entry[2], isCard: false }, player, event)).map((r) => r.entry);
        return ui.create.dialog("市井之道（响应）：弃置点数和达标的牌视为使用或打出", [list, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        const nm = button.link[2];
        const needMap = { sha: 8, shan: 8, tao: 11, jiu: 11, wuxie: 20 };
        return getHeNumberSum(player) >= (needMap[nm] || 99) && evt.filterCard && evt.filterCard({ name: nm, isCard: false }, player, evt);
      },
      check(button) {
        const nm = button.link[2];
        if (nm === "tao" || nm === "shan" || nm === "wuxie") return 8;
        return 6;
      },
      backup(links) {
        const nm = links[0][2];
        const needMap = { sha: 8, shan: 8, tao: 11, jiu: 11, wuxie: 20 };
        const need = needMap[nm] || 8;
        return {
          viewAs: { name: nm, isCard: false },
          position: "he",
          filterCard: true,
          selectCard: [1, Infinity],
          filterOk() {
            const sum = (ui.selected.cards || []).reduce((a, c) => a + (get.number(c) || 0), 0);
            return sum >= need;
          },
          check(card) {
            const cur = (ui.selected.cards || []).reduce((a, c) => a + (get.number(c) || 0), 0);
            if (cur >= need) return 0;
            return (get.number(card) || 0) - get.value(card) * 0.5;
          },
          async precontent(event, trigger, p) {
            if (p) p.storage.xymy_shijing_used = getShijingUsed(p) + 1;
          },
        };
      },
      prompt(links) {
        const nm = links[0][2];
        const needMap = { sha: 8, shan: 8, tao: 11, jiu: 11, wuxie: 20 };
        return `市井之道：弃置点数和 ≥ ${needMap[nm]} 的牌视为使用或打出【${get.translation(nm)}】`;
      },
    },
    ai: {
      respondShan: true,
      respondSha: true,
      save: true,
      skillTagFilter(player, tag) {
        if (!canUseShijing(player)) return false;
        if (tag === "save") return getHeNumberSum(player) >= 11;
        return getHeNumberSum(player) >= 8;
      },
    },
  },
  xymy_shijing_reset: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_shijing_used = 0;
    },
  },
  xymy_shijing_unborrow: {
    trigger: { player: "phaseBegin" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(player.storage.xymy_shijing_copied && player.storage.xymy_shijing_copied.length);
    },
    async content(event, trigger, player) {
      const list = player.storage.xymy_shijing_copied.slice();
      player.storage.xymy_shijing_copied = [];
      for (const sk of list) {
        await player.removeSkill(sk);
      }
    },
  },
  xymy_shijing_disabled: {
    mark: true,
    marktext: "歇",
    intro: { content: "摊贩经济：『市井之道』本回合内失效。" },
  },
  xymy_tanfan: {
    locked: true,
    group: ["xymy_tanfan_src", "xymy_tanfan_self"],
  },
  xymy_tanfan_src: {
    trigger: { source: "damageEnd" },
    forced: true,
    async content(event, trigger, player) {
      await player.draw(1);
      if (trigger.player && trigger.player !== player && trigger.player.isIn()) {
        await trigger.player.draw(1);
      }
      player.addTempSkill("xymy_shijing_disabled");
    },
  },
  xymy_tanfan_self: {
    trigger: { player: "damageEnd" },
    forced: true,
    async content(event, trigger, player) {
      await player.draw(1);
      if (trigger.source && trigger.source !== player && trigger.source.isIn()) {
        await trigger.source.draw(1);
      }
      player.addTempSkill("xymy_shijing_disabled");
    },
  },

  /* ========================================================================
   * 9. 仇白（xymy_c048）：善恶难断 + 落英入隙
   * ======================================================================== */
  xymy_shane: {
    zhuanhuanji: true,
    mark: true,
    marktext: "断",
    intro: {
      content(st, player) {
        const mode = getQiubaiMode(player);
        if (mode === "yang_normal") {
          return `已觉醒（通常技，本回合已用 ${player.storage.xymy_shane_turn_cnt || 0}/3 次）：黑牌你重铸1手牌结算+1；红牌目标摸1牌结算+1。`;
        }
        const stateText = player.storage.xymy_shane ? "阴（红牌）" : "阳（黑牌）";
        if (mode === "yin_enhanced") {
          return `已觉醒（强化转换技，当前${stateText}）：你或目标可触发，结算次数改为增减1。`;
        }
        return `转换技（当前${stateText}）：阳-黑牌你重铸1手牌结算+1；阴-红牌目标摸1牌结算+1。`;
      },
    },
    trigger: { global: "useCard" },
    forced: true,
    filter(event, player) {
      if (!event.card || !lib.xymyIsInstantCard(event.card)) return false;
      if (!event.targets || !event.targets.length) return false;
      const mode = getQiubaiMode(player);
      if (mode === "yang_normal" && (player.storage.xymy_shane_turn_cnt || 0) >= 3) return false;
      const col = get.color(event.card);
      if (col !== "black" && col !== "red") return false;
      if (mode !== "yang_normal") {
        const isYin = Boolean(player.storage.xymy_shane);
        if (isYin && col !== "red") return false;
        if (!isYin && col !== "black") return false;
      }
      return true;
    },
    async content(event, trigger, player) {
      const mode = getQiubaiMode(player);
      const col = get.color(trigger.card);
      const isBlack = col === "black";
      const allowDeltaMinus = mode === "yin_enhanced";

      // 确定合法触发角色列表
      let actors = [];
      if (mode === "yin_enhanced") {
        actors = [player];
        for (const t of trigger.targets) {
          if (t.isIn()) actors.add(t);
        }
      } else if (isBlack) {
        actors = [player];
      } else {
        actors = trigger.targets.filter((t) => t.isIn());
      }

      let didTrigger = false;
      for (const actor of actors) {
        if (!actor.isIn()) continue;
        if (isBlack) {
          if (actor.countCards("h") === 0) continue;
          const r = await actor.chooseCard("h", `善恶难断（黑牌）：是否重铸一张手牌令${get.translation(trigger.card)}结算次数${allowDeltaMinus ? "增减1" : "+1"}？`).set("ai", (c) => {
            const eff = get.effect(trigger.targets[0], trigger.card, trigger.player, actor);
            if (!allowDeltaMinus && eff <= 0) return 0;
            return 10 - get.value(c, actor);
          }).forResult();
          if (!r || !r.bool || !r.cards || !r.cards.length) continue;
          await actor.recast(r.cards);
        } else {
          const ok = await actor.chooseBool(`善恶难断（红牌）：是否摸一张牌令${get.translation(trigger.card)}结算次数${allowDeltaMinus ? "增减1" : "+1"}？`).set("ai", () => {
            const eff = get.effect(actor, trigger.card, trigger.player, actor);
            return allowDeltaMinus || eff >= 0;
          }).forResult();
          if (!ok || !ok.bool) continue;
          await actor.draw(1);
        }

        let delta = 1;
        if (allowDeltaMinus) {
          const dRes = await actor.chooseControl("结算次数+1", "结算次数-1（令此牌无效）").set("prompt", `善恶难断：选择令${get.translation(trigger.card)}的结算次数变化`).set("ai", () => {
            const eff = get.effect(trigger.targets[0], trigger.card, trigger.player, actor);
            return eff >= 0 ? "结算次数+1" : "结算次数-1（令此牌无效）";
          }).forResult();
          if (dRes && dRes.control && dRes.control.startsWith("结算次数-1")) delta = -1;
        }
        if (delta > 0) {
          trigger.effectCount = (trigger.effectCount || 1) + 1;
          game.log(actor, "发动【善恶难断】令", trigger.card, "结算次数+1");
        } else {
          const cur = trigger.effectCount || 1;
          if (cur <= 1) {
            trigger.excluded.addArray(trigger.targets);
            game.log(actor, "发动【善恶难断】令", trigger.card, "结算次数-1（无效）");
          } else {
            trigger.effectCount = cur - 1;
            game.log(actor, "发动【善恶难断】令", trigger.card, "结算次数-1");
          }
        }
        didTrigger = true;
        break;
      }

      if (didTrigger) {
        if (mode === "yang_normal") {
          player.storage.xymy_shane_turn_cnt = (player.storage.xymy_shane_turn_cnt || 0) + 1;
        } else {
          // Q9：转阴阳于结算后触发
          trigger._xymyQiubaiSwitch = trigger._xymyQiubaiSwitch || [];
          trigger._xymyQiubaiSwitch.add(player);
        }
      }
    },
    group: ["xymy_shane_switch_after", "xymy_shane_reset"],
  },
  xymy_shane_switch_after: {
    trigger: { global: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event._xymyQiubaiSwitch && event._xymyQiubaiSwitch.includes(player) && getQiubaiMode(player) !== "yang_normal");
    },
    async content(event, trigger, player) {
      player.changeZhuanhuanji("xymy_shane");
    },
  },
  xymy_shane_reset: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_shane_turn_cnt = 0;
    },
  },
  xymy_luoying: {
    juexingji: true,
    skillAnimation: true,
    trigger: { player: "dyingBegin" },
    forced: true,
    filter(event, player) {
      return !player.storage.xymy_luoying_awake;
    },
    async content(event, trigger, player) {
      player.storage.xymy_luoying_awake = true;
      await player.gainMaxHp(1);
      const need = player.maxHp - player.hp;
      if (need > 0) await player.recover(need);
      if (player.storage.xymy_shane) {
        player.storage.xymy_shane_mode = "yin_enhanced";
        game.log(player, "觉醒【落英入隙】（阴）：『善恶难断』改为增减1且你或目标均可触发");
      } else {
        player.storage.xymy_shane_mode = "yang_normal";
        game.log(player, "觉醒【落英入隙】（阳）：『善恶难断』改为每回合限三次的通常技");
      }
      player.markSkill("xymy_shane");
    },
  },

  /* ========================================================================
   * 10. 惊蛰（xymy_c049）：至察 + 炎律
   * ======================================================================== */
  xymy_zhicha: {
    trigger: { global: "damageEnd" },
    filter(event, player) {
      if (!event.source || !event.source.isIn()) return false;
      return player.countCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) > 0;
    },
    async cost(event, trigger, player) {
      const r = await player.chooseCard(
        "h",
        (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")),
        `至察：是否明置一张手牌，令${get.translation(trigger.source)}选择获得“疑雷”或展示手牌？`
      ).set("ai", (c) => (get.attitude(player, trigger.source) < 0 ? 7 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(r && r.bool && r.cards && r.cards.length), cards: r?.cards || [] };
    },
    async content(event, trigger, player) {
      lib.xymyRevealHand(player, event.cards);
      const src = trigger.source;
      if (!src.isIn()) return;
      const opts = ["获得一枚“疑雷”"];
      if (src.countCards("h") > 0) opts.push("令惊蛰观看你的手牌");
      let pick = opts[0];
      if (opts.length > 1) {
        const res = await src.chooseControl(opts).set("prompt", `至察：请选择一项（若选观看且手牌含【杀】或同色牌，将受1点无来源伤并移去1疑雷）`).set("ai", () => {
          const dmgCol = trigger.card ? get.color(trigger.card) : null;
          const bad = src.getCards("h").some((c) => get.name(c, src) === "sha" || (dmgCol && get.color(c) === dmgCol));
          return bad ? opts[0] : opts[1];
        }).forResult();
        if (res && res.control) pick = res.control;
      }
      if (pick === "获得一枚“疑雷”") {
        src.addMark("xymy_yilei", 1);
      } else {
        await player.viewHandcards(src);
        const dmgCol = trigger.card ? get.color(trigger.card) : null;
        const hit = src.getCards("h").some((c) => get.name(c, src) === "sha" || (dmgCol && get.color(c) === dmgCol));
        if (hit) {
          await src.damage(1, "nosource");
          if (src.isIn() && src.countMark("xymy_yilei") > 0) {
            src.removeMark("xymy_yilei", 1);
          }
        }
      }
    },
  },
  xymy_yilei: {
    marktext: "疑雷",
    intro: { content: "mark" },
  },
  xymy_yanlv: {
    mod: {
      targetInRange(card, player, target) {
        if (target && target.countMark("xymy_yilei") > 0) return true;
      },
    },
    group: ["xymy_yanlv_use", "xymy_yanlv_dmg"],
  },
  // Q10：使用明置牌时 → 仅限结算次数 +miss
  xymy_yanlv_use: {
    trigger: { player: "useCardToTargeted" },
    filter(event, player) {
      const useEvt = event.getParent();
      return Boolean(useEvt && useEvt._xymyFromMingzhi && event.target && event.target.countMark("xymy_yilei") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`炎律：是否对${get.translation(trigger.target)}发动（令其明置手牌并移去1枚“疑雷”，每少明置1张结算次数+1）？`).set("ai", () => get.attitude(player, trigger.target) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const useEvt = trigger.getParent();
      const suits = useEvt._xymyMingzhiSuits || [];
      const res = await runYanlvRevealCheck(player, trigger.target, suits);
      if (res.miss > 0) {
        useEvt.effectCount = (useEvt.effectCount || 1) + res.miss;
        game.log(player, "发动【炎律】令", trigger.card, "结算次数+", res.miss);
      }
    },
  },
  // Q10：造成伤害时 → 仅限伤害 +miss
  xymy_yanlv_dmg: {
    trigger: { source: "damageBegin1" },
    filter(event, player) {
      return Boolean(event.player && event.player.countMark("xymy_yilei") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`炎律：是否对${get.translation(trigger.player)}发动（令其明置手牌并移去1枚“疑雷”，每少明置1张伤害+1）？`).set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const openSuits = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")).map((c) => get.suit(c));
      const res = await runYanlvRevealCheck(player, trigger.player, openSuits);
      if (res.miss > 0) {
        trigger.num += res.miss;
        game.log(player, "发动【炎律】令此次伤害+", res.miss);
      }
    },
  },

  /* ========================================================================
   * 11. 阿（xymy_c050）：爆发剂·γ型 + 精准手术
   * ======================================================================== */
  xymy_baofaji: {
    zhuanhuanji: true,
    mark: true,
    marktext: "γ",
    intro: {
      content(st, player) {
        const X = player.getDamagedHp();
        return player.storage.xymy_baofaji
          ? `转换技（当前：②阴，X=${X}）：令一名角色摸${X}张牌并展示，成为其中红色牌数次无来源【杀】目标。`
          : `转换技（当前：①阳，X=${X}）：令一名角色成为${X}次无来源【杀】目标（最多受${Math.max(0, X - 2)}点伤），回合结束回满体力。`;
      },
    },
    enable: "phaseUse",
    usable: 1,
    filterTarget: true,
    async content(event, trigger, player) {
      const target = event.target;
      const X = player.getDamagedHp();
      const isYin = Boolean(player.storage.xymy_baofaji);
      player.changeZhuanhuanji("xymy_baofaji");
      if (!isYin) {
        const cap = Math.max(0, X - 2);
        target.storage.xymy_baofaji_cap_rem = cap;
        target.addSkill("xymy_baofaji_cap");
        try {
          if (X > 0) {
            await resolveNoSourceShas(player, target, X);
          }
        } finally {
          target.removeSkill("xymy_baofaji_cap");
          delete target.storage.xymy_baofaji_cap_rem;
        }
        if (target.isIn()) {
          target.addTempSkill("xymy_baofaji_heal");
        }
      } else {
        if (X > 0 && target.isIn()) {
          const dr = await target.draw(X).forResult();
          const drawn = Array.isArray(dr) ? dr : (dr?.cards || []);
          if (drawn.length) {
            await target.showCards(drawn, `${get.translation(target)}（爆发剂·γ型 ②）`);
            const redCnt = drawn.filter((c) => get.color(c) === "red").length;
            if (redCnt > 0 && target.isIn()) {
              await resolveNoSourceShas(player, target, redCnt);
            }
          }
        }
      }
    },
    ai: {
      order: 6.5,
      result: {
        target(player, target) {
          const X = player.getDamagedHp();
          if (!player.storage.xymy_baofaji) {
            return target.isDamaged() && X <= 2 ? 3 : -1;
          }
          return X >= 2 ? 1.5 : 0;
        },
      },
    },
  },
  xymy_baofaji_cap: {
    trigger: { player: "damageBegin4" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      return typeof player.storage.xymy_baofaji_cap_rem === "number";
    },
    async content(event, trigger, player) {
      const rem = player.storage.xymy_baofaji_cap_rem;
      if (rem <= 0) {
        trigger.cancel();
      } else if (trigger.num > rem) {
        trigger.num = rem;
        player.storage.xymy_baofaji_cap_rem = 0;
      } else {
        player.storage.xymy_baofaji_cap_rem -= trigger.num;
      }
    },
  },
  xymy_baofaji_heal: {
    mark: true,
    marktext: "剂",
    intro: { content: "爆发剂·γ型：本回合结束时回复所有体力。" },
    trigger: { global: "phaseEnd" },
    forced: true,
    async content(event, trigger, player) {
      const miss = player.maxHp - player.hp;
      if (miss > 0) await player.recover(miss);
      player.removeSkill("xymy_baofaji_heal");
    },
  },
  xymy_jingzhun: {
    group: ["xymy_jingzhun_start", "xymy_jingzhun_target"],
  },
  xymy_jingzhun_start: {
    trigger: { global: "phaseBegin" },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("精准手术：是否流失1点体力、摸一张牌并转换一次『爆发剂·γ型』？").set("ai", () => player.hp >= 3 && player.getDamagedHp() === 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await player.loseHp(1);
      if (player.isIn()) {
        await player.draw(1);
        player.changeZhuanhuanji("xymy_baofaji");
      }
    },
  },
  xymy_jingzhun_target: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      if (!event.card || !lib.xymyIsInstantCard(event.card)) return false;
      const hist = game.getGlobalHistory("useCard", (e) => e.card && lib.xymyIsInstantCard(e.card) && e.targets && e.targets.includes(player));
      return hist.length === 1;
    },
    async cost(event, trigger, player) {
      const targetN = 2 * player.getDamagedHp();
      const ok = await player.chooseBool(`精准手术：是否将手牌数调整至 ${targetN} 并转换一次『爆发剂·γ型』？`).set("ai", () => targetN > player.countCards("h")).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const targetN = 2 * player.getDamagedHp();
      await lib.xymyAdjustHand(player, targetN);
      if (player.isIn()) {
        player.changeZhuanhuanji("xymy_baofaji");
      }
    },
  },

  /* ========================================================================
   * 12. 录武官（xymy_c051）：东学西问 + 触类旁通
   * ======================================================================== */
  xymy_dongxue: {
    group: ["xymy_dongxue_other", "xymy_dongxue_self", "xymy_dongxue_gain_after"],
  },
  xymy_dongxue_other: {
    trigger: { global: "damageBegin1" },
    filter(event, player) {
      if (!event.source || event.source === player || !event.card) return false;
      return player.countCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) > 0;
    },
    async cost(event, trigger, player) {
      const r = await player.chooseCard(
        "h",
        (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")),
        `东学西问：是否明置一张手牌（红伤+1，黑伤-1；同类型摸1；同目标数类结算后获得之）？`
      ).set("ai", (c) => {
        const col = getRawCardColor(c);
        const eff = get.damageEffect(trigger.player, trigger.source, player);
        if (col === "red" && eff > 0) return 8;
        if (col === "black" && eff < 0) return 8;
        return 0;
      }).forResult();
      event.result = { bool: Boolean(r && r.bool && r.cards && r.cards.length), cards: r?.cards || [] };
    },
    async content(event, trigger, player) {
      const c = event.cards[0];
      lib.xymyRevealHand(player, [c]);
      await resolveDongxueComparison(player, trigger, c);
    },
  },
  xymy_dongxue_self: {
    trigger: { source: "damageBegin1" },
    filter(event, player) {
      if (!event.card) return false;
      return player.countCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")) > 0;
    },
    async cost(event, trigger, player) {
      const r = await player.chooseCard(
        "h",
        (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"),
        `东学西问：是否暗置一张明置手牌（红伤+1，黑伤-1；同类型摸1；同目标数类结算后获得之）？`
      ).set("ai", (c) => {
        const col = getRawCardColor(c);
        return col === "red" ? 8 : 0;
      }).forResult();
      event.result = { bool: Boolean(r && r.bool && r.cards && r.cards.length), cards: r?.cards || [] };
    },
    async content(event, trigger, player) {
      const c = event.cards[0];
      lib.xymyConcealHand(player, [c]);
      await resolveDongxueComparison(player, trigger, c);
    },
  },
  xymy_dongxue_gain_after: {
    trigger: { global: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return Boolean(event._xymyDongxueGain && event._xymyDongxueGain.includes(player) && event.cards && event.cards.length);
    },
    async content(event, trigger, player) {
      const take = trigger.cards.filter((c) => get.position(c) === "d" || get.position(c) === "o" || (ui.discardPile && ui.discardPile.contains(c)));
      if (take.length) {
        await player.gain(take, "gain2");
      }
    },
  },

  xymy_chulei: {
    locked: true,
    mod: {
      cardname(card, player) {
        const last = _status.xymyLastDamageCard;
        if (!last || !last.name) return;
        const raw = getRawRevealedHandCard(card, player);
        if (raw) return last.name;
      },
      cardnature(card, player) {
        const last = _status.xymyLastDamageCard;
        if (!last || !last.name) return;
        const raw = getRawRevealedHandCard(card, player);
        if (raw) return last.nature || null;
      },
      cardUsable(card, player) {
        const last = _status.xymyLastDamageCard;
        if (!last) return;
        const raw = getRawRevealedHandCard(card, player);
        if (raw && lib.xymyGetRawPrimaryType(raw) === last.type) return Infinity;
      },
      targetInRange(card, player) {
        const last = _status.xymyLastDamageCard;
        if (!last) return;
        const raw = getRawRevealedHandCard(card, player);
        if (raw && getRawCardColor(raw) === last.color) return true;
      },
    },
    group: ["xymy_chulei_before", "xymy_chulei_use", "xymy_chulei_dmg"],
  },
  // 在 useCard 更新 _status.xymyLastDamageCard 之前，记录原明置手牌点数与上一张伤害类牌的倍数关系
  xymy_chulei_before: {
    trigger: { player: "useCardBefore" },
    priority: 180,
    forced: true,
    silent: true,
    filter(event, player) {
      const last = _status.xymyLastDamageCard;
      if (!last || !last.number || !event.cards || event.cards.length !== 1) return false;
      const raw = event.cards[0];
      return Boolean(raw && raw.hasGaintag && raw.hasGaintag("xymy_mingzhi") && raw.number > 0);
    },
    async content(event, trigger) {
      const last = _status.xymyLastDamageCard;
      const a = trigger.cards[0].number;
      const b = last.number;
      if (a > 0 && b > 0 && (a % b === 0 || b % a === 0)) {
        trigger._xymyChuleiMult = true;
      }
    },
  },
  xymy_chulei_use: {
    trigger: { player: "useCard" },
    forced: true,
    filter(event) {
      return Boolean(event._xymyChuleiMult);
    },
    async content(event, trigger) {
      trigger.directHit.addArray(game.filterPlayer());
    },
  },
  xymy_chulei_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) {
      return Boolean(event.getParent("useCard")?._xymyChuleiMult);
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },

  /* ========================================================================
   * 13. 老鲤（xymy_c052）：和待四方 + 商通八面
   * ======================================================================== */
  xymy_hedai: {
    usable: 1,
    trigger: { global: "damageEnd" },
    filter(event) {
      return Boolean(event.player && event.player.isIn() && event.source && event.source.isIn());
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`和待四方：是否令${get.translation(trigger.player)}将手牌数调整为与${get.translation(trigger.source)}相同（${trigger.source.countCards("h")}张）？`).set("ai", () => {
        const diff = trigger.source.countCards("h") - trigger.player.countCards("h");
        if (diff > 0 && get.attitude(player, trigger.player) > 0) return true;
        if (diff < 0 && get.attitude(player, trigger.source) < 0) return true;
        return false;
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger) {
      const victim = trigger.player;
      const src = trigger.source;
      const res = await lib.xymyAdjustHand(victim, src.countCards("h"));
      if (res.drew === 0 && victim.isIn()) {
        if (!victim.hasSkill("xymy_hedai_reduce", null, true, false)) {
          victim.addSkill("xymy_hedai_reduce");
        }
        victim.addMark("xymy_hedai_reduce", 1);
      }
      if (res.discarded > 0 && src.isIn()) {
        await src.turnOver();
      }
    },
  },
  xymy_hedai_reduce: {
    marktext: "和",
    intro: {
      content: (st, p) => `和待四方：下次受到的伤害 -${p.countMark("xymy_hedai_reduce")}（可叠加）。`,
    },
    trigger: { player: "damageBegin4" },
    forced: true,
    filter(event, player) {
      return player.countMark("xymy_hedai_reduce") > 0;
    },
    async content(event, trigger, player) {
      const n = player.countMark("xymy_hedai_reduce");
      player.removeMark("xymy_hedai_reduce", n);
      player.removeSkill("xymy_hedai_reduce");
      trigger.num -= n;
      if (trigger.num <= 0) trigger.cancel();
    },
  },

  xymy_shangtong: {
    trigger: { global: ["gainAfter", "loseAsyncAfter"] },
    filter(event, player) {
      if (event.getParent("xymy_shangtong", true)) return false;
      return game.hasPlayer((p) => {
        if (p === player || !p.isIn()) return false;
        const gs = lib.xymyGetGainedCards(event, p);
        return gs && gs.some((c) => p.getCards("h").includes(c));
      });
    },
    async content(event, trigger, player) {
      const ring = lib.xymyGetSeatRing();
      for (const cur of ring) {
        if (cur === player || !cur.isIn() || !player.isIn()) continue;
        const rawGained = lib.xymyGetGainedCards(trigger, cur);
        if (!rawGained || !rawGained.length) continue;
        const inHand = rawGained.filter((c) => cur.getCards("h").includes(c));
        if (!inHand.length) continue;

        const r = await cur.chooseCard(
          "h",
          [1, inHand.length],
          (c) => inHand.includes(c),
          `商通八面：可将本次获得的牌中任意张交给${get.translation(player)}（超过一半则回1血摸2；若其手牌唯一最多你本回合红牌数值+1）`
        ).set("ai", (c) => {
          if (get.attitude(cur, player) <= 0) return 0;
          return 12 - get.value(c, cur);
        }).forResult();
        if (!r || !r.bool || !r.cards || !r.cards.length) continue;

        const given = r.cards.slice();
        await cur.give(given, player);
        if (!player.isIn() || !cur.isIn()) continue;

        const isUniqueMax = game.filterPlayer((p) => p !== player && p.countCards("h") >= player.countCards("h")).length === 0;
        if (isUniqueMax) {
          cur.addTempSkill("xymy_shangtong_redplus");
        }
        if (given.length > rawGained.length / 2) {
          await cur.recover(1);
          if (cur.isIn()) await cur.draw(2);
        }
      }
    },
  },
  // Q13：本回合使用的红色牌牌面数值+1（伤害/回血/摸牌/酒/五谷/洞烛/增兵/树上开花等全数值+1）
  xymy_shangtong_redplus: {
    mark: true,
    marktext: "商",
    intro: { content: "商通八面：本回合你使用的红色牌所有牌面数值+1。" },
    group: ["xymy_st_rp_use", "xymy_st_rp_dmg", "xymy_st_rp_rec", "xymy_st_rp_draw", "xymy_st_rp_jiu"],
  },
  xymy_st_rp_use: {
    trigger: { player: "useCard" },
    priority: 180,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && get.color(event.card) === "red");
    },
    async content(event, trigger) {
      trigger._xymyRedNumPlus = (trigger._xymyRedNumPlus || 0) + 1;
    },
  },
  xymy_st_rp_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) {
      if (event.getParent("xymy_shangtong", true)) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u._xymyRedNumPlus && event.card === u.card);
    },
    async content(event, trigger) {
      trigger.num += trigger.getParent("useCard", true)._xymyRedNumPlus;
    },
  },
  xymy_st_rp_rec: {
    trigger: { global: "recoverBegin" },
    forced: true,
    filter(event, player) {
      if (event.getParent("xymy_shangtong", true)) return false;
      const u = event.getParent("useCard", true);
      return Boolean(u && u.player === player && u._xymyRedNumPlus && event.getParent()?.name === u.card?.name);
    },
    async content(event, trigger) {
      trigger.num += trigger.getParent("useCard", true)._xymyRedNumPlus;
    },
  },
  xymy_st_rp_draw: {
    trigger: { global: "drawBegin" },
    forced: true,
    filter(event, player) {
      if (event.getParent("xymy_shangtong", true)) return false;
      const u = event.getParent("useCard", true);
      if (!u || u.player !== player || !u._xymyRedNumPlus) return false;
      // 树上开花自带 +plus 逻辑，避免重复+1；仅加成该红色牌自身结算的摸牌
      if (u.card?.name === "xymy_shushang") return false;
      return event.getParent()?.name === u.card?.name;
    },
    async content(event, trigger) {
      trigger.num += trigger.getParent("useCard", true)._xymyRedNumPlus;
    },
  },
  xymy_st_rp_jiu: {
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.name === "jiu" && event._xymyRedNumPlus && event.player?.storage?.jiu > 0);
    },
    async content(event, trigger, player) {
      player.storage.jiu += trigger._xymyRedNumPlus;
    },
  },

  /* ========================================================================
   * 14. 林（xymy_c053）：荫庇 + “情与义”
   * ======================================================================== */
  xymy_yinbi: {
    trigger: { player: "phaseUseBegin" },
    forced: true,
    async content(event, trigger, player) {
      const others = lib.xymyGetSeatRing().filter((p) => p !== player && p.isIn());
      for (const cur of others) {
        if (!player.isIn() || !cur.isIn()) break;
        const canCodraw = Boolean(cur.storage.xymy_qingyuyi_codraw);
        const prompt = canCodraw
          ? `荫庇（已获“情与义”共摸）：选择令${get.translation(player)}与你一起摸的牌数（0-3）`
          : `荫庇：选择令${get.translation(player)}摸几张牌（0张则本轮不可响应其每回合首牌；1-3张则前X次成为【杀】目标可转给林）`;
        const pick = await cur.chooseControl("0张", "1张", "2张", "3张").set("prompt", prompt).set("ai", () => {
          if (canCodraw) return "3张";
          return get.attitude(cur, player) > 0 ? "2张" : "0张";
        }).forResult();
        const X = parseInt(pick?.control || "0", 10) || 0;
        if (X > 0) {
          await player.draw(X);
          if (canCodraw) {
            delete cur.storage.xymy_qingyuyi_codraw;
            if (cur.isIn()) {
              const co = await cur.chooseBool(`情与义：是否与${get.translation(player)}一起摸${X}张牌？`).set("ai", () => true).forResult();
              if (co && co.bool) await cur.draw(X);
            }
          }
          if (cur.isIn()) {
            cur.storage.xymy_yinbi_owner = player;
            cur.storage.xymy_yinbi_rem = X;
            cur.addSkill("xymy_yinbi_prot");
            cur.markSkill("xymy_yinbi_prot");
          }
        } else {
          cur.storage.xymy_yinbi_noresp_owner = player;
          cur.addSkill("xymy_yinbi_noresp");
        }
      }
    },
    group: ["xymy_yinbi_clear", "xymy_yinbi_noresp_hit"],
  },
  xymy_yinbi_clear: {
    trigger: { player: "phaseBegin" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      for (const p of game.filterPlayer()) {
        if (p.storage.xymy_yinbi_owner === player) {
          delete p.storage.xymy_yinbi_owner;
          delete p.storage.xymy_yinbi_rem;
          p.removeSkill("xymy_yinbi_prot");
        }
        if (p.storage.xymy_yinbi_noresp_owner === player) {
          delete p.storage.xymy_yinbi_noresp_owner;
          p.removeSkill("xymy_yinbi_noresp");
        }
      }
    },
  },
  xymy_yinbi_prot: {
    mark: true,
    marktext: "荫",
    intro: {
      content: (st, p) => `荫庇：剩余 ${p.storage.xymy_yinbi_rem || 0} 次成为【杀】目标时可转移给${get.translation(p.storage.xymy_yinbi_owner)}。`,
    },
    trigger: { target: "useCardToTarget" },
    filter(event, player) {
      if (!event.card || event.card.name !== "sha") return false;
      if (event.card.storage && event.card.storage.xymyNoTransfer) return false;
      const owner = player.storage.xymy_yinbi_owner;
      const rem = player.storage.xymy_yinbi_rem || 0;
      return Boolean(rem > 0 && owner && owner.isIn() && !event.targets.includes(owner));
    },
    async cost(event, trigger, player) {
      const owner = player.storage.xymy_yinbi_owner;
      const ok = await player.chooseBool(`荫庇（剩余${player.storage.xymy_yinbi_rem}次）：是否将此【杀】转移给${get.translation(owner)}？`).set("ai", () => get.effect(player, trigger.card, trigger.player, player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const owner = player.storage.xymy_yinbi_owner;
      player.storage.xymy_yinbi_rem = (player.storage.xymy_yinbi_rem || 1) - 1;
      trigger.targets.remove(player);
      trigger.targets.add(owner);
      game.log(player, "发动【荫庇】将", trigger.card, "转移给", owner);
      // Q14：用完不算『荫庇』角色了
      if (player.storage.xymy_yinbi_rem <= 0) {
        delete player.storage.xymy_yinbi_owner;
        delete player.storage.xymy_yinbi_rem;
        player.removeSkill("xymy_yinbi_prot");
      } else {
        player.markSkill("xymy_yinbi_prot");
      }
    },
  },
  xymy_yinbi_noresp: {
    mark: true,
    marktext: "拒",
    intro: { content: "荫庇：不可响应林每回合使用的首张牌。" },
  },
  xymy_yinbi_noresp_hit: {
    trigger: { player: "useCard" },
    forced: true,
    silent: true,
    filter(event, player) {
      return player.getHistory("useCard").length === 1;
    },
    async content(event, trigger, player) {
      const list = game.filterPlayer((p) => p.hasSkill("xymy_yinbi_noresp", null, true, false) && p.storage.xymy_yinbi_noresp_owner === player);
      if (list.length) trigger.directHit.addArray(list);
    },
  },

  xymy_qingyuyi: {
    enable: "phaseUse",
    position: "h",
    filterCard: true,
    selectCard() {
      const p = _status.event.player;
      return Math.max(2, ((p?.storage?.xymy_qingyuyi_cnt) || 0) + 1);
    },
    filter(event, player) {
      const need = Math.max(2, (player.storage.xymy_qingyuyi_cnt || 0) + 1);
      return player.countCards("h") >= need;
    },
    viewAs: { name: "sha", nature: "thunder", storage: { xymyNoTransfer: true, xymyQingyuyi: true } },
    viewAsFilter(player) {
      const need = Math.max(2, (player.storage.xymy_qingyuyi_cnt || 0) + 1);
      return player.countCards("h") >= need;
    },
    check(card) {
      return 6 - get.value(card);
    },
    mod: {
      cardUsable(card) {
        if (card && card.storage && card.storage.xymyQingyuyi) return Infinity;
      },
    },
    group: ["xymy_qyy_count", "xymy_qyy_target", "xymy_qyy_dmg", "xymy_qyy_reset"],
  },
  xymy_qyy_count: {
    trigger: { player: "useCard" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && event.card.storage && event.card.storage.xymyQingyuyi);
    },
    async content(event, trigger, player) {
      player.storage.xymy_qingyuyi_cnt = (player.storage.xymy_qingyuyi_cnt || 0) + 1;
    },
  },
  xymy_qyy_target: {
    trigger: { player: "useCardToTargeted" },
    filter(event, player) {
      if (!event.card || !event.card.storage || !event.card.storage.xymyQingyuyi) return false;
      const t = event.target;
      return Boolean(t && t.hasSkill("xymy_yinbi_prot", null, true, false) && t.storage.xymy_yinbi_owner === player && (t.storage.xymy_yinbi_rem || 0) > 0);
    },
    async cost(event, trigger, player) {
      const opts = [
        "①伤害-1且其摸两张牌",
        "②伤害+1且不可响应，其下次响应『荫庇』可与你一起摸牌",
        "cancel2",
      ];
      const pick = await player.chooseControl(opts).set("prompt", `“情与义”：目标${get.translation(trigger.target)}为『荫庇』角色，可选择一项`).set("ai", () => {
        return get.attitude(player, trigger.target) > 0 ? opts[0] : opts[1];
      }).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      const t = trigger.target;
      const useEvt = trigger.getParent();
      if (event.cost_data && event.cost_data.startsWith("①")) {
        useEvt._xymyQyyDmgMod = (useEvt._xymyQyyDmgMod || 0) - 1;
        await t.draw(2);
      } else {
        useEvt._xymyQyyDmgMod = (useEvt._xymyQyyDmgMod || 0) + 1;
        useEvt.directHit.add(t);
        t.storage.xymy_qingyuyi_codraw = true;
      }
    },
  },
  xymy_qyy_dmg: {
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event) {
      const mod = event.getParent("useCard")?._xymyQyyDmgMod;
      return typeof mod === "number" && mod !== 0;
    },
    async content(event, trigger) {
      trigger.num += trigger.getParent("useCard")._xymyQyyDmgMod;
      if (trigger.num <= 0) trigger.cancel();
    },
  },
  xymy_qyy_reset: {
    trigger: { global: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_qingyuyi_cnt = 0;
    },
  },

  /* ========================================================================
   * 15. 赤刃明霄陈（xymy_c054）：破惘长行 + 修己
   * ======================================================================== */
  xymy_powang: {
    group: ["xymy_powang_hp_dmg", "xymy_powang_hp_lose", "xymy_powang_hp_rec", "xymy_powang_hp_chg", "xymy_powang_hand_draw", "xymy_powang_hand_disc", "xymy_powang_hand_gain"],
  },
  xymy_powang_hp_dmg: {
    trigger: { global: "damageBegin4" },
    filter(event, player) {
      return event.num > 1 && player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      const r = await player.chooseCard("h", `破惘长行：${get.translation(trigger.player)}将受${trigger.num}点伤害，是否蓄谋1张手牌令之变为1？`).set("ai", (c) => (get.attitude(player, trigger.player) > 0 ? 12 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(r && r.bool && r.cards && r.cards.length), cards: r?.cards || [] };
    },
    async content(event, trigger, player) {
      await lib.xymyXumou(player, event.cards);
      trigger.num = 1;
      const pEvt = trigger.getParent("useCard") || trigger.getParent();
      if (pEvt) pEvt._xymyPowangClamped = true;
    },
  },
  xymy_powang_hp_lose: {
    trigger: { global: "loseHpBefore" },
    filter(event, player) {
      return event.num > 1 && player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      const r = await player.chooseCard("h", `破惘长行：${get.translation(trigger.player)}将失去${trigger.num}点体力，是否蓄谋1张手牌令之变为1？`).set("ai", (c) => (get.attitude(player, trigger.player) > 0 ? 7 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(r && r.bool && r.cards && r.cards.length), cards: r?.cards || [] };
    },
    async content(event, trigger, player) {
      await lib.xymyXumou(player, event.cards);
      trigger.num = 1;
    },
  },
  xymy_powang_hp_rec: {
    trigger: { global: "recoverBefore" },
    filter(event, player) {
      return event.num > 1 && player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      const r = await player.chooseCard("h", `破惘长行：${get.translation(trigger.player)}将回复${trigger.num}点体力，是否蓄谋1张手牌令之变为1？`).set("ai", (c) => (get.attitude(player, trigger.player) < 0 ? 7 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(r && r.bool && r.cards && r.cards.length), cards: r?.cards || [] };
    },
    async content(event, trigger, player) {
      await lib.xymyXumou(player, event.cards);
      trigger.num = 1;
    },
  },
  xymy_powang_hp_chg: {
    trigger: { global: "changeHpBefore" },
    filter(event, player) {
      if (Math.abs(event.num) <= 1 || player.countCards("h") === 0) return false;
      const pn = event.getParent()?.name || "";
      if (pn === "damage" || pn === "loseHp" || pn === "recover") return false;
      return true;
    },
    async cost(event, trigger, player) {
      const r = await player.chooseCard("h", `破惘长行：${get.translation(trigger.player)}体力将变动${trigger.num}，是否蓄谋1张手牌令之变为${trigger.num > 0 ? "+1" : "-1"}？`).set("ai", () => 0).forResult();
      event.result = { bool: Boolean(r && r.bool && r.cards && r.cards.length), cards: r?.cards || [] };
    },
    async content(event, trigger, player) {
      await lib.xymyXumou(player, event.cards);
      trigger.num = trigger.num > 0 ? 1 : -1;
    },
  },
  xymy_powang_hand_draw: {
    trigger: { global: "drawBefore" },
    filter(event, player) {
      if (event.num <= 1) return false;
      return getUsableXumouCards(player).length > 0;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`破惘长行：${get.translation(trigger.player)}将摸${trigger.num}张牌，是否使用1张蓄谋牌令其改为摸1张？`).set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const used = await useOneXumouCard(player);
      if (used) trigger.num = 1;
    },
  },
  xymy_powang_hand_disc: {
    trigger: { global: "discardBefore" },
    filter(event, player) {
      const hs = (event.cards || []).filter((c) => get.position(c) === "h");
      return hs.length > 1 && getUsableXumouCards(player).length > 0;
    },
    async cost(event, trigger, player) {
      const hs = (trigger.cards || []).filter((c) => get.position(c) === "h");
      const ok = await player.chooseBool(`破惘长行：${get.translation(trigger.player)}将弃置${hs.length}张手牌，是否使用1张蓄谋牌令其改为弃置1张手牌？`).set("ai", () => get.attitude(player, trigger.player) > 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const used = await useOneXumouCard(player);
      if (used && Array.isArray(trigger.cards)) {
        const hs = trigger.cards.filter((c) => get.position(c) === "h");
        const nonHs = trigger.cards.filter((c) => get.position(c) !== "h");
        if (hs.length > 1) {
          trigger.cards = [...nonHs, hs[0]];
        }
      }
    },
  },
  xymy_powang_hand_gain: {
    trigger: { global: "gainBefore" },
    filter(event, player) {
      if (!event.cards || event.cards.length <= 1) return false;
      if (event.getParent()?.name === "draw") return false;
      return getUsableXumouCards(player).length > 0;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`破惘长行：${get.translation(trigger.player)}将获得${trigger.cards.length}张牌，是否使用1张蓄谋牌令其改为获得1张？`).set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const used = await useOneXumouCard(player);
      if (used && Array.isArray(trigger.cards) && trigger.cards.length > 1) {
        trigger.cards = [trigger.cards[0]];
      }
    },
  },

  // 修己（回合技，Q15：参与者=仅原伤害来源+受伤者；阈值=来源3/受伤者1/自伤2；超阈值先4次判定，再补弃缺失花色，弃不了则退回且禁止超阈值；无失3血）
  xymy_xiuji: {
    usable: 1,
    trigger: { global: "damageBefore" },
    filter(event) {
      return Boolean(event.player && event.player.isIn() && !event._xymyFromXiuji);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`修己：是否取消此次伤害，改为对参与者发动『业炎』？`).set("ai", () => get.damageEffect(trigger.player, trigger.source, player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      trigger.cancel();
      const participants = [];
      if (trigger.source && trigger.source.isIn()) participants.add(trigger.source);
      if (trigger.player && trigger.player.isIn()) participants.add(trigger.player);
      if (!participants.length) return;

      const threshold = new Map();
      for (const p of participants) {
        let th = 2;
        if (p === trigger.source) th += 1;
        if (p === trigger.player) th -= 1;
        threshold.set(p, th);
      }

      let judgedOnce = false;
      let allowPenalty = true;
      let finalAlloc = null;
      let guard = 0;

      while (guard < 8) {
        guard++;
        // 分配至多3点火焰伤害
        const alloc = new Map(participants.map((p) => [p, 0]));
        let budget = 3;
        for (const p of participants) {
          const th = threshold.get(p);
          const maxForP = allowPenalty ? budget : Math.min(budget, Math.max(0, th - 1));
          if (maxForP <= 0) continue;
          const choices = [];
          for (let v = 0; v <= maxForP; v++) {
            choices.push(`${v}点`);
          }
          const note = allowPenalty ? `（惩罚阈值 ${th}）` : `（已判定未满足，最高 ${maxForP} 点）`;
          const res = await player.chooseControl(choices).set(
            "prompt",
            `修己 · 业炎：为${get.translation(p)}分配火焰伤害${note}（剩余额度 ${budget}）`
          ).set("ai", () => {
            if (get.attitude(player, p) < 0) {
              const safe = Math.min(maxForP, Math.max(0, th - 1));
              return `${safe > 0 ? safe : maxForP}点`;
            }
            return "0点";
          }).forResult();
          const val = parseInt(res?.control || "0", 10) || 0;
          alloc.set(p, val);
          budget -= val;
        }

        const hitPenalty = participants.some((p) => (alloc.get(p) || 0) >= threshold.get(p));
        if (!hitPenalty) {
          finalAlloc = alloc;
          break;
        }
        if (judgedOnce) {
          // 已经判定过但仍超阈值，不允许
          allowPenalty = false;
          continue;
        }

        // 首次触发惩罚阈值：4次判定代替弃牌
        judgedOnce = true;
        const judgeSuits = new Set();
        for (let i = 0; i < 4; i++) {
          if (!player.isIn()) break;
          const j = await player.judge().forResult();
          if (j && j.suit) judgeSuits.add(j.suit);
        }
        if (!player.isIn()) return;
        const allSuits = ["spade", "heart", "club", "diamond"];
        const missing = allSuits.filter((s) => !judgeSuits.has(s));
        if (!missing.length) {
          finalAlloc = alloc;
          break;
        }
        const canCoverAll = missing.every((s) => player.countCards("h", { suit: s }) > 0);
        let paid = false;
        if (canCoverAll) {
          const suitLabel = missing.map((s) => get.translation(s)).join("、");
          const ask = await player.chooseBool(`修己 · 业炎：4次判定缺少花色【${suitLabel}】，是否各弃置1张缺失花色手牌以完成分配？`).set("ai", () => true).forResult();
          if (ask && ask.bool) {
            const toDisc = [];
            let okAll = true;
            for (const s of missing) {
              const dr = await player.chooseCard("h", true, { suit: s }, `修己：选择一张${get.translation(s)}手牌弃置`).set("ai", (c) => 7 - get.value(c, player)).forResult();
              if (dr && dr.bool && dr.cards && dr.cards.length) {
                toDisc.push(dr.cards[0]);
              } else {
                okAll = false;
                break;
              }
            }
            if (okAll && toDisc.length === missing.length) {
              await player.discard(toDisc);
              paid = true;
            }
          }
        }
        if (paid) {
          finalAlloc = alloc;
          break;
        }
        // 弃置不了或放弃：退回重新分配，且不再允许达到惩罚阈值
        allowPenalty = false;
      }

      if (finalAlloc && player.isIn()) {
        for (const [p, dmg] of finalAlloc.entries()) {
          if (dmg > 0 && p.isIn()) {
            const next = p.damage(dmg, "fire", player);
            next._xymyFromXiuji = true;
            await next;
          }
        }
      }
    },
  },
};

async function resolveDongxueComparison(player, trigger, card) {
  const col = getRawCardColor(card);
  if (col === "red") {
    trigger.num++;
  } else if (col === "black") {
    trigger.num--;
    if (trigger.num <= 0) trigger.cancel();
  }
  const rawType = lib.xymyGetRawPrimaryType(card);
  const dmgType = lib.xymyGetPrimaryType(trigger.card);
  if (rawType && dmgType && rawType === dmgType && player.isIn()) {
    await player.draw(1);
  }
  const rawCat = lib.xymyGetTargetCategory(card, true);
  const dmgCat = lib.xymyGetTargetCategory(trigger.card, false);
  if (rawCat && dmgCat && rawCat === dmgCat) {
    const useEvt = trigger.getParent("useCard");
    if (useEvt) {
      useEvt._xymyDongxueGain = useEvt._xymyDongxueGain || [];
      useEvt._xymyDongxueGain.add(player);
    }
  }
}

function getUsableXumouCards(player) {
  const stack = player?.storage?.xymy_xumou || [];
  return stack.filter((c) => c && (lib.card[c.name]?.type === "equip" || player.hasUseTarget(c, false)));
}

async function useOneXumouCard(player) {
  const usable = getUsableXumouCards(player);
  if (!usable.length) return false;
  const pick = await player.chooseCardButton(usable, 1, true, "破惘长行：查看蓄谋牌并选择1张可用的牌使用").set("ai", (b) => get.value(b.link, player)).forResult();
  const chosen = pick?.links?.[0];
  if (!chosen) return false;
  player.storage.xymy_xumou.remove(chosen);
  if (!player.storage.xymy_xumou.length) player.unmarkSkill("xymy_xumou_zone");
  else player.markSkill("xymy_xumou_zone");
  if (lib.card[chosen.name]?.type === "equip") {
    await player.useCard(chosen, player, false);
    return true;
  }
  const res = await player.chooseUseTarget(chosen, true, false).forResult();
  if (res && res.bool) return true;
  // 若未能使用则弃置该牌
  await game.cardsDiscard([chosen]);
  return false;
}

export const terraYanTranslate = {
  xymy_xingxian: "行险",
  xymy_xingxian_info: "转换技，每回合开始时，你可以将1点体力与护甲相互转化，然后你可以：阳，摸已损体力值张牌并使用之中任意张；阴，摸当前体力值张牌并明置之中任意张。",
  xymy_ziming: "自明",
  xymy_ziming_nodraw: "自明",
  xymy_ziming_open_resp: "自明",
  xymy_ziming_open_dmg: "自明",
  xymy_ziming_info: "锁定技，你没有摸牌阶段；体力值不小于护甲值时，使用牌无视距离限制，明置牌所需响应牌数+1；护甲值不小于体力值时，使用牌无视次数限制，明置牌的伤害+1。",

  xymy_shijing: "市井之道",
  xymy_shijing_resp: "市井之道",
  xymy_shijing_resp_backup: "市井之道",
  xymy_shijing_reset: "市井之道",
  xymy_shijing_unborrow: "市井之道",
  xymy_shijing_disabled: "市井之道失效",
  xymy_shijing_disabled_info: "摊贩经济：『市井之道』本回合内失效。",
  xymy_shijing_info: "每回合限两次，你可将弃置任意张牌并按点数和以使用/打出牌、执行效果：①杀，闪（8）；②桃，酒（11）；③决斗，过河拆桥，顺手牵羊（15）；④无懈可击，无中生有（20）；⑤对两名角色各造成一点伤害（28）；⑥于下回合开始前视为拥有场上的一个技能（34）；⑦未标明的普通锦囊牌（24）。",
  xymy_tanfan: "摊贩经济",
  xymy_tanfan_src: "摊贩经济",
  xymy_tanfan_self: "摊贩经济",
  xymy_tanfan_info: "锁定技，你造成或受到伤害后，与其各摸一张牌，『市井之道』本回合内失效。",

  xymy_shane: "善恶难断",
  xymy_shane_switch_after: "善恶难断",
  xymy_shane_reset: "善恶难断",
  xymy_shane_info: "转换技，你或其他角色使用：阳，黑色牌时，你可重铸一张手牌并令之结算次数+1；阴，红色牌时，该牌目标可摸一张牌令之结算次数+1。",
  xymy_luoying: "落英入隙",
  xymy_luoying_info: "觉醒技，你进入濒死状态时，增加一点体力上限并恢复所有体力，然后你将『善恶难断』：阳，改为每回合限三次的通常技；阴，“+1”改为“增减1”，两项内触发角色改为“你或目标”。",

  xymy_zhicha: "至察",
  xymy_zhicha_info: "有角色受到伤害后，你可明置一张手牌，令伤害来源选择获得一枚“疑雷”，或者令你观看其手牌，若其中有【杀】或与造成伤害牌同色牌，其受到一点无来源伤害并移去一枚“疑雷”。",
  xymy_yilei: "疑雷",
  xymy_yilei_info: "惊蛰的“疑雷”标记：惊蛰对你用牌无视距离，且对你用明置牌或造成伤害时可令你明置手牌并移去1枚，每少明置1张则结算次数/伤害+1。",
  xymy_yanlv: "炎律",
  xymy_yanlv_use: "炎律",
  xymy_yanlv_dmg: "炎律",
  xymy_yanlv_info: "你对有“疑雷”的角色使用牌无视距离限制；对这些角色使用明置牌时/造成伤害时，可令其明置X张与你明置牌花色均不同的牌并移去一枚“疑雷”，每少明置一张则该牌对其结算次数+1/伤害+1。（X为其“疑雷”数）",

  xymy_baofaji: "爆发剂·γ型",
  xymy_baofaji_cap: "爆发剂·γ型（减伤保护）",
  xymy_baofaji_cap_info: "爆发剂·γ型结算中最多受到 X-2 点伤害。",
  xymy_baofaji_heal: "爆发剂·γ型（回复）",
  xymy_baofaji_heal_info: "本回合结束时回复所有体力。",
  xymy_baofaji_info: "转换技，出牌阶段限一次，你可令一名角色：①成为X次无来源【杀】的目标，且结算中其仅最多受到X-2点伤害，回合结束时其回复所有体力；②摸X张牌并展示，然后成为其中红色牌数次无来源【杀】的目标。（X为你已损体力值）",
  xymy_jingzhun: "精准手术",
  xymy_jingzhun_start: "精准手术",
  xymy_jingzhun_target: "精准手术",
  xymy_jingzhun_info: "一名角色的回合开始时，你可以流失1点体力并摸一张牌后，转换一次『爆发剂·γ型』；你每回合首次成为即时牌的目标时，可将手牌数调整至2X并转换一次『爆发剂·γ型』。",

  xymy_dongxue: "东学西问",
  xymy_dongxue_other: "东学西问",
  xymy_dongxue_self: "东学西问",
  xymy_dongxue_gain_after: "东学西问",
  xymy_dongxue_info: "其他角色/你使用牌造成伤害时，你可明置/暗置一张红色牌令之伤害+1，黑色牌令之伤害-1。若两牌类型相同，你可摸一张牌；可指定目标数相同，你可于结算后获得之。",
  xymy_chulei: "触类旁通",
  xymy_chulei_before: "触类旁通",
  xymy_chulei_use: "触类旁通",
  xymy_chulei_dmg: "触类旁通",
  xymy_chulei_info: "锁定技，你的明置牌始终视为上一张被使用的伤害类牌，且两牌类型相同时，不计入次数限制；颜色相同时，无视距离限制；点数存在倍数关系时，伤害+1且不可响应。",

  xymy_hedai: "和待四方",
  xymy_hedai_reduce: "和待四方",
  xymy_hedai_reduce_info: "下次受到的伤害-1（可叠加）。",
  xymy_hedai_info: "回合技，有角色受到伤害后，你可令其将手牌数调整与伤害来源相同，若其未摸牌，其下次受到的伤害-1；若其弃置牌，伤害来源翻面。",
  xymy_shangtong: "商通八面",
  xymy_shangtong_redplus: "商通八面（红牌+1）",
  xymy_shangtong_redplus_info: "本回合你使用的红色牌牌面数值+1。",
  xymy_st_rp_use: "商通八面",
  xymy_st_rp_dmg: "商通八面",
  xymy_st_rp_rec: "商通八面",
  xymy_st_rp_draw: "商通八面",
  xymy_st_rp_jiu: "商通八面",
  xymy_shangtong_info: "有角色不因此技能获得牌时，其可将之中任意张交给你，若你手牌数为全场唯一最大，其本回合使用的红色牌牌面数值+1；若其交出超过一半的牌，其恢复一点体力并摸两张牌。",

  xymy_yinbi: "荫庇",
  xymy_yinbi_clear: "荫庇",
  xymy_yinbi_prot: "荫庇",
  xymy_yinbi_prot_info: "前X次成为【杀】目标时可转移给林。",
  xymy_yinbi_noresp: "荫庇（不可响应）",
  xymy_yinbi_noresp_info: "不可响应林每回合使用的首张牌。",
  xymy_yinbi_noresp_hit: "荫庇",
  xymy_yinbi_info: "你的出牌阶段开始时，其他角色可依次令你摸至多三张牌，然后令你摸牌的角色直到你下个回合开始前，前X次成为【杀】的目标时可转移给你；未令你摸牌的角色不可响应你每回合使用的首张牌。（X为其令你摸牌数）",
  xymy_qingyuyi: "“情与义”",
  xymy_qyy_count: "“情与义”",
  xymy_qyy_target: "“情与义”",
  xymy_qyy_dmg: "“情与义”",
  xymy_qyy_reset: "“情与义”",
  xymy_qingyuyi_info: "出牌阶段，你可将Y张手牌视为一张不可转移目标且不受次数限制的雷【杀】使用；若其为『荫庇』角色，则可令该牌伤害：①-1且其摸两张牌；②+1并不可响应，其下次响应『荫庇』时可改为与你一起摸牌。（Y为你本回合发动此技能次数，至少为2）",

  xymy_powang: "破惘长行",
  xymy_powang_hp_dmg: "破惘长行",
  xymy_powang_hp_lose: "破惘长行",
  xymy_powang_hp_rec: "破惘长行",
  xymy_powang_hp_chg: "破惘长行",
  xymy_powang_hand_draw: "破惘长行",
  xymy_powang_hand_disc: "破惘长行",
  xymy_powang_hand_gain: "破惘长行",
  xymy_powang_info: "有角色的体力/手牌要一次性变动大于1时，你可以蓄谋1张手牌/使用1张蓄谋牌，令那个结算中大于1的每个变动分别变为±1。",
  xymy_xiuji: "修己",
  xymy_xiuji_info: "回合技，有伤害造成的结算中，你可将伤害结算改为对结算中所有参与者发动一次以4次判定部分代替弃牌的『业炎』。选择原伤害造成/受到者为目标则惩罚阈值+1/-1。",
};

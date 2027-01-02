import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 梦想协奏 · Roselia（5人）+ MyGo!!!!!（1人）
 *  - xymy_c095 今井莉莎：细致入微的友伴 + 焰红的玫瑰
 *  - xymy_c096 白金磷子：怯懦的琴键 + 前行的决心
 *  - xymy_c097 凑友希那：此即为歌 + 新·启点
 *  - xymy_c098 冰川纱夜：咫尺的天才 + 磨练的顶峰
 *  - xymy_c099 宇川田亚子：来自！魔王的注视！ + 所求自我的「帅气」
 *  - xymy_c100 高松灯：抵新星，望旧月 + 残痕诗，难诉言
 */

// ---------------- 公共工具 ----------------
function isSkillCausedEvent(event) {
  if (!event) return false;
  if (event.skill) return true;
  let cur = typeof event.getParent === "function" ? event.getParent() : event.parent;
  let guard = 0;
  while (cur && guard < 8) {
    if (cur.name === "useSkill" || (cur.skill && !cur.card)) return true;
    if (cur.name === "useCard" || cur.name === "phaseDraw" || cur.name === "phaseDiscard") return false;
    cur = typeof cur.getParent === "function" ? cur.getParent() : cur.parent;
    guard++;
  }
  return false;
}

// ---------------- 白金磷子：周始与激昂 ----------------
async function recordRinkoZhoushi(player, kind) {
  if (!player || !player.isIn() || !player.hasSkill("xymy_qienuoqinjian", null, true, false)) return;
  player.storage.xymy_rinko_zhoushi_count = (player.storage.xymy_rinko_zhoushi_count || 0) + 1;
  const cnt = player.storage.xymy_rinko_zhoushi_count;
  game.log(player, `达成【怯懦的琴键】${kind === "rhythm" ? "韵律" : "转换"}周始（激昂进度：${cnt}/2）`);
  if (cnt >= 2) {
    player.storage.xymy_rinko_zhoushi_count = 0;
    if (player.storage.xymy_qianxing_used) {
      player.storage.xymy_qianxing_used = false;
      player.markSkill("xymy_qianxingjuexin");
      game.log(player, "达成【怯懦的琴键】激昂连招（周始+周始），重置了【前行的决心】！");
      if (typeof lib.xymyEmitStateChange === "function") {
        await lib.xymyEmitStateChange({
          type: "angyang",
          player,
          skill: "xymy_qianxingjuexin",
          label: "【前行的决心】激昂重置",
          revert: async () => {
            player.storage.xymy_qianxing_used = true;
            player.markSkill("xymy_qianxingjuexin");
          },
        });
      }
    } else {
      game.log(player, "达成【怯懦的琴键】激昂连招（周始+周始）！");
    }
  }
  player.markSkill("xymy_qienuoqinjian");
}

// ---------------- 冰川纱夜：使命结算 ----------------
async function checkSayoMission(player) {
  if (!player || !player.isIn()) return;
  if (!player.hasSkill("xymy_moliandingfeng", null, true, false)) return;
  if (player.storage.xymy_sayo_mission_ok || player.storage.xymy_sayo_mission_fail) return;
  const cnt = player.countMark("xymy_san");
  if (cnt > 3) {
    player.storage.xymy_sayo_mission_ok = true;
    player.markSkill("xymy_moliandingfeng");
    player.markSkill("xymy_zhichitiancai");
    game.log(player, `【磨练的顶峰】使命成功（当前“伞”：${cnt}枚）！『咫尺的天才』删去手牌数限制并保留首句！`);
    if (typeof lib.xymyEmitStateChange === "function") {
      await lib.xymyEmitStateChange({
        type: "mission",
        player,
        skill: "xymy_moliandingfeng",
        label: "【磨练的顶峰】使命成功",
        revert: async () => {
          player.storage.xymy_sayo_mission_ok = false;
          player.markSkill("xymy_moliandingfeng");
          player.markSkill("xymy_zhichitiancai");
        },
      });
    }
  } else if (cnt < 2) {
    player.storage.xymy_sayo_mission_fail = true;
    player.markSkill("xymy_zhichitiancai");
    game.log(player, `【磨练的顶峰】使命失败（当前“伞”：${cnt}枚）：体力上限-2，额定出【杀】次数+1，『咫尺的天才』变为锁定技！`);
    await player.loseMaxHp(2);
    if (player.isIn()) {
      player.addSkill("xymy_sayo_fail_buff");
      await player.changeSkills([], ["xymy_moliandingfeng"]);
    }
    if (typeof lib.xymyEmitStateChange === "function") {
      await lib.xymyEmitStateChange({
        type: "mission",
        player,
        skill: "xymy_moliandingfeng",
        label: "【磨练的顶峰】使命失败",
        revert: async () => {
          player.storage.xymy_sayo_mission_fail = false;
          player.removeSkill("xymy_sayo_fail_buff");
          if (player.isIn() && !player.hasSkill("xymy_moliandingfeng", null, true, false)) {
            await player.changeSkills(["xymy_moliandingfeng"], []);
          }
          player.markSkill("xymy_zhichitiancai");
        },
      });
    }
  }
}

async function runSayoAdjust(player, actor) {
  if (!player || !player.isIn() || !actor || !actor.isIn()) return;
  const targetH = actor.countCards("h");
  const targetHp = Math.min(player.maxHp, actor.hp);
  const optH = `将手牌数调整至 ${targetH}（当前 ${player.countCards("h")}）`;
  const optHp = `将体力值调整至 ${targetHp}（当前 ${player.hp}）`;
  const pick = await player.chooseControl(optH, optHp)
    .set("prompt", `咫尺的天才：选择一项向${get.translation(actor)}调整`)
    .set("ai", () => {
      const dh = targetH - player.countCards("h");
      const dhp = targetHp - player.hp;
      if (dhp > 0) return optHp;
      if (dh > 0) return optH;
      if (dhp === 0 && player.countMark("xymy_san") > 3 && !player.storage.xymy_sayo_mission_ok) return optHp;
      if (dh === 0 && player.countMark("xymy_san") > 3 && !player.storage.xymy_sayo_mission_ok) return optH;
      return dhp >= dh ? optHp : optH;
    }).forResult();

  let changed = false;
  if (pick && pick.control === optH) {
    const res = await lib.xymyAdjustHand(player, targetH);
    changed = res.after !== res.before;
  } else {
    const res = await lib.xymyAdjustHp(player, actor.hp);
    changed = res.after !== res.before;
  }
  if (!changed && player.isIn()) {
    await checkSayoMission(player);
  }
}

// ---------------- 凑友希那：手牌与上限关系快照 ----------------
function getYukinaHandRel(player) {
  return Math.sign(player.countCards("h") - player.getHandcardLimit());
}

// ---------------- 注册本包所有韵律技（无依赖模块加载顺序） ----------------
if (typeof lib !== "undefined") {
  lib.xymyYunlvRegistry = lib.xymyYunlvRegistry || {};
  lib.xymyYunlvRegistry.xymy_xizhiruwei = {
    label: "细致入微的友伴",
    getState(p) { return p.storage.xymy_xizhiruwei_state ? 1 : 0; },
    async toggle(p) {
      p.storage.xymy_xizhiruwei_state = p.storage.xymy_xizhiruwei_state ? 0 : 1;
      p.markSkill("xymy_xizhiruwei");
      game.log(p, "【细致入微的友伴】转韵至", p.storage.xymy_xizhiruwei_state ? "②（弃牌+令其对你用远交/杀）" : "①（摸牌+对其用知己知彼）");
    },
  };
  lib.xymyYunlvRegistry.xymy_qienuoqinjian = {
    label: "怯懦的琴键",
    getState(p) { return p.storage.xymy_rinko_rhythm ? 1 : 0; },
    async toggle(p, opts = {}) {
      const prev = p.storage.xymy_rinko_rhythm ? 1 : 0;
      const next = prev === 0 ? 1 : 0;
      p.storage.xymy_rinko_rhythm = next;
      if (next === 0) {
        p.storage.xymy_rinko_rhythm_visited0 = true;
        p.storage.xymy_rinko_rhythm_zhoushi_done = false;
      } else if (!opts.isRevert && p.storage.xymy_rinko_rhythm_visited0 !== false && !p.storage.xymy_rinko_rhythm_zhoushi_done) {
        p.storage.xymy_rinko_rhythm_zhoushi_done = true;
        await recordRinkoZhoushi(p, "rhythm");
      }
      p.markSkill("xymy_qienuoqinjian");
      game.log(p, "【怯懦的琴键】转韵至", next ? "仄（其他角色花色受限）" : "平（自身体力未满花色受限）");
    },
  };
  lib.xymyYunlvRegistry.xymy_cijiweige = {
    label: "此即为歌",
    getState(p) { return p.storage.xymy_cijiweige_state ? 1 : 0; },
    async toggle(p) {
      p.storage.xymy_cijiweige_state = p.storage.xymy_cijiweige_state ? 0 : 1;
      p.markSkill("xymy_cijiweige");
      game.log(p, "【此即为歌】转韵至", p.storage.xymy_cijiweige_state ? "②（造成伤害后摸2+同花色不可响应）" : "①（受到伤害后明置1摸1）");
    },
  };
}

// ---------------- 宇川田亚子：全场最大判定 ----------------
function isAkoMaxTarget(player, other) {
  if (!other || other === player || !other.isIn()) return false;
  if (other.countCards("h") <= 0) return false;
  const alive = game.filterPlayer((p) => p.isIn());
  if (!alive.length) return false;
  const maxHp = Math.max(...alive.map((p) => p.hp));
  const maxH = Math.max(...alive.map((p) => p.countCards("h")));
  return other.hp >= maxHp || other.countCards("h") >= maxH;
}

// ---------------- 高松灯：判定来源归属 ----------------
function findTomoriOriginPlayer(event) {
  let cur = event;
  let guard = 0;
  while (cur && guard < 10) {
    if (cur.name === "useCard" || cur.name === "useSkill" || cur.name === "gainPlayerCard") {
      return cur.player || null;
    }
    if (cur.skill && cur.player && cur.name !== "gain" && cur.name !== "draw" && cur.name !== "loseAsync") {
      return cur.player;
    }
    cur = typeof cur.getParent === "function" ? cur.getParent() : cur.parent;
    guard++;
  }
  return null;
}

export const dreamRoseliaMygoSkills = {
  /* ========================================================================
   * 1. 今井莉莎（xymy_c095）：细致入微的友伴 + 焰红的玫瑰
   * ======================================================================== */
  xymy_xizhiruwei: {
    enable: "phaseUse",
    mark: true,
    marktext: "伴",
    intro: {
      content(st, p) {
        return p.storage.xymy_xizhiruwei_state
          ? "当前韵律：②（弃置1牌，可令其对你使用【远交近攻】或【杀】）"
          : "当前韵律：①（摸1牌，可对其使用【知己知彼】）";
      },
    },
    init(player) {
      if (player.storage.xymy_xizhiruwei_state === undefined) player.storage.xymy_xizhiruwei_state = 0;
      player.markSkill("xymy_xizhiruwei");
    },
    filter(event, player) {
      const used = player.storage._xymyLisaUsed || [];
      const state = player.storage.xymy_xizhiruwei_state ? 1 : 0;
      return game.hasPlayer((t) => {
        if (!t.isIn() || used.includes(t)) return false;
        if (state === 1 && t.countCards("he") <= 0) return false;
        return true;
      });
    },
    filterTarget(card, player, target) {
      const used = player.storage._xymyLisaUsed || [];
      if (used.includes(target)) return false;
      const state = player.storage.xymy_xizhiruwei_state ? 1 : 0;
      if (state === 1 && target.countCards("he") <= 0) return false;
      return true;
    },
    selectTarget: 1,
    async content(event, trigger, player) {
      const target = event.targets[0];
      player.storage._xymyLisaUsed = player.storage._xymyLisaUsed || [];
      player.storage._xymyLisaUsed.add(target);
      const state = player.storage.xymy_xizhiruwei_state ? 1 : 0;
      if (state === 0) {
        await target.draw(1);
        if (target !== player && target.isIn() && player.isIn()) {
          const ok = await player.chooseBool(`细致入微的友伴：是否对${get.translation(target)}视为使用一张【知己知彼】？`)
            .set("ai", () => true).forResult();
          if (ok && ok.bool && target.isIn() && player.isIn()) {
            await player.useCard({ name: "xymy_zhijizhibi", isCard: true }, target, false);
          }
        }
      } else {
        if (target.countCards("he") > 0) {
          await target.chooseToDiscard("he", true);
        }
        if (target !== player && target.isIn() && player.isIn()) {
          const pick = await player.chooseControl("令其对你使用【远交近攻】", "令其对你使用【杀】", "cancel2")
            .set("prompt", `细致入微的友伴：选择一项令${get.translation(target)}对你虚拟使用`)
            .set("ai", () => {
              if (get.attitude(player, target) > 0) return "令其对你使用【远交近攻】";
              return player.countCards("h", { name: "shan" }) > 0 ? "令其对你使用【杀】" : "cancel2";
            }).forResult();
          if (pick && pick.control === "令其对你使用【远交近攻】" && target.isIn() && player.isIn()) {
            await target.useCard({ name: "xymy_yuanjiao", isCard: true }, player, false);
          } else if (pick && pick.control === "令其对你使用【杀】" && target.isIn() && player.isIn()) {
            await target.useCard({ name: "sha", isCard: true }, player, false);
          }
        }
      }
    },
    ai: {
      order: 8.5,
      result: {
        target(player, target) {
          const state = player.storage.xymy_xizhiruwei_state ? 1 : 0;
          return state === 0 ? 1.5 : -1.2;
        },
      },
    },
    group: ["xymy_xizhiruwei_reset", "xymy_xizhiruwei_turn_dmg", "xymy_xizhiruwei_turn_round"],
  },
  xymy_xizhiruwei_reset: {
    trigger: { player: ["phaseUseBegin", "phaseUseAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyLisaUsed = [];
    },
  },
  xymy_xizhiruwei_turn_dmg: {
    trigger: { player: "damageEnd" },
    forced: true,
    async content(event, trigger, player) {
      await lib.xymyTurnYunlv(player, "xymy_xizhiruwei");
    },
  },
  xymy_xizhiruwei_turn_round: {
    trigger: { global: "roundStart" },
    forced: true,
    filter() {
      return (game.roundNumber || 1) > 1;
    },
    async content(event, trigger, player) {
      await lib.xymyTurnYunlv(player, "xymy_xizhiruwei");
    },
  },

  xymy_yanhongmeigui: {
    trigger: { global: "useCardAfter" },
    filter(event, player) {
      const actor = event.player;
      if (!actor || actor === player || !actor.isIn()) return false;
      const seen = player.storage.xymy_lisa_seen || [];
      const hasVisibleNow = actor.getCards("h").some(
        (c) => (c.hasGaintag && c.hasGaintag("xymy_mingzhi")) || (typeof c.isKnownBy === "function" && c.isKnownBy(player))
      );
      if (!seen.includes(actor) && !hasVisibleNow) return false;
      const hist = actor.getHistory("useCard");
      return hist.length > 0 && hist[0] === event;
    },
    async cost(event, trigger, player) {
      const actor = trigger.player;
      const yunlvList = lib.xymyGetAllYunlvOnField();
      const opts = [];
      if (yunlvList.length > 0) opts.push("令场上一个韵律技转韵");
      opts.push(`令${get.translation(actor)}将手牌数调整至体力值或体力上限`);
      opts.push("你恢复1点溢出体力");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts)
        .set("prompt", `焰红的玫瑰：${get.translation(actor)}本回合首次使用牌结算后，选择一项`)
        .set("ai", () => {
          if (player.isDamaged() || player.hujia < 5) return "你恢复1点溢出体力";
          return opts[0];
        }).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      const choice = event.cost_data;
      const actor = trigger.player;
      if (choice === "令场上一个韵律技转韵") {
        const list = lib.xymyGetAllYunlvOnField();
        if (!list.length) return;
        let picked = list[0];
        if (list.length > 1) {
          const labels = list.map((it) => `${get.translation(it.owner)}·【${it.label}】(${it.state === 0 ? "①→②" : "②→①"})`);
          const res = await player.chooseControl(labels)
            .set("prompt", "焰红的玫瑰：选择一个韵律技令其转韵")
            .set("ai", () => labels[0]).forResult();
          const idx = labels.indexOf(res?.control);
          picked = list[idx >= 0 ? idx : 0];
        }
        await lib.xymyTurnYunlv(picked.owner, picked.skill);
      } else if (choice === "你恢复1点溢出体力") {
        await lib.xymyRecoverOverflow(player, 1);
      } else if (actor && actor.isIn()) {
        const opt1 = `调整至体力值(${actor.hp})`;
        const opt2 = `调整至体力上限(${actor.maxHp})`;
        const res = await player.chooseControl(opt1, opt2)
          .set("prompt", `焰红的玫瑰：选择令${get.translation(actor)}将手牌数调整至何值`)
          .set("ai", () => {
            const att = get.attitude(player, actor);
            if (att > 0) return actor.maxHp >= actor.hp ? opt2 : opt1;
            return actor.hp <= actor.maxHp ? opt1 : opt2;
          }).forResult();
        const targetCount = res && res.control === opt2 ? actor.maxHp : actor.hp;
        await lib.xymyAdjustHand(actor, targetCount);
      }
    },
    group: [
      "xymy_yanhongmeigui_clear",
      "xymy_yanhongmeigui_view",
      "xymy_yanhongmeigui_zhiji",
      "xymy_yanhongmeigui_show",
      "xymy_yanhongmeigui_pindian",
      "xymy_yanhongmeigui_preuse",
    ],
  },
  xymy_yanhongmeigui_clear: {
    trigger: { player: "phaseBeginStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_lisa_seen = [];
    },
  },
  xymy_yanhongmeigui_view: {
    trigger: { player: "viewCardsAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_lisa_seen = player.storage.xymy_lisa_seen || [];
      for (const c of trigger.cards || []) {
        const own = get.owner(c);
        if (own && own !== player && get.position(c) === "h") {
          player.storage.xymy_lisa_seen.add(own);
        }
      }
    },
  },
  xymy_yanhongmeigui_zhiji: {
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return event.card?.name === "xymy_zhijizhibi" && event.xymyViewedTargets && event.xymyViewedTargets.size > 0;
    },
    async content(event, trigger, player) {
      player.storage.xymy_lisa_seen = player.storage.xymy_lisa_seen || [];
      for (const t of trigger.xymyViewedTargets) {
        if (t && t !== player) player.storage.xymy_lisa_seen.add(t);
      }
    },
  },
  xymy_yanhongmeigui_show: {
    trigger: { global: "showCardsAfter" },
    forced: true,
    silent: true,
    filter(event, player) {
      return event.player && event.player !== player && Array.isArray(event.cards) &&
        event.cards.some((c) => get.owner(c) === event.player && get.position(c) === "h");
    },
    async content(event, trigger, player) {
      player.storage.xymy_lisa_seen = player.storage.xymy_lisa_seen || [];
      player.storage.xymy_lisa_seen.add(trigger.player);
    },
  },
  xymy_yanhongmeigui_pindian: {
    trigger: { global: "chooseToCompareAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_lisa_seen = player.storage.xymy_lisa_seen || [];
      if (trigger.player && trigger.player !== player) player.storage.xymy_lisa_seen.add(trigger.player);
      if (trigger.target && trigger.target !== player) player.storage.xymy_lisa_seen.add(trigger.target);
    },
  },
  xymy_yanhongmeigui_preuse: {
    trigger: { global: "useCardBefore" },
    priority: 150,
    forced: true,
    silent: true,
    filter(event, player) {
      const actor = event.player;
      if (!actor || actor === player) return false;
      const cards = [...actor.getCards("h"), ...(event.cards || [])];
      return cards.some(
        (c) => c && ((c.hasGaintag && c.hasGaintag("xymy_mingzhi")) || (typeof c.isKnownBy === "function" && c.isKnownBy(player)))
      );
    },
    async content(event, trigger, player) {
      player.storage.xymy_lisa_seen = player.storage.xymy_lisa_seen || [];
      player.storage.xymy_lisa_seen.add(trigger.player);
    },
  },

  /* ========================================================================
   * 2. 白金磷子（xymy_c096）：怯懦的琴键 + 前行的决心
   * ======================================================================== */
  xymy_qienuoqinjian: {
    locked: true,
    global: "xymy_qienuoqinjian_mod",
    mark: true,
    marktext: "键",
    intro: {
      content(st, p) {
        const r = p.storage.xymy_rinko_rhythm ? "仄（其他角色不可用/打结算中出现过的花色）" : "平（自身体力未满时不可用/打结算中出现过的花色）";
        const c = p.storage.xymy_rinko_conv ? "②（扣减体力后重新隐匿）" : "①（扣减体力后摸三张牌或翻面）";
        const z = p.storage.xymy_rinko_zhoushi_count || 0;
        const bs = p.storage.xymy_rinko_beishui || 0;
        return `韵律：${r}；转换：${c}；激昂周始进度：${z}/2${bs > 0 ? `；待背水次数：${bs}` : ""}`;
      },
    },
    init(player) {
      if (player.storage.xymy_rinko_rhythm === undefined) player.storage.xymy_rinko_rhythm = 0;
      if (player.storage.xymy_rinko_rhythm_visited0 === undefined) player.storage.xymy_rinko_rhythm_visited0 = true;
      if (player.storage.xymy_rinko_conv === undefined) player.storage.xymy_rinko_conv = 0;
      player.markSkill("xymy_qienuoqinjian");
    },
    trigger: { player: "changeHpAfter" },
    forced: true,
    filter(event, player) {
      return event.num < 0 && player.hp < event.originalHp;
    },
    async content(event, trigger, player) {
      let useBeishui = false;
      if ((player.storage.xymy_rinko_beishui || 0) > 0) {
        const bsRes = await player.chooseBool("怯懦的琴键：是否消耗背水效果，同时执行①（摸三张牌或翻面）和②（重新隐匿）？")
          .set("ai", () => true).forResult();
        if (bsRes && bsRes.bool) {
          player.storage.xymy_rinko_beishui -= 1;
          useBeishui = true;
        }
      }

      const prevConv = player.storage.xymy_rinko_conv ? 1 : 0;
      const doOpt1 = async () => {
        if (!player.isIn()) return;
        const pick = await player.chooseControl("摸三张牌", "翻面")
          .set("prompt", "怯懦的琴键①：选择一项")
          .set("ai", () => (player.isTurnedOver() ? "翻面" : "摸三张牌")).forResult();
        if (pick && pick.control === "翻面") {
          await player.turnOver();
        } else {
          await player.draw(3);
        }
      };
      const doOpt2 = async () => {
        if (!player.isIn()) return;
        player.addSkill("xymy_yinni_state");
        game.log(player, "发动【怯懦的琴键】②，重新进入隐匿状态！");
      };

      if (useBeishui) {
        await doOpt1();
        await doOpt2();
        if (prevConv === 0) {
          // ①→②→① 完成一次转换周始
          player.storage.xymy_rinko_conv = 0;
          player.storage.xymy_rinko_conv_visited0 = false;
          await recordRinkoZhoushi(player, "conv");
        } else {
          // ②→①→②
          const hadV0 = Boolean(player.storage.xymy_rinko_conv_visited0);
          player.storage.xymy_rinko_conv = 1;
          player.storage.xymy_rinko_conv_visited0 = true;
          if (hadV0) await recordRinkoZhoushi(player, "conv");
        }
      } else if (prevConv === 0) {
        player.storage.xymy_rinko_conv = 1;
        player.storage.xymy_rinko_conv_visited0 = true;
        player.markSkill("xymy_qienuoqinjian");
        if (typeof lib.xymyEmitStateChange === "function") {
          await lib.xymyEmitStateChange({
            type: "zhuanhuan",
            player,
            skill: "xymy_qienuoqinjian",
            label: "【怯懦的琴键】转换 ①→②",
            revert: async () => {
              player.storage.xymy_rinko_conv = 0;
              player.markSkill("xymy_qienuoqinjian");
            },
          });
        }
        await doOpt1();
      } else {
        const hadV0 = Boolean(player.storage.xymy_rinko_conv_visited0);
        player.storage.xymy_rinko_conv = 0;
        player.storage.xymy_rinko_conv_visited0 = false;
        player.markSkill("xymy_qienuoqinjian");
        if (typeof lib.xymyEmitStateChange === "function") {
          await lib.xymyEmitStateChange({
            type: "zhuanhuan",
            player,
            skill: "xymy_qienuoqinjian",
            label: "【怯懦的琴键】转换 ②→①",
            revert: async () => {
              player.storage.xymy_rinko_conv = 1;
              player.storage.xymy_rinko_conv_visited0 = hadV0;
              player.markSkill("xymy_qienuoqinjian");
            },
          });
        }
        await doOpt2();
        if (hadV0) await recordRinkoZhoushi(player, "conv");
      }
      player.markSkill("xymy_qienuoqinjian");
    },
  },
  xymy_qienuoqinjian_mod: {
    charlotte: true,
    superCharlotte: true,
    mod: {
      cardEnabled(card, player) {
        if (!card) return;
        const suits = typeof lib.xymyGetCurrentResSuits === "function" ? lib.xymyGetCurrentResSuits() : null;
        if (!suits || !suits.size) return;
        const csuit = get.suit(card, player);
        if (!csuit || csuit === "none" || !suits.has(csuit)) return;
        const blocked = game.hasPlayer((rinko) => {
          if (!rinko.isIn() || !rinko.hasSkill("xymy_qienuoqinjian")) return false;
          const isZe = Boolean(rinko.storage.xymy_rinko_rhythm);
          if (!isZe) return rinko === player && rinko.hp < rinko.maxHp;
          return rinko !== player;
        });
        if (blocked) return false;
      },
      cardRespondable(card, player) {
        if (!card) return;
        const suits = typeof lib.xymyGetCurrentResSuits === "function" ? lib.xymyGetCurrentResSuits() : null;
        if (!suits || !suits.size) return;
        const csuit = get.suit(card, player);
        if (!csuit || csuit === "none" || !suits.has(csuit)) return;
        const blocked = game.hasPlayer((rinko) => {
          if (!rinko.isIn() || !rinko.hasSkill("xymy_qienuoqinjian")) return false;
          const isZe = Boolean(rinko.storage.xymy_rinko_rhythm);
          if (!isZe) return rinko === player && rinko.hp < rinko.maxHp;
          return rinko !== player;
        });
        if (blocked) return false;
      },
    },
  },

  xymy_qianxingjuexin: {
    mark: true,
    marktext: "决",
    intro: {
      content(st, p) {
        return p.storage.xymy_qianxing_used
          ? "昂扬技已发动（需通过【怯懦的琴键】激昂重置）"
          : "昂扬技可用（登场时于同一结算内使用[0,手牌数]张牌堆顶牌）";
      },
    },
    trigger: { player: "xymyYinniAppear" },
    forced: true,
    filter(event, player) {
      return !player.storage.xymy_qianxing_used;
    },
    async content(event, trigger, player) {
      player.storage.xymy_qianxing_used = true;
      player.markSkill("xymy_qianxingjuexin");
      if (typeof lib.xymyEmitStateChange === "function") {
        await lib.xymyEmitStateChange({
          type: "angyang",
          player,
          skill: "xymy_qianxingjuexin",
          label: "【前行的决心】发动",
          revert: async () => {
            player.storage.xymy_qianxing_used = false;
            player.markSkill("xymy_qianxingjuexin");
          },
        });
      }

      const condTurnedOver = player.isTurnedOver();
      let condDamaged = player.isDamaged();
      if (condTurnedOver) {
        player.storage.xymy_rinko_beishui = (player.storage.xymy_rinko_beishui || 0) + 1;
        player.markSkill("xymy_qienuoqinjian");
        game.log(player, "处于反面向上，下次发动【怯懦的琴键】时可以背水！");
      }

      lib.xymyBeginSameResolution();
      const slots = [];
      const used = [];
      const drawnSuits = new Set();
      let guard = 0;
      try {
        while (player.isIn() && guard < 80) {
          guard++;
          const limit = player.countCards("h");
          if (used.length >= limit) break;
          while (slots.length < limit) {
            const topNode = ui.cardPile.firstChild;
            if (!topNode) {
              slots.push(null);
            } else {
              ui.special.appendChild(topNode);
              slots.push(topNode);
            }
          }
          const idx = slots.findIndex((c) => c !== null);
          if (idx < 0) break;
          const card = slots[idx];
          const canUseNow = lib.xymyCanUseForce(player, card, false);
          if (!canUseNow) break;
          const useRes = await player.chooseUseTarget({
            card,
            cards: [card],
            prompt: `前行的决心（已用 ${used.length}/${limit} 张）：是否使用牌堆顶的${get.translation(card)}？（取消则立即停止）`,
            forced: false,
            addCount: false,
          }).forResult();
          if (!useRes || !useRes.bool) break;
          slots[idx] = null;
          used.push(card);
          if (player.isDamaged()) condDamaged = true;
          const s = get.suit(card, player);
          if (s && s !== "none") {
            lib.xymyNoteResolutionSuits(card, player);
            if (player.isIn() && player.isDamaged() && !drawnSuits.has(s)) {
              drawnSuits.add(s);
              const bot = get.bottomCards(1);
              if (bot && bot.length) {
                await player.gain(bot, "draw");
                game.log(player, "因【前行的决心】首次使用", get.translation(s), "牌，从牌堆底摸了一张牌");
              }
            }
          }
        }
      } finally {
        const leftover = slots.filter((c) => c !== null && c.parentNode === ui.special);
        for (let i = leftover.length - 1; i >= 0; i--) {
          ui.cardPile.insertBefore(leftover[i], ui.cardPile.firstChild);
        }
        await lib.xymyEndSameResolution();
      }

      if (player.isIn() && condTurnedOver && (condDamaged || player.isDamaged())) {
        game.log(player, "达成【前行的决心】乘势条件（反面向上且已受伤），触发转韵！");
        await lib.xymyTurnYunlv(player, "xymy_qienuoqinjian");
      }
    },
    group: ["xymy_qianxingjuexin_start"],
  },
  xymy_qianxingjuexin_start: {
    trigger: { global: "gameStart" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.addSkill("xymy_yinni_state");
    },
  },

  /* ========================================================================
   * 3. 凑友希那（xymy_c097）：此即为歌 + 新·启点
   * ======================================================================== */
  xymy_cijiweige: {
    mark: true,
    marktext: "歌",
    intro: {
      content(st, p) {
        return p.storage.xymy_cijiweige_state
          ? "当前韵律：②（造成伤害后摸两张牌，本回合与你明置牌同花色的牌不可被响应）"
          : "当前韵律：①（受到伤害后明置一张手牌并摸一张牌）";
      },
    },
    init(player) {
      if (player.storage.xymy_cijiweige_state === undefined) player.storage.xymy_cijiweige_state = 0;
      player.storage._xymyYukinaRel = getYukinaHandRel(player);
      player.markSkill("xymy_cijiweige");
    },
    trigger: { player: "damageEnd" },
    filter(event, player) {
      if (player.storage.xymy_cijiweige_state) return false;
      return player.countCards("h", (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi"))) > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard(
        "h",
        1,
        (c) => !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")),
        "此即为歌①：是否明置一张手牌，然后摸一张牌？"
      ).set("ai", (c) => 7 - get.value(c, player)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      if (event.cards && event.cards.length) {
        lib.xymyRevealHand(player, event.cards);
        await player.showCards(event.cards, `${get.translation(player)} 明置了手牌（此即为歌）`);
      }
      await player.draw(1);
    },
    group: [
      "xymy_cijiweige_deal",
      "xymy_cijiweige_turn_dying",
      "xymy_cijiweige_rel_init",
      "xymy_cijiweige_turn_rel",
    ],
  },
  xymy_cijiweige_deal: {
    trigger: { source: "damageSource" },
    filter(event, player) {
      return Boolean(player.storage.xymy_cijiweige_state);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("此即为歌②：是否摸两张牌，且本回合与你明置牌同花色的牌不可被响应？")
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await player.draw(2);
      player.addTempSkill("xymy_cijiweige_unresp", { global: "phaseAfter" });
      game.log(player, "【此即为歌】②生效，本回合全场与其明置牌同花色的牌不可被响应！");
    },
  },
  xymy_cijiweige_unresp: {
    charlotte: true,
    mark: true,
    marktext: "响",
    intro: { content: "本回合全场与你明置牌同花色的牌不可被响应。" },
    trigger: { global: "useCard2" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (!event.card) return false;
      const openSuits = new Set(
        player.getCards("h")
          .filter((c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi"))
          .map((c) => get.suit(c, player))
          .filter((s) => s && s !== "none")
      );
      if (!openSuits.size) return false;
      const cs = get.suit(event.card, event.player);
      return Boolean(cs && openSuits.has(cs));
    },
    async content(event, trigger) {
      trigger.directHit.addArray(game.filterPlayer());
      trigger.nowuxie = true;
    },
  },
  xymy_cijiweige_turn_dying: {
    trigger: { global: "dying" },
    forced: true,
    filter(event, player) {
      if (!event.player || event.player === player) return false;
      const dmg = (event.reason && event.reason.name === "damage") ? event.reason : event.getParent("damage");
      const src = dmg?.source || event.reason?.player || event.getParent()?.player;
      return src === player;
    },
    async content(event, trigger, player) {
      await lib.xymyTurnYunlv(player, "xymy_cijiweige");
    },
  },
  xymy_cijiweige_rel_init: {
    trigger: { global: ["gameStart", "gameDrawAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage._xymyYukinaRel = getYukinaHandRel(player);
    },
  },
  xymy_cijiweige_turn_rel: {
    trigger: { player: ["gainAfter", "loseAfter", "changeHpAfter", "loseMaxHpAfter", "gainMaxHpAfter"] },
    forced: true,
    silent: true,
    filter(event, player) {
      if (event.getParent("gameDraw", true)) return false;
      const curRel = getYukinaHandRel(player);
      if (player.storage._xymyYukinaRel === undefined) return false;
      return curRel !== player.storage._xymyYukinaRel;
    },
    async content(event, trigger, player) {
      player.storage._xymyYukinaRel = getYukinaHandRel(player);
      await lib.xymyTurnYunlv(player, "xymy_cijiweige");
    },
  },

  xymy_xinqidian: {
    locked: true,
    marktext: "启",
    intro: {
      content(st, p) {
        return p.storage.xymy_xinqidian_aoe ? "下一张使用的伤害类牌目标变为全部其他角色" : "无待触发的全体伤害强化";
      },
    },
    trigger: { player: "useCardBefore" },
    priority: 120,
    forced: true,
    filter(event, player) {
      return player.countCards("h") > player.getHandcardLimit();
    },
    async content(event, trigger, player) {
      await lib.xymyRealGouyu(player, 1);
      if (!player.isIn()) return;
      if (player.countCards("h") > player.getHandcardLimit()) {
        player.storage.xymy_xinqidian_aoe = true;
        trigger._xymyXinqidianJustGranted = true;
        player.markSkill("xymy_xinqidian");
        game.log(player, "发动【新·启点】，手牌仍大于上限，下一张使用的伤害类牌目标将变为全部其他角色！");
      } else {
        if (player.countCards("he") > 0) {
          const d = await player.chooseToDiscard("he", true, "新·启点：弃置一张牌并回复1点体力").forResult();
          if (d && d.bool && player.isIn() && player.isDamaged()) {
            await player.recover(1);
          }
        }
      }
    },
    group: ["xymy_xinqidian_aoe_apply"],
  },
  xymy_xinqidian_aoe_apply: {
    trigger: { player: "useCard2" },
    priority: 120,
    forced: true,
    filter(event, player) {
      if (!player.storage.xymy_xinqidian_aoe) return false;
      if (event._xymyXinqidianJustGranted) return false;
      return Boolean(event.card && lib.xymyIsDamageClassCard(event.card));
    },
    async content(event, trigger, player) {
      player.storage.xymy_xinqidian_aoe = false;
      player.unmarkSkill("xymy_xinqidian");
      const others = game.filterPlayer((p) => p !== player && p.isIn()).sortBySeat(player);
      if (lib.xymyGetPrimaryType(trigger.card) === "equip") {
        // 伤害类装备牌（武器/-1马）：消耗效果且该装备无效果
        trigger.excluded.addArray(trigger.targets || []);
        game.log(player, "【新·启点】生效，装备牌", trigger.card, "目标变为全部其他角色而不产生装备效果");
        return;
      }
      if (!others.length) return;
      trigger.targets.length = 0;
      trigger.targets.addArray(others);
      if (trigger.card.name === "jiedao") {
        trigger.addedTargets = others.map((t) => game.findPlayer((p) => p !== t && t.inRange(p)) || player);
      }
      game.log(player, "【新·启点】生效，", trigger.card, "的目标变为全部其他角色：", others);
    },
  },

  /* ========================================================================
   * 4. 冰川纱夜（xymy_c098）：咫尺的天才 + 磨练的顶峰
   * ======================================================================== */
  xymy_zhichitiancai: {
    mark: true,
    marktext: "才",
    intro: {
      content(st, p) {
        if (p.storage.xymy_sayo_mission_fail) return "已变为锁定技（无次数限制且必须发动）";
        if (p.storage.xymy_sayo_mission_ok) return "已删去手牌数限制（仅限体力值不小于你的角色）";
        return "回合技：手牌数不大于你或体力值不小于你的角色造成伤害后/一次获至少2牌时发动";
      },
    },
    trigger: { global: "damageSource" },
    filter(event, player) {
      const actor = event.source;
      if (!actor || !actor.isIn()) return false;
      if (player.countCards("he") <= 0) return false;
      if (!player.storage.xymy_sayo_mission_fail && player.hasSkill("xymy_zhichitiancai_used", null, true, false)) return false;
      if (player.storage.xymy_sayo_mission_ok) return actor.hp >= player.hp;
      return actor.countCards("h") <= player.countCards("h") || actor.hp >= player.hp;
    },
    async cost(event, trigger, player) {
      const forced = Boolean(player.storage.xymy_sayo_mission_fail);
      const res = await player.chooseCard(
        "he",
        1,
        forced,
        `咫尺的天才：${forced ? "须" : "是否"}重铸一张牌，然后选择手牌数或体力值向${get.translation(trigger.source)}调整？`
      ).set("ai", (c) => 7 - get.value(c, player)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      if (!player.storage.xymy_sayo_mission_fail) {
        player.addTempSkill("xymy_zhichitiancai_used", { global: "phaseAfter" });
      }
      if (event.cards && event.cards.length) {
        await player.recast(event.cards);
      }
      await runSayoAdjust(player, trigger.source);
    },
    group: ["xymy_zhichitiancai_gain"],
  },
  xymy_zhichitiancai_used: {
    charlotte: true,
    superCharlotte: true,
  },
  xymy_zhichitiancai_gain: {
    trigger: { global: ["gainAfter", "loseAsyncAfter"] },
    filter(event, player) {
      if (event._xymySayoGainDone) return false;
      if (!player.storage.xymy_sayo_mission_fail && player.hasSkill("xymy_zhichitiancai_used", null, true, false)) return false;
      return game.hasPlayer((actor) => {
        if (!actor.isIn()) return false;
        const g = lib.xymyGetGainedCards(event, actor);
        if (g.length < 2) return false;
        if (player.storage.xymy_sayo_mission_ok) return actor.hp >= player.hp;
        return actor.countCards("h") <= player.countCards("h") || actor.hp >= player.hp;
      });
    },
    async cost(event, trigger, player) {
      const cands = game.filterPlayer((actor) => {
        if (!actor.isIn()) return false;
        const g = lib.xymyGetGainedCards(trigger, actor);
        if (g.length < 2) return false;
        if (player.storage.xymy_sayo_mission_ok) return actor.hp >= player.hp;
        return actor.countCards("h") <= player.countCards("h") || actor.hp >= player.hp;
      });
      if (!cands.length) {
        event.result = { bool: false };
        return;
      }
      const actor = cands[0];
      const forced = Boolean(player.storage.xymy_sayo_mission_fail);
      if (forced) {
        event.result = { bool: true, targets: [actor] };
        return;
      }
      const ok = await player.chooseBool(`咫尺的天才：${get.translation(actor)}一次获得了至少2张牌，是否失去1点体力并向其调整手牌数或体力值？`)
        .set("ai", () => player.hp > 2 && actor.countCards("h") > player.countCards("h") + 1).forResult();
      event.result = { bool: Boolean(ok && ok.bool), targets: [actor] };
    },
    async content(event, trigger, player) {
      trigger._xymySayoGainDone = true;
      if (!player.storage.xymy_sayo_mission_fail) {
        player.addTempSkill("xymy_zhichitiancai_used", { global: "phaseAfter" });
      }
      const actor = event.targets[0];
      await player.loseHp(1);
      if (player.isIn() && actor && actor.isIn()) {
        await runSayoAdjust(player, actor);
      }
    },
  },
  xymy_sayo_fail_buff: {
    charlotte: true,
    mod: {
      cardUsable(card, player, num) {
        if (card.name === "sha") return num + 1;
      },
    },
  },

  xymy_san: {
    xymyMarkCap: 5,
    marktext: "伞",
    intro: {
      name: "伞",
      content: "mark",
    },
  },
  xymy_moliandingfeng: {
    mark: true,
    marktext: "峰",
    intro: {
      content(st, p) {
        if (p.storage.xymy_sayo_mission_ok) return "使命已成功（保留首句：因技能变更手牌/体力获“伞”，可移3枚增减伤害1）";
        return `使命进行中（当前“伞”：${p.countMark("xymy_san")}/5；发动咫尺的天才未调整时>3成功，<2失败）`;
      },
    },
    group: ["xymy_moliandingfeng_gain", "xymy_moliandingfeng_lose", "xymy_moliandingfeng_hp", "xymy_moliandingfeng_dmg"],
  },
  xymy_moliandingfeng_gain: {
    trigger: { player: "gainAfter" },
    forced: true,
    filter(event, player) {
      return player.countMark("xymy_san") < 5 && Array.isArray(event.cards) && event.cards.length > 0 && isSkillCausedEvent(event);
    },
    async content(event, trigger, player) {
      player.addMark("xymy_san", 1);
    },
  },
  xymy_moliandingfeng_lose: {
    trigger: { player: "loseAfter" },
    forced: true,
    filter(event, player) {
      if (player.countMark("xymy_san") >= 5) return false;
      const evtl = event.getl ? event.getl(player) : null;
      const hs = evtl ? evtl.hs : [];
      return hs && hs.length > 0 && isSkillCausedEvent(event);
    },
    async content(event, trigger, player) {
      player.addMark("xymy_san", 1);
    },
  },
  xymy_moliandingfeng_hp: {
    trigger: { player: "changeHpAfter" },
    forced: true,
    filter(event, player) {
      return player.countMark("xymy_san") < 5 && event.num !== 0 && player.hp !== event.originalHp && isSkillCausedEvent(event);
    },
    async content(event, trigger, player) {
      player.addMark("xymy_san", 1);
    },
  },
  xymy_moliandingfeng_dmg: {
    trigger: { player: "damageBegin3", source: "damageBegin3" },
    filter(event, player) {
      return !event._xymySanDmgUsed && player.countMark("xymy_san") >= 3;
    },
    async cost(event, trigger, player) {
      const pick = await player.chooseControl("伤害+1", "伤害-1", "cancel2")
        .set("prompt", "磨练的顶峰：是否移去3枚“伞”，令此伤害+1或-1？")
        .set("ai", () => {
          if (trigger.player === player && get.damageEffect(player, trigger.source, player, trigger.nature) < 0) return "伤害-1";
          if (trigger.source === player && get.attitude(player, trigger.player) < 0) return "伤害+1";
          return "cancel2";
        }).forResult();
      event.result = { bool: Boolean(pick && pick.control && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      trigger._xymySanDmgUsed = true;
      player.removeMark("xymy_san", 3);
      if (event.cost_data === "伤害+1") {
        trigger.num += 1;
        game.log(player, "移去3枚“伞”，令此伤害+1");
      } else {
        trigger.num -= 1;
        game.log(player, "移去3枚“伞”，令此伤害-1");
        if (trigger.num <= 0) trigger.cancel();
      }
    },
  },

  /* ========================================================================
   * 5. 宇川田亚子（xymy_c099）：来自！魔王的注视！ + 所求自我的「帅气」
   * ======================================================================== */
  xymy_mowangzhushi: {
    trigger: { player: "phaseUseBegin" },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("来自！魔王的注视！：是否失去1点体力，令所有其他角色选择横置或本回合内翻面，且本回合用牌可额外指定状态相同的角色？")
        .set("ai", () => player.hp > 2).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await player.loseHp(1);
      if (!player.isIn()) return;
      const others = game.filterPlayer((p) => p !== player && p.isIn()).sortBySeat(player);
      const decisions = [];
      for (const t of others) {
        const opts = ["不变"];
        if (!t.isLinked()) opts.push("横置");
        opts.push("本回合内翻面");
        const pick = await t.chooseControl(opts)
          .set("prompt", `来自！魔王的注视！：${get.translation(player)}发动了技能，请选择本回合状态变化`)
          .set("ai", () => {
            if (get.attitude(t, player) > 0) return "不变";
            return opts.includes("横置") ? "横置" : "本回合内翻面";
          }).forResult();
        decisions.push({ target: t, choice: pick?.control || "不变" });
      }
      for (const { target: t, choice } of decisions) {
        if (!t.isIn()) continue;
        if (choice === "横置" && !t.isLinked()) {
          await t.link(true);
        } else if (choice === "本回合内翻面") {
          await t.turnOver();
          t.addSkill("xymy_mowang_turnback");
        }
      }
      player.addTempSkill("xymy_mowang_extra", { player: "phaseAfter" });
    },
  },
  xymy_mowang_turnback: {
    charlotte: true,
    mark: true,
    marktext: "魔",
    intro: { content: "因【来自！魔王的注视！】本回合内翻面，回合结束后自动翻回原面。" },
    trigger: { global: "phaseAfter" },
    forced: true,
    async content(event, trigger, player) {
      player.removeSkill("xymy_mowang_turnback");
      if (player.isIn()) {
        await player.turnOver();
      }
    },
  },
  xymy_mowang_extra: {
    charlotte: true,
    mark: true,
    marktext: "注",
    intro: { content: "本回合使用牌指定目标时，可令所有与目标武将牌状态相同的角色成为额外目标。" },
    trigger: { player: "useCard2" },
    filter(event, player) {
      if (!event.card || !event.targets || !event.targets.length) return false;
      const states = new Set(event.targets.map((t) => `${t.isTurnedOver() ? 1 : 0}_${t.isLinked() ? 1 : 0}`));
      return game.hasPlayer((cand) => {
        if (!cand.isIn() || event.targets.includes(cand)) return false;
        const st = `${cand.isTurnedOver() ? 1 : 0}_${cand.isLinked() ? 1 : 0}`;
        if (!states.has(st)) return false;
        return player.canUse(event.card, cand, false);
      });
    },
    async cost(event, trigger, player) {
      const states = new Set(trigger.targets.map((t) => `${t.isTurnedOver() ? 1 : 0}_${t.isLinked() ? 1 : 0}`));
      const cands = game.filterPlayer((cand) => {
        if (!cand.isIn() || trigger.targets.includes(cand)) return false;
        const st = `${cand.isTurnedOver() ? 1 : 0}_${cand.isLinked() ? 1 : 0}`;
        return states.has(st) && player.canUse(trigger.card, cand, false);
      });
      const ok = await player.chooseBool(`来自！魔王的注视！：是否令武将牌状态相同的 ${cands.map((p) => get.translation(p)).join("、")} 成为${get.translation(trigger.card)}的额外目标？`)
        .set("ai", () => {
          const sum = cands.reduce((acc, c) => acc + get.effect(c, trigger.card, player, player), 0);
          return sum > 0;
        }).forResult();
      event.result = { bool: Boolean(ok && ok.bool), targets: cands };
    },
    async content(event, trigger, player) {
      const cands = (event.targets || []).filter((c) => c.isIn() && !trigger.targets.includes(c));
      if (cands.length) {
        trigger.targets.addArray(cands);
        trigger.targets.sortBySeat(player);
        game.log(player, "发动【来自！魔王的注视！】，令", cands, "成为", trigger.card, "的额外目标！");
      }
    },
  },

  xymy_suoqiushuaiqi: {
    trigger: { player: "useCardToPlayered" },
    filter(event, player) {
      const other = event.target;
      if (!isAkoMaxTarget(player, other)) return false;
      const useEvt = event.getParent();
      if (useEvt._xymyAkoDone && useEvt._xymyAkoDone.has(other)) return false;
      return true;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`所求自我的「帅气」：是否摸一张牌并与${get.translation(trigger.target)}拼点？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const useEvt = trigger.getParent();
      useEvt._xymyAkoDone = useEvt._xymyAkoDone || new Set();
      useEvt._xymyAkoDone.add(trigger.target);
      await runAkoPindian(player, trigger.target, useEvt);
    },
    group: ["xymy_suoqiushuaiqi_targeted"],
  },
  xymy_suoqiushuaiqi_targeted: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      const other = event.player;
      if (!isAkoMaxTarget(player, other)) return false;
      const useEvt = event.getParent();
      if (useEvt._xymyAkoDone && useEvt._xymyAkoDone.has(other)) return false;
      return true;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`所求自我的「帅气」：是否摸一张牌并与${get.translation(trigger.player)}拼点？`)
        .set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const useEvt = trigger.getParent();
      useEvt._xymyAkoDone = useEvt._xymyAkoDone || new Set();
      useEvt._xymyAkoDone.add(trigger.player);
      await runAkoPindian(player, trigger.player, useEvt);
    },
  },
  _xymy_ako_recast_respond: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: ["chooseToRespondBegin", "chooseToUseBegin"] },
    priority: 120,
    filter(event, player) {
      if (event.responded || event._xymyAkoAsked) return false;
      const parent = event.getParent();
      if (!parent) return false;
      const useEvt = event.getParent("useCard");
      if (!useEvt || !useEvt._xymyAkoRecastRespond) return false;
      const pName = parent.name;
      if (!["sha", "wanjian", "nanman", "juedou"].includes(pName)) return false;
      return player.countCards("he", (c) => lib.xymyMatchColor(c, "black", player)) > 0;
    },
    async cost(event, trigger, player) {
      trigger._xymyAkoAsked = true;
      const res = await player.chooseCard(
        "he",
        1,
        (c) => lib.xymyMatchColor(c, "black", player),
        "所求自我的「帅气」：是否重铸一张黑色牌以响应此牌？（取消则改为正常响应）"
      ).set("ai", (c) => 7 - get.value(c, player)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      const pName = trigger.getParent()?.name;
      const needName = (pName === "sha" || pName === "wanjian") ? "shan" : "sha";
      await player.recast(event.cards);
      trigger.untrigger();
      trigger.set("responded", true);
      trigger.result = { bool: true, card: { name: needName, isCard: true }, cards: [] };
      game.log(player, "重铸了一张黑色牌以响应此牌！");
    },
  },
  _xymy_ako_recast_trick: {
    charlotte: true,
    superCharlotte: true,
    trigger: { target: "useCardToBefore" },
    priority: 120,
    filter(event, player) {
      const useEvt = event.getParent();
      if (!useEvt || !useEvt._xymyAkoRecastRespond) return false;
      if (useEvt.nowuxie || (useEvt.directHit && useEvt.directHit.includes(player))) return false;
      if (get.type(event.card) !== "trick") return false;
      return player.countCards("he", (c) => lib.xymyMatchColor(c, "black", player)) > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard(
        "he",
        1,
        (c) => lib.xymyMatchColor(c, "black", player),
        `所求自我的「帅气」：是否重铸一张黑色牌以抵消【${get.translation(trigger.card)}】？`
      ).set("ai", (c) => (get.effect(player, trigger.card, trigger.player, player) < 0 ? 7 - get.value(c, player) : 0)).forResult();
      event.result = { bool: Boolean(res && res.bool && res.cards && res.cards.length), cards: res?.cards };
    },
    async content(event, trigger, player) {
      await player.recast(event.cards);
      trigger.cancel();
      game.log(player, "重铸了一张黑色牌抵消了", trigger.card);
    },
  },

  /* ========================================================================
   * 6. 高松灯（xymy_c100）：抵新星，望旧月 + 残痕诗，难诉言
   * ======================================================================== */
  _xymy_tomori_streak: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "useCard" },
    priority: 120,
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card && get.type(event.card) !== "xymy_blessing");
    },
    async content(event, trigger) {
      const cat = lib.xymyIsDamageClassCard(trigger.card) ? "dmg" : "nondmg";
      if (_status._xymyLastCardCategory === cat) {
        trigger._xymyTomoriConsecutive = cat;
      }
      _status._xymyLastCardCategory = cat;
    },
  },
  xymy_dixinxing: {
    trigger: { global: "useCardAfter" },
    filter(event) {
      const mode = event._xymyTomoriConsecutive;
      if (mode === "dmg") {
        return Array.isArray(event.targets) && event.targets.some((t) => t && t.isIn());
      }
      if (mode === "nondmg") {
        return Boolean(event.player && event.player.isIn() && Array.isArray(event.targets) && event.targets.length === 1 && event.targets[0].isIn());
      }
      return false;
    },
    async cost(event, trigger, player) {
      const mode = trigger._xymyTomoriConsecutive;
      if (mode === "dmg") {
        const aliveTargets = (trigger.targets || []).filter((t) => t && t.isIn());
        if (aliveTargets.length === 1) {
          const ok = await player.chooseBool(`抵新星，望旧月：是否令${get.translation(aliveTargets[0])}发动【观星】？`)
            .set("ai", () => get.attitude(player, aliveTargets[0]) > 0).forResult();
          event.result = { bool: Boolean(ok && ok.bool), targets: aliveTargets };
        } else {
          const pick = await player.chooseTarget(
            1,
            "抵新星，望旧月：选择此伤害类牌的一名目标，令其发动【观星】",
            (c, p, t) => aliveTargets.includes(t)
          ).set("ai", (t) => get.attitude(player, t)).forResult();
          event.result = { bool: Boolean(pick && pick.bool && pick.targets && pick.targets.length), targets: pick?.targets };
        }
      } else {
        const u = trigger.player;
        const t = trigger.targets[0];
        const desc = u === t ? `${get.translation(u)}从牌堆一侧摸两张牌` : `${get.translation(u)}和${get.translation(t)}依次从牌堆一侧摸一张牌`;
        const ok = await player.chooseBool(`抵新星，望旧月：是否令${desc}？`)
          .set("ai", () => get.attitude(player, u) + get.attitude(player, t) > 0).forResult();
        event.result = { bool: Boolean(ok && ok.bool), targets: [u, t] };
      }
    },
    async content(event, trigger, player) {
      const mode = trigger._xymyTomoriConsecutive;
      if (mode === "dmg") {
        const target = event.targets[0];
        if (target && target.isIn()) {
          const n = Math.min(5, game.countPlayer());
          await target.chooseToGuanxing(n);
        }
      } else {
        const list = [trigger.player, trigger.targets[0]];
        for (const cur of list) {
          if (!cur || !cur.isIn()) continue;
          const pick = await cur.chooseControl("从牌堆顶摸一张牌", "从牌堆底摸一张牌")
            .set("prompt", "抵新星，望旧月：选择从牌堆顶或牌堆底摸一张牌")
            .set("ai", () => "从牌堆顶摸一张牌").forResult();
          if (pick && pick.control === "从牌堆底摸一张牌") {
            const bc = get.bottomCards(1);
            if (bc && bc.length) await cur.gain(bc, "draw");
          } else {
            await cur.draw(1);
          }
        }
      }
    },
  },

  xymy_canhenshi: {
    trigger: { global: ["gainAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      if (event._xymyCanhenRedirect || event.getParent("give", true)?._xymyCanhenRedirect || event._xymyCanhenProcessed) return false;
      if (event.getParent("gameDraw", true)) return false;
      const entries = collectCanhenEntries(event, player);
      return entries.length > 0;
    },
    async content(event, trigger, player) {
      trigger._xymyCanhenProcessed = true;
      const entries = collectCanhenEntries(trigger, player);
      for (const { target, branch, cards } of entries) {
        if (!player.isIn() || !target.isIn()) continue;
        const inHand = cards.filter((c) => target.getCards("h").includes(c));
        if (!inHand.length) continue;
        const penaltyText = branch === 1 ? "本回合造成的伤害-1" : "失去1点体力";
        const pick = await target.chooseCard(
          "h",
          [1, inHand.length],
          false,
          (c) => inHand.includes(c),
          `残痕诗，难诉言：可选择任意张刚获得的牌改为交给${get.translation(player)}（点击取消则交出0张）；若你留下的牌数不小于交出数，你将${penaltyText}`
        ).set("ai", (c) => {
          if (branch === 2 && target.hp <= 1) return 10 - get.value(c, target);
          if (get.attitude(target, player) > 0) return 6 - get.value(c, target);
          return 0;
        }).forResult();
        const chosen = (pick && pick.bool && pick.cards) ? pick.cards : [];
        if (chosen.length && player.isIn() && target.isIn()) {
          const gNext = target.give(chosen, player);
          gNext._xymyCanhenRedirect = true;
          await gNext;
        }
        const kept = inHand.length - chosen.length;
        if (kept >= chosen.length && target.isIn()) {
          if (branch === 1) {
            target.storage.xymy_canhenshi_dmgdown = (target.storage.xymy_canhenshi_dmgdown || 0) + 1;
            target.addTempSkill("xymy_canhenshi_dmgdown", { global: "phaseAfter" });
            target.markSkill("xymy_canhenshi_dmgdown");
            game.log(target, "受【残痕诗，难诉言】影响，本回合造成的伤害-1");
          } else {
            game.log(target, "受【残痕诗，难诉言】影响，失去1点体力");
            await target.loseHp(1);
          }
        }
      }
    },
  },
  xymy_canhenshi_dmgdown: {
    charlotte: true,
    mark: true,
    marktext: "残",
    intro: {
      content(st, p) {
        return `本回合造成的伤害 -${p.storage.xymy_canhenshi_dmgdown || 1}`;
      },
    },
    onremove(player) {
      player.storage.xymy_canhenshi_dmgdown = 0;
    },
    trigger: { source: "damageBegin4" },
    forced: true,
    async content(event, trigger, player) {
      const dec = player.storage.xymy_canhenshi_dmgdown || 1;
      trigger.num -= dec;
      if (trigger.num <= 0) trigger.cancel();
    },
  },
};

// ---------------- 内部辅助：亚子拼点 ----------------
async function runAkoPindian(player, other, useEvt) {
  await player.draw(1);
  if (!player.isIn() || !other.isIn() || !player.canCompare(other)) return;
  const pd = await player.chooseToCompare(other).forResult();
  if (!pd || pd.num1 === undefined) return;
  if (pd.num1 >= pd.num2) {
    const ok = await player.chooseBool("所求自我的「帅气」：拼点没输，是否令此牌响应方式可改为重铸一张黑色牌？")
      .set("ai", () => true).forResult();
    if (ok && ok.bool) {
      useEvt._xymyAkoRecastRespond = true;
      game.log(player, "【所求自我的「帅气」】生效，此牌响应方式可改为重铸一张黑色牌！");
    }
  }
  const drawN = Math.floor((pd.num1 || 0) / 3);
  if (drawN > 0 && player.isIn()) {
    const ok2 = await player.chooseBool(`所求自我的「帅气」：你的拼点牌为 ${pd.num1} 点，是否摸 ${drawN} 张牌并令此技能本回合失效？`)
      .set("ai", () => drawN >= 2).forResult();
    if (ok2 && ok2.bool) {
      await player.draw(drawN);
      if (player.isIn()) {
        await lib.xymyDisableSkillTemp(player, "xymy_suoqiushuaiqi");
      }
    }
  }
}

// ---------------- 内部辅助：高松灯收集分支 ----------------
function collectCanhenEntries(event, tomori) {
  const out = [];
  const evtlTomori = event.getl ? event.getl(tomori) : null;
  const fromTomoriZone =
    event.source === tomori ||
    Boolean(evtlTomori && evtlTomori.cards2 && evtlTomori.cards2.length > 0);
  const origin = findTomoriOriginPlayer(event);
  for (const t of game.filterPlayer((p) => p !== tomori && p.isIn())) {
    const gained = lib.xymyGetGainedCards(event, t);
    if (!gained.length) continue;
    if (fromTomoriZone) {
      if (origin === tomori) {
        out.push({ target: t, branch: 1, cards: gained });
      } else {
        out.push({ target: t, branch: 2, cards: gained });
      }
    } else if (origin === tomori) {
      out.push({ target: t, branch: 1, cards: gained });
    }
  }
  return out;
}

export const dreamRoseliaMygoTranslate = {
  // 今井莉莎
  xymy_xizhiruwei: "细致入微的友伴",
  xymy_xizhiruwei_reset: "细致入微的友伴",
  xymy_xizhiruwei_turn_dmg: "细致入微的友伴",
  xymy_xizhiruwei_turn_round: "细致入微的友伴",
  xymy_xizhiruwei_info: "韵律技（起①），出牌阶段每名角色各限一次，你可令一名角色①摸一张牌，然后你可对其使用【知己知彼】②弃置一张牌，你可令其对你使用【远交近攻/杀】。转韵：你受到伤害或轮次开始。",
  xymy_yanhongmeigui: "焰红的玫瑰",
  xymy_yanhongmeigui_clear: "焰红的玫瑰",
  xymy_yanhongmeigui_view: "焰红的玫瑰",
  xymy_yanhongmeigui_zhiji: "焰红的玫瑰",
  xymy_yanhongmeigui_show: "焰红的玫瑰",
  xymy_yanhongmeigui_pindian: "焰红的玫瑰",
  xymy_yanhongmeigui_preuse: "焰红的玫瑰",
  xymy_yanhongmeigui_info: "有手牌对你可见过的其他角色直到你下个回合开始前，其每回合首次使用牌结算后，你可选择一项：①令场上一个韵律技转韵；②令其将手牌数调整至体力值/体力上限；③你恢复1点溢出体力。",

  // 白金磷子
  xymy_qienuoqinjian: "怯懦的琴键",
  xymy_qienuoqinjian_mod: "怯懦的琴键",
  xymy_qienuoqinjian_info: "锁定技，韵律技（平/仄），转换技（①/②），平：你体力未满时，仄：其他角色不能使用或打出与结算中出现过花色的牌；你扣减体力后，①摸三张牌或翻面，②重新隐匿。激昂：连招（周始+周始）。",
  xymy_qianxingjuexin: "前行的决心",
  xymy_qianxingjuexin_start: "前行的决心",
  xymy_qianxingjuexin_info: "昂扬技，隐匿技，你登场时，于同一结算内使用[0,你手牌数]张牌堆顶的牌。若你：反面向上，下次发动技能你可背水；已受伤，每个花色首次使用后你从牌堆底摸一张牌。乘势：转韵。",

  // 凑友希那
  xymy_cijiweige: "此即为歌",
  xymy_cijiweige_deal: "此即为歌",
  xymy_cijiweige_unresp: "此即为歌·不可响应",
  xymy_cijiweige_turn_dying: "此即为歌",
  xymy_cijiweige_rel_init: "此即为歌",
  xymy_cijiweige_turn_rel: "此即为歌",
  xymy_cijiweige_info: "韵律技（起①），你①受到②造成伤害后，①明置一张牌后摸一张牌②摸两张牌，这个回合与你明置牌同花色的牌不可被响应。转韵：其他角色因你濒死或手牌数与上限关系改变。",
  xymy_xinqidian: "新·启点",
  xymy_xinqidian_aoe_apply: "新·启点",
  xymy_xinqidian_info: "锁定技，你的手牌数大于上限使用牌时，你增加1点实勾玉；若仍大于上限，你下张使用的伤害类牌目标为全部其他角色，否则你弃置一张牌后恢复一点体力。",

  // 冰川纱夜
  xymy_zhichitiancai: "咫尺的天才",
  xymy_zhichitiancai_used: "咫尺的天才",
  xymy_zhichitiancai_gain: "咫尺的天才",
  xymy_sayo_fail_buff: "磨练的顶峰·额外出杀",
  xymy_zhichitiancai_info: "回合技，手牌数不大于你或体力值不小于你的角色造成伤害后/一次性获得两张以上的牌时，你可重铸一张牌/失去一点体力，然后选择手牌数或体力值中一个向其调整。",
  xymy_san: "伞",
  xymy_moliandingfeng: "磨练的顶峰",
  xymy_moliandingfeng_gain: "磨练的顶峰",
  xymy_moliandingfeng_lose: "磨练的顶峰",
  xymy_moliandingfeng_hp: "磨练的顶峰",
  xymy_moliandingfeng_dmg: "磨练的顶峰",
  xymy_moliandingfeng_info: "使命技，你的手牌或体力因技能变更后，你获得一枚“伞”（至多持有5枚，可移去3枚仅一次以令有关你的伤害增减1）。你发动『咫尺的天才』后若未调整，成功：“伞”大于3枚，『咫尺的天才』的发动删去手牌数限制，并保留此技能首句。失败：“伞”小于2枚，你的体力上限-2，额定出【杀】次数+1，『咫尺的天才』由回合技变为锁定技。",

  // 宇川田亚子
  xymy_mowangzhushi: "来自！魔王的注视！",
  xymy_mowang_turnback: "魔王注视·翻面",
  xymy_mowang_extra: "魔王注视·额外目标",
  xymy_mowangzhushi_info: "你的出牌阶段开始时，可以流失一点体力并令所有其他角色同时选择是否横置或者于本回合内翻面，然后你本回合使用牌指定目标时，可令所有与之武将牌状态相同的角色成为额外目标。",
  xymy_suoqiushuaiqi: "所求自我的「帅气」",
  xymy_suoqiushuaiqi_targeted: "所求自我的「帅气」",
  _xymy_ako_recast_respond: "所求自我的「帅气」",
  _xymy_ako_recast_trick: "所求自我的「帅气」",
  xymy_suoqiushuaiqi_info: "手牌数与体力值有之一为全场最大的角色成为你的牌的目标/指定你为其牌的目标时，你可摸一张牌并与其拼点：你没输，你可令此牌响应方式可改为重铸一张黑色牌；你的拼点牌每有3点，你可摸一张牌后本回合此技能失效。",

  // 高松灯
  xymy_dixinxing: "抵新星，望旧月",
  xymy_dixinxing_info: "有伤害/非伤害类牌被连续使用后，你可令目标发动【观星】/使用者和唯一目标依次从牌堆一侧摸一张牌。",
  xymy_canhenshi: "残痕诗，难诉言",
  xymy_canhenshi_dmgdown: "残痕诗·减伤",
  xymy_canhenshi_info: "你令/被让其他角色获得牌时，其可让任意数量改为你获得。若其获得牌数不小于你，其本回合造成的伤害-1/失去1点体力。",
};

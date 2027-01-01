import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉 · 赞歌圣咏（4名武将完整技能实现）
 * - 埃拉托（xymy_c001）：拂弦、英雄赞歌
 * - 帕拉斯（xymy_c002）：山川的酿造、英勇的祝福
 * - 火神（xymy_c003）：熔心、烜烈
 * - 断罪者（xymy_c004）：断罪……创世纪！、稳妥……降落？
 */

const DAMAGE_CLASS_NAMES = new Set([
  "sha", "jiu", "juedou", "nanman", "wanjian", "jiedao", "shandian", "huogong",
  "xymy_fulei", "xymy_huoshaolianying", "xymy_shuiyan", "xymy_chuqibuyi",
  "xymy_rot_chenhuodajie", "xymy_rot_xiaolicangdao", "xymy_rot_dajiang", "xymy_rot_zhushenhuanghun",
]);

const MULTI_TARGET_CARD_NAMES = new Set([
  "taoyuan", "wanjian", "nanman", "wugu", "tiesuo", "jiedao",
  "xymy_diaobing", "xymy_huoshaolianying",
  "xymy_rot_hanchuangzhi", "xymy_rot_zhengshangji", "xymy_rot_weijuebaoshi",
]);

function isDamageClassCard(card) {
  if (!card) return false;
  const name = get.name(card);
  if (DAMAGE_CLASS_NAMES.has(name)) return true;
  const sub = get.subtype(card);
  if (sub === "equip1" || sub === "equip4") return true;
  return Boolean(get.tag(card, "damage"));
}

function getAllNonDelayTricks() {
  const list = [];
  const seen = new Set();
  for (const name of (lib.inpile || [])) {
    if (seen.has(name)) continue;
    const info = lib.card && lib.card[name];
    if (!info || info.type !== "trick" || info.notarget) continue;
    if (name === "xymy_jinchan" || name === "xymy_rot_meiyun" || name === "xymy_rot_yuxing") continue;
    seen.add(name);
    list.push(["锦囊", "", name]);
  }
  return list;
}

// 通用无懈询问（用于埃拉托【拂弦】锦囊转【杀】仍按无懈响应）
async function askWuxieForConvertedCard(card, user, target) {
  let neutralized = false;
  let round = 0;
  let currentCard = card;
  let currentTarget = target;
  while (round < 8) {
    round++;
    const candidates = game.filterPlayer((p) => p.hasWuxie()).sortBySeat(_status.currentPhase || user);
    let responded = false;
    for (const p of candidates) {
      const prompt = neutralized
        ? `是否使用【无懈可击】抵消上一张【无懈可击】（令${get.translation(user)}的【${get.translation(card)}】继续生效）？`
        : `是否使用【无懈可击】抵消${get.translation(user)}对${get.translation(currentTarget)}使用的【${get.translation(card)}】？`;
      const res = await p.chooseToUse({
        type: "wuxie",
        prompt,
        filterCard(c, pl) {
          return get.name(c) === "wuxie" && lib.filter.cardEnabled(c, pl, "forceEnable");
        },
        respondTo: [user, currentCard],
        ai1(c) {
          const att = get.attitude(p, currentTarget);
          const wantCancel = !neutralized ? att > 0 : att < 0;
          return wantCancel ? 8 - get.value(c, p) : 0;
        },
      }).forResult();
      if (res && res.bool) {
        neutralized = !neutralized;
        currentCard = res.card || { name: "wuxie" };
        responded = true;
        // 闪闪转化的无懈不可被无懈
        if (res.card && res.card.storage && res.card.storage.nowuxie) {
          return neutralized;
        }
        break;
      }
    }
    if (!responded) break;
  }
  return neutralized;
}

// 同步火神【烜烈】置入空置装备区的同栏位镜像技能
function syncVulcanMirroredEquips(player) {
  if (!player || !player.isIn()) return;
  const oldMirrored = player.storage.xymy_xuanlie_mirrored || [];
  for (const sk of oldMirrored) {
    if (player.hasSkill(sk, null, false, false)) {
      player.removeAdditionalSkill("xymy_xuanlie_mirror", sk);
    }
  }
  const slotCards = (player.getVCards ? player.getVCards("e") : player.getCards("e")).filter((c) => c._xymyVulcanSlot || (Array.isArray(c.cards) && c.cards[0]?._xymyVulcanSlot));
  const newSkills = [];
  const distanceBonus = { attackFrom: 0, globalFrom: 0, globalTo: 0 };
  for (const sc of slotCards) {
    const slot = sc._xymyVulcanSlot || sc.cards?.[0]?._xymyVulcanSlot; // "equip1".."equip5"
    const slotNum = Number(slot.replace("equip", ""));
    const others = game.filterPlayer((p) => p !== player);
    for (const cur of others) {
      const otherEqs = (cur.getVCards ? cur.getVCards("e") : cur.getCards("e")).filter((c) => {
        const info = lib.card && lib.card[c.name];
        if (!info) return false;
        if (Array.isArray(info.subtypes)) return info.subtypes.includes(slot);
        return info.subtype === slot || get.subtype(c) === slot;
      });
      for (const oe of otherEqs) {
        const info = lib.card && lib.card[oe.name];
        if (!info) continue;
        if (Array.isArray(info.skills)) {
          for (const sk of info.skills) {
            if (!newSkills.includes(sk)) newSkills.push(sk);
          }
        }
        if (info.distance) {
          if (typeof info.distance.attackFrom === "number") {
            distanceBonus.attackFrom = Math.min(distanceBonus.attackFrom, info.distance.attackFrom);
          }
          if (typeof info.distance.globalFrom === "number") {
            distanceBonus.globalFrom += info.distance.globalFrom;
          }
          if (typeof info.distance.globalTo === "number") {
            distanceBonus.globalTo += info.distance.globalTo;
          }
        }
      }
    }
    void slotNum;
  }
  player.storage.xymy_xuanlie_mirrored = newSkills;
  player.storage.xymy_xuanlie_dist = distanceBonus;
  if (newSkills.length) {
    player.addAdditionalSkill("xymy_xuanlie_mirror", newSkills);
  } else {
    player.removeAdditionalSkill("xymy_xuanlie_mirror");
  }
}

// 检测火神【熔心】是否处于失效状态，并在有效→失效转换时触发摸3+1实勾玉
async function checkVulcanRongxinState(player) {
  if (!player || !player.isIn()) return;
  if (!player.hasSkill("xymy_rongxin", null, false, false)) return;
  const isDisabledNow = Boolean(
    player.hasSkill("xymy_rongxin_disabled", null, false, false) ||
    player.awakenedSkills?.includes("xymy_rongxin") ||
    get.is.blocked("xymy_rongxin", player)
  );
  const wasDisabled = Boolean(player.storage.xymy_rongxin_was_disabled);
  player.storage.xymy_rongxin_was_disabled = isDisabledNow;
  if (!wasDisabled && isDisabledNow) {
    game.log(player, "的【熔心】失效，摸三张牌并增加1点实勾玉！");
    await player.draw(3);
    if (lib.xymyRealGouyu) {
      await lib.xymyRealGouyu(player, 1);
    } else {
      await player.gainMaxHp(1);
      await player.changeHp(1, false);
    }
  }
}

export const terraHymnSkills = {
  /* ========================================================================
   * 1. 埃拉托（xymy_c001）：拂弦 + 英雄赞歌
   * ======================================================================== */
  xymy_fuxian: {
    trigger: { global: "phaseBegin" },
    filter(event, player) {
      return player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("拂弦：是否令当前所有手牌本回合可【杀】↔非延时锦囊互相转化？").set("ai", () => {
        return player.countCards("h", (c) => get.name(c) === "sha" || get.type(c) === "trick") > 0;
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const hs = player.getCards("h");
      for (const c of hs) {
        if (c.addGaintag) c.addGaintag("xymy_fuxian_marked");
      }
      player.addTempSkill("xymy_fuxian_convert", { global: "phaseAfter" });
    },
    group: ["xymy_fuxian_turn"],
  },
  xymy_fuxian_convert: {
    enable: ["chooseToUse", "chooseToRespond"],
    mark: true,
    marktext: "弦",
    intro: { content: "本回合标记手牌可按【杀】↔非延时锦囊互相转化（不改变响应方式）。" },
    filter(event, player) {
      const marked = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_fuxian_marked"));
      if (!marked.length) return false;
      const hasSha = marked.some((c) => get.name(c) === "sha");
      const hasTrick = marked.some((c) => get.type(c) === "trick");
      if (hasTrick && event.filterCard && event.filterCard({ name: "sha", isCard: false }, player, event)) return true;
      if (hasSha) {
        return getAllNonDelayTricks().some(([, , nm]) => event.filterCard && event.filterCard({ name: nm, isCard: false }, player, event));
      }
      return false;
    },
    chooseButton: {
      dialog(event, player) {
        const marked = player.getCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_fuxian_marked"));
        const hasSha = marked.some((c) => get.name(c) === "sha");
        const hasTrick = marked.some((c) => get.type(c) === "trick");
        const list = [];
        if (hasTrick && event.filterCard && event.filterCard({ name: "sha", isCard: false }, player, event)) {
          list.push(["基本", "", "sha"]);
        }
        if (hasSha) {
          for (const entry of getAllNonDelayTricks()) {
            if (event.filterCard && event.filterCard({ name: entry[2], isCard: false }, player, event)) {
              list.push(entry);
            }
          }
        }
        return ui.create.dialog("拂弦：选择要转化使用的牌名", [list, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        return evt.filterCard && evt.filterCard({ name: button.link[2], isCard: false }, player, evt);
      },
      check(button) {
        const nm = button.link[2];
        if (nm === "wuzhong" || nm === "xymy_dongzhu" || nm === "xymy_yuanjiao") return 9;
        if (nm === "shunshou" || nm === "xymy_zhujin" || nm === "guohe") return 7;
        if (nm === "sha") return 5;
        return 4;
      },
      backup(links) {
        const targetName = links[0][2];
        const toSha = targetName === "sha";
        return {
          filterCard(card) {
            if (!card.hasGaintag || !card.hasGaintag("xymy_fuxian_marked")) return false;
            return toSha ? get.type(card) === "trick" : get.name(card) === "sha";
          },
          selectCard: 1,
          position: "h",
          viewAs: {
            name: targetName,
            storage: { xymyFuxianOrig: toSha ? "trick" : "sha" },
          },
          prompt: toSha ? "拂弦：选择一张标记非延时锦囊牌当作【杀】使用（仍按无懈响应）" : `拂弦：选择一张标记【杀】当作【${get.translation(targetName)}】使用（仍按【闪】响应）`,
        };
      },
    },
    onremove(player) {
      for (const c of player.getCards("h")) {
        if (c.removeGaintag) c.removeGaintag("xymy_fuxian_marked");
      }
    },
  },
  // 拂弦转韵监测：以此法使用全场本回合已使用过的牌名 → 英雄赞歌转韵
  xymy_fuxian_turn: {
    trigger: { player: "useCard" },
    forced: true,
    silent: true,
    filter(event) {
      if (!event.card?.storage?.xymyFuxianOrig) return false;
      const usedBefore = game.getGlobalHistory("useCard", (e) => e !== event && e.card && e.card.name === event.card.name);
      return usedBefore.length > 0;
    },
    async content(event, trigger, player) {
      const nextState = player.storage.xymy_yinyun_state ? 0 : 1;
      player.storage.xymy_yinyun_state = nextState;
      player.markSkill("xymy_yingxiongzange");
      game.log(player, "【拂弦】达成转韵，【英雄赞歌】切换至", nextState === 0 ? "①（全场最大）" : "②（伤害/转化/单目标）");
    },
  },
  // 全局响应方式保持：【杀】转锦囊仍用【闪】响应（不可无懈）；锦囊转【杀】仍用【无懈】响应（不用【闪】）
  _xymy_fuxian_sha_to_trick_nowuxie: {
    trigger: { global: "useCard2" },
    forced: true,
    silent: true,
    filter(event) {
      return event.card?.storage?.xymyFuxianOrig === "sha";
    },
    async content(event, trigger) {
      trigger.nowuxie = true;
    },
  },
  _xymy_fuxian_sha_to_trick_shan: {
    trigger: { target: "useCardToBefore" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (event.card?.storage?.xymyFuxianOrig !== "sha") return false;
      if (event.getParent()?.directHit?.includes(player)) return false;
      return true;
    },
    async content(event, trigger, player) {
      const user = trigger.player;
      const res = await player.chooseToUse({
        type: "respondShan",
        prompt: `拂弦：是否使用一张【闪】抵消${get.translation(user)}由【杀】转化的【${get.translation(trigger.card)}】？`,
        filterCard(card, pl) {
          return get.name(card) === "shan" && lib.filter.cardEnabled(card, pl, "forceEnable");
        },
        respondTo: [user, trigger.card],
        ai1(card) {
          return get.effect(player, trigger.card, user, player) < 0 ? 7 - get.value(card, player) : 0;
        },
      }).forResult();
      if (res && res.bool) {
        trigger.cancel();
        game.log(player, "使用【闪】抵消了", trigger.card);
      }
    },
  },
  _xymy_fuxian_trick_to_sha_wuxie: {
    trigger: { target: "shaBefore" },
    forced: true,
    silent: true,
    filter(event) {
      return event.card?.storage?.xymyFuxianOrig === "trick";
    },
    async content(event, trigger, player) {
      // 锦囊转化的杀：不用【闪】抵消，改为按【无懈可击】响应
      trigger.directHit = true;
      const cancelled = await askWuxieForConvertedCard(trigger.card, trigger.player, player);
      if (cancelled) {
        trigger.cancel();
        game.log(trigger.card, "被【无懈可击】抵消");
      }
    },
  },

  xymy_yingxiongzange: {
    usable: 2,
    mark: true,
    marktext: "韵",
    intro: {
      content(storage, player) {
        return player.storage.xymy_yinyun_state
          ? "当前韵律：②（伤害类牌 / 转化牌 / 唯一目标牌）"
          : "当前韵律：①（体力值 / 手牌数 / 装备数全场最大角色）";
      },
    },
    trigger: { global: "useCard2" },
    filter(event, player) {
      if (!event.card) return false;
      const state = player.storage.xymy_yinyun_state ? 1 : 0;
      const alive = game.filterPlayer();
      const involved = [event.player, ...(event.targets || [])].filter((v, i, a) => v && a.indexOf(v) === i);
      if (state === 0) {
        const maxHp = Math.max(...alive.map((p) => p.hp));
        const maxH = Math.max(...alive.map((p) => p.countCards("h")));
        const maxE = Math.max(...alive.map((p) => p.countCards("e")));
        const isMax = (p) => p.hp === maxHp || p.countCards("h") === maxH || p.countCards("e") === maxE;
        const trigRoles = involved.filter(isMax);
        const nonTrig = alive.filter((p) => !trigRoles.includes(p));
        return trigRoles.length > 0 && nonTrig.length > 0;
      } else {
        const isConverted = Boolean(
          event.skill ||
          event.card.isCard === false ||
          (event.cards && (event.cards.length !== 1 || (event.cards[0] && event.cards[0].name !== event.card.name)))
        );
        const isSingle = Boolean(event.targets && event.targets.length === 1);
        const ok = isDamageClassCard(event.card) || isConverted || isSingle;
        return ok && alive.some((p) => p !== event.player);
      }
    },
    async cost(event, trigger, player) {
      const state = player.storage.xymy_yinyun_state ? 1 : 0;
      const alive = game.filterPlayer();
      const involved = [trigger.player, ...(trigger.targets || [])].filter((v, i, a) => v && a.indexOf(v) === i);
      let trigRoles;
      if (state === 0) {
        const maxHp = Math.max(...alive.map((p) => p.hp));
        const maxH = Math.max(...alive.map((p) => p.countCards("h")));
        const maxE = Math.max(...alive.map((p) => p.countCards("e")));
        const isMax = (p) => p.hp === maxHp || p.countCards("h") === maxH || p.countCards("e") === maxE;
        trigRoles = involved.filter(isMax);
      } else {
        trigRoles = [trigger.player];
      }
      const res = await player.chooseTarget(
        `英雄赞歌（韵律${state === 0 ? "①" : "②"}）：选择一名未触发此技能的角色，令其横置（若已横置则不可响应此牌）`,
        (c, p, t) => !trigRoles.includes(t)
      ).set("ai", (t) => {
        const att = get.attitude(player, t);
        if (t.isLinked() && trigger.targets && trigger.targets.includes(t)) return att < 0 ? 8 : -2;
        return att < 0 ? 5 : 1;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool), targets: res?.targets || [] };
    },
    async content(event, trigger, player) {
      const t = event.targets[0];
      if (!t.isLinked()) {
        await t.link(true);
      } else {
        trigger.directHit.add(t);
        game.log(t, "已横置，不可响应", trigger.card);
      }
      const involved = [trigger.player, ...(trigger.targets || [])];
      if (involved.includes(player) || player.isLinked()) {
        await player.draw(2);
      }
    },
  },

  /* ========================================================================
   * 2. 帕拉斯（xymy_c002）：山川的酿造 + 英勇的祝福
   * ======================================================================== */
  xymy_shanchuan: {
    group: ["xymy_shanchuan_use", "xymy_shanchuan_dmg", "xymy_shanchuan_effect"],
  },
  xymy_shanchuan_use: {
    enable: "phaseUse",
    position: "he",
    filter(event, player) {
      if (player.countCards("he", (c) => get.color(c) === "black") === 0) return false;
      return lib.filter.cardUsable({ name: "jiu" }, player, event);
    },
    filterCard(card) {
      return get.color(card) === "black";
    },
    selectCard: [1, Infinity],
    viewAs: { name: "jiu", storage: { fromShanchuan: true } },
    prompt: "山川的酿造：将任意张黑色牌视为一张【酒】使用（含基本回血 / 含锦囊调手牌至上限 / 含装备弃场上1牌；全含触发乘势神【杀】）",
    check(card) {
      return 6.5 - get.value(card);
    },
    ai: {
      order: 6,
      result: { player: 1.5 },
    },
  },
  xymy_shanchuan_dmg: {
    trigger: { player: "damageEnd" },
    filter(event, player) {
      if (player.countCards("he", (c) => get.color(c) === "black") === 0) return false;
      // 本扩展规则：自己出牌阶段内受【酒】次数限制，非自己出牌阶段无限制
      if (player === _status.currentPhase && event.getParent("phaseUse")) {
        return lib.filter.cardUsable({ name: "jiu" }, player, event);
      }
      return true;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseCard("he", [1, Infinity], (c) => get.color(c) === "black", "山川的酿造：是否将任意张黑色牌视为一张【酒】使用？").set("ai", (c) => 6.5 - get.value(c, player)).forResult();
      event.result = { bool: Boolean(res && res.bool), cards: res?.cards || [] };
    },
    async content(event, trigger, player) {
      const vcard = { name: "jiu", isCard: false, storage: { fromShanchuan: true } };
      await player.useCard(vcard, event.cards, player, false);
    },
  },
  xymy_shanchuan_effect: {
    trigger: { player: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) {
      return Boolean(event.card?.storage?.fromShanchuan);
    },
    async content(event, trigger, player) {
      const used = trigger.cards || [];
      const hasBasic = used.some((c) => get.type(c) === "basic");
      const hasTrick = used.some((c) => get.type(c) === "trick" || get.type(c) === "delay");
      const hasEquip = used.some((c) => get.type(c) === "equip");

      if (hasBasic) {
        await player.recover(1);
      }
      if (hasTrick) {
        const diff = player.maxHp - player.countCards("h");
        const ok = await player.chooseBool(`山川的酿造：是否将手牌数调整至体力上限（${player.maxHp}）？`).set("ai", () => diff > 0).forResult();
        if (ok && ok.bool) {
          const curDiff = player.maxHp - player.countCards("h");
          if (curDiff > 0) await player.draw(curDiff);
          else if (curDiff < 0) await player.chooseToDiscard("h", -curDiff, true);
        }
      }
      if (hasEquip && game.hasPlayer((p) => p.countCards("ej") > 0)) {
        const tRes = await player.chooseTarget("山川的酿造：选择一名角色，弃置其场上一张牌（装备区/判定区）", true, (c, p, t) => t.countCards("ej") > 0).set("ai", (t) => {
          return get.attitude(player, t) < 0 ? 6 : (t.countCards("j") > 0 ? 5 : 0);
        }).forResult();
        if (tRes && tRes.bool && tRes.targets && tRes.targets.length) {
          await player.discardPlayerCard(tRes.targets[0], "ej", true);
        }
      }
      // 乘势：三类俱全 → 可将一张手牌当作不受距离限制的神【杀】使用（计入正常出杀次数）
      if (hasBasic && hasTrick && hasEquip && player.countCards("h") > 0) {
        const inOwnPlay = player === _status.currentPhase && trigger.getParent("phaseUse");
        const canUseSha = !inOwnPlay || player.getCardUsable("sha") > 0;
        if (canUseSha) {
          const pickCard = await player.chooseCard("h", "山川的酿造 · 乘势：是否选择一张手牌当作不受距离限制的神【杀】使用？").set("ai", (c) => 7 - get.value(c, player)).forResult();
          if (pickCard && pickCard.bool && pickCard.cards && pickCard.cards.length) {
            const shenSha = { name: "sha", isCard: false, storage: { xymyShenSha: true } };
            const pickTarget = await player.chooseTarget("乘势 · 神【杀】：选择目标（不受距离限制）", (c, p, t) => t !== p && p.canUse(shenSha, t, false)).set("ai", (t) => -get.attitude(player, t)).forResult();
            if (pickTarget && pickTarget.bool && pickTarget.targets && pickTarget.targets.length) {
              await player.useCard(shenSha, pickCard.cards, pickTarget.targets, Boolean(inOwnPlay));
            }
          }
        }
      }
    },
  },
  _xymy_shensha_maxhp: {
    trigger: { source: "damageSource" },
    filter(event) {
      return Boolean(event.card?.storage?.xymyShenSha && event.player && event.player.isIn());
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`神【杀】：是否扣除${get.translation(trigger.player)}的1点体力上限？`).set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger) {
      await trigger.player.loseMaxHp(1);
    },
  },

  xymy_yingyong: {
    trigger: { global: "phaseBegin" },
    async cost(event, trigger, player) {
      const t = trigger.player;
      const ok = await player.chooseBool(`英勇的祝福：是否对${get.translation(t)}发动？（令其选择是否让你摸2张牌并获得祝福）`).set("ai", () => {
        return get.attitude(player, t) > 0;
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool), targets: [t] };
    },
    async content(event, trigger, player) {
      const t = trigger.player;
      const hasBrew = t.hasSkill("xymy_shanchuan");
      const desc = hasBrew
        ? `英勇的祝福：是否令${get.translation(player)}摸两张牌，并令你本回合造成与受到的伤害均+1？`
        : `英勇的祝福：是否令${get.translation(player)}摸两张牌，并在你下回合结束前获得【山川的酿造】？`;
      const agree = await t.chooseBool(desc).set("ai", () => {
        return get.attitude(t, player) > 0 || !hasBrew;
      }).forResult();
      if (!agree || !agree.bool) return;
      await player.draw(2);
      if (hasBrew) {
        t.addTempSkill("xymy_yingyong_buff");
      } else {
        t.storage.xymy_yingyong_turns = 2;
        t.addSkill("xymy_yingyong_grant");
        t.addSkill("xymy_shanchuan");
        game.log(t, "获得了【山川的酿造】（直至下回合结束）");
      }
    },
  },
  xymy_yingyong_grant: {
    mark: true,
    marktext: "酿",
    intro: { content: (st, p) => `已获得【山川的酿造】，剩余 ${p.storage.xymy_yingyong_turns || 0} 个回合结束时失去。` },
    trigger: { player: "phaseAfter" },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_yingyong_turns = (player.storage.xymy_yingyong_turns || 1) - 1;
      if (player.storage.xymy_yingyong_turns <= 0) {
        player.removeSkill("xymy_yingyong_grant");
        player.removeSkill("xymy_shanchuan");
        delete player.storage.xymy_yingyong_turns;
      }
    },
  },
  xymy_yingyong_buff: {
    mark: true,
    marktext: "勇",
    intro: { content: "本回合你造成的伤害+1，受到的伤害+1。" },
    trigger: { source: "damageBegin1", player: "damageBegin1" },
    forced: true,
    async content(event, trigger) {
      trigger.num++;
    },
  },

  /* ========================================================================
   * 3. 火神（xymy_c003）：熔心 + 烜烈
   * ======================================================================== */
  xymy_rongxin: {
    locked: true,
    group: ["xymy_rongxin_convert", "xymy_rongxin_immune", "xymy_rongxin_equip"],
  },
  xymy_rongxin_convert: {
    locked: true,
    enable: ["chooseToUse", "chooseToRespond"],
    mod: {
      cardEnabled(card, player) {
        if ((card.name === "tao" || card.name === "taoyuan") && !card.storage?.fromRongxin) return false;
      },
      cardRespondable(card, player) {
        if ((card.name === "tao" || card.name === "taoyuan") && !card.storage?.fromRongxin) return false;
      },
      targetInRange(card) {
        if (card?.storage?.fromRongxin) return true;
      },
      cardUsable(card) {
        if (card?.storage?.fromRongxin) return Infinity;
      },
    },
    filter(event, player) {
      if (!player.countCards("h", (c) => c.name === "tao" || c.name === "taoyuan")) return false;
      const fireSha = { name: "sha", nature: "fire", isCard: false, storage: { fromRongxin: true } };
      const huogong = { name: "huogong", isCard: false, storage: { fromRongxin: true } };
      return Boolean(
        event.filterCard && (event.filterCard(fireSha, player, event) || event.filterCard(huogong, player, event))
      );
    },
    chooseButton: {
      dialog(event, player) {
        const list = [];
        const fireSha = { name: "sha", nature: "fire", isCard: false, storage: { fromRongxin: true } };
        const huogong = { name: "huogong", isCard: false, storage: { fromRongxin: true } };
        if (event.filterCard && event.filterCard(fireSha, player, event)) list.push(["基本", "", "sha", "fire"]);
        if (event.filterCard && event.filterCard(huogong, player, event)) list.push(["锦囊", "", "huogong"]);
        return ui.create.dialog("熔心：将【桃】或【桃园结义】视为不受距离次数限制的火【杀】或【火攻】", [list, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        const vc = { name: button.link[2], nature: button.link[3], isCard: false, storage: { fromRongxin: true } };
        return evt.filterCard && evt.filterCard(vc, player, evt);
      },
      check(button) {
        return button.link[2] === "sha" ? 7 : 6;
      },
      backup(links) {
        return {
          filterCard(card) {
            return card.name === "tao" || card.name === "taoyuan";
          },
          selectCard: 1,
          position: "h",
          check(card) {
            return 7 - get.value(card);
          },
          viewAs: { name: links[0][2], nature: links[0][3], storage: { fromRongxin: true } },
          prompt: `熔心：选择一张【桃】或【桃园结义】视为${links[0][2] === "sha" ? "火【杀】" : "【火攻】"}使用`,
        };
      },
    },
  },
  xymy_rongxin_immune: {
    locked: true,
    mod: {
      targetEnabled(card, player, target) {
        if (target.maxHp < 10) return;
        const name = get.name(card);
        if (MULTI_TARGET_CARD_NAMES.has(name)) return false;
      },
    },
    trigger: { target: "useCardToTarget" },
    forced: true,
    silent: true,
    filter(event, player) {
      if (player.maxHp < 10) return false;
      return Boolean(event.targets && event.targets.length > 1);
    },
    async content(event, trigger, player) {
      trigger.excluded.add(player);
    },
  },
  xymy_rongxin_equip: {
    trigger: { player: "useCard" },
    filter(event) {
      return event.card && get.type(event.card) === "equip";
    },
    async cost(event, trigger, player) {
      const res = await player.chooseTarget("熔心：可令一名其他角色交给你一张红色牌", (c, p, t) => t !== p).set("ai", (t) => {
        return get.attitude(player, t) < 0 && t.countCards("he") > 0 ? 6 : 1;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool), targets: res?.targets || [] };
    },
    async content(event, trigger, player) {
      const t = event.targets[0];
      const reds = t.getCards("he", (c) => get.color(c) === "red");
      if (!reds.length) return; // 无法交出则无事发生，不展示手牌
      const pick = await t.chooseCard("he", true, (c) => get.color(c) === "red", `熔心：请将一张红色牌交给${get.translation(player)}`).set("ai", (c) => 7 - get.value(c, t)).forResult();
      if (pick && pick.cards && pick.cards.length) {
        await player.gain(pick.cards, t, "giveAuto");
      }
    },
  },
  xymy_rongxin_disabled: {
    mark: true,
    marktext: "熄",
    intro: { content: "本回合内【熔心】失效（可正常使用【桃】与【桃园结义】）。" },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
      player.storage.xymy_rongxin_was_disabled = false;
    },
    skillBlocker(skill) {
      if (skill === "xymy_rongxin_disabled" || skill === "xymy_rongxin_disable_next") return false;
      return skill === "xymy_rongxin" || skill.startsWith("xymy_rongxin_");
    },
  },
  xymy_rongxin_disable_next: {
    mark: true,
    marktext: "待熄",
    intro: { content: "你的下个回合内【熔心】失效。" },
    trigger: { player: "phaseBegin" },
    forced: true,
    async content(event, trigger, player) {
      player.removeSkill("xymy_rongxin_disable_next");
      player.addTempSkill("xymy_rongxin_disabled", { player: "phaseAfter" });
      await checkVulcanRongxinState(player);
    },
  },
  // 全局监听【熔心】有效→失效转换 & 体力上限>=10免疫其他角色技能目标
  _xymy_rongxin_watch: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["useCardToPlayered", "phaseBegin", "phaseAfter", "equipAfter"] },
    forced: true,
    silent: true,
    async content() {
      for (const p of game.filterPlayer()) {
        if (p.hasSkill("xymy_rongxin", null, false, false)) {
          await checkVulcanRongxinState(p);
        }
        if (p.hasSkill("xymy_xuanlie")) {
          syncVulcanMirroredEquips(p);
        }
      }
    },
  },
  _xymy_rongxin_skill_immune: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "useSkillBefore" },
    forced: true,
    silent: true,
    filter(event) {
      if (!event.targets || !event.targets.length) return false;
      return event.targets.some((t) => t !== event.player && t.maxHp >= 10 && t.hasSkill("xymy_rongxin"));
    },
    async content(event, trigger) {
      trigger.targets = trigger.targets.filter((t) => !(t !== trigger.player && t.maxHp >= 10 && t.hasSkill("xymy_rongxin")));
      if (!trigger.targets.length) trigger.cancel();
    },
  },

  xymy_xuanlie: {
    usable: 1,
    trigger: { player: "damageEnd" },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("烜烈（回合技）：是否摸两张牌后重铸一张红色牌或场上一张装备牌？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      await player.draw(2);
      const hasMyRed = player.countCards("he", (c) => get.color(c) === "red") > 0;
      const hasBoardEquip = game.hasPlayer((p) => p.countCards("e") > 0);
      if (!hasMyRed && !hasBoardEquip) return;

      const opts = [];
      if (hasMyRed) opts.push("重铸自己的一张红色牌");
      if (hasBoardEquip) opts.push("重铸场上一张装备牌");
      let mode = opts[0];
      if (opts.length > 1) {
        const pick = await player.chooseControl(opts).set("prompt", "烜烈：选择重铸目标").set("ai", () => {
          return game.hasPlayer((p) => p !== player && get.attitude(player, p) < 0 && p.countCards("e") > 0)
            ? "重铸场上一张装备牌"
            : "重铸自己的一张红色牌";
        }).forResult();
        mode = pick.control;
      }

      let recasted = false;
      if (mode === "重铸自己的一张红色牌") {
        const cr = await player.chooseCard("he", true, (c) => get.color(c) === "red", "烜烈：选择一张红色牌重铸").set("ai", (c) => 7 - get.value(c, player)).forResult();
        if (cr && cr.cards && cr.cards.length) {
          await player.loseToDiscardpile(cr.cards);
          recasted = true;
        }
      } else {
        const tr = await player.chooseTarget("烜烈：选择一名装备区有牌的角色，重铸其一张装备牌", true, (c, p, t) => t.countCards("e") > 0).set("ai", (t) => {
          return get.attitude(player, t) < 0 ? 8 : 1;
        }).forResult();
        if (tr && tr.targets && tr.targets.length) {
          const target = tr.targets[0];
          const pickEq = await player.choosePlayerCard(target, "e", true, "烜烈：选择要重铸的装备牌").forResult();
          if (pickEq && pickEq.links && pickEq.links.length) {
            await target.loseToDiscardpile(pickEq.links);
            recasted = true;
          }
        }
      }
      if (!recasted) return;

      const drawRes = await player.draw(1).forResult();
      const drawnCards = Array.isArray(drawRes) ? drawRes : (drawRes?.cards || []);
      const shown = drawnCards[0];
      if (!shown) return;
      await player.showCards([shown], `${get.translation(player)} 展示【烜烈】重铸获得的牌`);

      if (get.color(shown) === "red") {
        const slotLabels = [
          { slot: "equip1", num: 1, label: "武器区" },
          { slot: "equip2", num: 2, label: "防具区" },
          { slot: "equip5", num: 5, label: "宝物区" },
          { slot: "equip4", num: 4, label: "-1马区" },
          { slot: "equip3", num: 3, label: "+1马区" },
        ];
        const emptySlots = slotLabels.filter((s) => !player.getEquip(s.num));
        if (emptySlots.length > 0 && player.getCards("h").includes(shown)) {
          const pickSlot = emptySlots.length === 1
            ? { control: emptySlots[0].label }
            : await player.chooseControl(emptySlots.map((s) => s.label)).set("prompt", `烜烈：选择将【${get.translation(shown)}】置入哪个空置装备区`).set("ai", () => emptySlots[0].label).forResult();
          const chosen = emptySlots.find((s) => s.label === pickSlot.control) || emptySlots[0];
          shown._xymyVulcanSlot = chosen.slot;
          shown.classList.add(chosen.slot);
          await player.equip(shown);
          player.addSkill("xymy_xuanlie_mirror_mod");
          syncVulcanMirroredEquips(player);
          game.log(player, "将", shown, "置入了空置的", chosen.label);
        }
      } else if (get.color(shown) === "black") {
        const when = await player.chooseControl("这个回合内『熔心』失效", "你的下个回合内『熔心』失效").set("prompt", "烜烈：选择何时令【熔心】失效").set("ai", () => "这个回合内『熔心』失效").forResult();
        if (when.control.startsWith("这个回合")) {
          player.addTempSkill("xymy_rongxin_disabled", { global: "phaseAfter" });
          await checkVulcanRongxinState(player);
        } else {
          player.addSkill("xymy_rongxin_disable_next");
        }
      }
    },
  },
  xymy_xuanlie_mirror_mod: {
    charlotte: true,
    mod: {
      attackRange(player, num) {
        const d = player.storage.xymy_xuanlie_dist;
        return d && d.attackFrom ? num - d.attackFrom : num;
      },
      globalFrom(from, to, dist) {
        const d = from.storage.xymy_xuanlie_dist;
        return d && d.globalFrom ? dist + d.globalFrom : dist;
      },
      globalTo(from, to, dist) {
        const d = to.storage.xymy_xuanlie_dist;
        return d && d.globalTo ? dist + d.globalTo : dist;
      },
    },
    trigger: { global: ["equipAfter", "loseAfter", "loseAsyncAfter"] },
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      // 离开装备区的非装备红牌清除临时栏位标记（正在 equip 过程中的离手事件除外）
      if (trigger.name === "lose" && trigger.type !== "equip" && trigger.cards) {
        for (const c of trigger.cards) {
          if (c._xymyVulcanSlot && get.position(c) !== "e") {
            c.classList.remove(c._xymyVulcanSlot);
            delete c._xymyVulcanSlot;
          }
        }
      }
      syncVulcanMirroredEquips(player);
    },
  },

  /* ========================================================================
   * 4. 断罪者（xymy_c004）：断罪……创世纪！ + 稳妥……降落？
   * ======================================================================== */
  xymy_duanzui: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      const suitBtns = [
        ["spade", "♠ 黑桃"],
        ["heart", "♥ 红桃"],
        ["club", "♣ 梅花"],
        ["diamond", "♦ 方块"],
      ];
      const pick = await player.chooseButton([
        "断罪……创世纪！：声明任意数量的花色（将进行 4-X 次判定）",
        [suitBtns, "textbutton"],
      ], [1, 4], true).set("ai", (btn) => {
        // AI 倾向声明 2 种花色以兼顾收益与爆发
        const sel = ui.selected.buttons ? ui.selected.buttons.length : 0;
        return sel < 2 ? 1 : 0;
      }).forResult();
      const declared = (pick && pick.links && pick.links.length) ? pick.links : ["spade", "heart"];
      const x = declared.length;
      const judgeTimes = Math.max(0, 4 - x);
      game.log(player, "发动【断罪……创世纪！】，声明了", declared.map((s) => get.translation(s)).join("、"), `，进行 ${judgeTimes} 次判定`);

      const judgedCards = [];
      const matchedSuits = new Set();
      for (let i = 0; i < judgeTimes; i++) {
        const j = await player.judge().forResult();
        if (j && j.card) judgedCards.push(j.card);
        if (j && j.suit && declared.includes(j.suit)) matchedSuits.add(j.suit);
      }

      const kinds = matchedSuits.size;
      game.log(player, `声明花色共出现 ${kinds} 种`);
      if (kinds === 0) {
        player.storage.xymy_duanzui_suits = declared;
        player.addTempSkill("xymy_duanzui_limit");
      } else if (kinds === 1) {
        const valid = judgedCards.filter((c) => get.itemtype(c) === "card");
        if (valid.length) await player.gain(valid, "gain2");
      } else {
        let left = 2 * x;
        while (left > 0 && game.hasPlayer((p) => p.countCards("he") > 0)) {
          const tr = await player.chooseTarget(
            `断罪……创世纪！：选择一名角色弃置其手牌或装备（剩余可弃置 ${left} 张，取消则结束）`,
            (c, p, t) => t.countCards("he") > 0
          ).set("ai", (t) => {
            return get.attitude(player, t) < 0 ? 7 : 0;
          }).forResult();
          if (!tr || !tr.bool || !tr.targets || !tr.targets.length) break;
          const target = tr.targets[0];
          const maxCan = Math.min(left, target.countCards("he"));
          const dr = await player.discardPlayerCard(target, "he", [1, maxCan], true).forResult();
          const discNum = (dr && dr.cards) ? dr.cards.length : 1;
          left -= discNum;
        }
      }
    },
    ai: {
      order: 7.5,
      result: { player: 2 },
    },
  },
  xymy_duanzui_limit: {
    mark: true,
    marktext: "罪",
    intro: {
      content(st, p) {
        const ss = (p.storage.xymy_duanzui_suits || []).map((s) => get.translation(s)).join("、");
        return `本回合仅能使用花色为【${ss}】的牌。`;
      },
    },
    mod: {
      cardEnabled(card, player) {
        const ss = player.storage.xymy_duanzui_suits;
        if (Array.isArray(ss) && ss.length && !ss.includes(get.suit(card))) return false;
      },
    },
    onremove(player) {
      delete player.storage.xymy_duanzui_suits;
    },
  },

  xymy_wentuo: {
    trigger: { global: "phaseEnd" },
    filter(event, player) {
      const acted = player.getHistory("useCard").length > 0 || player.getHistory("respond").length > 0;
      return acted && game.hasPlayer((p) => p.countCards("h") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("稳妥……降落？：是否展示所有有手牌的角色各一张手牌？").set("ai", () => {
        return player.hp > 2 || player.isDamaged();
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const holders = game.filterPlayer((p) => p.countCards("h") > 0).sortBySeat(_status.currentPhase || player);
      const shownEntries = [];
      for (const cur of holders) {
        if (!cur.countCards("h")) continue;
        let card = null;
        if (cur === player) {
          const r = await player.chooseCard("h", true, "稳妥……降落？：请选择展示自己的一张手牌").set("ai", (c) => (get.color(c) === "red" ? 8 : 2)).forResult();
          card = r && r.cards && r.cards[0];
        } else {
          // 盲选他人一张手牌展示
          const r = await player.choosePlayerCard(cur, "h", true, `稳妥……降落？：盲选展示${get.translation(cur)}的一张手牌`).forResult();
          card = r && r.links && r.links[0];
        }
        if (card) {
          await cur.showCards([card], `${get.translation(cur)} 展示手牌（稳妥……降落？）`);
          shownEntries.push({ owner: cur, card });
        }
      }
      if (!shownEntries.length) return;

      let redCnt = 0;
      let blackCnt = 0;
      const suitCnt = { spade: 0, heart: 0, club: 0, diamond: 0 };
      for (const e of shownEntries) {
        const col = get.color(e.card);
        const suit = get.suit(e.card);
        if (col === "red") redCnt++;
        else if (col === "black") blackCnt++;
        if (suitCnt[suit] !== undefined) suitCnt[suit]++;
      }

      const redPairs = Math.floor(redCnt / 2);
      const blackPairs = Math.floor(blackCnt / 2);
      const sameSuitPairs =
        Math.floor(suitCnt.spade / 2) +
        Math.floor(suitCnt.heart / 2) +
        Math.floor(suitCnt.club / 2) +
        Math.floor(suitCnt.diamond / 2);

      if (redPairs > 0) {
        await player.draw(redPairs);
        await player.recover(redPairs);
      }
      if (blackPairs > 0) {
        await player.loseHp(blackPairs * 2);
      }

      const maxUse = sameSuitPairs * 2;
      if (maxUse > 0 && player.isIn()) {
        const pool = shownEntries.map((e) => e.card);
        player.addTempSkill("xymy_wentuo_nodist", { global: "phaseAfter" });
        for (let used = 0; used < maxUse; used++) {
          if (!player.isIn()) break;
          const avail = pool.filter((c) => {
            const owner = get.owner(c);
            return owner && owner.getCards("h").includes(c) && player.hasUseTarget(c, false);
          });
          if (!avail.length) break;
          const pick = await player.chooseCardButton(
            avail,
            `稳妥……降落？：可不受距离限制使用展示牌（还可至多使用 ${maxUse - used} 张）`
          ).set("ai", (b) => get.value(b.link, player)).forResult();
          if (!pick || !pick.bool || !pick.links || !pick.links.length) break;
          const chosen = pick.links[0];
          const idx = pool.indexOf(chosen);
          if (idx >= 0) pool.splice(idx, 1);
          await player.chooseUseTarget(chosen, false, "nodistance");
        }
        player.removeSkill("xymy_wentuo_nodist");
      }
    },
  },
  xymy_wentuo_nodist: {
    charlotte: true,
    mod: {
      targetInRange() { return true; },
    },
  },
};

export const terraHymnTranslate = {
  // 埃拉托
  xymy_fuxian: "拂弦",
  xymy_fuxian_info: "一个回合开始时，你可令你的当前所有手牌于本回合可按如下规则转化：【杀】可以当作任意非延时类锦囊使用但不改变响应方式（仍以【闪】响应，不可无懈），反之亦然（仍以【无懈可击】响应）。转韵：你以此法使用全场本回合已使用过的牌名。",
  xymy_fuxian_convert: "拂弦",
  xymy_fuxian_convert_backup: "拂弦",
  xymy_fuxian_turn: "拂弦",
  xymy_yingxiongzange: "英雄赞歌",
  xymy_yingxiongzange_info: "韵律技，每回合限两次，有关：①体力值、手牌数、装备数三者有之一为全场最大的角色；②伤害类牌、转化牌、唯一目标牌有之一的牌的结算中，你可令未触发此技能的角色横置，若已横置则其不可响应此牌，若有关你或你已横置，你摸两张牌。",

  // 帕拉斯
  xymy_shanchuan: "山川的酿造",
  xymy_shanchuan_use: "山川的酿造",
  xymy_shanchuan_dmg: "山川的酿造",
  xymy_shanchuan_effect: "山川的酿造",
  xymy_shanchuan_info: "出牌阶段或你受到伤害后，你可将任意张黑色牌视为一张【酒】使用，若其中包含：基本牌，你恢复1点体力；锦囊牌，你可将手牌数调整至体力上限；装备牌，你弃置场上一张牌。乘势：你可将一张手牌当作一张不受距离限制的神【杀】使用（造成伤害后可扣除受伤角色1点体力上限）。",
  xymy_yingyong: "英勇的祝福",
  xymy_yingyong_grant: "英勇的祝福（酿造）",
  xymy_yingyong_buff: "英勇的祝福（增伤）",
  xymy_yingyong_info: "一名角色的回合开始时，你可令其选择是否令你摸两张牌，并于其下回合结束前获得「山川的酿造」；若其已拥有，这个回合其造成和受到的伤害+1。",

  // 火神
  xymy_rongxin: "熔心",
  xymy_rongxin_convert: "熔心",
  xymy_rongxin_convert_backup: "熔心",
  xymy_rongxin_immune: "熔心",
  xymy_rongxin_equip: "熔心",
  xymy_rongxin_disabled: "熔心（失效中）",
  xymy_rongxin_disable_next: "熔心（下回合失效）",
  xymy_rongxin_info: "锁定技，你的【桃】和【桃园结义】均视为不受距离次数限制的火【杀】或【火攻】，你体力上限不小于10时你不会成为其他角色技能或多目标牌的目标；你使用装备牌时可令一名其他角色交给你一张红色牌；此技能失效时你摸三张牌并增加1点实勾玉。",
  xymy_xuanlie: "烜烈",
  xymy_xuanlie_mirror_mod: "烜烈（同槽映射）",
  xymy_xuanlie_info: "回合技，你受到伤害后，可以摸两张牌后重铸一张红色牌或场上一张装备牌，然后你展示获得的牌：红色，你将之置入你空置装备区（若场上相同区域装备牌存在，该牌拥有所有与之相同区域装备的效果）；黑色，这个回合或你的下个回合内「熔心」失效。",

  // 断罪者
  xymy_duanzui: "断罪……创世纪！",
  xymy_duanzui_limit: "断罪（限花色）",
  xymy_duanzui_info: "出牌阶段限一次，你可声明任意数量的花色并进行4-X次判定，根据判定牌中你声明花色出现种数，你：0，本回合仅能使用声明花色的牌；1，获得判定牌；2，弃置任意名角色共至多2X张牌（手牌或装备）。（X为声明数量）",
  xymy_wentuo: "稳妥……降落？",
  xymy_wentuo_nodist: "稳妥……降落？",
  xymy_wentuo_info: "你使用或打出过牌的回合结束后，你可盲选展示所有有手牌的角色各一张手牌，每展示两张红色牌，你摸一张牌并恢复一点体力；每展示两张黑色牌，你失去两点体力；每展示两张相同花色的牌，你可于结算后不受距离限制的使用至多两张展示牌。",
};

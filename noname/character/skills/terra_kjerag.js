import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉 · 极寒山脉（4名武将完整技能实现）
 * - 凛御银灰（xymy_c015）：周旋的谋略、变革已至
 * - 极光（xymy_c016）：人工降雪、盾用摄制模块
 * - 初雪（xymy_c017）：风雪将至、自然震慑
 * - 锏（xymy_c018）：天生的武者、活着的传奇
 */

const SINGLE_DAMAGE_NAMES = [
  "sha", "juedou", "huogong", "xymy_shuiyan", "xymy_chuqibuyi",
  "xymy_rot_chenhuodajie", "xymy_rot_xiaolicangdao", "xymy_rot_dajiang",
];

const DAMAGE_CLASS_NAMES = new Set([
  "sha", "jiu", "juedou", "nanman", "wanjian", "jiedao", "shandian", "huogong",
  "xymy_fulei", "xymy_huoshaolianying", "xymy_shuiyan", "xymy_chuqibuyi",
  "xymy_rot_chenhuodajie", "xymy_rot_xiaolicangdao", "xymy_rot_dajiang", "xymy_rot_zhushenhuanghun",
]);

function isDamageClassCard(card) {
  if (!card) return false;
  const name = get.name(card);
  if (DAMAGE_CLASS_NAMES.has(name)) return true;
  const sub = get.subtype(card);
  if (sub === "equip1" || sub === "equip4") return true;
  return Boolean(get.tag(card, "damage"));
}

function getAllSingleDamageVCards() {
  const list = [
    ["基本", "", "sha"],
    ["基本", "", "sha", "fire"],
    ["基本", "", "sha", "thunder"],
    ["基本", "", "sha", "stab"],
  ];
  for (const name of SINGLE_DAMAGE_NAMES) {
    if (name === "sha") continue;
    if (lib.card && lib.card[name] && (lib.inpile?.includes(name) || name.startsWith("xymy_"))) {
      list.push(["锦囊", "", name]);
    }
  }
  return list;
}

function getAllNonDamageTricksAndBasics() {
  const list = [];
  const seen = new Set();
  for (const name of (lib.inpile || [])) {
    if (seen.has(name)) continue;
    const info = lib.card && lib.card[name];
    if (!info || info.notarget || info.type === "equip" || info.type === "xymy_blessing") continue;
    if (isDamageClassCard({ name })) continue;
    if (["shan", "wuxie", "xymy_shanshan", "xymy_jinchan", "xymy_rot_du", "xymy_rot_meiyun", "xymy_rot_yuxing"].includes(name)) continue;
    seen.add(name);
    list.push([info.type === "basic" ? "基本" : "锦囊", "", name]);
  }
  return list;
}

// 极光【人工降雪】①/② 失效瞬间触发：②失效获1护甲；①失效弃置一名角色1张牌
async function triggerAuroraDisableBonus(player, disabledOption) {
  if (!player || !player.isIn() || !player.hasSkill("xymy_rengongjiangxue")) return;
  if (disabledOption === 2) {
    await player.changeHujia(1);
    game.log(player, "的【人工降雪】②项失效，获得1点护甲");
  } else if (disabledOption === 1) {
    if (game.hasPlayer((p) => p.countCards("he") > 0)) {
      const tr = await player.chooseTarget(
        "人工降雪①项失效：选择一名角色弃置其一张牌（手牌或装备）",
        true,
        (c, p, t) => t.countCards("he") > 0
      ).set("ai", (t) => (get.attitude(player, t) < 0 ? 7 : 0)).forResult();
      if (tr && tr.targets && tr.targets.length) {
        await player.discardPlayerCard(tr.targets[0], "he", true);
      }
    }
  }
}

// 极光【盾用摄制模块】周始：你与当前回合角色所有技能本回合失效后，视为使用1张不可被响应的单体伤害类牌
async function triggerAuroraZhoushi(player) {
  if (!player || !player.isIn()) return;
  game.log(player, "触发【盾用摄制模块】周始！");
  const targets = [player];
  if (_status.currentPhase && _status.currentPhase.isIn() && _status.currentPhase !== player) {
    targets.push(_status.currentPhase);
  }
  for (const t of targets) {
    t.addTempSkill("xymy_aurora_zhoushi_seal", { global: "phaseAfter" });
  }
  const choices = getAllSingleDamageVCards();
  const pick = await player.chooseButton([
    "盾用摄制模块 · 周始：选择视为使用的一张不可被响应的单体伤害类牌",
    [choices, "vcard"],
  ], true).set("ai", (btn) => {
    const nm = btn.link[2];
    if (nm === "juedou" || nm === "xymy_shuiyan") return 8;
    if (nm === "sha") return 7;
    return 5;
  }).forResult();
  if (pick && pick.links && pick.links.length) {
    const [, , name, nature] = pick.links[0];
    const vcard = { name, nature, isCard: false, storage: { xymyAuroraUnresp: true } };
    const next = player.chooseUseTarget(vcard, false);
    if (next) await next;
  }
}

// 判断银灰某个阶段“本无需执行或已被跳过”
function isSilverashPhaseUnavailable(player, phaseName) {
  if (!player) return false;
  const skipped = player.storage.xymy_sa_skip_next || {};
  if (skipped[phaseName]) return true;
  if (phaseName === "phaseJudge" && player.countCards("j") === 0) return true;
  if (phaseName === "phaseDiscard" && player.countCards("h") <= player.getHandcardLimit()) return true;
  return false;
}

export const terraKjeragSkills = {
  /* ========================================================================
   * 1. 凛御银灰（xymy_c015）：周旋的谋略 + 变革已至
   * ======================================================================== */
  xymy_zhouxuan: {
    enable: ["chooseToUse", "chooseToRespond"],
    filter(event, player) {
      const mapping = [
        { phase: "phaseJudge", vcard: { name: "shan", isCard: false } },
        { phase: "phaseDraw", vcard: { name: "xymy_zhijizhibi", isCard: false } },
        { phase: "phaseUse", vcard: { name: "sha", nature: "stab", isCard: false } },
        { phase: "phaseDiscard", vcard: { name: "xymy_dongzhu", isCard: false } },
      ];
      return mapping.some((m) => {
        if (!event.filterCard || !event.filterCard(m.vcard, player, event)) return false;
        if (isSilverashPhaseUnavailable(player, m.phase)) {
          return player.countCards("he") > 0;
        }
        return true;
      });
    },
    chooseButton: {
      dialog(event, player) {
        const mapping = [
          { phase: "phaseJudge", label: "判定阶段", entry: ["基本", "", "shan"] },
          { phase: "phaseDraw", label: "摸牌阶段", entry: ["锦囊", "", "xymy_zhijizhibi"] },
          { phase: "phaseUse", label: "出牌阶段", entry: ["基本", "", "sha", "stab"] },
          { phase: "phaseDiscard", label: "弃牌阶段", entry: ["锦囊", "", "xymy_dongzhu"] },
        ];
        const list = [];
        for (const m of mapping) {
          const vc = { name: m.entry[2], nature: m.entry[3], isCard: false };
          if (!event.filterCard || !event.filterCard(vc, player, event)) continue;
          if (isSilverashPhaseUnavailable(player, m.phase) && player.countCards("he") === 0) continue;
          list.push(m.entry);
        }
        return ui.create.dialog("周旋的谋略：跳过下个对应阶段（若无需执行或已跳过则弃1牌）使用或打出对应牌", [list, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        const vc = { name: button.link[2], nature: button.link[3], isCard: false };
        return evt.filterCard && evt.filterCard(vc, player, evt);
      },
      check(button) {
        const nm = button.link[2];
        if (nm === "xymy_dongzhu" || nm === "xymy_zhijizhibi") return 8;
        if (nm === "shan") return 7;
        if (nm === "sha") return 6;
        return 4;
      },
      backup(links, player) {
        const p = player || _status.event.player;
        const [, , name, nature] = links[0];
        const phaseByCard = {
          shan: "phaseJudge",
          xymy_zhijizhibi: "phaseDraw",
          sha: "phaseUse",
          xymy_dongzhu: "phaseDiscard",
        };
        const phaseName = phaseByCard[name];
        const needDiscard = isSilverashPhaseUnavailable(p, phaseName);
        return {
          viewAs: { name, nature },
          filterCard: needDiscard ? true : () => false,
          selectCard: needDiscard ? 1 : -1,
          position: "he",
          check(card) {
            return 7 - get.value(card);
          },
          async precontent(event, trigger, player2) {
            if (!needDiscard && player2) {
              player2.storage.xymy_sa_skip_next = player2.storage.xymy_sa_skip_next || {};
              player2.storage.xymy_sa_skip_next[phaseName] = true;
              player2.markSkill("xymy_zhouxuan_skip");
              game.log(player2, "发动【周旋的谋略】，将跳过下个", get.translation(phaseName));
            }
          },
        };
      },
    },
    group: ["xymy_zhouxuan_skip"],
    ai: {
      respondShan: true,
      respondSha: true,
      skillTagFilter(player, tag) {
        if (tag === "respondShan") return !isSilverashPhaseUnavailable(player, "phaseJudge") || player.countCards("he") > 0;
        if (tag === "respondSha") return !isSilverashPhaseUnavailable(player, "phaseUse") || player.countCards("he") > 0;
        return false;
      },
    },
  },
  xymy_zhouxuan_skip: {
    marktext: "谋",
    intro: {
      content(st, p) {
        const map = p.storage.xymy_sa_skip_next || {};
        const names = Object.keys(map).filter((k) => map[k]).map((k) => get.translation(k));
        return names.length ? "下个将被跳过的阶段：" + names.join("、") : "无";
      },
    },
    trigger: { player: ["phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore"] },
    forced: true,
    filter(event, player) {
      const map = player.storage.xymy_sa_skip_next || {};
      return Boolean(map[event.name]);
    },
    async content(event, trigger, player) {
      delete player.storage.xymy_sa_skip_next[trigger.name];
      if (!Object.values(player.storage.xymy_sa_skip_next).some(Boolean)) {
        player.unmarkSkill("xymy_zhouxuan_skip");
      }
      trigger.cancel();
      trigger.skipped = true;
      trigger._xymySilverashSkipped = true;
      game.log(player, "因【周旋的谋略】跳过了", get.translation(trigger.name));
    },
  },

  // 变革已至：追踪每个额定阶段是否执行了实质效果，并在未执行效果或被跳过时触发
  _xymy_biange_track: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: ["phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore"] },
    priority: 100,
    forced: true,
    silent: true,
    async content(event, trigger) {
      if (trigger._xymyFromBiange) return;
      trigger._xymySnapBefore = {
        judgeCnt: trigger.player.countCards("j"),
        useCnt: trigger.player.getHistory("useCard").length,
        gainCnt: trigger.player.getHistory("gain").length,
        loseCnt: trigger.player.getHistory("lose").length,
      };
    },
  },
  xymy_biange: {
    trigger: {
      global: [
        "phaseJudgeAfter", "phaseJudgeSkipped",
        "phaseDrawAfter", "phaseDrawSkipped",
        "phaseUseAfter", "phaseUseSkipped",
        "phaseDiscardAfter", "phaseDiscardSkipped",
      ],
    },
    filter(event, player) {
      if (event._xymyFromBiange || event._xymyBiangeHandled) return false;
      const cur = event.player;
      if (!cur || !cur.isIn()) return false;
      const wasSkipped = Boolean(event.skipped || event._xymySilverashSkipped || event.cancelled);
      if (wasSkipped) return true;
      const snap = event._xymySnapBefore;
      if (!snap) return false;
      if (event.name === "phaseJudge") return snap.judgeCnt === 0;
      if (event.name === "phaseDraw") return cur.getHistory("gain").length === snap.gainCnt;
      if (event.name === "phaseUse") return cur.getHistory("useCard").length === snap.useCnt;
      if (event.name === "phaseDiscard") return cur.getHistory("lose").length === snap.loseCnt;
      return false;
    },
    async cost(event, trigger, player) {
      const cur = trigger.player;
      const pName = get.translation(trigger.name);
      const opts = cur === player
        ? [`自己额外执行${pName}`, "cancel2"]
        : [`令自己调整手牌至${get.translation(cur)}并执行${pName}`, `令${get.translation(cur)}调整手牌至自己并执行${pName}`, "cancel2"];
      const pick = await player.chooseControl(opts).set("prompt", `变革已至（${pName}未执行或被跳过）：是否发动？`).set("ai", () => {
        if (trigger.name === "phaseDraw" || trigger.name === "phaseUse") {
          return opts[0];
        }
        return "cancel2";
      }).forResult();
      event.result = { bool: Boolean(pick && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      trigger._xymyBiangeHandled = true;
      const cur = trigger.player;
      const execPlayer = event.cost_data.startsWith("令自己") || event.cost_data.startsWith("自己") ? player : cur;
      const otherPlayer = execPlayer === player ? cur : player;

      // 调整执行角色手牌数至另一方
      if (execPlayer !== otherPlayer) {
        const diff = otherPlayer.countCards("h") - execPlayer.countCards("h");
        if (diff > 0) await execPlayer.draw(diff);
        else if (diff < 0) await execPlayer.chooseToDiscard("h", -diff, true);
      }

      // 额外执行对应阶段
      const method = trigger.name;
      if (typeof execPlayer[method] === "function") {
        const nextPhase = execPlayer[method]();
        nextPhase._xymyFromBiange = true;
        await nextPhase;
      }

      // 然后另一方可以从手牌对执行角色使用一张【杀】（需够距离且手牌有杀；若是本人则不能杀自己）
      if (otherPlayer !== execPlayer && otherPlayer.isIn() && execPlayer.isIn()) {
        const hasSha = otherPlayer.getCards("h", (c) => get.name(c) === "sha" && otherPlayer.canUse(c, execPlayer));
        if (hasSha.length > 0) {
          await otherPlayer.chooseToUse({
            prompt: `变革已至：是否从手牌对${get.translation(execPlayer)}使用一张【杀】？`,
            filterCard(c, p) {
              return get.position(c) === "h" && get.name(c) === "sha" && p.canUse(c, execPlayer);
            },
            filterTarget(c, p, t) {
              return t === execPlayer;
            },
            selectTarget: -1,
          });
        }
      }
    },
  },

  /* ========================================================================
   * 2. 极光（xymy_c016）：人工降雪 + 盾用摄制模块
   * ======================================================================== */
  xymy_rengongjiangxue: {
    enable: "phaseUse",
    usable: 2,
    mod: {
      playerEnabled(card, player, target) {
        if (card?.storage?.xymyAuroraNonDmg && target && target.hp > player.hp) {
          return false;
        }
      },
    },
    filter(event, player) {
      if (player.countCards("h") === 0) return false;
      const opt1Disabled = Boolean(player.storage.xymy_aurora_opt1_disabled);
      const opt2Disabled = Boolean(player.storage.xymy_aurora_opt2_disabled);
      return !opt1Disabled || !opt2Disabled;
    },
    chooseButton: {
      dialog(event, player) {
        const opt1Disabled = Boolean(player.storage.xymy_aurora_opt1_disabled);
        const opt2Disabled = Boolean(player.storage.xymy_aurora_opt2_disabled);
        const list = [];
        if (!opt1Disabled) {
          for (const e of getAllSingleDamageVCards()) {
            const vc = { name: e[2], nature: e[3] || "ice", isCard: false, storage: { xymyIceEnchant: true } };
            if (event.filterCard && event.filterCard(vc, player, event)) list.push([e[0], "", e[2], e[3] || "ice"]);
          }
        }
        if (!opt2Disabled) {
          for (const e of getAllNonDamageTricksAndBasics()) {
            const vc = { name: e[2], isCard: false, storage: { xymyAuroraNonDmg: true } };
            if (event.filterCard && event.filterCard(vc, player, event)) list.push(e);
          }
        }
        return ui.create.dialog("人工降雪：选择要转化的牌名", [list, "vcard"]);
      },
      filter(button, player) {
        const evt = _status.event.getParent();
        const isDmg = isDamageClassCard({ name: button.link[2] });
        const vc = {
          name: button.link[2],
          nature: button.link[3],
          isCard: false,
          storage: isDmg ? { xymyIceEnchant: true } : { xymyAuroraNonDmg: true },
        };
        return evt.filterCard && evt.filterCard(vc, player, evt);
      },
      check(button) {
        const nm = button.link[2];
        if (nm === "wuzhong" || nm === "xymy_dongzhu" || nm === "tao") return 8;
        if (nm === "juedou" || nm === "sha" || nm === "xymy_shuiyan") return 7;
        return 4;
      },
      backup(links) {
        const [, , name, nature] = links[0];
        const isDmg = isDamageClassCard({ name });
        return {
          filterCard: true,
          selectCard: 1,
          position: "h",
          check(card) {
            return 7 - get.value(card);
          },
          viewAs: {
            name,
            nature: isDmg ? (nature || "ice") : undefined,
            storage: isDmg ? { xymyIceEnchant: true } : { xymyAuroraNonDmg: true },
          },
        };
      },
    },
    group: ["xymy_rengongjiangxue_turn"],
  },
  // 极光转韵：造成或受到伤害后切换韵律 ①↔②，并触发对应失效项的收益（弃1牌/获1护甲）与周始
  xymy_rengongjiangxue_turn: {
    trigger: { source: "damageSource", player: "damageEnd" },
    forced: true,
    silent: true,
    filter(event) {
      return !event._xymyAuroraTurned;
    },
    async content(event, trigger, player) {
      trigger._xymyAuroraTurned = true;
      const prev = player.storage.xymy_aurora_rhythm ? 1 : 0;
      const next = prev === 0 ? 1 : 0;
      player.storage.xymy_aurora_rhythm = next;
      player.markSkill("xymy_shezhi");
      game.log(player, "【人工降雪】转韵，【盾用摄制模块】切换至", next === 0 ? "①" : "②");

      // 转韵切换失效项
      if (next === 0) {
        player.storage.xymy_aurora_opt1_disabled = false;
        player.storage.xymy_aurora_opt2_disabled = true;
        player.storage.xymy_aurora_visited1 = true;
        player.storage.xymy_aurora_zhoushi_done = false;
        await triggerAuroraDisableBonus(player, 2);
      } else {
        player.storage.xymy_aurora_opt1_disabled = true;
        player.storage.xymy_aurora_opt2_disabled = false;
        await triggerAuroraDisableBonus(player, 1);
        if (player.storage.xymy_aurora_visited1 && !player.storage.xymy_aurora_zhoushi_done) {
          player.storage.xymy_aurora_zhoushi_done = true;
          await triggerAuroraZhoushi(player);
        }
      }
    },
  },
  // 全局冰属性附魔效果（对非杀伤害类牌同样生效：造成伤害时可防止伤害并依次弃置目标两张牌）
  _xymy_ice_enchant_eff: {
    charlotte: true,
    superCharlotte: true,
    trigger: { source: "damageBegin2" },
    filter(event) {
      if (!event.card || !event.card.storage?.xymyIceEnchant) return false;
      if (event.card.name === "sha" && event.hasNature("ice")) return false; // 冰杀由引擎自带处理，避免重复
      return event.player && event.player.isIn() && event.player.countCards("he") > 0;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`冰属性附魔：是否防止对${get.translation(trigger.player)}的伤害，改为依次弃置其至多两张牌？`).set("ai", () => {
        return trigger.player.countCards("he") >= 2 && trigger.num === 1;
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      trigger.cancel();
      for (let i = 0; i < 2; i++) {
        if (trigger.player.isIn() && trigger.player.countCards("he") > 0) {
          await player.discardPlayerCard(trigger.player, "he", true);
        }
      }
    },
  },
  _xymy_aurora_unresp_hit: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "useCard2" },
    forced: true,
    silent: true,
    filter(event) { return Boolean(event.card?.storage?.xymyAuroraUnresp); },
    async content(event, trigger) {
      trigger.directHit.addArray(game.filterPlayer());
      trigger.nowuxie = true;
    },
  },

  xymy_shezhi: {
    locked: true,
    mark: true,
    marktext: "盾",
    intro: {
      content(st, p) {
        return p.storage.xymy_aurora_rhythm
          ? "当前韵律：②（你回合内他角暗置牌不可用，人工降雪①项失效）"
          : "当前韵律：①（你回合内他角非锁定技失效，人工降雪②项失效）";
      },
    },
    trigger: { player: "phaseBegin" },
    forced: true,
    async content(event, trigger, player) {
      const drawRes = await player.draw(2).forResult();
      const cards = Array.isArray(drawRes) ? drawRes : (drawRes?.cards || []);
      if (cards.length) {
        lib.xymyRevealHand(player, cards);
        await player.showCards(cards, `${get.translation(player)} 明置摸到的两张牌（盾用摄制模块）`);
      }
      player.addTempSkill("xymy_shezhi_turn_active", { player: "phaseAfter" });
      const state = player.storage.xymy_aurora_rhythm ? 1 : 0;
      if (state === 0) {
        player.storage.xymy_aurora_opt1_disabled = false;
        player.storage.xymy_aurora_opt2_disabled = true;
        player.storage.xymy_aurora_visited1 = true;
        player.storage.xymy_aurora_zhoushi_done = false;
        await triggerAuroraDisableBonus(player, 2);
      } else {
        player.storage.xymy_aurora_opt1_disabled = true;
        player.storage.xymy_aurora_opt2_disabled = false;
        await triggerAuroraDisableBonus(player, 1);
        if (player.storage.xymy_aurora_visited1 && !player.storage.xymy_aurora_zhoushi_done) {
          player.storage.xymy_aurora_zhoushi_done = true;
          await triggerAuroraZhoushi(player);
        }
      }
    },
  },
  xymy_shezhi_turn_active: {
    global: "xymy_shezhi_global_eff",
    init(player) {
      for (const p of game.filterPlayer((cur) => cur !== player)) {
        p.addSkillBlocker("xymy_shezhi_global_eff");
      }
    },
    onremove(player) {
      for (const p of game.filterPlayer()) {
        p.removeSkillBlocker("xymy_shezhi_global_eff");
      }
      player.storage.xymy_aurora_opt1_disabled = false;
      player.storage.xymy_aurora_opt2_disabled = false;
    },
  },
  xymy_shezhi_global_eff: {
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      if (skill === "xymy_shezhi_global_eff") return false;
      const cur = _status.currentPhase;
      if (!cur || cur === player || !cur.hasSkill("xymy_shezhi_turn_active", null, false, false)) return false;
      if (cur.storage.xymy_aurora_rhythm) return false; // ① 态才封锁非锁定技
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte || info.equipSkill) return false;
      // 保留锁定技（locked / forced），封锁非锁定技
      if (info.locked || info.forced) return false;
      return true;
    },
    mod: {
      cardEnabled(card, player) {
        const cur = _status.currentPhase;
        if (!cur || cur === player || !cur.hasSkill("xymy_shezhi_turn_active")) return;
        if (!cur.storage.xymy_aurora_rhythm) return; // ② 态才禁暗置牌
        if (get.position(card) === "h" && !(card.hasGaintag && card.hasGaintag("xymy_mingzhi"))) return false;
      },
    },
  },
  xymy_aurora_zhoushi_seal: {
    mark: true,
    marktext: "封",
    intro: { content: "本回合所有技能失效（极光·周始）。" },
    init(player, skill) { player.addSkillBlocker(skill); },
    onremove(player, skill) { player.removeSkillBlocker(skill); },
    skillBlocker(skill) {
      if (skill === "xymy_aurora_zhoushi_seal") return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte) return false;
      return true;
    },
  },

  /* ========================================================================
   * 3. 初雪（xymy_c017）：风雪将至 + 自然震慑
   * ======================================================================== */
  xymy_fengxue: {
    usable: 2,
    trigger: { player: "useCard2" },
    filter(event, player) {
      if (!event.card || event.card.type === "equip") return false;
      return game.hasPlayer((p) => {
        const hasOpen = p.countCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")) > 0;
        const noArmor = !p.getEquip(2);
        return hasOpen || noArmor;
      });
    },
    async cost(event, trigger, player) {
      const origCount = Math.max(1, (trigger.targets && trigger.targets.length) || 1);
      const isEligible = (p) => p.countCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")) > 0 || !p.getEquip(2);
      const eligCount = game.countPlayer(isEligible);
      const maxPick = Math.min(origCount, eligCount);
      const res = await player.chooseTarget(
        `风雪将至：是否令【${get.translation(trigger.card)}】不可被响应，并重选至多 ${maxPick} 名（有明置牌或无防具）的目标（可含自己）？`,
        [1, maxPick],
        (c, p, t) => isEligible(t)
      ).set("ai", (t) => {
        const eff = get.effect(t, trigger.card, player, player);
        return eff > 0 ? 7 : 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool), targets: res?.targets || [] };
    },
    async content(event, trigger, player) {
      trigger.targets.length = 0;
      trigger.targets.addArray(event.targets);
      trigger.directHit.addArray(game.filterPlayer());
      trigger.nowuxie = true;
      const bonus = event.targets.some((t) => {
        if (t === player) return true;
        const hasOpen = t.countCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_mingzhi")) > 0;
        const noArmor = !t.getEquip(2);
        return hasOpen && noArmor;
      });
      if (bonus) {
        trigger._xymyFengxueDraw = player;
      }
    },
  },
  _xymy_fengxue_after_draw: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "useCardAfter" },
    forced: true,
    silent: true,
    filter(event) { return Boolean(event._xymyFengxueDraw && event._xymyFengxueDraw.isIn()); },
    async content(event, trigger) {
      await trigger._xymyFengxueDraw.draw(2);
    },
  },

  xymy_ziranzhenshe: {
    usable: 1,
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      const src = event.player;
      if (!src || src === player || !src.isIn()) return false;
      return src.hp >= player.hp || src.countCards("e") >= player.countCards("e");
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(
        `自然震慑（回合技）：是否将【${get.translation(trigger.card)}】所有目标改为你与${get.translation(trigger.player)}，且仅能由你与其以明置黑色手牌响应？`
      ).set("ai", () => get.effect(player, trigger.card, trigger.player, player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const parent = trigger.getParent("useCard");
      const src = trigger.player;
      if (parent && parent.targets) {
        parent.targets.length = 0;
        parent.targets.add(player);
        parent.targets.add(src);
        parent.nowuxie = true;
        parent._xymyZiranBlackResp = [player, src];
        game.log(player, "发动【自然震慑】，目标改为", [player, src], "，仅能以明置黑色手牌响应！");
      }
    },
  },
  _xymy_ziran_black_resp: {
    charlotte: true,
    superCharlotte: true,
    trigger: { target: "useCardToBefore" },
    priority: 50,
    forced: true,
    silent: true,
    filter(event, player) {
      const parent = event.getParent("useCard");
      return Boolean(parent && Array.isArray(parent._xymyZiranBlackResp) && parent._xymyZiranBlackResp.includes(player));
    },
    async content(event, trigger, player) {
      const parent = trigger.getParent("useCard");
      // 禁常规响应，改为仅允许明置一张未明置的黑色手牌响应以令此牌对自己无效
      parent.directHit.add(player);
      const blacks = player.getCards("h", (c) => get.color(c) === "black" && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")));
      if (!blacks.length) return;
      const pick = await player.chooseCard(
        "h",
        (c) => get.color(c) === "black" && !(c.hasGaintag && c.hasGaintag("xymy_mingzhi")),
        `自然震慑：是否明置一张黑色手牌以响应并抵消【${get.translation(trigger.card)}】？`
      ).set("ai", (c) => (get.effect(player, trigger.card, trigger.player, player) < 0 ? 7 : 0)).forResult();
      if (pick && pick.bool && pick.cards && pick.cards.length) {
        lib.xymyRevealHand(player, pick.cards);
        await player.showCards(pick.cards, `${get.translation(player)} 明置黑色手牌响应【自然震慑】`);
        trigger.cancel();
      }
    },
  },

  /* ========================================================================
   * 4. 锏（xymy_c018）：天生的武者 + 活着的传奇
   * ======================================================================== */
  xymy_wuzhe: {
    locked: true,
    mod: {
      // 防具栏改为武器栏：禁止任何防具牌使用于锏
      targetEnabled(card, player, target) {
        const info = lib.card && lib.card[get.name(card)];
        if (info && (info.subtype === "equip2" || (Array.isArray(info.subtypes) && info.subtypes.includes("equip2")))) {
          return false;
        }
      },
      cardEnabled(card, player) {
        const info = lib.card && lib.card[card.name];
        if (info && (info.subtype === "equip2" || (Array.isArray(info.subtypes) && info.subtypes.includes("equip2")))) {
          return false;
        }
        // 所有锦囊牌（含延时锦囊）均视为刺【杀】，不可当原锦囊使用
        const t = get.type(card);
        if ((t === "trick" || t === "delay") && !card.storage?.fromWuzhe) return false;
      },
      cardRespondable(card) {
        const t = get.type(card);
        if ((t === "trick" || t === "delay") && !card.storage?.fromWuzhe) return false;
      },
      // 每回合造成伤害前使用【杀】无次数限制
      cardUsable(card, player, num) {
        if (card.name === "sha" && player.getHistory("sourceDamage").length === 0) return Infinity;
      },
      // 锦囊转化的刺【杀】无视距离
      targetInRange(card) {
        if (card?.storage?.fromWuzhe) return true;
      },
      // 双武器取最大攻击范围
      attackRangeBase(player) {
        let best = 1;
        const eqs = player.getVCards ? player.getVCards("e") : player.getCards("e");
        for (const c of eqs) {
          const info = lib.card && lib.card[c.name];
          if (info && info.subtype === "equip1") {
            const range = info.distance && typeof info.distance.attackFrom === "number" ? 1 - info.distance.attackFrom : 1;
            if (range > best) best = range;
          }
        }
        return best;
      },
    },
    group: ["xymy_wuzhe_dual_enter", "xymy_wuzhe_dual_leave", "xymy_wuzhe_dmg", "xymy_wuzhe_trick_sha"],
  },
  // 锏装备武器时：若1号武器栏已有且2号防具栏空置，自动置入2号栏位（实现双武器共存！）
  xymy_wuzhe_dual_enter: {
    locked: true,
    trigger: { player: "equipBefore" },
    forced: true,
    silent: true,
    filter(event) {
      const c = event.card;
      const info = c && lib.card && lib.card[c.name];
      return Boolean(info && info.subtype === "equip1");
    },
    async content(event, trigger, player) {
      const c = trigger.card;
      const w1 = player.getEquip(1);
      const w2 = player.getEquip(2);
      if (w1 && !w2) {
        c._xymyVulcanSlot = "equip2";
        c.classList.add("equip2");
      } else if (w1 && w2) {
        const pick = await player.chooseControl(`替换【${get.translation(w1)}】`, `替换【${get.translation(w2)}】`).set("prompt", "天生的武者：武器栏已满，选择要替换的武器").set("ai", () => `替换【${get.translation(w1)}】`).forResult();
        if (pick && pick.control && pick.control.includes(get.translation(w2))) {
          c._xymyVulcanSlot = "equip2";
          c.classList.add("equip2");
        }
      }
    },
  },
  xymy_wuzhe_dual_leave: {
    locked: true,
    trigger: { player: "loseAfter" },
    forced: true,
    silent: true,
    filter(event) {
      if (event.type === "equip") return false;
      return Boolean(event.cards && event.cards.some((c) => c._xymyVulcanSlot));
    },
    async content(event, trigger) {
      for (const c of trigger.cards) {
        if (c._xymyVulcanSlot && get.position(c) !== "e") {
          c.classList.remove(c._xymyVulcanSlot);
          delete c._xymyVulcanSlot;
        }
      }
    },
  },
  xymy_wuzhe_dmg: {
    locked: true,
    trigger: { source: "damageBegin1" },
    forced: true,
    filter(event, player) {
      const countOffense = (p) => {
        const eqs = p.getVCards ? p.getVCards("e") : p.getCards("e");
        return eqs.filter((c) => {
          const info = lib.card && lib.card[c.name];
          return info && (info.subtype === "equip1" || info.subtype === "equip4");
        }).length;
      };
      return countOffense(event.player) < countOffense(player);
    },
    async content(event, trigger) {
      trigger.num++;
    },
  },
  xymy_wuzhe_trick_sha: {
    locked: true,
    enable: ["chooseToUse", "chooseToRespond"],
    position: "h",
    filterCard(card) {
      const t = get.type(card);
      return t === "trick" || t === "delay";
    },
    viewAs: { name: "sha", nature: "stab", storage: { fromWuzhe: true } },
    viewAsFilter(player) {
      return player.countCards("h", (c) => get.type(c) === "trick" || get.type(c) === "delay") > 0;
    },
    prompt: "天生的武者：将一张锦囊牌视为无视距离的刺【杀】使用或打出",
    check(card) { return 7 - get.value(card); },
    ai: {
      respondSha: true,
      skillTagFilter(player) {
        return player.countCards("h", (c) => get.type(c) === "trick" || get.type(c) === "delay") > 0;
      },
    },
  },

  xymy_chuanqi: {
    locked: true,
    group: ["xymy_chuanqi_gain", "xymy_chuanqi_end"],
  },
  xymy_chuanqi_gain: {
    locked: true,
    trigger: { player: "damageEnd" },
    forced: true,
    filter(event) { return event.num > 0; },
    async content(event, trigger, player) {
      await player.changeHujia(trigger.num);
      player.storage.xymy_chuanqi_armor = (player.storage.xymy_chuanqi_armor || 0) + trigger.num;
    },
  },
  xymy_chuanqi_end: {
    locked: true,
    trigger: { global: "phaseEnd" },
    forced: true,
    async content(event, trigger, player) {
      const tmp = player.storage.xymy_chuanqi_armor || 0;
      const lost = Math.min(tmp, player.hujia || 0);
      player.storage.xymy_chuanqi_armor = 0;
      if (lost > 0) {
        await player.changeHujia(-lost);
        return;
      }
      // 未因此技能失去护甲：可将一张手牌当作弃牌堆中一张伤害类牌不受距离限制地使用之
      if (player.countCards("h") === 0) return;
      const discDmg = Array.from(ui.discardPile.childNodes).filter((c) => isDamageClassCard(c) && get.type(c) !== "equip");
      if (!discDmg.length) return;
      // 按牌名+属性去重展示，仅保留当前存在合法目标（无视距离）的牌
      const seen = new Set();
      const uniqueList = [];
      player.addTempSkill("xymy_chuanqi_nodist", { global: "phaseAfter" });
      for (const c of discDmg) {
        const key = `${c.name}_${c.nature || ""}`;
        if (seen.has(key)) continue;
        const testVc = { name: c.name, nature: c.nature || undefined, isCard: false };
        if (!player.hasUseTarget(testVc, false, false)) continue;
        seen.add(key);
        uniqueList.push([get.type(c) === "basic" ? "基本" : "锦囊", "", c.name, c.nature || ""]);
      }
      if (!uniqueList.length) {
        player.removeSkill("xymy_chuanqi_nodist");
        return;
      }
      const pickCard = await player.chooseCard("h", "活着的传奇：是否选择一张手牌当作弃牌堆中一张伤害类牌不受距离限制地使用？").set("ai", (c) => 6 - get.value(c, player)).forResult();
      if (!pickCard || !pickCard.bool || !pickCard.cards || !pickCard.cards.length) {
        player.removeSkill("xymy_chuanqi_nodist");
        return;
      }
      const pickName = await player.chooseButton([
        "活着的传奇：选择弃牌堆中的一种伤害类牌名（不受距离限制）",
        [uniqueList, "vcard"],
      ]).set("ai", (b) => {
        const nm = b.link[2];
        if (nm === "nanman" || nm === "wanjian" || nm === "juedou") return 8;
        if (nm === "sha") return 7;
        return 5;
      }).forResult();
      if (!pickName || !pickName.bool || !pickName.links || !pickName.links.length) {
        player.removeSkill("xymy_chuanqi_nodist");
        return;
      }
      const [, , nm, nat] = pickName.links[0];
      const vcard = { name: nm, nature: nat || undefined, isCard: false };
      await player.chooseUseTarget(vcard, pickCard.cards, false, "nodistance");
      player.removeSkill("xymy_chuanqi_nodist");
    },
  },
  xymy_chuanqi_nodist: {
    charlotte: true,
    mod: { targetInRange() { return true; } },
  },
};

export const terraKjeragTranslate = {
  // 凛御银灰
  xymy_zhouxuan: "周旋的谋略",
  xymy_zhouxuan_backup: "周旋的谋略",
  xymy_zhouxuan_skip: "周旋（待跳过）",
  xymy_zhouxuan_info: "你可跳过你的下个对应阶段以使用或打出对应牌，若你本无需执行或已被跳过，则改为弃置一张牌：判定阶段→【闪】；摸牌阶段→【知己知彼】；出牌阶段→刺【杀】；弃牌阶段→【洞烛先机】。",
  xymy_biange: "变革已至",
  xymy_biange_info: "未执行效果或被跳过的额定阶段结束时，你可令你或当前回合角色调整手牌数至另一方以额外执行那个阶段，然后另一方可以从手牌对执行角色使用一张【杀】。",

  // 极光
  xymy_rengongjiangxue: "人工降雪",
  xymy_rengongjiangxue_backup: "人工降雪",
  xymy_rengongjiangxue_turn: "人工降雪",
  xymy_rengongjiangxue_info: "出牌阶段限两次，你可将一张手牌视为：①附魔冰属性的单体伤害类牌使用（此项失效时，你弃置一名角色1张牌）；②目标仅含所有体力值不大于你的角色的非伤害类牌使用（此项失效时，你获得1点护甲）。转韵：你造成或受到伤害后。",
  xymy_shezhi: "盾用摄制模块",
  xymy_shezhi_turn_active: "盾用摄制模块",
  xymy_shezhi_global_eff: "盾用摄制模块",
  xymy_aurora_zhoushi_seal: "摄制模块（周始封技）",
  xymy_shezhi_info: "锁定技，韵律技，你的回合开始时，你摸两张牌并明置；你回合内：①其他角色的非锁定技和「人工降雪」的②项失效；②其他角色的暗置牌不可使用且「人工降雪」的①项失效。周始：你与当前回合角色所有技能本回合失效后，你视为使用1张不可被响应的单体伤害类牌。",

  // 初雪
  xymy_fengxue: "风雪将至",
  xymy_fengxue_info: "每回合限两次，你使用牌时可令之不可被响应，但该牌目标仅能不受原牌目标限制地指定拥有明置牌的角色或没有防具的角色（可指定自己）；若两项均符合或指定了你自己，你于结算后额外摸两张牌。",
  xymy_ziranzhenshe: "自然震慑",
  xymy_ziranzhenshe_info: "回合技，体力值或装备数不小于你的角色使用牌指定你为目标时，你可将该牌所有目标并改为你与其，且仅能由你与其以明置黑色手牌的方式响应。",

  // 锏
  xymy_wuzhe: "天生的武者",
  xymy_wuzhe_dual_enter: "天生的武者",
  xymy_wuzhe_dual_leave: "天生的武者",
  xymy_wuzhe_dmg: "天生的武者",
  xymy_wuzhe_trick_sha: "天生的武者",
  xymy_wuzhe_info: "锁定技，你的防具栏改为武器栏（可同时装备两把武器，攻击范围取最大），对装备武器与进攻马数之和小于你的角色造成的伤害+1，每回合造成伤害前使用【杀】无次数限制，所有锦囊牌（含延时锦囊）均视为无视距离的刺【杀】。",
  xymy_chuanqi: "活着的传奇",
  xymy_chuanqi_gain: "活着的传奇",
  xymy_chuanqi_end: "活着的传奇",
  xymy_chuanqi_nodist: "活着的传奇",
  xymy_chuanqi_info: "锁定技，你每受到1点伤害后获得1点于本回合结束失去的护甲；任意角色回合结束时，若你未因此技能失去护甲，你可将一张手牌当作弃牌堆中一张伤害类牌不受距离限制地使用之。",
};

import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 再探泰拉 · 凛冬无休 + 圣约铸城 + 密林悍将（5名武将完整技能实现）
 * - 折桠（xymy_c005）：无我入春时、星火尽染寒
 * - 莫斯提马（xymy_c006）：行向过去的黑锁、驻足未来的白匙
 * - 送葬人（xymy_c007）：铳口收束、清理协议
 * - 燧石（xymy_c008）：直冲、刺拳
 * - 百炼嘉维尔（xymy_c009）：链锯强袭、丛林之魂
 */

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

function isInstantCard(card) {
  if (!card) return false;
  const t = get.type(card);
  return t === "basic" || t === "trick";
}

function getHeisuoState(player) {
  if (!player.storage.xymy_heisuo) {
    player.storage.xymy_heisuo = {
      slots: [
        { option: 1, used: false },
        { option: 2, used: false },
      ],
      usedThisTurn: { 1: false, 2: false },
    };
  }
  return player.storage.xymy_heisuo;
}

// 莫斯提马：检查否极技是否全部使用完毕 → 重置全部选项并触发【周始】
async function checkHeisuoCycleEnd(player) {
  const st = getHeisuoState(player);
  if (!st.slots.every((s) => s.used)) return;
  st.slots.forEach((s) => { s.used = false; });
  game.log(player, "的【行向过去的黑锁】触发【周始】：所有角色技能重置！");

  let changedSkills = 0;
  for (const cur of game.filterPlayer()) {
    // 1. 恢复被黑锁/其他来源失效的技能
    const sealed = cur.storage.xymy_heisuo_sealed_skills || [];
    if (sealed.length) {
      changedSkills += sealed.length;
      cur.storage.xymy_heisuo_sealed_skills = [];
      cur.removeSkill("xymy_heisuo_sealed");
    }
    if (cur.hasSkill("xymy_rongxin_disabled")) {
      cur.removeSkill("xymy_rongxin_disabled");
      changedSkills++;
    }
    // 2. 还原初始武将技（补回失去的初始技 + 移除额外获得的非内置非装备技能）
    const origSkills = [];
    for (const cname of [cur.name, cur.name2]) {
      if (cname && lib.character && lib.character[cname]) {
        const list = lib.character[cname].skills || lib.character[cname][3] || [];
        for (const sk of list) {
          if (!origSkills.includes(sk)) origSkills.push(sk);
        }
      }
    }
    for (const sk of origSkills) {
      if (!cur.hasSkill(sk, null, false, false)) {
        cur.addSkill(sk);
        changedSkills++;
      }
    }
    const currentOwned = (cur.skills || []).slice();
    for (const sk of currentOwned) {
      if (origSkills.includes(sk)) continue;
      if (sk.startsWith("_")) continue;
      const info = lib.skill[sk];
      if (!info || info.charlotte || info.superCharlotte || info.equipSkill) continue;
      cur.removeSkill(sk);
      changedSkills++;
    }
    // 3. 刷新限定技（awakenedSkills）、韵律/转换态、进化标记与轮次技计数
    if (Array.isArray(cur.awakenedSkills) && cur.awakenedSkills.length) {
      changedSkills += cur.awakenedSkills.length;
      const toRestore = cur.awakenedSkills.slice();
      cur.awakenedSkills.length = 0;
      for (const sk of toRestore) {
        if (cur.restoreSkill) cur.restoreSkill(sk);
      }
    }
    if (cur.storage.xymy_yinyun_state) {
      cur.storage.xymy_yinyun_state = 0;
      changedSkills++;
    }
    if (cur.storage.xymy_qingli_evolved) {
      cur.storage.xymy_qingli_evolved = false;
      changedSkills++;
    }
    if (cur.marks) {
      for (const mk of Object.keys(cur.marks)) {
        if (mk.endsWith("_roundcount")) {
          const base = mk.slice(0, -"_roundcount".length);
          delete cur.storage[mk];
          cur.unmarkSkill(mk);
          if (cur.storage[base + "_roundcount"] !== undefined) delete cur.storage[base + "_roundcount"];
          changedSkills++;
        }
      }
    }
  }
  player.markSkill("xymy_heisuo");
  if (changedSkills > 0) {
    game.log(player, `因【周始】共变化了 ${changedSkills} 个技能，摸 ${changedSkills * 3} 张牌！`);
    await player.draw(changedSkills * 3);
  }
}

export const terraWinterCovenantJungleSkills = {
  /* ========================================================================
   * 1. 折桠（xymy_c005）：无我入春时 + 星火尽染寒
   * ======================================================================== */
  xymy_wuwo: {
    usable: 1,
    trigger: { global: "damageBegin4" },
    filter(event) {
      // 仅当伤害最终会扣减到体力值（非全被护甲抵消）时可触发
      const effHujia = event.nohujia ? 0 : (event.player.hujia || 0);
      return event.num > effHujia;
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(
        `无我入春时（回合技）：是否流失1点体力，防止${get.translation(trigger.player)}受到的 ${trigger.num} 点体力伤害？`
      ).set("ai", () => {
        return get.attitude(player, trigger.player) > 0 && (trigger.num >= 2 || trigger.player.hp <= 1 || player.hp <= 1);
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      trigger.cancel();
      player._xymyWuwoSaved = false;
      player.addSkill("xymy_wuwo_dying_guard");
      await player.loseHp(1);
      player.removeSkill("xymy_wuwo_dying_guard");
      if (player._xymyWuwoSaved) {
        delete player._xymyWuwoSaved;
        const targets = [player];
        for (const cur of game.filterPlayer((p) => p !== player)) {
          const unused = cur.getHistory("useCard").length === 0;
          const wasTargeted = game.getGlobalHistory("useCard", (e) => e.targets && e.targets.includes(cur)).length > 0;
          if (unused && wasTargeted) targets.push(cur);
        }
        for (const p of targets) {
          await p.changeHujia(1);
        }
      }
    },
  },
  xymy_wuwo_dying_guard: {
    charlotte: true,
    superCharlotte: true,
    trigger: { player: "dyingBegin" },
    priority: 100,
    forced: true,
    async content(event, trigger, player) {
      trigger.cancel();
      player.hp = 1;
      player.update();
      player._xymyWuwoSaved = true;
      game.log(player, "触发【无我入春时】，跳过濒死直接恢复体力至1！");
    },
  },

  xymy_xinghuo: {
    mod: {
      targetInRange(card) {
        if (card && card.hasGaintag && card.hasGaintag("xymy_xinghuo_free")) return true;
      },
      cardUsable(card) {
        if (card && card.hasGaintag && card.hasGaintag("xymy_xinghuo_free")) return Infinity;
      },
    },
    trigger: { player: "phaseUseBegin" },
    async cost(event, trigger, player) {
      const x = player.getDamagedHp() + 2;
      const ok = await player.chooseBool(
        `星火尽染寒：是否摸 ${x} 张牌（这些牌一直无距离次数限制，但本回合仅有手牌数或体力值不小于你的角色能成为合法目标）？`
      ).set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const x = player.getDamagedHp() + 2;
      const drawRes = await player.draw(x).forResult();
      const cards = Array.isArray(drawRes) ? drawRes : (drawRes?.cards || []);
      for (const c of cards) {
        if (c.addGaintag) c.addGaintag("xymy_xinghuo_free");
      }
      player.addTempSkill("xymy_xinghuo_limit", { player: "phaseAfter" });
    },
  },
  xymy_xinghuo_limit: {
    mark: true,
    marktext: "寒",
    intro: { content: "本回合仅有手牌数或体力值不小于你的角色能成为你使用牌的合法目标。" },
    mod: {
      playerEnabled(card, player, target) {
        if (!target) return;
        if (target.countCards("h") < player.countCards("h") && target.hp < player.hp) return false;
      },
    },
  },

  /* ========================================================================
   * 2. 莫斯提马（xymy_c006）：行向过去的黑锁 + 驻足未来的白匙
   * ======================================================================== */
  _xymy_heisuo_snapshot: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "phaseBegin" },
    priority: 200,
    forced: true,
    silent: true,
    async content() {
      const snap = {};
      for (const p of game.filterPlayer()) {
        snap[p.playerid] = { hp: p.hp, hand: p.countCards("h") };
        if (p.storage.xymy_heisuo) {
          p.storage.xymy_heisuo.usedThisTurn = { 1: false, 2: false };
        }
        p.storage.xymy_baishi_used_turn = false;
      }
      _status.xymyTurnStartSnap = snap;
    },
  },
  xymy_heisuo: {
    mark: true,
    marktext: "锁",
    intro: {
      content(storage, player) {
        const st = getHeisuoState(player);
        return "否极队列：" + st.slots.map((s) => `${s.option === 1 ? "①" : "②"}${s.used ? "(已用)" : "(可用)"}`).join(" → ");
      },
    },
    group: ["xymy_heisuo_opt1", "xymy_heisuo_opt2"],
  },
  xymy_heisuo_opt1: {
    trigger: { global: "phaseBegin" },
    filter(event, player) {
      const st = getHeisuoState(player);
      return !st.usedThisTurn[1] && st.slots.some((s) => s.option === 1 && !s.used);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseTarget(
        "行向过去的黑锁 ①（否极技）：选择要预测回合结束后手牌数的任意名角色",
        [1, game.countPlayer()]
      ).set("ai", (t) => {
        return t === trigger.player ? 6 : 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool), targets: res?.targets || [] };
    },
    async content(event, trigger, player) {
      const st = getHeisuoState(player);
      const slot = st.slots.find((s) => s.option === 1 && !s.used);
      if (!slot) return;
      slot.used = true;
      st.usedThisTurn[1] = true;
      player.markSkill("xymy_heisuo");

      const preds = [];
      for (const t of event.targets) {
        const curH = t.countCards("h");
        const maxOpt = Math.max(8, curH + 4);
        const opts = [];
        for (let i = 0; i <= maxOpt; i++) opts.push(String(i));
        const pick = await player.chooseControl(opts).set(
          "prompt",
          `预测（仅本人可见）：预测 ${get.translation(t)} 回合结束后的手牌数（当前 ${curH} 张）`
        ).set("ai", () => String(Math.min(curH, t.maxHp))).forResult();
        preds.push({ target: t, count: parseInt(pick.control, 10) });
      }
      game.log(player, "对", event.targets, "发起了【行向过去的黑锁 ①】预测");
      player.storage.xymy_heisuo_preds = preds;
      player.addTempSkill("xymy_heisuo_pred_resolve", { global: "phaseAfter" });
    },
  },
  xymy_heisuo_pred_resolve: {
    trigger: { global: "phaseEnd" },
    priority: 15,
    forced: true,
    async content(event, trigger, player) {
      const preds = player.storage.xymy_heisuo_preds || [];
      delete player.storage.xymy_heisuo_preds;
      player.removeSkill("xymy_heisuo_pred_resolve");
      if (!preds.length) return;

      const allRight = preds.every((item) => item.target && item.target.isIn() && item.target.countCards("h") === item.count);
      if (allRight) {
        game.log(player, `的预测全部命中！可分配 ${preds.length} 点伤害`);
        for (let i = 0; i < preds.length; i++) {
          if (!game.filterPlayer().length) break;
          const tr = await player.chooseTarget(
            `行向过去的黑锁 ①：分配第 ${i + 1}/${preds.length} 点伤害`,
            true
          ).set("ai", (t) => -get.attitude(player, t)).forResult();
          if (tr && tr.targets && tr.targets.length) {
            await tr.targets[0].damage(1, player);
          }
        }
      } else {
        game.log(player, "的预测未全部命中，失去1点体力");
        await player.loseHp(1);
      }
      await checkHeisuoCycleEnd(player);
    },
  },
  xymy_heisuo_opt2: {
    trigger: { global: "phaseEnd" },
    priority: 5,
    filter(event, player) {
      const st = getHeisuoState(player);
      return !st.usedThisTurn[2] && st.slots.some((s) => s.option === 2 && !s.used) && Boolean(_status.xymyTurnStartSnap);
    },
    async cost(event, trigger, player) {
      const res = await player.chooseTarget(
        "行向过去的黑锁 ②（否极技）：选择一名角色，将其手牌数或体力值调整至本回合开始时的数值",
        (c, p, t) => Boolean(_status.xymyTurnStartSnap && _status.xymyTurnStartSnap[t.playerid])
      ).set("ai", (t) => {
        const snap = _status.xymyTurnStartSnap[t.playerid];
        if (!snap) return 0;
        const att = get.attitude(player, t);
        if (att > 0 && snap.hp > t.hp) return (snap.hp - t.hp) * 5;
        if (att < 0 && t.countCards("h") - snap.hand > 2) return 7;
        return 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool), targets: res?.targets || [] };
    },
    async content(event, trigger, player) {
      const st = getHeisuoState(player);
      const slot = st.slots.find((s) => s.option === 2 && !s.used);
      if (!slot) return;
      slot.used = true;
      st.usedThisTurn[2] = true;
      player.markSkill("xymy_heisuo");

      const t = event.targets[0];
      const snap = _status.xymyTurnStartSnap[t.playerid];
      const pick = await player.chooseControl(
        `调整手牌数至 ${snap.hand}`,
        `调整体力值至 ${snap.hp}`
      ).set("prompt", `行向过去的黑锁 ②：对${get.translation(t)}选择调整项`).set("ai", () => {
        const att = get.attitude(player, t);
        if (att > 0) return snap.hp > t.hp ? `调整体力值至 ${snap.hp}` : `调整手牌数至 ${snap.hand}`;
        return Math.abs(t.countCards("h") - snap.hand) >= Math.abs(t.hp - snap.hp) ? `调整手牌数至 ${snap.hand}` : `调整体力值至 ${snap.hp}`;
      }).forResult();

      let delta = 0;
      if (pick.control.startsWith("调整手牌")) {
        const before = t.countCards("h");
        const diff = snap.hand - before;
        if (diff > 0) await t.draw(diff);
        else if (diff < 0) await t.chooseToDiscard("h", -diff, true);
        delta = Math.abs(t.countCards("h") - before);
      } else {
        const before = t.hp;
        const targetHp = Math.min(t.maxHp, Math.max(1, snap.hp));
        t.hp = targetHp;
        t.update();
        delta = Math.abs(t.hp - before);
        game.log(t, `的体力值调整为 ${t.hp}`);
      }

      if (delta > 2 && t.isIn()) {
        const sealedNow = t.storage.xymy_heisuo_sealed_skills || [];
        const activeSkills = t.getSkills(null, false, false).filter((sk) => {
          if (sealedNow.includes(sk) || sk.startsWith("_")) return false;
          const info = lib.skill[sk];
          return info && !info.charlotte && !info.superCharlotte && !info.equipSkill;
        });
        if (activeSkills.length) {
          let chosenSkill = activeSkills[0];
          if (activeSkills.length > 1) {
            const labels = activeSkills.map((sk) => lib.translate[sk] || sk);
            const sp = await player.chooseControl(labels).set("prompt", `选择令${get.translation(t)}的一个技能本局失效`).set("ai", () => labels[0]).forResult();
            const idx = labels.indexOf(sp.control);
            chosenSkill = activeSkills[idx >= 0 ? idx : 0];
          }
          t.storage.xymy_heisuo_sealed_skills = [...sealedNow, chosenSkill];
          t.addSkill("xymy_heisuo_sealed");
          t.markSkill("xymy_heisuo_sealed");
          game.log(t, "的技能【", get.translation(chosenSkill), "】因黑锁而失效！");
        }
      }
      await checkHeisuoCycleEnd(player);
    },
  },
  xymy_heisuo_sealed: {
    mark: true,
    marktext: "封",
    intro: {
      content(st, p) {
        const list = p.storage.xymy_heisuo_sealed_skills || [];
        return "以下技能失效：" + list.map((s) => `【${lib.translate[s] || s}】`).join("、");
      },
    },
    init(player, skill) {
      player.addSkillBlocker(skill);
    },
    onremove(player, skill) {
      player.removeSkillBlocker(skill);
    },
    skillBlocker(skill, player) {
      const list = player.storage.xymy_heisuo_sealed_skills || [];
      return list.includes(skill);
    },
  },

  xymy_baishi: {
    locked: true,
    group: ["xymy_baishi_dmg", "xymy_baishi_adj", "xymy_baishi_fatal"],
  },
  xymy_baishi_dmg: {
    locked: true,
    trigger: { player: "damageBefore" },
    forced: true,
    filter(event, player) {
      if (player.storage.xymy_baishi_used_turn) return false;
      const effHujia = event.nohujia ? 0 : (player.hujia || 0);
      return event.num > effHujia;
    },
    async content(event, trigger, player) {
      player.storage.xymy_baishi_used_turn = true;
      trigger.cancel();
      const pick = await player.chooseControl("复制①至最后", "复制②至最后").set("prompt", "驻足未来的白匙：防止本次体力减少，并复制【行向过去的黑锁】中一项至最后").set("ai", () => "复制②至最后").forResult();
      const st = getHeisuoState(player);
      st.slots.push({ option: pick.control.includes("①") ? 1 : 2, used: false });
      player.markSkill("xymy_heisuo");
      game.log(player, "触发【驻足未来的白匙】，防止体力减少并复制了", pick.control.includes("①") ? "①" : "②");
    },
  },
  xymy_baishi_adj: {
    locked: true,
    trigger: { player: "changeHpBefore" },
    forced: true,
    filter(event, player) {
      if (player.storage.xymy_baishi_used_turn) return false;
      if (event.num >= 0) return false;
      const pname = event.getParent()?.name || "";
      return pname !== "loseHp" && pname !== "damage";
    },
    async content(event, trigger, player) {
      player.storage.xymy_baishi_used_turn = true;
      trigger.cancel();
      const pick = await player.chooseControl("复制①至最后", "复制②至最后").set("prompt", "驻足未来的白匙：防止本次体力减少，并复制【行向过去的黑锁】中一项至最后").set("ai", () => "复制②至最后").forResult();
      const st = getHeisuoState(player);
      st.slots.push({ option: pick.control.includes("①") ? 1 : 2, used: false });
      player.markSkill("xymy_heisuo");
    },
  },
  xymy_baishi_fatal: {
    locked: true,
    trigger: { source: "damageBefore" },
    forced: true,
    filter(event) {
      const effHujia = event.nohujia ? 0 : (event.player.hujia || 0);
      return event.num >= event.player.hp + effHujia;
    },
    async content(event, trigger, player) {
      trigger.cancel();
      player.removeSkill("xymy_baishi");
      game.log(player, "造成致命伤害，失去【驻足未来的白匙】并防止了此伤害");
    },
  },

  /* ========================================================================
   * 3. 送葬人（xymy_c007）：铳口收束 + 清理协议
   * ======================================================================== */
  xymy_chongkou: {
    trigger: { global: "damageEnd" },
    filter(event) {
      return Boolean(event.source && event.source.isIn() && event.player && event.player.isIn());
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(
        `铳口收束：是否令${get.translation(trigger.player)}选择是否声明并观看${get.translation(trigger.source)}的手牌？`
      ).set("ai", () => get.attitude(player, trigger.source) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const victim = trigger.player;
      const src = trigger.source;
      const pick = await victim.chooseControl("声明：有伤害类牌", "声明：没有伤害类牌", "不声明").set(
        "prompt",
        `铳口收束：是否声明${get.translation(src)}手牌中是否有可造成伤害的牌，并观看其手牌？`
      ).set("ai", () => {
        if (get.attitude(victim, src) > 0) return "不声明";
        return src.countCards("h") >= 2 ? "声明：有伤害类牌" : "声明：没有伤害类牌";
      }).forResult();
      if (!pick || pick.control === "不声明") return;

      if (src.countCards("h") > 0) {
        await victim.viewHandcards(src);
      }
      const hasDmg = src.getCards("h").some((c) => isDamageClassCard(c));
      const guessedYes = pick.control.includes("有伤害类牌");
      if (hasDmg === guessedYes) {
        game.log(victim, "声明正确！", src, "本回合仅能对自己或", player, "不受次数限制地使用牌");
        src.storage.xymy_chongkou_allow = [src, player];
        src.addTempSkill("xymy_chongkou_lock", { global: "phaseAfter" });
      } else {
        game.log(victim, "声明错误");
      }
    },
  },
  xymy_chongkou_lock: {
    mark: true,
    marktext: "束",
    intro: {
      content(st, p) {
        const list = (p.storage.xymy_chongkou_allow || []).map((t) => get.translation(t)).join("、");
        return `本回合仅能对【${list}】不受次数限制地使用牌。`;
      },
    },
    mod: {
      playerEnabled(card, player, target) {
        const allow = player.storage.xymy_chongkou_allow;
        if (Array.isArray(allow) && allow.length && !allow.includes(target)) return false;
      },
      cardUsableTarget(card, player, target) {
        const allow = player.storage.xymy_chongkou_allow;
        if (Array.isArray(allow) && allow.includes(target)) return true;
      },
      cardUsable() {
        return Infinity;
      },
    },
    onremove(player) {
      delete player.storage.xymy_chongkou_allow;
    },
  },

  xymy_qingli: {
    usable: 1,
    mark: true,
    marktext: "清",
    intro: {
      content(st, p) {
        return p.storage.xymy_qingli_evolved
          ? "已进化（锁定技 · 重铸）：包含你的伤害结算中，伤害来源重铸X张牌并摸目标数张牌，伤害+X，濒死直接回至1。"
          : "初始态（回合技 · 熔铸）：包含你的伤害结算中，伤害来源可熔铸X张牌并摸目标数张牌，伤害+X，濒死直接回至1。";
      },
    },
    trigger: { source: "damageBegin1", player: "damageBegin1" },
    filter(event, player) {
      if (!event.source || !event.source.isIn()) return false;
      const cur = _status.currentPhase;
      const x = cur ? cur.getHistory("useCard").length : 0;
      if (x <= 0) return false;
      return event.source.countCards("he") >= x;
    },
    async cost(event, trigger, player) {
      const cur = _status.currentPhase;
      const x = cur ? cur.getHistory("useCard").length : 0;
      const src = trigger.source;
      const targetCount = trigger.getParent("useCard")?.targets?.length || 1;
      if (player.storage.xymy_qingli_evolved) {
        event.result = { bool: true };
        return;
      }
      const ok = await src.chooseBool(
        `清理协议（回合技）：是否熔铸 ${x} 张牌（弃${x}摸1）并摸 ${targetCount} 张牌，令此次伤害 +${x}？`
      ).set("ai", () => {
        return get.attitude(src, trigger.player) < 0 && x <= 3;
      }).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const cur = _status.currentPhase;
      const x = cur ? cur.getHistory("useCard").length : 0;
      const src = trigger.source;
      if (x <= 0 || src.countCards("he") < x) return;
      const evolved = Boolean(player.storage.xymy_qingli_evolved);
      const pick = await src.chooseCard(
        "he",
        x,
        true,
        `清理协议：选择 ${x} 张牌进行${evolved ? "重铸" : "熔铸"}`
      ).set("ai", (c) => 7 - get.value(c, src)).forResult();
      if (!pick || !pick.cards || pick.cards.length < x) return;
      if (evolved) {
        await src.recast(pick.cards);
      } else {
        await src.discard(pick.cards);
        await src.draw(1);
      }
      const targetCount = trigger.getParent("useCard")?.targets?.length || 1;
      await src.draw(targetCount);
      trigger.num += x;
      trigger._xymyQingliOwner = player;
    },
  },
  _xymy_qingli_dying: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "dyingBegin" },
    priority: 100,
    forced: true,
    filter(event) {
      const dmg = (event.reason && event.reason._xymyQingliOwner) ? event.reason : event.getParent("damage");
      return Boolean(dmg && dmg._xymyQingliOwner);
    },
    async content(event, trigger) {
      const dmg = (trigger.reason && trigger.reason._xymyQingliOwner) ? trigger.reason : trigger.getParent("damage");
      const owner = dmg._xymyQingliOwner;
      trigger.cancel();
      trigger.player.hp = 1;
      trigger.player.update();
      game.log(trigger.player, "因【清理协议】跳过濒死直接恢复体力至1！");
      if (owner && owner.isIn() && !owner.storage.xymy_qingli_evolved) {
        owner.storage.xymy_qingli_evolved = true;
        owner.markSkill("xymy_qingli");
        game.log(owner, "的【清理协议】进化为锁定技，且「熔铸」变为「重铸」！");
      }
    },
  },

  /* ========================================================================
   * 4. 燧石（xymy_c008）：直冲 + 刺拳
   * ======================================================================== */
  xymy_zhichong: {
    locked: true,
    mark: true,
    marktext: "冲",
    intro: {
      content(st, p) {
        if (!p.storage.xymy_zhichong_last) return "尚未记录连续目标";
        return `当前连续目标：${get.translation(p.storage.xymy_zhichong_last)}（已连续 ${p.storage.xymy_zhichong_streak || 0} 张即时牌）`;
      },
    },
    mod: {
      // ① 首次起满足 X>=1：单目标即时牌无距离限制
      targetInRange(card) {
        if (isInstantCard(card)) return true;
      },
      // ② 连续对同一目标使用（已有 >=1 次记录，本次即 X>=2）：不受次数限制
      cardUsableTarget(card, player, target) {
        if (!isInstantCard(card)) return;
        if (player.storage.xymy_zhichong_last === target && (player.storage.xymy_zhichong_streak || 0) >= 1) {
          return true;
        }
      },
    },
    trigger: { player: "useCard2" },
    forced: true,
    filter(event) {
      return isInstantCard(event.card) && event.targets && event.targets.length === 1;
    },
    async content(event, trigger, player) {
      const t = trigger.targets[0];
      const prevTarget = player.storage.xymy_zhichong_last;
      const prevStreak = player.storage.xymy_zhichong_streak || 0;
      const x = prevTarget === t ? prevStreak + 1 : 1;
      player.storage.xymy_zhichong_last = t;
      player.storage.xymy_zhichong_streak = x;
      player.markSkill("xymy_zhichong");

      // 检查本次使用是否借助了①无距离或②无次数限制，若是则必须选择“获得前X个效果”
      const outOfRange = t !== player && (
        (get.name(trigger.card) === "sha" && !player.inRange(t)) ||
        (get.name(trigger.card) === "shunshou" && get.distance(player, t) > 1)
      );
      const overCount = player === _status.currentPhase &&
        trigger.getParent("phaseUse") &&
        (get.name(trigger.card) === "sha" || get.name(trigger.card) === "jiu") &&
        player.getHistory("useCard", (e) => e.card && e.card.name === trigger.card.name).length > 1;
      const mustEffects = outOfRange || overCount;

      let pickMode = "effects";
      if (!mustEffects) {
        const effCount = Math.min(3, x);
        const pick = await player.chooseControl(`摸 ${x + 1} 张牌`, `获得前 ${effCount} 个效果`).set(
          "prompt",
          `直冲（对${get.translation(t)}连续第 ${x} 张即时牌）：选择一项`
        ).set("ai", () => {
          return x >= 3 && get.attitude(player, t) < 0 ? `获得前 ${effCount} 个效果` : `摸 ${x + 1} 张牌`;
        }).forResult();
        pickMode = pick.control.startsWith("摸") ? "draw" : "effects";
      }

      if (pickMode === "draw") {
        await player.draw(x + 1);
      } else {
        // ① 无距离限制、无视护甲
        if (x >= 1) {
          trigger.xymyIgnoreHujia = true;
        }
        // ② 不受次数限制、无视防具（精银甲除外）
        if (x >= 2) {
          trigger.addCount = false;
          if (!t.hasSkill("xymy_jingyinjia_skill")) {
            t.addTempSkill("qinggang2");
            t.storage.qinggang2 = t.storage.qinggang2 || [];
            t.storage.qinggang2.add(trigger.card);
            t.markSkill("qinggang2");
          }
        }
        // ③ 不可响应、目标不能因该伤害发动技能
        if (x >= 3) {
          trigger.directHit.add(t);
          trigger.xymyBlockDamageSkillTarget = t;
        }
      }
    },
  },
  _xymy_zhichong_block_dmg_skill: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "damageBefore" },
    forced: true,
    silent: true,
    filter(event) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc.xymyBlockDamageSkillTarget === event.player);
    },
    async content(event, trigger) {
      trigger.player.addTempSkill("xymy_zhichong_noskill", { player: "damageAfter" });
    },
  },
  xymy_zhichong_noskill: {
    init(player, skill) { player.addSkillBlocker(skill); },
    onremove(player, skill) { player.removeSkillBlocker(skill); },
    skillBlocker(skill) {
      if (skill === "xymy_zhichong_noskill" || skill === "xymy_jingyinjia_skill") return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte) return false;
      // 按 special.md：保留纯永续被动效果，封锁触发类/主动类技能
      if (info.mod && !info.enable && !info.trigger) return false;
      return true;
    },
  },

  xymy_ciquan: {
    group: ["xymy_ciquan_trigger", "xymy_ciquan_dmg", "xymy_ciquan_track"],
    mod: {
      cardUsable(card, player) {
        if (card.name === "sha" && player.storage.xymy_flint_last_color === "black") return Infinity;
      },
    },
  },
  xymy_ciquan_trigger: {
    trigger: { player: "useCard1" },
    priority: 10,
    filter(event, player) {
      return event.card && event.card.name === "sha" && player.storage.xymy_flint_last_color === "black";
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("刺拳（连招 · 黑色牌+【杀】）：是否将此【杀】视为不受次数限制的刺【杀】，且造成伤害后弃置目标至多两张牌？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      game.setNature(trigger.card, "stab");
      trigger.addCount = false;
      trigger.xymyCiquan = true;
      game.log(player, "触发连招技【刺拳】，此【杀】视为不受次数限制的刺【杀】！");
    },
  },
  xymy_ciquan_dmg: {
    trigger: { source: "damageSource" },
    filter(event) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc.xymyCiquan && event.player && event.player.isIn() && event.player.countCards("he") > 0);
    },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`刺拳：是否弃置${get.translation(trigger.player)}至多两张牌（手牌或装备）？`).set("ai", () => get.attitude(player, trigger.player) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const maxN = Math.min(2, trigger.player.countCards("he"));
      if (maxN > 0) {
        await player.discardPlayerCard(trigger.player, "he", [1, maxN], true);
      }
    },
  },
  xymy_ciquan_track: {
    trigger: { player: "useCard1" },
    priority: -100,
    forced: true,
    silent: true,
    async content(event, trigger, player) {
      player.storage.xymy_flint_last_color = trigger.card ? get.color(trigger.card) : null;
    },
  },

  /* ========================================================================
   * 5. 百炼嘉维尔（xymy_c009）：链锯强袭 + 丛林之魂
   * ======================================================================== */
  xymy_lianju: {
    usable: 1,
    trigger: { player: "useCard2" },
    filter(event) {
      return isDamageClassCard(event.card) && event.targets && event.targets.length > 0;
    },
    async cost(event, trigger, player) {
      const x = player.getDamagedHp() + 1;
      const n = Math.min(4, x);
      const ok = await player.chooseBool(
        `链锯强袭（回合技）：是否为【${get.translation(trigger.card)}】依次附魔前 ${n} 个效果？（①无双 ②破军${2 * x} ③摸2 ④造伤回2溢出体力）`
      ).set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const x = player.getDamagedHp() + 1;
      // ① 附魔【无双】
      if (x >= 1) {
        trigger.xymyWushuang = true;
        if (trigger.card.name === "sha") {
          trigger.shanRequired = Math.max(2, (trigger.shanRequired || 1) + 1);
        }
      }
      // ② 附魔【破军 2X】（新标破军：指定目标后扣置其至多 2X 张牌至本回合结束）
      if (x >= 2) {
        const cap = 2 * x;
        for (const t of trigger.targets) {
          if (!t || !t.isIn() || !t.countCards("he")) continue;
          const maxCan = Math.min(cap, t.countCards("he"));
          const pick = await player.choosePlayerCard(
            t,
            "he",
            [1, maxCan],
            `链锯强袭 · 破军(${cap})：扣置${get.translation(t)}至多 ${maxCan} 张牌至本回合结束`
          ).set("ai", () => (get.attitude(player, t) < 0 ? 1 : 0)).forResult();
          if (pick && pick.bool && pick.links && pick.links.length) {
            await t.addToExpansion(pick.links, t, "giveAuto").set("gaintag", ["xymy_pojun_mark"]);
            t.addTempSkill("xymy_pojun_return", { global: "phaseAfter" });
            t.markSkill("xymy_pojun_mark");
          }
        }
      }
      // ③ 摸两张牌
      if (x >= 3) {
        await player.draw(2);
      }
      // ④ 造成伤害后回复 2 点溢出体力
      if (x >= 4) {
        trigger.xymyLianjuHeal = player;
      }
    },
  },
  _xymy_lianju_wushuang_juedou: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "useCardToPlayered" },
    forced: true,
    silent: true,
    filter(event) {
      const parent = event.getParent();
      return Boolean(parent && parent.xymyWushuang && event.card && event.card.name === "juedou");
    },
    async content(event, trigger) {
      const id = trigger.target.playerid;
      const map = trigger.getParent().customArgs;
      map[id] = map[id] || {};
      map[id].shaReq = Math.max(2, (map[id].shaReq || 1) + 1);
    },
  },
  _xymy_lianju_heal: {
    charlotte: true,
    superCharlotte: true,
    trigger: { global: "damageSource" },
    forced: true,
    silent: true,
    filter(event) {
      const uc = event.getParent("useCard");
      return Boolean(uc && uc.xymyLianjuHeal === event.source && event.source && event.source.isIn());
    },
    async content(event, trigger) {
      await lib.xymyRecoverOverflow(trigger.source, 2);
    },
  },
  xymy_pojun_mark: {
    marktext: "破",
    intro: { content: "expansion", markcount: "expansion" },
  },
  xymy_pojun_return: {
    charlotte: true,
    onremove(player) {
      const cards = player.getExpansions("xymy_pojun_mark");
      if (cards.length && player.isIn()) {
        player.gain(cards, "draw");
      }
      player.unmarkSkill("xymy_pojun_mark");
    },
  },

  xymy_conglin: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      const diff = player.hp - player.countCards("h");
      if (diff > 0) {
        const drawRes = await player.draw(diff).forResult();
        const gained = Array.isArray(drawRes) ? drawRes : (drawRes?.cards || []);
        for (const c of gained) {
          if (c.addGaintag) c.addGaintag("xymy_conglin_sha");
        }
        player.addTempSkill("xymy_conglin_use", { player: "phaseAfter" });
      } else {
        if (diff < 0) {
          await player.chooseToDiscard("h", -diff, true);
        }
        await lib.xymyRecoverOverflow(player, 1);
      }
    },
    ai: {
      order: 7,
      result: { player: 1.5 },
    },
  },
  xymy_conglin_use: {
    mark: true,
    marktext: "魂",
    intro: { content: "本回合通过【丛林之魂】获得的牌可视为无次数限制的【杀】使用。" },
    enable: ["chooseToUse", "chooseToRespond"],
    position: "h",
    filterCard(card) {
      return Boolean(card.hasGaintag && card.hasGaintag("xymy_conglin_sha"));
    },
    viewAs: { name: "sha", storage: { fromConglin: true } },
    viewAsFilter(player) {
      return player.countCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_conglin_sha")) > 0;
    },
    mod: {
      cardUsable(card) {
        if (card?.storage?.fromConglin) return Infinity;
      },
    },
    prompt: "丛林之魂：将以此法获得的一张手牌视为无次数限制的【杀】使用",
    check(card) { return 6 - get.value(card); },
    onremove(player) {
      for (const c of player.getCards("h")) {
        if (c.removeGaintag) c.removeGaintag("xymy_conglin_sha");
      }
    },
    ai: {
      respondSha: true,
      skillTagFilter(player) {
        return player.countCards("h", (c) => c.hasGaintag && c.hasGaintag("xymy_conglin_sha")) > 0;
      },
    },
  },
};

export const terraWinterCovenantJungleTranslate = {
  // 折桠
  xymy_wuwo: "无我入春时",
  xymy_wuwo_dying_guard: "无我入春时",
  xymy_wuwo_info: "回合技，有角色受到体力伤害时，你可流失一点体力并防止之；若因此导致你进入濒死状态，你跳过求桃直接恢复体力至1后，与本回合未使用过牌但成为过牌的目标的其他角色各获得1点护甲。",
  xymy_xinghuo: "星火尽染寒",
  xymy_xinghuo_limit: "星火尽染寒（限目标）",
  xymy_xinghuo_info: "出牌阶段开始时，你可以摸X张牌且这些牌使用一直无距离次数限制，但这个回合仅有手牌数或体力值不小于你的角色才能成为你使用牌的合法目标。（X为你已损体力+2）",

  // 莫斯提马
  xymy_heisuo: "行向过去的黑锁",
  xymy_heisuo_opt1: "行向过去的黑锁①",
  xymy_heisuo_opt2: "行向过去的黑锁②",
  xymy_heisuo_pred_resolve: "黑锁（预测结算）",
  xymy_heisuo_sealed: "黑锁（技能失效）",
  xymy_heisuo_info: "否极技，同数字项每回合限一次，一个回合：①开始时，你可预测任意名角色回合结束后的手牌数，若预测均对，你分配预测角色数点伤害，否则失去1点体力；②结束时，你令一名角色的手牌数或体力值调整至其回合开始时的数值，因此变化大于2的角色一个技能本局失效。周始：所有角色的技能重置，每因此变化1个技能你摸三张牌。",
  xymy_baishi: "驻足未来的白匙",
  xymy_baishi_dmg: "驻足未来的白匙",
  xymy_baishi_adj: "驻足未来的白匙",
  xymy_baishi_fatal: "驻足未来的白匙",
  xymy_baishi_info: "锁定技，你每回合首次不因为流失体力而体力值减小时，你复制「行向过去的黑锁」中一项至最后并防止之；你造成致命伤害时，失去「驻足未来的白匙」并防止之。",

  // 送葬人
  xymy_chongkou: "铳口收束",
  xymy_chongkou_lock: "铳口收束（限定目标）",
  xymy_chongkou_info: "有角色受到伤害后，你可令受伤角色选择是否声明是否有可造成伤害的牌后，观看伤害来源的手牌；若声明正确，伤害来源本回合仅能对其（伤害来源自己）或你不受次数限制的使用牌。",
  xymy_qingli: "清理协议",
  xymy_qingli_info: "回合技，包含你的伤害结算中，伤害来源可以熔铸X张牌并摸该牌目标数张牌，然后该牌伤害+X，若导致角色进入濒死状态，濒死角色跳过求桃直接恢复体力至1。（X为回合角色本回合使用牌数；首次令角色进入濒死时，「熔铸」变为「重铸」且变为锁定技）",

  // 燧石
  xymy_zhichong: "直冲",
  xymy_zhichong_noskill: "直冲（禁伤技）",
  xymy_zhichong_info: "锁定技，你使用目标数唯一的即时牌时，可摸X+1张牌，或获得前X个效果：①无距离限制、无视护甲；②不受次数限制、无视防具；③不可响应、目标不能因该伤害发动技能。（X为跨回合对该目标连续使用牌数，当前牌计入）",
  xymy_ciquan: "刺拳",
  xymy_ciquan_trigger: "刺拳",
  xymy_ciquan_dmg: "刺拳",
  xymy_ciquan_track: "刺拳",
  xymy_ciquan_info: "连招技（黑色牌+【杀】，可跨回合），你可将触发此技能的【杀】视为不受次数限制的刺【杀】，且造成伤害后你可弃置其至多两张牌（手牌或装备）。",

  // 百炼嘉维尔
  xymy_lianju: "链锯强袭",
  xymy_pojun_mark: "破军扣置",
  xymy_pojun_return: "破军扣置",
  xymy_lianju_info: "回合技，你使用伤害类牌指定目标时，可为之依次附魔X个效果：①「无双」；②破军2X（扣置目标至多2X张牌至回合结束）；③你摸两张牌；④造成伤害后你恢复2点溢出体力。（X为你已损体力值+1）",
  xymy_conglin: "丛林之魂",
  xymy_conglin_use: "丛林之魂（转化杀）",
  xymy_conglin_info: "出牌阶段限一次，你可将手牌数调整至体力值，且以此法获得的牌于本回合内可以视为无次数限制的【杀】；若未获得牌，你恢复1点溢出体力。",
};

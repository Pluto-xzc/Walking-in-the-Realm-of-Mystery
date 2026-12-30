import { lib, game, ui, get, ai, _status } from "noname";

/**
 * 行于迷域 · 12张轮换牌组系统（5大轮换套牌，共60张）
 * 每局开始随机选取 1 套（12张）加入196张主牌堆 → 精准凑齐 208 张（4副扑克牌），并在对局日志中公告
 */
const ROTATION_PACKS = [
  {
    id: "blessing",
    name: "星神赐福",
    list: [
      ["club", 4, "xymy_rot_ix"],
      ["club", 9, "xymy_rot_aha"],
      ["diamond", 8, "xymy_rot_aoboluosi"],
      ["diamond", 3, "xymy_rot_boshizun"],
      ["diamond", 13, "xymy_rot_fuli"],
      ["spade", 5, "xymy_rot_kelipo"],
      ["heart", 2, "xymy_rot_lan"],
      ["spade", 12, "xymy_rot_misi"],
      ["spade", 1, "xymy_rot_nanuke"],
      ["heart", 10, "xymy_rot_tayiziyuluosi"],
      ["club", 11, "xymy_rot_xipei"],
      ["heart", 6, "xymy_rot_yaoshi"],
    ],
  },
  {
    id: "ego",
    name: "E:G:O饰品",
    list: [
      ["club", 4, "xymy_rot_baimianhua"],
      ["heart", 6, "xymy_rot_baoyu"],
      ["spade", 1, "xymy_rot_pipatui"],
      ["spade", 5, "xymy_rot_maozu"],
      ["club", 11, "xymy_rot_dianziyang"],
      ["club", 9, "xymy_rot_mingjing"],
      ["diamond", 3, "xymy_rot_zhexue"],
      ["spade", 12, "xymy_rot_pingdeng"],
      ["diamond", 8, "xymy_rot_pobu"],
      ["heart", 2, "xymy_rot_jinianbi"],
      ["heart", 10, "xymy_rot_yeshijing"],
      ["diamond", 13, "xymy_rot_suolian"],
    ],
  },
  {
    id: "expansion",
    name: "官方牌拓展",
    list: [
      ["diamond", 8, "xymy_rot_baiyidujiang"],
      ["diamond", 3, "xymy_rot_chenhuodajie"],
      ["spade", 1, "xymy_rot_du"],
      ["spade", 5, "xymy_rot_guaguliaodu"],
      ["spade", 12, "xymy_rot_jinhe"],
      ["club", 11, "xymy_rot_sanshou"],
      ["diamond", 13, "xymy_rot_taigong"],
      ["club", 9, "xymy_rot_tiejili"],
      ["club", 4, "xymy_rot_tuixinzhifu"],
      ["heart", 6, "xymy_rot_xiaolicangdao"],
      ["heart", 10, "xymy_rot_yinfengjia"],
      ["heart", 2, "xymy_rot_zheji"],
    ],
  },
  {
    id: "coin",
    name: "大炎通宝",
    list: [
      ["spade", 5, "xymy_rot_baiyejuxing"],
      ["spade", 12, "xymy_rot_baizaoshengjing"],
      ["spade", 1, "xymy_rot_dayantongbao"],
      ["diamond", 8, "xymy_rot_yuliangyi"],
      ["diamond", 13, "xymy_rot_guiyidaibi"],
      ["heart", 6, "xymy_rot_hanchuangzhi"],
      ["heart", 2, "xymy_rot_hanre"],
      ["diamond", 3, "xymy_rot_hongni"],
      ["club", 4, "xymy_rot_wurenzhizheng"],
      ["heart", 10, "xymy_rot_yiziluo"],
      ["club", 9, "xymy_rot_zhanxueliu"],
      ["club", 11, "xymy_rot_zhengshangji"],
    ],
  },
  {
    id: "tower",
    name: "杀戮尖塔",
    list: [
      ["heart", 6, "xymy_rot_chuangzaoxingai"],
      ["spade", 12, "xymy_rot_chuishao"],
      ["heart", 10, "xymy_rot_dajiang"],
      ["heart", 2, "xymy_rot_emozhiyan"],
      ["spade", 5, "xymy_rot_laisheng"],
      ["diamond", 8, "xymy_rot_meiyun"],
      ["diamond", 3, "xymy_rot_sheyao"],
      ["club", 11, "xymy_rot_weijuebaoshi"],
      ["club", 9, "xymy_rot_yuxing"],
      ["club", 4, "xymy_rot_zhanhuozhujiu"],
      ["diamond", 13, "xymy_rot_zhiliangzhiyan"],
      ["spade", 1, "xymy_rot_zhushenhuanghun"],
    ],
  },
];

const DAMAGE_CARD_NAMES = new Set([
  "sha", "juedou", "nanman", "wanjian", "jiedao", "shandian", "huogong",
  "xymy_fulei", "xymy_huoshaolianying", "xymy_shuiyan", "xymy_chuqibuyi",
  "xymy_rot_chenhuodajie", "xymy_rot_xiaolicangdao", "xymy_rot_dajiang", "xymy_rot_zhushenhuanghun",
]);

function isDamageClassCard(card) {
  if (!card) return false;
  const name = get.name(card);
  if (DAMAGE_CARD_NAMES.has(name)) return true;
  const sub = get.subtype(card);
  if (sub === "equip1" || sub === "equip4") return true;
  return Boolean(get.tag(card, "damage"));
}

function pickRotationPack() {
  const idx = Math.floor(Math.random() * ROTATION_PACKS.length);
  const chosen = ROTATION_PACKS[idx];
  lib.xymyActiveRotation = chosen;
  return chosen;
}

// 辅助：星神赐福通用过滤（本局未受星神赐福）
function notBlessed(card, player, target) {
  return !target.storage.xymy_blessed;
}
function markBlessed(target) {
  target.storage.xymy_blessed = true;
}

const cards = {
  /* ========================================================================
   * 轮换 1：星神赐福（12张，不可无懈、非基本/锦囊/装备、不可转化）
   * ======================================================================== */
  xymy_rot_ix: {
    fullskin: true, type: "xymy_blessing", enable: false, notarget: true, wuxieable: false,
    ai: { basic: { useful: 8.5, value: 8.5 } },
  },
  xymy_rot_aha: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event, trigger, player) {
      const t = event.target;
      markBlessed(t);
      const j = await t.judge().forResult();
      if (j.color === "red") { if (t.isDamaged()) await t.recover(1); }
      else if (j.color === "black") { await t.loseHp(1); }
      if (j.number % 2 === 0) await t.draw(1);
      else if (t.countCards("he") > 0) await t.chooseToDiscard("he", true);
    },
    ai: { basic: { order: 6, useful: 4, value: 5.5 }, result: { target: 0.4 } },
  },
  xymy_rot_aoboluosi: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      markBlessed(event.target);
      event.target.addTempSkill("xymy_rot_aoboluosi_eff");
    },
    ai: { basic: { order: 7, useful: 5, value: 6.5 }, result: { target: 1.4 } },
  },
  xymy_rot_boshizun: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      const t = event.target;
      markBlessed(t);
      let cur = t.next;
      while (cur && cur !== t) {
        if (cur.countCards("h") > 0) {
          await t.gainPlayerCard(cur, "h", true, "visible");
        }
        cur = cur.next;
      }
    },
    ai: { basic: { order: 8.5, useful: 6, value: 9 }, result: { target: 3 } },
  },
  xymy_rot_fuli: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      const t = event.target;
      markBlessed(t);
      const disc = Array.from(ui.discardPile.childNodes);
      const groups = [
        { label: "基本/锦囊", test: (c) => get.type(c) === "basic" || get.type(c) === "trick" || get.type(c) === "delay" },
        { label: "武器/防具", test: (c) => get.subtype(c) === "equip1" || get.subtype(c) === "equip2" },
        { label: "坐骑/宝物", test: (c) => get.subtype(c) === "equip3" || get.subtype(c) === "equip4" || get.subtype(c) === "equip5" },
      ];
      const gained = [];
      for (const g of groups) {
        const pool = disc.filter((c) => !gained.includes(c) && g.test(c));
        if (!pool.length) continue;
        const pick = await t.chooseCardButton(pool, `浮黎：从弃牌堆获得一张【${g.label}】`).set("ai", (b) => get.value(b.link, t)).forResult();
        if (pick && pick.bool && pick.links && pick.links.length) gained.push(pick.links[0]);
      }
      if (gained.length) await t.gain(gained, "gain2");
    },
    ai: { basic: { order: 7.5, useful: 5.5, value: 8.2 }, result: { target: 2.5 } },
  },
  xymy_rot_kelipo: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      markBlessed(event.target);
      await event.target.changeHujia(3);
    },
    ai: { basic: { order: 7, useful: 6.5, value: 8 }, result: { target: 2.6 } },
  },
  xymy_rot_lan: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      markBlessed(event.target);
      event.target.insertPhase();
    },
    ai: { basic: { order: 8.8, useful: 7.5, value: 9.5 }, result: { target: 4 } },
  },
  xymy_rot_misi: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      markBlessed(event.target);
      event.target.storage.xymy_misi_left = 2;
      event.target.addSkill("xymy_rot_misi_eff");
    },
    ai: { basic: { order: 7.2, useful: 5.5, value: 7.5 }, result: { target: 2 } },
  },
  xymy_rot_nanuke: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event, trigger, player) {
      const t = event.target;
      markBlessed(t);
      let loss = 1;
      if (player.countCards("h") >= 2) {
        const res = await player.chooseToDiscard("h", 2, `纳努克：是否弃置两张手牌令${get.translation(t)}改为失去2点体力？`).set("ai", (c) => {
          return get.attitude(player, t) < 0 ? 6 - get.value(c, player) : 0;
        }).forResult();
        if (res && res.bool) loss = 2;
      }
      await t.loseHp(loss);
    },
    ai: { basic: { order: 7.8, useful: 5.5, value: 8 }, result: { target: -2.5 } },
  },
  xymy_rot_tayiziyuluosi: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event) {
      const t = event.target;
      markBlessed(t);
      await t.draw(6);
      t.addTempSkill("xymy_rot_tayi_eff");
    },
    ai: { basic: { order: 7.5, useful: 6, value: 8.5 }, result: { target: 2.8 } },
  },
  xymy_rot_xipei: {
    fullskin: true, type: "xymy_blessing", enable: false, notarget: true, wuxieable: false,
    ai: { basic: { useful: 8.5, value: 8 } },
  },
  xymy_rot_yaoshi: {
    fullskin: true, type: "xymy_blessing", enable: true, wuxieable: false,
    filterTarget: notBlessed,
    async content(event, trigger, player) {
      const t = event.target;
      markBlessed(t);
      if (t.isDamaged()) await t.recover(2);
      if (t.hp >= t.maxHp && t.countCards("h") > 0 && t !== player) {
        await player.gainPlayerCard(t, "h", true, "visible");
      }
    },
    ai: { basic: { order: 6.5, useful: 7, value: 8 }, result: { target(p, t) { return t.isDamaged() ? 2.8 : 0.5; } } },
  },

  /* ========================================================================
   * 轮换 2：E:G:O饰品（12张）
   * ======================================================================== */
  xymy_rot_baimianhua: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) {
      return target.isTurnedOver() || target.isLinked();
    },
    async content(event) {
      const t = event.target;
      if (t.isTurnedOver()) await t.turnOver(false);
      if (t.isLinked()) await t.link(false);
      await t.loseHp(1);
    },
    ai: { basic: { order: 7, useful: 4, value: 6 }, result: { target: -1.8 } },
  },
  xymy_rot_baoyu: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_baoyu_skill"],
    ai: { basic: { equipValue: 7.2 } },
  },
  xymy_rot_pipatui: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -2 },
    skills: ["xymy_rot_pipatui_skill"],
    ai: { basic: { equipValue: 6.5 } },
  },
  xymy_rot_maozu: {
    fullskin: true, type: "equip", subtype: "equip3", distance: { globalTo: 1 },
    skills: ["xymy_rot_maozu_skill"],
    ai: { basic: { equipValue: 8 } },
  },
  xymy_rot_dianziyang: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -3 },
    skills: ["xymy_rot_dianziyang_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_mingjing: {
    fullskin: true, type: "equip", subtype: "equip1",
    skills: ["xymy_rot_mingjing_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_zhexue: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_zhexue_skill"],
    ai: { basic: { equipValue: 6.5 } },
  },
  xymy_rot_pingdeng: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -1 },
    skills: ["xymy_rot_pingdeng_skill"],
    ai: { basic: { equipValue: 5.5 } },
  },
  xymy_rot_pobu: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_pobu_skill"],
    ai: { basic: { equipValue: 8 } },
  },
  xymy_rot_jinianbi: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_jinianbi_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_yeshijing: {
    fullskin: true, type: "trick", enable: true, filterTarget: true,
    async content(event, trigger, player) {
      const t = event.target;
      const hs = t.getCards("h");
      if (!hs.length) return;
      await t.showCards(hs, `${get.translation(t)} 因【夜视镜】明置所有手牌`);
      const types = new Set(hs.map((c) => get.type(c)));
      player.storage.xymy_yeshijing_bonus = (player.storage.xymy_yeshijing_bonus || 0) + types.size;
      player.addTempSkill("xymy_rot_yeshijing_eff");
    },
    ai: { basic: { order: 8, useful: 5, value: 7 }, result: { player: 1.8 } },
  },
  xymy_rot_suolian: {
    fullskin: true, type: "equip", subtype: "equip4", distance: { globalFrom: -1 },
    skills: ["xymy_rot_suolian_skill"],
    ai: { basic: { equipValue: 7 } },
  },

  /* ========================================================================
   * 轮换 3：官方牌拓展（12张）
   * ======================================================================== */
  xymy_rot_baiyidujiang: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player; },
    async content(event, trigger, player) {
      const t = event.target;
      const counts = game.filterPlayer().map((p) => p.countCards("h"));
      const maxH = Math.max(...counts), minH = Math.min(...counts);
      const res = await player.chooseControl("摸至全场最多", "弃至全场最少").set("prompt", `白衣渡江：令${get.translation(t)}执行一项`).set("ai", () => {
        return get.attitude(player, t) > 0 ? "摸至全场最多" : "弃至全场最少";
      }).forResult();
      if (res.control === "摸至全场最多") {
        const diff = maxH - t.countCards("h");
        if (diff > 0) await t.draw(diff);
      } else {
        const diff = t.countCards("h") - minH;
        if (diff > 0) await t.chooseToDiscard("h", diff, true);
      }
    },
    ai: { basic: { order: 7.5, useful: 5, value: 7.5 }, result: { target(p, t) { return get.attitude(p, t) > 0 ? 2 : -2; } } },
  },
  xymy_rot_chenhuodajie: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player && target.countCards("h") > 0; },
    async content(event, trigger, player) {
      const t = event.target;
      if (!t.countCards("h")) return;
      const pick = await player.choosePlayerCard(t, "h", true, "趁火打劫：选择展示其一张手牌").forResult();
      const c = pick.links[0];
      await t.showCards([c]);
      const ans = await t.chooseControl("将展示牌交给使用者", "受到1点伤害").set("prompt", `趁火打劫：选择一项`).set("ai", () => {
        return t.hp <= 1 || get.value(c, t) < 6 ? "将展示牌交给使用者" : "受到1点伤害";
      }).forResult();
      if (ans.control === "将展示牌交给使用者") await player.gain([c], t, "give");
      else await t.damage(1);
    },
    ai: { basic: { order: 7.4, useful: 5, value: 7.5 }, result: { target: -1.8 } },
  },
  xymy_rot_du: {
    fullskin: true, type: "basic", enable: false, notarget: true,
    ai: { basic: { useful: -4, value: -4 } },
  },
  xymy_rot_guaguliaodu: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target.isDamaged(); },
    async content(event) {
      const t = event.target;
      await t.recover(1);
      if (t.countCards("h", { name: "xymy_rot_du" }) > 0) {
        const res = await t.chooseToDiscard("h", { name: "xymy_rot_du" }, "刮骨疗毒：是否无代价弃置一张【毒】？").set("ai", () => 10).forResult();
        if (res && res.bool && res.cards) res.cards.forEach((c) => { c._xymySafeDu = true; });
      }
    },
    ai: { basic: { order: 6.5, useful: 6, value: 7 }, result: { target: 2 } },
  },
  xymy_rot_jinhe: {
    fullskin: true, type: "equip", subtype: "equip5", selectTarget: 1, filterTarget: true, modTarget: true,
    skills: ["xymy_rot_jinhe_skill"],
    ai: { basic: { equipValue: 5 } },
  },
  xymy_rot_sanshou: {
    fullskin: true, type: "equip", subtype: "equip2",
    skills: ["xymy_rot_sanshou_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_taigong: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_taigong_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_tiejili: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -4 },
    skills: ["xymy_rot_tiejili_skill"],
    ai: { basic: { equipValue: 5.5 } },
  },
  xymy_rot_tuixinzhifu: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player && target.countCards("hej") > 0; },
    async content(event, trigger, player) {
      const t = event.target;
      const n = Math.min(2, t.countCards("hej"));
      if (!n) return;
      const gainRes = await player.gainPlayerCard(t, "hej", [1, n], true).forResult();
      const got = (gainRes && gainRes.cards) ? gainRes.cards.length : 0;
      if (got > 0 && player.countCards("h") > 0) {
        const giveNum = Math.min(got, player.countCards("h"));
        const give = await player.chooseCard("h", giveNum, true, `推心置腹：将${giveNum}张手牌交给${get.translation(t)}`).forResult();
        if (give && give.cards && give.cards.length) await t.gain(give.cards, player, "giveAuto");
      }
    },
    ai: { basic: { order: 7.2, useful: 4.5, value: 6.5 }, result: { target: -1 } },
  },
  xymy_rot_xiaolicangdao: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player; },
    async content(event) {
      const t = event.target;
      const drawN = Math.min(5, t.getDamagedHp());
      if (drawN > 0) await t.draw(drawN);
      await t.damage(1);
    },
    ai: { basic: { order: 6.8, useful: 4.5, value: 6.8 }, result: { target(p, t) { return t.isDamaged() ? -0.8 : -2; } } },
  },
  xymy_rot_yinfengjia: {
    fullskin: true, type: "equip", subtype: "equip2", selectTarget: 1, filterTarget: true, modTarget: true,
    skills: ["xymy_rot_yinfengjia_skill"],
    ai: { basic: { order: 6, equipValue: -3 }, result: { target: -2 } },
  },
  xymy_rot_zheji: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: 1 }, selectTarget: 1, filterTarget: true, modTarget: true,
    ai: { basic: { order: 6, equipValue: -3 }, result: { target(p, t) { return t.getEquip(1) ? -2.5 : -0.8; } } },
  },

  /* ========================================================================
   * 轮换 4：大炎通宝（12张）
   * ======================================================================== */
  xymy_rot_baiyejuxing: {
    fullskin: true, type: "equip", subtype: "equip2", distance: { globalTo: 1 },
    skills: ["xymy_rot_baiyejuxing_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_baizaoshengjing: {
    fullskin: true, type: "equip", subtype: "equip2",
    skills: ["xymy_rot_baizaoshengjing_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_dayantongbao: {
    fullskin: true, type: "equip", subtype: "equip2", selectTarget: 1, filterTarget: true, modTarget: true,
    skills: ["xymy_rot_dayantongbao_skill"],
    ai: { basic: { order: 5, equipValue: 4.5 }, result: { target: 1 } },
  },
  xymy_rot_yuliangyi: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player; },
    async content(event, trigger, player) {
      const t = event.target;
      const g1 = 8 - player.countCards("h");
      const g2 = 8 - t.countCards("h");
      const gainedP = g1 > 0 ? (await player.draw(g1).forResult()) || [] : [];
      const gainedT = g2 > 0 ? (await t.draw(g2).forResult()) || [] : [];
      player.storage.xymy_yuliangyi = { target: t, cardsP: gainedP, cardsT: gainedT };
      player.addTempSkill("xymy_rot_yuliangyi_eff", { player: "phaseUseAfter" });
    },
    ai: { basic: { order: 7, useful: 5, value: 7.5 }, result: { player: 2 } },
  },
  xymy_rot_guiyidaibi: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -4 },
    skills: ["xymy_rot_guiyidaibi_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_hanchuangzhi: {
    fullskin: true, type: "trick", enable: true, selectTarget: -1,
    filterTarget(card, player, target) {
      const minH = Math.min(...game.filterPlayer().map((p) => p.countCards("h")));
      return target.countCards("h") === minH;
    },
    async content(event) {
      await event.target.draw(2);
      event.target.addTempSkill("xymy_rot_hanchuangzhi_eff");
    },
    ai: { basic: { order: 6, useful: 4.5, value: 6.5 }, result: { target: 1 } },
  },
  xymy_rot_hanre: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_hanre_skill"],
    ai: { basic: { equipValue: 6.8 } },
  },
  xymy_rot_hongni: {
    fullskin: true, type: "equip", subtype: "equip2",
    skills: ["xymy_rot_hongni_skill"],
    ai: { basic: { equipValue: 6.8 } },
  },
  xymy_rot_wurenzhizheng: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -2 },
    skills: ["xymy_rot_wurenzhizheng_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_yiziluo: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_yiziluo_skill"],
    ai: { basic: { equipValue: 7 } },
  },
  xymy_rot_zhanxueliu: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_zhanxueliu_skill"],
    ai: { basic: { equipValue: 5.5 } },
  },
  xymy_rot_zhengshangji: {
    fullskin: true, type: "trick", enable: true, selectTarget: -1, filterTarget: true,
    async content(event) {
      const t = event.target;
      const hs = t.getCards("h");
      if (!hs.length) return;
      const types = new Set(hs.map((c) => get.type(c))).size;
      const suits = new Set(hs.map((c) => get.suit(c))).size;
      const drawN = types + Math.floor(suits / 2) * 3;
      const ok = await t.chooseBool(`争商机：是否弃置全部手牌(${hs.length}张)并摸${drawN}张牌？`).set("ai", () => drawN > hs.length).forResult();
      if (ok && ok.bool) {
        await t.discard(hs);
        if (drawN > 0) await t.draw(drawN);
      }
    },
    ai: { basic: { order: 7, useful: 4.5, value: 6.8 }, result: { target: 0.8 } },
  },

  /* ========================================================================
   * 轮换 5：杀戮尖塔（12张）
   * ======================================================================== */
  xymy_rot_chuangzaoxingai: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_chuangzaoxingai_skill"],
    ai: { basic: { equipValue: 8 } },
  },
  xymy_rot_chuishao: {
    fullskin: true, type: "trick", enable: true, filterTarget: true,
    async content(event, trigger, player) {
      const t = event.target;
      const elig = t.getCards("h", (c) => get.type(c) === "basic" && get.name(c) !== "sha");
      let count = 0;
      if (elig.length > 0) {
        const res = await t.chooseToDiscard("h", [1, Math.min(3, elig.length)], (c) => get.type(c) === "basic" && get.name(c) !== "sha", "吹哨：可熔铸至多3张非【杀】基本牌（每少1张依次承受翻面/1伤/1伤）").set("ai", (c) => 7 - get.value(c, t)).forResult();
        if (res && res.bool && res.cards && res.cards.length) {
          count = res.cards.length;
          await t.draw(1);
        }
      }
      const miss = 3 - count;
      if (miss >= 1) await t.turnOver();
      if (miss >= 2) await t.damage(1);
      if (miss >= 3) await t.damage(1);
    },
    ai: { basic: { order: 7.4, useful: 5, value: 7.8 }, result: { target: -2.4 } },
  },
  xymy_rot_dajiang: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(card, player, target) { return target !== player; },
    async content(event, trigger, player) {
      await event.target.damage(1);
      const pick = await player.chooseControl("点数小于5的伤害类", "点数大于9的非伤害类").set("prompt", "大奖：翻开牌堆顶3张，获得符合选项的牌").set("ai", () => "点数大于9的非伤害类").forResult();
      const top = get.cards(3);
      await game.cardsGotoOrdering(top);
      await player.showCards(top, "大奖 · 翻开牌堆顶3张");
      const take = [], disc = [];
      for (const c of top) {
        const num = get.number(c);
        const dmg = isDamageClassCard(c);
        const match = pick.control.startsWith("点数小于5") ? (num < 5 && dmg) : (num > 9 && !dmg);
        (match ? take : disc).push(c);
      }
      if (take.length) await player.gain(take, "gain2");
      if (disc.length) await game.cardsDiscard(disc);
    },
    ai: { basic: { order: 7.5, useful: 5, value: 7.8 }, result: { target: -2 } },
  },
  xymy_rot_emozhiyan: {
    fullskin: true, type: "trick", enable: true, selectTarget: -1, toself: true,
    filterTarget(c, p, t) { return t === p; }, modTarget: true,
    async content(event) {
      const t = event.target;
      const hs = t.getCards("h");
      if (hs.length) await t.showCards(hs);
      const nonDmg = t.getCards("hej", (c) => !isDamageClassCard(c));
      if (nonDmg.length) {
        await t.lose(nonDmg, ui.special);
        const drawN = Math.floor(nonDmg.length / 3) * 2;
        if (drawN > 0) {
          await t.draw(drawN);
          t.addTempSkill("xymy_rot_emo_unlimited");
        }
      }
    },
    ai: { basic: { order: 6, useful: 3.5, value: 5.5 }, result: { target: 0.8 } },
  },
  xymy_rot_laisheng: {
    fullskin: true, type: "equip", subtype: "equip5",
    skills: ["xymy_rot_laisheng_skill"],
    ai: { basic: { equipValue: 7.5 } },
  },
  xymy_rot_meiyun: {
    fullskin: true, type: "trick", enable: false, notarget: true,
    ai: { basic: { useful: -6, value: -6 } },
  },
  xymy_rot_sheyao: {
    fullskin: true, type: "trick", enable: true,
    filterTarget(c, p, t) { return t !== p; },
    async content(event) {
      const cnt = Math.max(1, event.card?.storage?.xymy_sheyao_shown || 1);
      const dus = [];
      for (let i = 0; i < cnt; i++) dus.push(game.createCard2("xymy_rot_du", "spade", 1));
      await event.target.gain(dus, "gain2");
    },
    ai: { basic: { order: 7, useful: 4.5, value: 6.5 }, result: { target: -1.8 } },
  },
  xymy_rot_weijuebaoshi: {
    fullskin: true, type: "trick", enable: true, selectTarget: -1, filterTarget: true,
    async content(event) {
      const t = event.target;
      await t.draw(1);
      if (t.countCards("h") > 0) {
        const res = await t.chooseCard("h", true, "未掘宝石：将一张手牌正面朝上洗入牌堆").forResult();
        if (res && res.cards && res.cards.length) {
          const c = res.cards[0];
          c._xymyGemCard = true;
          await t.lose([c], ui.cardPile, "insert");
          ui.cardPile.appendChild(c);
        }
      }
    },
    async contentAfter() {
      const children = Array.from(ui.cardPile.childNodes);
      children.randomSort();
      for (const ch of children) ui.cardPile.appendChild(ch);
    },
    ai: { basic: { order: 6.5, useful: 4, value: 6 }, result: { target: 0.5 } },
  },
  xymy_rot_yuxing: {
    fullskin: true, type: "trick", enable: false, notarget: true,
    ai: { basic: { useful: -5, value: -5 } },
  },
  xymy_rot_zhanhuozhujiu: {
    fullskin: true, type: "equip", subtype: "equip1", distance: { attackFrom: -2 },
    skills: ["xymy_rot_zhanhuozhujiu_skill"],
    ai: { basic: { equipValue: 7.2 } },
  },
  xymy_rot_zhiliangzhiyan: {
    fullskin: true, type: "trick", enable: true, filterTarget: true,
    async content(event) {
      await event.target.draw(3);
      event.target.addTempSkill("xymy_rot_zhiliang_eff");
    },
    ai: { basic: { order: 8, useful: 5.5, value: 8 }, result: { target: 2 } },
  },
  xymy_rot_zhushenhuanghun: {
    fullskin: true, type: "delay", enable: true, selectTarget: -1, toself: true,
    filterTarget(card, player, target) { return lib.filter.judge(card, player, target) && player === target; },
    judge(card) { return get.suit(card) === "diamond" ? -4 : 1; },
    judge2(res) { return res.bool === false; },
    async effect(event) {
      if (event.result.bool === false) {
        for (let i = 0; i < 3; i++) {
          const alive = game.filterPlayer();
          if (!alive.length) break;
          const victim = alive.randomGet();
          const dmg = 1 + Math.floor(Math.random() * 3);
          await victim.damage(dmg, "thunder", "nosource");
        }
      }
    },
    ai: { basic: { order: 2, useful: 1, value: 3 }, result: { target: -0.5 } },
  },
};

const skills = {
  // ---- 全局公告本局轮换牌组 ----
  _xymy_rotation_announce: {
    trigger: { global: "gameStart" },
    forced: true,
    silent: true,
    filter() { return Boolean(lib.xymyActiveRotation && !_status.xymyRotationAnnounced); },
    async content() {
      _status.xymyRotationAnnounced = true;
      const p = lib.xymyActiveRotation;
      game.log(`【本局轮换牌组】${p.name}（12张）已加入牌堆，牌堆总计 ${lib.card.list.length} 张`);
    },
  },

  // ---- 星神赐福辅助技能 ----
  _xymy_rot_ix_trigger: {
    trigger: { global: "useCard" },
    filter(event, player) {
      return event.player !== player && event.card.name !== "xymy_rot_ix" && player.countCards("h", { name: "xymy_rot_ix" }) > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseToDiscard("h", { name: "xymy_rot_ix" }, `IX：是否使用【IX】令${get.translation(trigger.player)}使用的【${get.translation(trigger.card)}】无效？`).set("ai", () => {
        return get.attitude(player, trigger.player) < 0 ? 8 : 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      trigger.targets.length = 0;
      trigger.all_excluded = true;
      game.log(player, "发动星神赐福【IX】，令", trigger.card, "无效");
    },
  },
  _xymy_rot_xipei_trigger: {
    trigger: { global: "damageBegin4" },
    filter(event, player) {
      return !event.player.storage.xymy_blessed && player.countCards("h", { name: "xymy_rot_xipei" }) > 0;
    },
    async cost(event, trigger, player) {
      const res = await player.chooseToDiscard("h", { name: "xymy_rot_xipei" }, `希佩：是否对${get.translation(trigger.player)}使用【希佩】免除此次伤害？`).set("ai", () => {
        return get.attitude(player, trigger.player) > 0 && trigger.num >= 1 ? 9 : 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      markBlessed(trigger.player);
      trigger.cancel();
      game.addGlobalSkill("xymy_rot_xipei_global");
      player.addTempSkill("xymy_rot_xipei_cleanup");
      const drawers = [player, trigger.player];
      if (trigger.source && !drawers.includes(trigger.source)) drawers.push(trigger.source);
      for (const p of drawers) await p.draw(1);
    },
  },
  xymy_rot_xipei_global: {
    trigger: { global: "damageBegin4" },
    forced: true,
    silent: true,
    async content(event, trigger) { if (trigger.num > 0) trigger.num--; },
  },
  xymy_rot_xipei_cleanup: {
    onremove() { game.removeGlobalSkill("xymy_rot_xipei_global"); },
  },
  xymy_rot_aoboluosi_eff: {
    mod: { maxHandcardFinal() { return 1; } },
    trigger: { source: "damageSource", player: "drawBegin" },
    async content(event, trigger, player) {
      if (trigger.name === "damage") {
        const ok = await player.chooseBool(`奥博洛斯：是否摸 ${trigger.num} 张牌？`).set("ai", () => true).forResult();
        if (ok && ok.bool) await player.draw(trigger.num);
      } else if (trigger.num > 0 && player.isDamaged() && trigger.getParent().name !== "xymy_rot_aoboluosi_eff") {
        const ok = await player.chooseBool("奥博洛斯：是否少摸一张牌并回复1点体力？").set("ai", () => true).forResult();
        if (ok && ok.bool) { trigger.num--; await player.recover(1); }
      }
    },
  },
  xymy_rot_misi_eff: {
    trigger: { player: "useCard" },
    filter(event, player) { return (player.storage.xymy_misi_left || 0) > 0; },
    async content(event, trigger, player) {
      player.storage.xymy_misi_left--;
      if (player.storage.xymy_misi_left <= 0) player.removeSkill("xymy_rot_misi_eff");
      const others = game.filterPlayer((p) => p !== player);
      for (const cur of others) {
        const q = await cur.chooseBool(`迷思：是否质疑${get.translation(player)}使用的【${get.translation(trigger.card)}】？`).set("ai", () => false).forResult();
        if (q && q.bool) {
          trigger.effectCount = (trigger.effectCount || 1) + 1;
          break;
        }
      }
    },
  },
  xymy_rot_tayi_eff: {
    trigger: { player: ["useCardBegin", "respondBegin"] },
    forced: true,
    async content(event, trigger, player) {
      if (player.countCards("he") > 0) {
        const res = await player.chooseToDiscard("he", "塔伊兹育罗斯：弃置一张牌，否则失去1点体力").set("ai", (c) => 7 - get.value(c, player)).forResult();
        if (res && res.bool) return;
      }
      await player.loseHp(1);
    },
  },

  // ---- EGO饰品技能 ----
  xymy_rot_baoyu_skill: {
    equipSkill: true,
    trigger: { global: "phaseDiscardAfter" },
    forced: true,
    filter(event, player) {
      return event.player !== player && event.cards && event.cards.length > 0;
    },
    async content(event, trigger, player) { await player.draw(1); },
    global: "xymy_rot_baoyu_mod",
  },
  xymy_rot_baoyu_mod: {
    mod: {
      maxHandcard(player, num) {
        const cnt = game.countPlayer((p) => p !== player && p.hasSkill("xymy_rot_baoyu_skill"));
        return num - cnt;
      },
    },
  },
  xymy_rot_pipatui_skill: {
    equipSkill: true,
    trigger: { source: "damageBegin1" },
    filter(event) { return event.hasNature("fire"); },
    async cost(event, trigger, player) {
      const opts = ["伤害+1"];
      if (player.countCards("he") >= 2) opts.push("重铸两张牌");
      opts.push("cancel2");
      const pick = await player.chooseControl(opts).set("prompt", "火热多汁琵琶腿：选择一项").set("ai", () => "伤害+1").forResult();
      event.result = { bool: Boolean(pick && pick.control !== "cancel2"), cost_data: pick?.control };
    },
    async content(event, trigger, player) {
      if (event.cost_data === "伤害+1") trigger.num++;
      else {
        const cr = await player.chooseCard("he", 2, true, "火热多汁琵琶腿：选择两张牌重铸").forResult();
        if (cr && cr.cards && cr.cards.length) await player.recast(cr.cards);
      }
    },
  },
  xymy_rot_maozu_skill: {
    equipSkill: true,
    trigger: { player: "useCardToPlayered" },
    filter(event, player) {
      const t = event.target;
      const diff = Math.max(player.countCards("h") - t.countCards("h"), player.hp - t.hp);
      if (diff <= 0) return false;
      const x = Math.max(1, 3 - diff);
      return player.countCards("he") >= x;
    },
    async cost(event, trigger, player) {
      const t = trigger.target;
      const diff = Math.max(player.countCards("h") - t.countCards("h"), player.hp - t.hp);
      const x = Math.max(1, 3 - diff);
      const res = await player.chooseToDiscard("he", x, `卯足：是否熔铸${x}张牌令此牌对${get.translation(t)}造成的伤害+1？`).set("ai", (c) => {
        return get.attitude(player, t) < 0 ? 6.5 - get.value(c, player) : 0;
      }).forResult();
      event.result = { bool: Boolean(res && res.bool) };
    },
    async content(event, trigger, player) {
      await player.draw(1);
      trigger.getParent().baseDamage = (trigger.getParent().baseDamage || 1) + 1;
    },
  },
  xymy_rot_dianziyang_skill: {
    equipSkill: true,
    mod: {
      cardUsable(card, player, num) {
        if (card.name === "sha" && game.dead && game.dead.length > 0) return num + 1;
      },
    },
    trigger: { player: "useCardToPlayered" },
    forced: true,
    filter(event, player) { return event.card.name === "sha" && player.countCards("e") > 3; },
    async content(event, trigger) {
      trigger.getParent().shanRequired = (trigger.getParent().shanRequired || 1) + 1;
    },
  },
  xymy_rot_mingjing_skill: {
    equipSkill: true,
    mod: {
      attackRange(player, num) {
        const used = new Set(player.getHistory("useCard").map((e) => get.type(e.card)));
        return used.size >= 1 ? num + 2 : num;
      },
    },
    trigger: { source: "damageBegin1", player: "useCardToPlayered" },
    forced: true,
    filter(event, player) {
      const used = new Set(player.getHistory("useCard").map((e) => get.type(e.card)));
      if (event.name === "damage") return used.size >= 2;
      return used.size >= 3;
    },
    async content(event, trigger) {
      if (trigger.name === "damage") trigger.num++;
      else trigger.getParent().directHit.add(trigger.target);
    },
  },
  xymy_rot_zhexue_skill: {
    equipSkill: true,
    trigger: { player: ["judgeAfter", "judgeBegin"] },
    forced: true,
    async content(event, trigger, player) {
      if (trigger.name === "judge" && trigger.result && trigger.result.bool === false) {
        player.storage.xymy_zhexue_on = true;
      } else if (trigger.name === "judgeBegin" && player.storage.xymy_zhexue_on) {
        trigger.judge2 = () => true;
      }
    },
  },
  xymy_rot_pingdeng_skill: {
    equipSkill: true,
    global: "xymy_rot_pingdeng_block",
  },
  xymy_rot_pingdeng_block: {
    skillBlocker(skill, player) {
      const cur = _status.currentPhase;
      if (!cur || !cur.hasSkill("xymy_rot_pingdeng_skill")) return false;
      if (skill === "xymy_rot_pingdeng_skill" || skill === "xymy_rot_pingdeng_block") return false;
      const info = lib.skill[skill];
      if (!info || info.charlotte || info.superCharlotte) return false;
      return true;
    },
  },
  xymy_rot_pobu_skill: {
    equipSkill: true,
    trigger: { player: ["loseAfter", "phaseEnd"] },
    forced: true,
    async content(event, trigger, player) {
      if (trigger.name === "phaseEnd") {
        const tmp = player.storage.xymy_pobu_armor || 0;
        if (tmp > 0 && player.hujia > 0) await player.changeHujia(-Math.min(tmp, player.hujia));
        player.storage.xymy_pobu_armor = 0;
      } else if (trigger.cards && trigger.cards.length) {
        await player.changeHujia(1);
        player.storage.xymy_pobu_armor = (player.storage.xymy_pobu_armor || 0) + 1;
      }
    },
  },
  xymy_rot_jinianbi_skill: {
    equipSkill: true,
    usable: 1,
    trigger: { player: "useCardAfter" },
    forced: true,
    filter(event) {
      return isDamageClassCard(event.card) && event.targets && event.targets.length === 1 && !event.player.getHistory("sourceDamage", (e) => e.card === event.card).length && !event.card._xymyCoinDone;
    },
    async content(event, trigger, player) {
      const t = trigger.targets[0];
      if (t && t.isIn()) {
        const vcard = get.autoViewAs({ name: trigger.card.name, nature: trigger.card.nature }, []);
        vcard._xymyCoinDone = true;
        await player.useCard(vcard, t, false);
      }
    },
  },
  xymy_rot_yeshijing_eff: {
    trigger: { source: "damageBegin1" },
    filter(event, player) { return (player.storage.xymy_yeshijing_bonus || 0) > 0; },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`夜视镜：是否消耗1次增伤令此伤害+1（剩余${player.storage.xymy_yeshijing_bonus}次）？`).set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      player.storage.xymy_yeshijing_bonus--;
      trigger.num++;
    },
    onremove(player) { player.storage.xymy_yeshijing_bonus = 0; },
  },
  xymy_rot_suolian_skill: {
    equipSkill: true,
    trigger: { global: "damageEnd" },
    filter(event) { return Boolean(event.source && event.source.isIn()); },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool(`永恒的缘分锁链：是否令${get.translation(trigger.source)}获得1枚“指”？`).set("ai", () => get.attitude(player, trigger.source) < 0).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger) {
      const src = trigger.source;
      src.storage.xymy_zhi = Math.min(3, (src.storage.xymy_zhi || 0) + 1);
      src.markSkill("xymy_rot_suolian_mark");
    },
    mod: {
      attackRange(player, num) {
        const maxZhi = Math.max(0, ...game.filterPlayer().map((p) => p.storage.xymy_zhi || 0));
        return num + maxZhi;
      },
    },
  },
  xymy_rot_suolian_mark: {
    marktext: "指",
    intro: { content: (st, p) => `当前拥有 ${p.storage.xymy_zhi || 0} 枚“指”` },
  },

  // ---- 官方牌拓展技能 ----
  _xymy_rot_du_lose: {
    trigger: { player: "loseAfter" },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.hs && evtl.hs.some((c) => c.name === "xymy_rot_du" && !c._xymySafeDu));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      const cnt = evtl.hs.filter((c) => c.name === "xymy_rot_du" && !c._xymySafeDu).length;
      if (cnt > 0) await player.loseHp(cnt);
    },
  },
  xymy_rot_jinhe_skill: {
    equipSkill: true,
    trigger: { player: "equipAfter" },
    forced: true,
    filter(event) { return event.card && event.card.name === "xymy_rot_jinhe"; },
    async content(event, trigger, player) {
      const top3 = get.cards(3);
      await game.cardsGotoOrdering(top3);
      const pick = await player.chooseCardButton(top3, true, "锦盒：选择一张扣置为“礼”，获得其余两张").forResult();
      const li = pick.links[0];
      const rest = top3.filter((c) => c !== li);
      player.storage.xymy_jinhe_li = li;
      if (rest.length) await player.gain(rest, "gain2");
    },
  },
  xymy_rot_sanshou_skill: {
    equipSkill: true,
    trigger: { player: "damageBegin4" },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("三首：是否亮出牌堆顶3张牌尝试防止此伤害？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const top3 = get.cards(3);
      await player.showCards(top3, "三首 · 亮出牌堆顶3张");
      const usedTypes = new Set(game.getGlobalHistory("useCard").map((e) => get.type(e.card)));
      if (top3.some((c) => !usedTypes.has(get.type(c)))) trigger.cancel();
      await game.cardsDiscard(top3);
    },
  },
  xymy_rot_taigong_skill: {
    equipSkill: true,
    trigger: { player: ["phaseUseBegin", "phaseUseEnd"], source: "damageBegin1" },
    async content(event, trigger, player) {
      if (trigger.name === "damage") {
        if (trigger.hasNature("thunder") && !player.storage.xymy_taigong_used) {
          player.storage.xymy_taigong_used = true;
          trigger.num++;
        }
      } else if (trigger.name === "phaseUseBegin") {
        player.storage.xymy_taigong_used = false;
        const pick = await player.chooseTarget("太公阴符：是否横置或重置一名角色？").set("ai", (t) => (t.isLinked() ? get.attitude(player, t) : -get.attitude(player, t))).forResult();
        if (pick && pick.bool && pick.targets && pick.targets.length) await pick.targets[0].link();
      } else if (trigger.name === "phaseUseEnd" && player.countCards("h") > 0) {
        const res = await player.chooseCard("h", [1, Infinity], "太公阴符：是否重铸任意张手牌？").set("ai", (c) => 5.5 - get.value(c, player)).forResult();
        if (res && res.bool && res.cards && res.cards.length) await player.recast(res.cards);
      }
    },
  },
  xymy_rot_tiejili_skill: {
    equipSkill: true,
    trigger: { source: ["damageBegin1", "damageSource"] },
    forced: true,
    async content(event, trigger, player) {
      if (trigger.name === "damageBegin1") {
        if (trigger.card && get.color(trigger.card) === "black") trigger.num++;
        else if (trigger.card && get.color(trigger.card) === "red" && trigger.num > 0) trigger.num--;
      } else if (player.hp > 1) {
        await player.loseHp(1);
      }
    },
  },
  xymy_rot_yinfengjia_skill: {
    equipSkill: true,
    trigger: { player: "damageBegin3" },
    forced: true,
    filter(event) { return event.card && (get.type(event.card) === "trick" || get.type(event.card) === "delay"); },
    async content(event, trigger) { trigger.num++; },
  },

  // ---- 大炎通宝技能 ----
  xymy_rot_baiyejuxing_skill: {
    equipSkill: true,
    usable: 1,
    trigger: { target: "useCardToAfter" },
    forced: true,
    filter(event, player) { return Boolean(player.getEquip(3) && isDamageClassCard(event.card)); },
    async content(event, trigger, player) { await player.draw(1); },
  },
  xymy_rot_baizaoshengjing_skill: {
    equipSkill: true,
    usable: 1,
    trigger: { player: "loseAfter" },
    forced: true,
    filter(event, player) {
      return event.cards && event.cards.length > 0 && !event.cards.some((c) => c.name === "xymy_rot_baizaoshengjing");
    },
    async content(event, trigger, player) {
      player.storage.xymy_baizao_cnt = (player.storage.xymy_baizao_cnt || 0) + 1;
    },
  },
  xymy_rot_dayantongbao_skill: {
    equipSkill: true,
    trigger: { player: "loseAfter", global: ["equipAfter", "loseAsyncAfter"] },
    forced: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.es && evtl.es.some((c) => c.name === "xymy_rot_dayantongbao"));
    },
    async content(event, trigger, player) { await player.draw(1); },
  },
  xymy_rot_yuliangyi_eff: {
    mod: {
      playerEnabled(card, player, target) {
        const st = player.storage.xymy_yuliangyi;
        if (st && st.target && target !== st.target && target !== player) return false;
      },
    },
    onremove(player) { delete player.storage.xymy_yuliangyi; },
  },
  xymy_rot_guiyidaibi_skill: {
    equipSkill: true,
    trigger: { player: ["equipAfter", "loseAfter"] },
    forced: true,
    async content(event, trigger, player) {
      if (trigger.name === "equipAfter" && trigger.card?.name === "xymy_rot_guiyidaibi") {
        await player.draw(2);
      } else if (trigger.name === "loseAfter") {
        const evtl = trigger.getl ? trigger.getl(player) : null;
        if (evtl && evtl.es && evtl.es.some((c) => c.name === "xymy_rot_guiyidaibi") && player.countCards("he") > 0) {
          await player.chooseToDiscard("he", Math.min(2, player.countCards("he")), true);
        }
      }
    },
  },
  xymy_rot_hanchuangzhi_eff: {
    mod: { cardEnabled() { return false; }, cardRespondable() { return false; } },
  },
  xymy_rot_hanre_skill: {
    equipSkill: true,
    usable: 1,
    trigger: { player: "damageBegin4" },
    forced: true,
    filter(event) { return event.card && get.color(event.card) === "red" && event.num > 0; },
    async content(event, trigger) { trigger.num--; },
  },
  xymy_rot_hongni_skill: {
    equipSkill: true,
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      const cols = new Set(game.getGlobalHistory("useCard", (e) => e.targets && e.targets.includes(player)).map((e) => get.color(e.card)));
      return cols.has("red") && cols.has("black");
    },
    async content(event, trigger, player) { await player.draw(2); },
  },
  xymy_rot_wurenzhizheng_skill: {
    equipSkill: true,
    trigger: { player: "useCardAfter" },
    filter(event) { return event.card.name === "sha"; },
    async cost(event, trigger, player) {
      const ok = await player.chooseBool("武人之争：是否进行判定？").set("ai", () => true).forResult();
      event.result = { bool: Boolean(ok && ok.bool) };
    },
    async content(event, trigger, player) {
      const j = await player.judge().forResult();
      if (j.color === "red") player.addTempSkill("xymy_rot_wuren_red");
      else if (j.color === "black") player.addTempSkill("xymy_rot_wuren_black");
    },
  },
  xymy_rot_wuren_red: {
    trigger: { source: "damageBegin1" }, forced: true,
    filter(event) { return isDamageClassCard(event.card); },
    async content(event, trigger) { trigger.num++; },
  },
  xymy_rot_wuren_black: {
    trigger: { source: "damageBefore" }, forced: true,
    async content(event, trigger) { trigger.cancel(); await trigger.player.loseHp(trigger.num); },
  },
  xymy_rot_yiziluo_skill: {
    equipSkill: true,
    trigger: { player: "phaseDrawBegin2" },
    forced: true,
    async content(event, trigger) { trigger.num += 2; },
  },
  xymy_rot_zhanxueliu_skill: {
    equipSkill: true,
    mod: { maxHandcard(player, num) { return num - 1; } },
    trigger: { target: "useCardToTargeted" },
    forced: true,
    filter(event, player) { return event.player !== player; },
    async content(event, trigger) { trigger.player.addTempSkill("xymy_rot_zhanxueliu_debuff"); },
  },
  xymy_rot_zhanxueliu_debuff: {
    mod: { maxHandcard(player, num) { return num - 1; } },
  },

  // ---- 杀戮尖塔技能 ----
  xymy_rot_chuangzaoxingai_skill: {
    equipSkill: true,
    trigger: { player: "phaseBegin" },
    forced: true,
    async content(event, trigger, player) {
      const pick = await player.chooseControl("随机获得一张杀戮尖塔牌", "摸两张牌").set("prompt", "创造性AI：选择一项").set("ai", () => "摸两张牌").forResult();
      if (pick.control === "摸两张牌") {
        await player.draw(2);
      } else {
        const towerPool = ROTATION_PACKS[4].list.filter((c) => c[2] !== "xymy_rot_meiyun" && c[2] !== "xymy_rot_yuxing");
        const chosen = towerPool.randomGet();
        await player.gain(game.createCard2(chosen[2], chosen[0], chosen[1]), "gain2");
      }
    },
  },
  xymy_rot_emo_unlimited: {
    mod: {
      targetInRange(card) { if (isDamageClassCard(card)) return true; },
      cardUsable(card) { if (isDamageClassCard(card)) return Infinity; },
    },
  },
  xymy_rot_laisheng_skill: {
    equipSkill: true,
    enable: "phaseUse",
    usable: 1,
    filterCard: true,
    selectCard: 2,
    position: "he",
    prompt: "来生：弃置两张牌令护甲+2（奥斯提护盾）",
    async content(event, trigger, player) { await player.changeHujia(2); },
    trigger: { player: "equipAfter" },
    filter(event) { return event.card?.name === "xymy_rot_laisheng"; },
  },
  xymy_rot_zhanhuozhujiu_skill: {
    equipSkill: true,
    enable: "phaseUse",
    filterCard: true,
    selectCard: [2, Infinity],
    position: "he",
    prompt: "战火铸就：将至少2张牌置于其上，含伤害类牌则摸1张",
    async content(event, trigger, player) {
      player.storage.xymy_zhanhuo_cnt = (player.storage.xymy_zhanhuo_cnt || 0) + event.cards.length;
      if (event.cards.some((c) => isDamageClassCard(c))) await player.draw(1);
    },
  },
  xymy_rot_zhiliang_eff: {
    mod: { cardUsable(card, player, num) { return num + 1; } },
    trigger: { player: "changeHp" },
    forced: true,
    filter(event) { return event.num < 0; },
    async content(event, trigger, player) {
      player.removeSkill("xymy_rot_zhiliang_eff");
      await player.loseHp(1);
    },
  },
  _xymy_rot_curse_lose: {
    trigger: { player: "loseAfter" },
    forced: true,
    charlotte: true,
    superCharlotte: true,
    filter(event, player) {
      const evtl = event.getl ? event.getl(player) : null;
      return Boolean(evtl && evtl.hs && evtl.hs.some((c) => c.name === "xymy_rot_meiyun" || c.name === "xymy_rot_yuxing"));
    },
    async content(event, trigger, player) {
      const evtl = trigger.getl(player);
      const curses = evtl.hs.filter((c) => c.name === "xymy_rot_meiyun" || c.name === "xymy_rot_yuxing");
      for (const c of curses) {
        if (c.name === "xymy_rot_meiyun") {
          if (player.hp > 0) await player.loseHp(player.hp);
        } else if (c.name === "xymy_rot_yuxing") {
          await player.gain(c, "gain2");
          if (player.countCards("he", (x) => x !== c) > 0) {
            await player.chooseToDiscard("he", true, (x) => x !== c);
          }
        }
      }
    },
  },
};

const translate = {
  xymy_rotation: "轮换牌组",
  xymy_blessing: "星神赐福",

  // 星神赐福
  xymy_rot_ix: "IX", xymy_rot_ix_info: "星神赐福。对一名角色使用或打出的一张牌使用，那张牌的效果无效。",
  xymy_rot_aha: "阿哈", xymy_rot_aha_info: "星神赐福。对一名本局未受赐福的角色使用，判定并依次执行：红回1血/黑失1血；偶摸1牌/奇弃1牌。",
  xymy_rot_aoboluosi: "奥博洛斯", xymy_rot_aoboluosi_info: "星神赐福。目标本回合手牌上限变为1，造成伤害时可摸伤害值张牌，除此之外摸牌时可少摸1张并回复1点体力。",
  xymy_rot_boshizun: "博识尊", xymy_rot_boshizun_info: "星神赐福。目标从下家起依次观看其余所有角色手牌并各获得其中一张。",
  xymy_rot_fuli: "浮黎", xymy_rot_fuli_info: "星神赐福。目标从弃牌堆至多获得【基本/锦囊】、【武器/防具】、【坐骑/宝物】三组各一张。",
  xymy_rot_kelipo: "克里珀", xymy_rot_kelipo_info: "星神赐福。目标角色获得3点护甲。",
  xymy_rot_lan: "岚", xymy_rot_lan_info: "星神赐福。目标角色于当前回合结束后获得一个额外回合。",
  xymy_rot_misi: "迷思", xymy_rot_misi_info: "星神赐福。目标下两次使用牌时其他角色可质疑，为真额外结算一次，为假质疑者摸一张牌。",
  xymy_rot_nanuke: "纳努克", xymy_rot_nanuke_info: "星神赐福。目标失去1点体力，你可弃置两张手牌令之改为失去2点体力。",
  xymy_rot_tayiziyuluosi: "塔伊兹育罗斯", xymy_rot_tayiziyuluosi_info: "星神赐福。目标摸6张牌，本回合使用或打出牌前须弃1牌或失1血。",
  xymy_rot_xipei: "希佩", xymy_rot_xipei_info: "星神赐福。未受赐福角色受伤时对其使用：该次伤害变为0，本回合所有角色造成伤害-1，你/受伤者/伤害来源各摸一张牌。",
  xymy_rot_yaoshi: "药师", xymy_rot_yaoshi_info: "星神赐福。目标回复2点体力，若因此恢复至体力上限，你观看其手牌并获得其中一张。",

  // EGO饰品
  xymy_rot_baimianhua: "白棉花", xymy_rot_baimianhua_info: "对一名反面向上/横置/隐匿的角色使用，重置武将牌并令其失去1点体力。",
  xymy_rot_baoyu: "暴雨", xymy_rot_baoyu_info: "宝物。锁定技，其他角色手牌上限-1，其他角色弃牌阶段弃牌后你摸一张牌。",
  xymy_rot_pipatui: "火热多汁琵琶腿", xymy_rot_pipatui_info: "武器(范围3)。造成火焰伤害时可选：伤害+1 / 重铸两张牌。",
  xymy_rot_maozu: "卯足", xymy_rot_maozu_info: "防御坐骑(+1马)。使用牌指定目标时，若手牌或体力大于目标，可熔铸X张牌令伤害+1。",
  xymy_rot_dianziyang: "梦中的电子羊", xymy_rot_dianziyang_info: "武器(范围4)。有角色死亡则出【杀】次数+1；装备区牌数>3则抵消你的【杀】需【闪】数+1。",
  xymy_rot_mingjing: "明镜止水", xymy_rot_mingjing_info: "武器(范围1)。本回合每使用过一种类型牌依次获得：1.攻击范围+2；2.造成伤害+1；3.使用牌不可被响应。",
  xymy_rot_zhexue: "某种哲学", xymy_rot_zhexue_info: "宝物。锁定技，首次与你有关的判定失败后，本局内你进行判定必成功。",
  xymy_rot_pingdeng: "平等", xymy_rot_pingdeng_info: "武器(范围2)。锁定技，你的回合内所有角色不能使用技能与除此牌外的装备效果。",
  xymy_rot_pobu: "破布", xymy_rot_pobu_info: "宝物。锁定技，你每次失去牌后获得1点本回合结束失去的护甲。",
  xymy_rot_jinianbi: "锈蚀的纪念币", xymy_rot_jinianbi_info: "宝物。锁定技，每回合你使用的首张单体伤害类牌未造成伤害时重复结算。",
  xymy_rot_yeshijing: "夜视镜", xymy_rot_yeshijing_info: "对一名角色使用，明置其所有手牌，每明置一种类型，本回合你可令一次造成伤害+1。",
  xymy_rot_suolian: "永恒的缘分锁链", xymy_rot_suolian_info: "进攻坐骑(-1马)。有角色受伤后可令伤害来源获1枚“指”（至多3），你的攻击距离+X。",

  // 官方牌拓展
  xymy_rot_baiyidujiang: "白衣渡江", xymy_rot_baiyidujiang_info: "令一名其他角色将手牌摸至与全场最多相同，或弃至与全场最少相同。",
  xymy_rot_chenhuodajie: "趁火打劫", xymy_rot_chenhuodajie_info: "展示一名其他角色1张手牌，令其选择：交给你 / 受到你造成的1点伤害。",
  xymy_rot_du: "毒", xymy_rot_du_info: "当此牌正面离开你的手牌区时，你失去1点体力。",
  xymy_rot_guaguliaodu: "刮骨疗毒", xymy_rot_guaguliaodu_info: "令一名已受伤角色回复1点体力，其可无代价弃置一张【毒】。",
  xymy_rot_jinhe: "锦盒", xymy_rot_jinhe_info: "宝物(赠)。装备时看牌堆顶3张扣1为“礼”获其余2张。",
  xymy_rot_sanshou: "三首", xymy_rot_sanshou_info: "防具。你受到伤害时可亮出牌堆顶3张，若有本回合未使用过的牌类型则防止此伤害。",
  xymy_rot_taigong: "太公阴符", xymy_rot_taigong_info: "宝物。出牌阶段开始可横置/重置1名角色；结束可重铸任意手牌；每回合首次雷伤+1。",
  xymy_rot_tiejili: "铁蒺藜骨朵", xymy_rot_tiejili_info: "武器(范围5)。黑牌伤害+1、红牌伤害-1，造成伤害后失去1点体力（不致濒死）。",
  xymy_rot_tuixinzhifu: "推心置腹", xymy_rot_tuixinzhifu_info: "获得一名其他角色区域里至多两张牌，然后交给其等量手牌。",
  xymy_rot_xiaolicangdao: "笑里藏刀", xymy_rot_xiaolicangdao_info: "令一名其他角色摸已损体力值（至多5）张牌，然后对其造成1点伤害。",
  xymy_rot_yinfengjia: "引蜂甲", xymy_rot_yinfengjia_info: "防具(赠)。锁定技，你受到锦囊牌的伤害+1。",
  xymy_rot_zheji: "折戟", xymy_rot_zheji_info: "武器(范围0，赠)。这是一把坏掉的武器……",

  // 大炎通宝
  xymy_rot_baiyejuxing: "百业俱兴", xymy_rot_baiyejuxing_info: "防具。防御距离+1；若有防御马，每回合首次成为伤害类牌目标结算后摸1张。",
  xymy_rot_baizaoshengjing: "百灶盛景", xymy_rot_baizaoshengjing_info: "防具。每回合首次不因此牌失去牌后扣置于其上，离场按类型数摸牌。",
  xymy_rot_dayantongbao: "大炎通宝", xymy_rot_dayantongbao_info: "防具/宝物（可对他人使用）。离开你的区域时摸一张牌。",
  xymy_rot_yuliangyi: "遇良弈", xymy_rot_yuliangyi_info: "与一名其他角色各将手牌摸至8张，本回合你仅能对其使用手牌。",
  xymy_rot_guiyidaibi: "诡异代币", xymy_rot_guiyidaibi_info: "武器(范围5)。进场摸2张，离场弃2张；你造成的伤害不会被减少。",
  xymy_rot_hanchuangzhi: "寒窗志", xymy_rot_hanchuangzhi_info: "对手牌数最少的所有角色使用，目标各摸两张牌后本回合不能使用或打出牌。",
  xymy_rot_hanre: "旱热", xymy_rot_hanre_info: "宝物。锁定技，每回合首张被使用的红色牌对你造成的伤害-1。",
  xymy_rot_hongni: "虹霓", xymy_rot_hongni_info: "防具。锁定技，你成为过红黑两色牌目标的回合结束后，摸两张牌。",
  xymy_rot_wurenzhizheng: "武人之争", xymy_rot_wurenzhizheng_info: "武器(范围3)。使用【杀】结算后可判定：红→本回合伤害类牌伤害+1；黑→伤害视为失去体力。",
  xymy_rot_yiziluo: "一字落", xymy_rot_yiziluo_info: "宝物。锁定技，你的摸牌阶段额定摸牌数+2。",
  xymy_rot_zhanxueliu: "战血流", xymy_rot_zhanxueliu_info: "宝物。你的手牌上限-1；你成为牌目标时，使用者本回合手牌上限-1。",
  xymy_rot_zhengshangji: "争商机", xymy_rot_zhengshangji_info: "对所有角色使用，依次选择是否弃置所有手牌，每弃1种类型摸1张、每弃2种花色摸3张。",

  // 杀戮尖塔
  xymy_rot_chuangzaoxingai: "创造性AI", xymy_rot_chuangzaoxingai_info: "宝物。回合开始时随机获得一张非诅咒的“杀戮尖塔”牌，或摸两张牌。",
  xymy_rot_chuishao: "吹哨", xymy_rot_chuishao_info: "目标可熔铸至多3张非【杀】基本牌，每少1张依次执行：1.翻面；2.受1伤；3.受1伤。",
  xymy_rot_dajiang: "大奖", xymy_rot_dajiang_info: "对一名其他角色造成1点伤害并选一项（点数<5伤害类 / 点数>9非伤害类），翻开牌堆顶3张获符合者。",
  xymy_rot_emozhiyan: "恶魔之焰", xymy_rot_emozhiyan_info: "展示手牌并移除区域内所有非伤害类牌，每移除3张摸2张，本回合伤害类牌无距离次数限制。",
  xymy_rot_laisheng: "来生", xymy_rot_laisheng_info: "宝物。出牌阶段限一次，可弃置两张牌获得2点护甲（奥斯提护盾）。",
  xymy_rot_meiyun: "霉运", xymy_rot_meiyun_info: "诅咒（不可无效）。以公开方式离开手牌区后进行一次濒死判定。",
  xymy_rot_sheyao: "蛇咬", xymy_rot_sheyao_info: "对一名其他角色使用，令其获得X张【毒】。",
  xymy_rot_weijuebaoshi: "未掘宝石", xymy_rot_weijuebaoshi_info: "所有角色依次摸1张并将1张手牌正面洗入牌堆。",
  xymy_rot_yuxing: "愚行", xymy_rot_yuxing_info: "诅咒（不可无效）。以公开方式离开手牌区后须回收此牌并弃置1张其他牌。",
  xymy_rot_zhanhuozhujiu: "战火铸就", xymy_rot_zhanhuozhujiu_info: "武器(范围3)。可将至少2张牌置于其上，若含伤害类牌则摸1张。",
  xymy_rot_zhiliangzhiyan: "至亮之焰", xymy_rot_zhiliangzhiyan_info: "对一名角色使用，目标摸3张牌、本回合可用牌次数+1，下次体力减少时额外失1血。",
  xymy_rot_zhushenhuanghun: "诸神之黄昏", xymy_rot_zhushenhuanghun_info: "延时锦囊。判定为方块则随机3次，每次令1名随机角色受到1~3点雷电伤害。",
};

const type = "card";
const xymy_rotation = {
  name: "xymy_rotation",
  connect: true,
  card: cards,
  skill: skills,
  translate,
  list() {
    return pickRotationPack().list.slice();
  },
};
export { xymy_rotation as default, type };

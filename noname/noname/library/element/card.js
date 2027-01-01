import "../../../noname.js";
import { ui } from "../../ui/index.js";
import { lib } from "../index.js";
import { get } from "../../get/index.js";
import { game } from "../../game/index.js";
import { _status } from "../../status/index.js";
class Card extends HTMLDivElement {
  /**
   * @param {HTMLDivElement|DocumentFragment} [position]
   */
  // @ts-expect-error ignore
  constructor(position) {
    if (position instanceof Card) {
      const other = position;
      [position] = other._args;
    }
    const card = ui.create.div(".card", position);
    Object.setPrototypeOf(card, (lib.element.Card || Card).prototype);
    card._args = [position];
    return card;
  }
  /**
   * @param {'noclick'} [info]
   * @param {true} [noclick]
   */
  build(info, noclick) {
    let card = this;
    card.buildNode();
    card.buildIntro(noclick);
    card.buildProperty();
    card.buildEventListener(info);
    return this;
  }
  buildEventListener(info) {
    let card = this;
    if (info != "noclick") {
      card.addEventListener(lib.config.touchscreen ? "touchend" : "click", ui.click.card);
      if (lib.config.touchscreen) {
        card.addEventListener("touchstart", ui.click.cardtouchstart);
        card.addEventListener("touchmove", ui.click.cardtouchmove);
      } else {
        card.addEventListener("mouseenter", ui.click.cardmouseenter);
        card.addEventListener("mouseleave", ui.click.cardmouseleave);
      }
      if (lib.cardSelectObserver) {
        lib.cardSelectObserver.observe(card, {
          attributes: true
        });
      }
    }
  }
  buildProperty() {
    let card = this;
    card.storage = {};
    card.vanishtag = [];
    card.gaintag = [];
    card._uncheck = [];
  }
  buildNode() {
    this.node = {
      image: ui.create.div(".image", this),
      info: ui.create.div(".info", this),
      name: ui.create.div(".name", this),
      name2: ui.create.div(".name2", this),
      background: ui.create.div(".background", this),
      intro: ui.create.div(".intro", this),
      range: ui.create.div(".range", this),
      gaintag: ui.create.div(".gaintag", this)
    };
    this.node.intro.innerHTML = lib.config.intro;
  }
  buildIntro(noclick) {
    if (!noclick) {
      lib.setIntro(this);
    }
  }
  /** @type { Record<string, HTMLDivElement> } */
  // eslint-disable-next-line no-unreachable
  node;
  /**
   * @type { string }
   */
  name;
  /**
   * @type { Record<string, any> }
   */
  storage;
  /**
   * @type { any[] }
   */
  vanishtag;
  /**
   * @type { any[] }
   */
  gaintag;
  /**
   * @type { any[] }
   */
  _uncheck;
  /**
   * @type { boolean }
   */
  isCard;
  /**
   * @type { string | undefined }
   */
  original;
  /**
   * @type { string[] }
   * 卡牌“占用的装备栏”
   * TODO: 补充对应的typings
   */
  subtypes;
  //执行销毁一张牌的钩子函数
  selfDestroy(event) {
    if (this._selfDestroyed) {
      return;
    }
    this._selfDestroyed = true;
    this.fix();
    this.delete();
    const info = get.info(this, false);
    if (!info) {
      return;
    }
    if ((!("destroyLog" in this) || this.destroyLog !== false) && info.destroyLog !== false) {
      game.log(this, "被销毁了");
    }
    if (info.onDestroy) {
      info.onDestroy(this, event);
    }
  }
  //判断一张牌进入某个区域后是否会被销毁
  willBeDestroyed(targetPosition, player, event) {
    const destroyed = this.destroyed;
    if (typeof destroyed == "function") {
      return destroyed(this, targetPosition, player, event);
    } else if (lib.skill[destroyed]) {
      if (player) {
        if (player.hasSkill(destroyed)) {
          delete this.destroyed;
          return false;
        }
      }
      return true;
    } else if (typeof destroyed == "string") {
      return destroyed == targetPosition;
    }
    return destroyed;
  }
  hasNature(nature, player) {
    return game.hasNature(this, nature, player);
  }
  //只针对【杀】起效果
  addNature(nature) {
    let natures = [];
    if (!this.nature) {
      this.nature = "";
    } else {
      natures.addArray(get.natureList(this.nature));
    }
    natures.addArray(get.natureList(nature));
    this.nature = get.nature(natures);
    this.classList.add(nature);
    let str = get.translation(this.nature) + "杀";
    this.node.name.innerText = str;
    let name = get.name(this, false);
    do {
      if (name == "sha") {
        let _bg;
        for (const n of natures) {
          if (lib.natureBg.has(n)) {
            _bg = n;
          }
        }
        if (_bg) {
          this.node.image.setBackgroundImage(lib.natureBg.get(_bg));
          break;
        }
      }
      this.node.image.setBackgroundImage("image/card/" + name + ".png");
    } while (0);
    return this.nature;
  }
  removeNature(nature) {
    if (!this.nature) {
      return;
    }
    let natures = get.natureList(this.nature);
    natures.remove(nature);
    if (!natures.length) {
      delete this.nature;
    } else {
      this.nature = get.nature(natures);
    }
    this.classList.remove(nature);
    let str = get.translation(this.nature) + "杀";
    this.node.name.innerText = str;
    let name = get.name(this, false);
    do {
      if (name == "sha") {
        let _bg;
        for (const n of natures) {
          if (lib.natureBg.has(n)) {
            _bg = n;
          }
        }
        if (_bg) {
          this.node.image.setBackgroundImage(lib.natureBg.get(_bg));
          break;
        }
      }
      this.node.image.setBackgroundImage("image/card/" + name + ".png");
    } while (0);
    return this.nature;
  }
  addGaintag(gaintag) {
    if (Array.isArray(gaintag)) {
      this.gaintag = gaintag.slice(0);
    } else {
      this.gaintag.add(gaintag);
    }
    var str = "";
    for (var gi = 0; gi < this.gaintag.length; gi++) {
      const tag = this.gaintag[gi];
      var translate = get.translation(tag);
      if (translate == tag && tag.startsWith("eternal_")) {
        translate = get.translation(tag.slice(8));
      }
      if (translate != "invisible") {
        str += translate;
        if (gi < this.gaintag.length - 1) {
          str += " ";
        }
      }
    }
    this.node.gaintag.innerHTML = str;
  }
  removeGaintag(tag) {
    if (tag === true) {
      if (this.gaintag && this.gaintag.length || this.node.gaintag.innerHTML.length) {
        this.addGaintag([]);
      }
    } else if (this.hasGaintag(tag)) {
      this.gaintag.remove(tag);
      this.addGaintag(this.gaintag);
    }
  }
  hasGaintag(tag) {
    return this.gaintag && this.gaintag.includes(tag);
  }
  /**
   * @param {[string, number, string, string] | {
   * suit: string;
   * number: number;
   * name: string;
   * nature: string;
   * }} card
   */
  init(card) {
    if (Array.isArray(card)) {
      if (card[2] == "huosha") {
        card[2] = "sha";
        card[3] = "fire";
      } else if (card[2] == "leisha") {
        card[2] = "sha";
        card[3] = "thunder";
      } else if (card[2] == "cisha") {
        card[2] = "sha";
        card[3] = "stab";
      } else if (card[2].length > 3) {
        let prefix = card[2].slice(0, card[2].lastIndexOf("sha"));
        if (lib.nature.has(prefix)) {
          if (prefix.length + 3 == card[2].length) {
            card[2] = "sha";
            card[3] = prefix;
          }
        }
        if (card[2].startsWith("sha_")) {
          let suffix = card[2].slice(4);
          let natureList = suffix.split("_");
          card[2] = "sha";
          card[3] = get.nature(natureList);
        }
      }
    } else if (typeof card == "object") {
      card = [card.suit, card.number, card.name, card.nature];
    }
    var cardnum = card[1] || "";
    if (parseInt(cardnum) == cardnum) {
      cardnum = parseInt(cardnum);
    }
    let vanish = false;
    if (!lib.card[card[2]]) {
      vanish = true;
      lib.card[card[2]] = {};
    }
    var info = lib.card[card[2]];
    if (info.global && !this.classList.contains("button")) {
      if (Array.isArray(info.global)) {
        while (info.global.length) {
          game.addGlobalSkill(info.global.shift());
        }
      } else if (typeof info.global == "string") {
        game.addGlobalSkill(info.global);
      }
      delete info.global;
    }
    this.suit = card[0];
    this.number = parseInt(card[1]) || 0;
    this.name = card[2];
    if (info.destroy && typeof info.destroy != "boolean" && !lib.skill[info.destroy]) {
      this.destroyed = info.destroy;
    }
    if (_status.connectMode && !game.online && lib.cardOL && !this.cardid) {
      this.cardid = get.id();
      lib.cardOL[this.cardid] = this;
    }
    if (!_status.connectMode && !_status.video) {
      this.cardid = get.id();
    }
    this.$init(card);
    if (this.inits) {
      for (var i = 0; i < this.inits.length; i++) {
        this.inits[i](this);
      }
    }
    if (typeof info.init == "function") {
      info.init();
    }
    if (vanish) {
      delete lib.card[card[2]];
    }
    return this;
  }
  /**
   * @param {[string, number, string, string]} card
   */
  $init(card) {
    var info = lib.card[card[2]];
    var cardnum = card[1] || "";
    if (parseInt(cardnum) == cardnum) {
      cardnum = parseInt(cardnum);
    }
    cardnum = get.strNumber(cardnum, true) || cardnum;
    if (typeof cardnum != "string") {
      cardnum = "";
    }
    if (this.name) {
      this.classList.remove("epic");
      this.classList.remove("legend");
      this.classList.remove("gold");
      this.classList.remove("unique");
      this.style.background = "";
      var subtype = get.subtype(this, false);
      if (subtype) {
        this.classList.remove(subtype);
      }
    }
    if (info.epic) {
      this.classList.add("epic");
    } else if (info.legend) {
      this.classList.add("legend");
    } else if (info.gold) {
      this.classList.add("gold");
    } else if (info.unique) {
      this.classList.add("unique");
    }
    var bg = card[2];
    if (info.cardimage) {
      bg = info.cardimage;
    }
    let img = get.dynamicVariable(lib.card[bg].image, this);
    if (img) {
      if (typeof img != "string") {
        img = null;
      } else {
        if (img.startsWith("ext:")) {
          img = img.replace(/^ext:/, "extension/");
        } else if (["character:"].some((prefix) => img.startsWith(prefix)) || ["background", "card"].includes(img)) {
          img = null;
        }
      }
    }
    this.classList.remove("fullskin");
    this.classList.remove("fullimage");
    this.classList.remove("fullborder");
    this.dataset.cardName = card[2];
    this.dataset.cardType = info.type || "";
    this.dataset.cardSubtype = info.subtype || "";
    this.dataset.cardMultitarget = info.multitarget ? "1" : "0";
    this.node.name.dataset.nature = "";
    this.node.info.classList.remove("red");
    if (!lib.config.hide_card_image && lib.card[bg].fullskin) {
      this.classList.add("fullskin");
      if (img) {
        if (img.startsWith("db:")) {
          this.node.image.setBackgroundDB(img.slice(3));
        } else if (typeof img == "string") {
          this.node.image.setBackgroundImage(img);
        }
      } else {
        if (lib.card[bg].modeimage) {
          this.node.image.setBackgroundImage("image/mode/" + lib.card[bg].modeimage + "/card/" + bg + ".png");
        } else {
          do {
            let nature = card[3];
            if (bg == "sha" && typeof nature == "string") {
              let natures = get.natureList(nature), _bg;
              for (const n of natures) {
                if (lib.natureBg.has(n)) {
                  _bg = n;
                }
              }
              if (_bg) {
                this.node.image.setBackgroundImage(lib.natureBg.get(_bg));
                break;
              }
            }
            this.node.image.setBackgroundImage("image/card/" + bg + ".png");
          } while (0);
        }
      }
    } else if (get.dynamicVariable(lib.card[bg].image, this) == "background") {
      if (card[3]) {
        this.node.background.setBackground(bg + "_" + get.natureList(card[3])[0], "card");
      } else {
        this.node.background.setBackground(bg, "card");
      }
    } else if (lib.card[bg].fullimage) {
      this.classList.add("fullimage");
      if (img) {
        if (img.startsWith("db:")) {
          this.setBackgroundDB(img.slice(3));
        } else if (typeof img == "string") {
          this.setBackgroundImage(img);
          this.style.backgroundSize = "cover";
        }
      } else if (get.dynamicVariable(lib.card[bg].image, this)) {
        if (get.dynamicVariable(lib.card[bg].image, this).startsWith("character:")) {
          this.setBackground(get.dynamicVariable(lib.card[bg].image, this).slice(10), "character");
        } else {
          this.setBackground(get.dynamicVariable(lib.card[bg].image, this));
        }
      } else {
        var cardPack = lib.cardPack["mode_" + get.mode()];
        if (Array.isArray(cardPack) && cardPack.includes(bg)) {
          this.setBackground("mode/" + get.mode() + "/card/" + bg);
        } else {
          this.setBackground("card/" + bg);
        }
      }
    } else if (lib.card[bg].fullborder) {
      this.classList.add("fullborder");
      if (lib.card[bg].fullborder == "gold") {
        this.node.name.dataset.nature = "metalmm";
      } else if (lib.card[bg].fullborder == "silver") {
        this.node.name.dataset.nature = "watermm";
      }
      if (!this.node.avatar) {
        this.node.avatar = ui.create.div(".cardavatar");
        this.insertBefore(this.node.avatar, this.firstChild);
      }
      if (!this.node.framebg) {
        this.node.framebg = ui.create.div(".cardframebg");
        this.node.framebg.dataset.auto = lib.card[bg].fullborder;
        this.insertBefore(this.node.framebg, this.firstChild);
      }
      if (img) {
        if (img.startsWith("db:")) {
          this.node.avatar.setBackgroundDB(img.slice(3));
        } else if (typeof img == "string") {
          this.node.avatar.setBackgroundImage(img);
          this.node.avatar.style.backgroundSize = "cover";
        }
      } else if (get.dynamicVariable(lib.card[bg].image, this)) {
        if (get.dynamicVariable(lib.card[bg].image, this).startsWith("character:")) {
          this.node.avatar.setBackground(get.dynamicVariable(lib.card[bg].image, this).slice(10), "character");
        } else {
          this.node.avatar.setBackground(get.dynamicVariable(lib.card[bg].image, this));
        }
      } else {
        var cardPack = lib.cardPack["mode_" + get.mode()];
        if (Array.isArray(cardPack) && cardPack.includes(bg)) {
          this.node.avatar.setBackground("mode/" + get.mode() + "/card/" + bg);
        } else {
          this.node.avatar.setBackground("card/" + bg);
        }
      }
    } else if (get.dynamicVariable(lib.card[bg].image, this) == "card") {
      if (card[3]) {
        this.setBackground(bg + "_" + get.natureList(card[3])[0], "card");
      } else {
        this.setBackground(bg, "card");
      }
    } else if (typeof get.dynamicVariable(lib.card[bg].image, this) == "string" && !lib.card[bg].fullskin) {
      if (img) {
        if (img.startsWith("db:")) {
          this.setBackgroundDB(img.slice(3));
        } else if (typeof img == "string") {
          this.setBackgroundImage(img);
          this.style.backgroundSize = "cover";
        }
      } else {
        this.setBackground(get.dynamicVariable(lib.card[bg].image, this));
      }
    } else {
      this.node.background.innerHTML = lib.translate[bg + "_cbg"] || lib.translate[bg + "_bg"] || get.translation(bg)[0];
      if (this.node.background.innerHTML.length > 1) {
        this.node.background.classList.add("tight");
      } else {
        this.node.background.classList.remove("tight");
      }
    }
    if (!lib.card[bg].fullborder && this.node.avatar && this.node.framebg) {
      this.node.avatar.remove();
      this.node.framebg.remove();
      delete this.node.avatar;
      delete this.node.framebg;
    }
    if (info.noname) {
      this.node.name.style.display = "none";
    }
    if (info.color) {
      this.style.color = info.color;
    }
    if (info.textShadow) {
      this.style.textShadow = info.textShadow;
    }
    if (info.opacity) {
      this.node.info.style.opacity = info.opacity;
      this.node.name.style.opacity = info.opacity;
    }
    if (info.modinfo) {
      this.node.info.innerHTML = info.modinfo;
    } else {
      this.node.info.innerHTML = get.translation(card[0]) + '<span style="font-family:xinwei"> </span><span style="font-family:xinwei">' + cardnum + "</span>";
    }
    if (info.addinfo) {
      if (!this.node.addinfo) {
        this.node.addinfo = ui.create.div(".range", this);
      }
      this.node.addinfo.innerHTML = info.addinfo;
    } else if (this.node.addinfo) {
      this.node.addinfo.remove();
      delete this.node.addinfo;
    }
    if (lib.color.red.includes(card[0])) {
      this.node.info.classList.add("red");
    }
    this.node.image.className = "image";
    var name = get.translation(card[2]);
    if (card[2] == "sha") {
      name = "";
      let nature = card[3];
      if (nature) {
        let natures = get.natureList(nature);
        natures.sort(lib.sort.nature);
        for (let nature2 of natures) {
          name += lib.translate["nature_" + nature2] || lib.translate[nature2] || "";
          if (nature2 != "stab") {
            this.node.image.classList.add(nature2);
          }
        }
      }
      name += "杀";
    }
    this.node.name.innerHTML = name;
    if (name.length >= 5) {
      this.node.name.classList.add("long");
      if (name.length >= 7) {
        this.node.name.classList.add("longlong");
      }
    }
    this.node.name2.innerHTML = get.translation(card[0]) + cardnum + " " + name;
    this.classList.add("card");
    if (card[3]) {
      let natures = get.natureList(card[3]);
      natures.forEach((n) => {
        if (n) {
          this.classList.add(n);
        }
      });
      this.nature = natures.filter((n) => lib.nature.has(n)).sort(lib.sort.nature).join(lib.natureSeparator);
    } else if (this.nature) {
      this.classList.remove(this.nature);
      delete this.nature;
    }
    if (info.subtype) {
      this.classList.add(info.subtype);
    }
    this.node.range.innerHTML = "";
    switch (get.subtype(this, false)) {
      case "equip1":
        var added = false;
        if (lib.card[this.name] && lib.card[this.name].distance) {
          var dist = lib.card[this.name].distance;
          if (dist.attackFrom) {
            added = true;
            this.node.range.innerHTML = "范围: " + (-dist.attackFrom + 1);
          }
        }
        if (!added) {
          this.node.range.innerHTML = "范围: 1";
        }
        break;
      case "equip3":
        if (info.distance && info.distance.globalTo) {
          this.node.range.innerHTML = "防御: " + info.distance.globalTo;
          this.node.name2.innerHTML += "+";
        }
        break;
      case "equip4":
        if (info.distance && info.distance.globalFrom) {
          this.node.range.innerHTML = "进攻: " + -info.distance.globalFrom;
          this.node.name2.innerHTML += "-";
        }
        break;
    }
    var tags = [];
    if (Array.isArray(card[4])) {
      tags.addArray(card[4]);
    }
    if (this.cardid) {
      if (!_status.cardtag) {
        _status.cardtag = {};
      }
      for (var i in _status.cardtag) {
        if (_status.cardtag[i].includes(this.cardid)) {
          tags.add(i);
        }
      }
      if (tags.length) {
        var tagstr = ' <span class="cardtag">';
        for (var i = 0; i < tags.length; i++) {
          var tag = tags[i];
          if (!_status.cardtag[tag]) {
            _status.cardtag[tag] = [];
          }
          _status.cardtag[tag].add(this.cardid);
          tagstr += lib.translate[tag + "_tag"];
        }
        tagstr += "</span>";
        this.node.range.innerHTML += tagstr;
      }
    }
    // === 行于迷域：使用仓库实图 ../images/cardimages/<中文牌名>.webp + 实时花色点数角标 ===
    try {
      if (card[2] && !String(card[2]).startsWith("empty_")) {
        const suitMap = { spade: "♠", heart: "♥", club: "♣", diamond: "♦" };
        const suitChar = suitMap[card[0]] || "";
        const isRed = card[0] === "heart" || card[0] === "diamond";
        const numStr = cardnum || "";
        const typeMap = {
          basic: "基本",
          trick: "锦囊",
          delay: "延时锦囊",
          equip: "装备",
        };
        const subMap = {
          equip1: "装备·武器",
          equip2: "装备·防具",
          equip3: "装备·+1马",
          equip4: "装备·-1马",
          equip5: "装备·宝物",
        };
        const slotShortMap = {
          equip1: "武",
          equip2: "防",
          equip5: "宝",
          equip4: "-1",
          equip3: "+1",
        };
        const typeLabel = subMap[info.subtype] || typeMap[info.type] || "卡牌";
        const slotShort = slotShortMap[info.subtype] || "";
        let displayName = get.translation(card[2]) || card[2] || "";
        if (card[2] === "sha" && card[3]) {
          if (card[3] === "stab") {
            displayName = "刺杀";
          } else {
            const nat = get.translation(card[3]) || "";
            if (nat && !displayName.startsWith(nat)) displayName = nat + displayName;
          }
        }
        if (!Card._xymyDeckExactSet) {
          Card._xymyDeckExactSet = new Set(["万箭齐发_diamond_1","万箭齐发_heart_2","丈八蛇矛_heart_6","乐不思蜀_diamond_10","乐不思蜀_diamond_11","乐不思蜀_diamond_2","五谷丰登_diamond_12","五谷丰登_heart_13","仁王盾_club_5","仁王盾_spade_8","倚天剑_spade_10","借刀杀人_club_13","借刀杀人_club_8","八卦阵_club_2","八卦阵_spade_3","兵粮寸断_club_2","兵粮寸断_club_7","决斗_club_3","决斗_diamond_5","决斗_heart_7","决斗_spade_1","凝结的梦_spade_12","出其不意_spade_9","刺杀_club_12","刺杀_club_4","刺杀_spade_2","刺杀_spade_3","刺杀_spade_5","南蛮入侵_club_11","南蛮入侵_spade_12","南蛮入侵_spade_2","古锭刀_spade_7","增兵减灶_club_4","天机图_club_5","寒冰剑_club_8","小栗帽_spade_11","护心镜_heart_4","挟令_diamond_6","无中生有_heart_10","无中生有_heart_3","无中生有_heart_8","无懈可击_club_12","无懈可击_club_13","无懈可击_diamond_12","无懈可击_diamond_13","无懈可击_heart_12","无懈可击_spade_13","木牛流马_diamond_8","未声张的怒火_spade_13","朱雀羽扇_diamond_6","杀_club_10","杀_club_4","杀_club_5","杀_club_6","杀_club_7","杀_club_8","杀_club_9","杀_diamond_5","杀_diamond_6","杀_diamond_7","杀_diamond_8","杀_diamond_9","杀_heart_10","杀_heart_5","杀_spade_12","杀_spade_3","杀_spade_4","杀_spade_5","杀_spade_6","杀_spade_7","杀_spade_8","杀_spade_9","树上开花_club_10","桃_diamond_1","桃_diamond_10","桃_diamond_12","桃_diamond_2","桃_diamond_5","桃_diamond_7","桃_heart_1","桃_heart_11","桃_heart_2","桃_heart_4","桃_heart_6","桃_heart_9","桃园结义_heart_1","水淹七军_spade_4","洞烛先机_diamond_3","浮雷_spade_11","火攻_diamond_9","火攻_heart_5","火杀_diamond_10","火杀_diamond_3","火杀_diamond_4","火杀_diamond_7","火杀_diamond_9","火杀_heart_11","火杀_heart_3","火杀_heart_4","火烧连营_heart_9","灿焰长刃_club_13","白银狮子_spade_5","米浴_diamond_11","精银甲_club_6","罗辛南特_heart_11","舌战群儒_heart_5","藤甲_club_10","藤甲_diamond_4","诸葛连弩_diamond_1","诸葛连弩_spade_1","调兵遣将_diamond_13","贯石斧_spade_9","赤兔_club_11","过河拆桥_club_9","过河拆桥_spade_6","过河拆桥_spade_7","过河拆桥_spade_8","远交近攻_heart_12","逐近弃远_heart_10","逐近弃远_spade_6","酒_club_13","酒_club_3","酒_club_6","酒_club_7","酒_club_9","酒_diamond_13","酒_spade_10","酒_spade_2","酒_spade_4","金蝉脱壳_spade_13","铁索连环_club_1","铁索连环_club_12","铁索连环_spade_1","铁索连环_spade_3","闪_club_1","闪_club_10","闪_club_11","闪_club_12","闪_diamond_1","闪_diamond_10","闪_diamond_11","闪_diamond_2","闪_diamond_3","闪_diamond_4","闪_diamond_6","闪_diamond_7","闪_diamond_8","闪_heart_1","闪_heart_11","闪_heart_13","闪_heart_2","闪_heart_3","闪_heart_5","闪_heart_7","闪_heart_8","闪_heart_9","闪电_spade_11","闪闪_spade_11","雌雄双股剑_club_1","雷杀_club_1","雷杀_club_2","雷杀_club_3","雷杀_club_5","雷杀_spade_10","雷杀_spade_4","雷杀_spade_8","青钢剑_spade_6","顺手牵羊_club_8","顺手牵羊_diamond_9","顺手牵羊_heart_8","顺手牵羊_spade_9","麒麟弓_heart_12","黄金船_heart_13"]);
          Card._xymyArtSet = new Set([
            "IX","阿哈","奥博洛斯","八卦阵","白棉花","白衣渡江","白银狮子","百业俱兴","百灶盛景","暴雨","兵粮寸断","博识尊","灿焰长刃","趁火打劫","赤兔","出其不意","创造性AI","吹哨","雌雄双股剑","刺杀","大奖","大炎通宝","调兵遣将","洞烛先机","毒","恶魔之焰","浮雷","浮黎","古锭刀","刮骨疗毒","贯石斧","诡异代币","过河拆桥","寒冰剑","寒窗志","旱热","虹霓","护心镜","黄金船","火攻","火热多汁琵琶腿","火杀","火烧连营","借刀杀人","金蝉脱壳","锦盒","精银甲","酒","决斗","克里珀","来生","岚","乐不思蜀","雷杀","罗辛南特","卯足","霉运","梦中的电子羊","迷思","米浴","明镜止水","某种哲学","木牛流马","纳努克","南蛮入侵","凝结的梦","平等","破布","麒麟弓","青钢剑","仁王盾","三首","杀","闪","闪电","闪闪","舌战群儒","蛇咬","树上开花","水淹七军","顺手牵羊","塔伊兹育罗斯","太公阴符","桃","桃园结义","藤甲","天机图","铁蒺藜骨朵","铁索连环","推心置腹","万箭齐发","未掘宝石","未声张的怒火","无懈可击","无中生有","五谷丰登","武人之争","希佩","小栗帽","笑里藏刀","挟令","锈蚀的纪念币","药师","夜视镜","一字落","倚天剑","引蜂甲","永恒的缘分锁链","愚行","遇良弈","远交近攻","增兵减灶","战火铸就","战血流","丈八蛇矛","折戟","争商机","至亮之焰","朱雀羽扇","诸葛连弩","诸神之黄昏","逐近弃远"
          ]);
          Card._xymyArtAlias = {
            "青釭剑": "青钢剑",
            "无懈可击·国": "无懈可击"
          };
        }
        const rawKey = Card._xymyArtAlias[displayName] || displayName;
        const exactKey = (card[0] && card[1]) ? `${rawKey}_${card[0]}_${card[1]}` : "";
        let artUrl = "";
        let thumbUrl = "";
        let isExactArt = false;
        if (exactKey && Card._xymyDeckExactSet.has(exactKey)) {
          const enc = encodeURIComponent(exactKey);
          artUrl = `../images/cardimages/deck/${enc}.webp`;
          thumbUrl = `../images/thumb/deck/${enc}.webp`;
          isExactArt = true;
        } else if (Card._xymyArtSet.has(rawKey)) {
          const enc = encodeURIComponent(rawKey);
          artUrl = `../images/cardimages/${enc}.webp`;
          thumbUrl = `../images/thumb/cardimages/${enc}.webp`;
          // 60张轮换牌原图均已印有专属精准花色点数，不叠加角标
          if (String(card[2]).startsWith("xymy_rot_")) isExactArt = true;
        }

        if (!this.node.xymyFace) {
          this.node.xymyFace = ui.create.div(".xymy-card-face", this);
        }
        const chars = Array.from(displayName);
        const lenBucket = chars.length <= 4 ? String(chars.length) : "long";
        const titleHtml = chars.map((ch) => `<span class="xymy-ch">${ch}</span>`).join("");
        this.node.xymyFace.className =
          "xymy-card-face " +
          (isRed ? "is-red" : "is-black") +
          " type-" + (info.type || "other") +
          (artUrl ? (isExactArt ? " has-art is-exact-art" : " has-art") : " no-art");
        this.node.xymyFace.dataset.slot = slotShort;
        this.node.xymyFace.dataset.cardTitle = displayName;
        this.node.xymyFace.dataset.artUrl = artUrl;
        this.node.xymyFace.dataset.thumbUrl = thumbUrl;
        this.node.xymyFace.dataset.exactArt = isExactArt ? "1" : "";

        if (artUrl) {
          const faceSrc = thumbUrl || artUrl;
          this.node.xymyFace.innerHTML =
            `<img class="xymy-card-art" src="${faceSrc}" data-full="${artUrl}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src=this.dataset.full;}" alt="${displayName}" loading="lazy" decoding="async" draggable="false" />` +
            (isExactArt ? "" : (
              `<div class="xymy-card-corner">` +
                `<span class="xymy-num">${numStr}</span>` +
                `<span class="xymy-suit">${suitChar}</span>` +
              `</div>`
            )) +
            `<div class="xymy-equip-bar">` +
              (slotShort ? `<span class="xymy-slot-tag">${slotShort}</span>` : "") +
              `<span class="xymy-eq-sn">${suitChar}${numStr}</span>` +
              `<span class="xymy-eq-name">${displayName}</span>` +
            `</div>`;
        } else {
          this.node.xymyFace.innerHTML =
            `<div class="xymy-card-head">` +
              `<div class="xymy-card-suitnum"><span class="xymy-suit">${suitChar}</span><span class="xymy-num">${numStr}</span></div>` +
              `<div class="xymy-card-type">${typeLabel}</div>` +
            `</div>` +
            `<div class="xymy-card-title" data-len="${lenBucket}">${titleHtml}</div>` +
            `<div class="xymy-equip-bar">` +
              (slotShort ? `<span class="xymy-slot-tag">${slotShort}</span>` : "") +
              `<span class="xymy-eq-sn">${suitChar}${numStr}</span>` +
              `<span class="xymy-eq-name">${displayName}</span>` +
            `</div>`;
        }
      } else if (this.node.xymyFace) {
        this.node.xymyFace.innerHTML = "";
      }
    } catch {}
    return this;
  }
  /**
   * 给此牌添加特定的cardtag（如添加应变条件）
   * @param { string } tag
   */
  addCardtag(tag) {
    let card = this;
    game.broadcastAll(
      function(card2, tag2) {
        if (!_status.cardtag) {
          _status.cardtag = {};
        }
        if (!_status.cardtag[tag2]) {
          _status.cardtag[tag2] = [];
        }
        _status.cardtag[tag2].add(card2.cardid);
        card2.$init([card2.suit, card2.number, card2.name, card2.nature]);
      },
      card,
      tag
    );
  }
  /**
   * 给此牌移除特定的cardtag（如移除应变条件）
   * @param { string } tag
   */
  removeCardtag(tag) {
    let card = this;
    game.broadcastAll(
      function(card2, tag2) {
        if (!_status.cardtag) {
          _status.cardtag = {};
        }
        if (!_status.cardtag[tag2]) {
          _status.cardtag[tag2] = [];
        }
        _status.cardtag[tag2].remove(card2.cardid);
        card2.$init([card2.suit, card2.number, card2.name, card2.nature]);
      },
      card,
      tag
    );
  }
  updateTransform(bool, delay) {
    if (delay) {
      var that = this;
      setTimeout(function() {
        that.updateTransform(that.classList.contains("selected"));
      }, delay);
    } else {
      if (_status.event.player != game.me) {
        return;
      }
      if (this.parentNode && this.parentNode.parentNode && this.parentNode.parentNode.parentNode == ui.me) {
        ui.updatehl();
      }
      if (this._transform && this.parentNode && this.parentNode.parentNode && this.parentNode.parentNode.parentNode == ui.me && (!_status.mousedown || _status.mouseleft) && (!this.parentNode.parentNode.classList.contains("scrollh") || game.layout == "long2" || game.layout == "nova")) {
        if (bool) {
          this.style.transform = this._transform + " translateY(-20px)";
        } else {
          this.style.transform = this._transform || "";
        }
      }
    }
  }
  aiexclude() {
    _status.event._aiexclude.add(this);
  }
  //为此牌添加知情者。参数可为数组，若参数为字符串'everyone'，则所有玩家均为知情者。
  addKnower(player) {
    if (!this._knowers) {
      this._knowers = [];
    }
    if (typeof player == "string") {
      this._knowers.add(player);
    } else {
      let type = get.itemtype(player);
      if (type == "player") {
        this._knowers.add(player.playerid);
      } else if (type == "players") {
        player.forEach((p) => this._knowers.add(p.playerid));
      }
    }
  }
  removeKnower(player) {
    if (!this._knowers) {
      return;
    }
    if (typeof player == "string") {
      this._knowers.remove(player);
    } else {
      let type = get.itemtype(player);
      if (type == "player") {
        this._knowers.remove(player.playerid);
      } else if (type == "players") {
        player.forEach((p) => this._knowers.remove(p.playerid));
      }
    }
  }
  //清除此牌的知情者。
  clearKnowers() {
    if (this._knowers) {
      delete this._knowers;
    }
  }
  //判断玩家对此牌是否知情。
  isKnownBy(player, checkKnowers = true) {
    if (["e", "j"].includes(get.position(this))) {
      return true;
    }
    let owner = get.owner(this);
    if (owner) {
      if (owner == player) {
        return true;
      }
      if (player.hasSkillTag("viewHandcard", null, owner, true)) {
        return true;
      }
      if (owner.isUnderControl(true, player)) {
        return true;
      }
    }
    if (get.is.shownCard(this) || (this.hasGaintag && this.hasGaintag("xymy_mingzhi"))) {
      return true;
    }
    if (this._knowers && checkKnowers) {
      return this._knowers.includes("everyone") || this._knowers.includes(player.playerid);
    }
    return false;
  }
  getSource(name) {
    if (this.name == name) {
      return true;
    }
    var info = lib.card[this.name];
    if (info && Array.isArray(info.source)) {
      return info.source.includes(name);
    }
    return false;
  }
  moveDelete(player) {
    this.fixed = true;
    if (!this._listeningEnd || this._transitionEnded) {
      this.moveTo(player);
      var that = this;
      setTimeout(function() {
        that.delete();
      }, 200);
    } else {
      this._onEndMoveDelete = player;
    }
  }
  moveTo(player) {
    this.fixed = true;
    var dx, dy;
    if (this.classList.contains("center")) {
      var nx = [50, -52];
      var ny = [50, -52];
      nx = nx[0] * ui.arena.offsetWidth / 100 + nx[1];
      ny = ny[0] * ui.arena.offsetHeight / 100 + ny[1];
      dx = player.getLeft() + player.offsetWidth / 2 - 52 - nx;
      dy = player.getTop() + player.offsetHeight / 2 - 52 - ny;
    } else {
      this.style.left = this.offsetLeft + "px";
      this.style.top = this.offsetTop + "px";
      dx = player.getLeft() + player.offsetWidth / 2 - 52 - this.offsetLeft;
      dy = player.getTop() + player.offsetHeight / 2 - 52 - this.offsetTop;
    }
    if (get.is.mobileMe(player)) {
      dx += get.cardOffset();
      if (ui.arena.classList.contains("oblongcard")) {
        dy -= 16;
      }
    }
    if (this.style.transform && this.style.transform != "none" && this.style.transform.indexOf("translate") == -1) {
      this.style.transform += " translate(" + dx + "px," + dy + "px)";
    } else {
      this.style.transform = "translate(" + dx + "px," + dy + "px)";
    }
    return this;
  }
  copy() {
    var node = this.cloneNode(true);
    node.style.transform = "";
    node.name = this.name;
    node.suit = this.suit;
    node.number = this.number;
    node.nature = this.nature;
    node._cardid = this.cardid;
    node.classList.remove("hidden");
    node.classList.remove("start");
    node.classList.remove("thrown");
    node.classList.remove("selectable");
    node.classList.remove("selected");
    node.classList.remove("removing");
    node.classList.remove("drawinghidden");
    node.classList.remove("glows");
    node.node = {
      name: node.querySelector(".name"),
      info: node.querySelector(".info"),
      intro: node.querySelector(".intro"),
      background: node.querySelector(".background"),
      image: node.querySelector(".image"),
      gaintag: node.querySelector(".gaintag")
    };
    node.node.gaintag.innerHTML = "";
    var clone = true;
    var position;
    for (var i = 0; i < arguments.length; i++) {
      if (typeof arguments[i] == "string") {
        node.classList.add(arguments[i]);
      } else if (["div", "fragment"].includes(get.objtype(arguments[i]))) {
        position = arguments[i];
      } else if (typeof arguments[i] == "boolean") {
        clone = arguments[i];
      }
    }
    node.moveTo = lib.element.Card.prototype.moveTo;
    node.moveDelete = lib.element.Card.prototype.moveDelete;
    if (clone) {
      this.clone = node;
    }
    if (position) {
      position.appendChild(node);
    }
    return node;
  }
  uncheck(skill) {
    if (skill) {
      this._uncheck.add(skill);
    }
    this.classList.add("uncheck");
  }
  recheck(skill) {
    if (skill) {
      this._uncheck.remove(skill);
    } else {
      this._uncheck.length = 0;
    }
    if (this._uncheck.length == 0) {
      this.classList.remove("uncheck");
    }
  }
  /**
   * 判断此牌是否包含class样式，参数有多个时，只需一个满足。
   *
   * @param {string} className
   *
   * @returns {boolean} 是否包含class
   */
  classListContains(className) {
    return Array.from(arguments).some((name) => this.classList.contains(className));
  }
  /**
   * 判断此牌是否包含class样式，参数有多个时，需全部满足。
   *
   * @param {string} className
   *
   * @returns {boolean} 是否包含class
   */
  classListContainsAll() {
    return Array.from(arguments).every((name) => this.classList.contains(this.className));
  }
  /**
   * 返回一个键值，用于在缓存中作为键名。
   * @param { boolean } [similar] false统一前缀
   * @returns {string} cacheKey
   */
  getCacheKey(similar) {
    let prefix = "[object:";
    if (similar !== false) {
      prefix = "[card:";
    }
    if (this.cardid) {
      return prefix + this.cardid + "]";
    }
    return prefix + `${this.name}+${this.suit ? this.suit : "none"}+${this.number === void 0 ? "none" : this.number}${this.nature ? "+" + this.nature : ""}]`;
  }
  discard(bool) {
    if (!this._selfDestroyed) {
      this.fix();
      ui.discardPile.appendChild(this);
    }
    this.classList.remove("glow");
    if (bool === false) {
      ui.cardPile.insertBefore(this, ui.cardPile.childNodes[Math.floor(Math.random() * ui.cardPile.childNodes.length)]);
    } else {
      if (_status.discarded) {
        _status.discarded.add(this);
      }
    }
  }
  hasTag(tag) {
    if (this.cardid && _status.cardtag && _status.cardtag[tag] && _status.cardtag[tag].includes(this.cardid)) {
      return true;
    }
    return false;
  }
  hasPosition() {
    return ["h", "e", "j", "s", "x"].includes(get.position(this));
  }
  isInPile() {
    return ["c", "d"].includes(get.position(this));
  }
}
export {
  Card
};

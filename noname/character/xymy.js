import { lib, game, ui, get, ai, _status } from "noname";
import { terraHymnSkills, terraHymnTranslate } from "./skills/terra_hymn.js";
import { terraWinterCovenantJungleSkills, terraWinterCovenantJungleTranslate } from "./skills/terra_winter_covenant_jungle.js";
import { terraNovaSkills, terraNovaTranslate } from "./skills/terra_nova.js";
import { terraKjeragSkills, terraKjeragTranslate } from "./skills/terra_kjerag.js";
import { terraWarPrtsLoneSkills, terraWarPrtsLoneTranslate } from "./skills/terra_war_prts_lone.js";
import { terraAbyssSiracusaCrossoverSkills, terraAbyssSiracusaCrossoverTranslate } from "./skills/terra_abyss_siracusa_crossover.js";
import { terraIberiaSamiHigashiSkills, terraIberiaSamiHigashiTranslate } from "./skills/terra_iberia_sami_higashi.js";
import { terraYanSkills, terraYanTranslate } from "./skills/terra_yan.js";
import { terraVictoriaLeithanienSkills, terraVictoriaLeithanienTranslate } from "./skills/terra_victoria_leithanien.js";

const characters = {
  "xymy_c001": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_fuxian",
      "xymy_yingxiongzange"
    ],
    "img": "../images/character/埃拉托.webp"
  },
  "xymy_c002": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_shanchuan",
      "xymy_yingyong"
    ],
    "img": "../images/character/帕拉斯.webp"
  },
  "xymy_c003": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 5,
    "maxHp": 5,
    "skills": [
      "xymy_rongxin",
      "xymy_xuanlie"
    ],
    "img": "../images/character/火神.webp"
  },
  "xymy_c004": {
    "sex": "none",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 5,
    "skills": [
      "xymy_duanzui",
      "xymy_wentuo"
    ],
    "img": "../images/character/断罪者.webp"
  },
  "xymy_c005": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_wuwo",
      "xymy_xinghuo"
    ],
    "img": "../images/character/折桠.webp"
  },
  "xymy_c006": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 2,
    "maxHp": 2,
    "skills": [
      "xymy_heisuo",
      "xymy_baishi"
    ],
    "img": "../images/character/莫斯提马.webp"
  },
  "xymy_c007": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_chongkou",
      "xymy_qingli"
    ],
    "img": "../images/character/送葬人.webp"
  },
  "xymy_c008": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_zhichong",
      "xymy_ciquan"
    ],
    "img": "../images/character/燧石.webp",
    "hujia": 1
  },
  "xymy_c009": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_lianju",
      "xymy_conglin"
    ],
    "img": "../images/character/百炼嘉维尔.webp"
  },
  "xymy_c010": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_diancibo",
      "xymy_kuosandianliu"
    ],
    "img": "../images/character/布丁.webp"
  },
  "xymy_c011": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_xudianchi",
      "xymy_diannengguozai"
    ],
    "img": "../images/character/松果.webp"
  },
  "xymy_c012": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_zhuyili",
      "xymy_guaiyimofang"
    ],
    "img": "../images/character/卡夫卡.webp"
  },
  "xymy_c013": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_qianqian",
      "xymy_dajiayiqishang"
    ],
    "img": "../images/character/豆苗.webp",
    "hujia": 1
  },
  "xymy_c014": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_xianjingduijiao",
      "xymy_weikaifeng"
    ],
    "img": "../images/character/罗宾.webp"
  },
  "xymy_c015": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_zhouxuan",
      "xymy_biange"
    ],
    "img": "../images/character/凛御银灰.webp"
  },
  "xymy_c016": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_rengongjiangxue",
      "xymy_shezhi"
    ],
    "img": "../images/character/极光.webp",
    "hujia": 1
  },
  "xymy_c017": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_fengxue",
      "xymy_ziranzhenshe"
    ],
    "img": "../images/character/初雪.webp",
    "hujia": 1
  },
  "xymy_c018": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 6,
    "maxHp": 6,
    "skills": [
      "xymy_wuzhe",
      "xymy_chuanqi"
    ],
    "img": "../images/character/锏.webp"
  },
  "xymy_c019": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_bingxijuying",
      "xymy_anyewuming"
    ],
    "img": "../images/character/伊内丝.webp"
  },
  "xymy_c020": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_duxinghangchuan",
      "xymy_xueyulei"
    ],
    "img": "../images/character/隐德来希.webp",
    "hujia": 1
  },
  "xymy_c021": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_wuqiongneihua",
      "xymy_wushouxianyanbian"
    ],
    "img": "../images/character/普瑞赛斯.webp"
  },
  "xymy_c022": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 6,
    "skills": [
      "xymy_chenlunzhimo",
      "xymy_zhenyinshengling"
    ],
    "img": "../images/character/杜卡雷.webp"
  },
  "xymy_c023": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 5,
    "skills": [
      "xymy_zhuxin",
      "xymy_qiuxing"
    ],
    "img": "../images/character/奎隆，摩诃萨埵权化.webp"
  },
  "xymy_c024": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 5,
    "skills": [
      "xymy_cejinquanheng",
      "xymy_wangqulunhui"
    ],
    "img": "../images/character/奎萨图什塔.webp"
  },
  "xymy_c025": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 6,
    "maxHp": 6,
    "skills": [
      "xymy_zhecunxu",
      "xymy_ranshengling"
    ],
    "img": "../images/character/特雷西斯.webp"
  },
  "xymy_c026": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_duxingqiudao",
      "xymy_guzangbujin"
    ],
    "img": "../images/character/安多恩.webp"
  },
  "xymy_c027": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 5,
    "maxHp": 5,
    "skills": [
      "xymy_shenhailueshizhe",
      "xymy_yongchaobeige"
    ],
    "img": "../images/character/斯卡蒂.webp"
  },
  "xymy_c028": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_fengcunjiushi",
      "xymy_nantaoguowang"
    ],
    "img": "../images/character/缄默德克萨斯.webp"
  },
  "xymy_c029": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_shoulieshike",
      "xymy_fujizhiying"
    ],
    "img": "../images/character/子月.webp"
  },
  "xymy_c030": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_bujinkue",
      "xymy_xiaoyanzhemu"
    ],
    "img": "../images/character/弑君者.webp"
  },
  "xymy_c031": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 2,
    "maxHp": 2,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/结城理.webp",
    "isUnseen": true,
    "isAiForbidden": true
  },
  "xymy_c032": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_shanguanghudun",
      "xymy_baoposhandun"
    ],
    "img": "../images/character/闪击.webp"
  },
  "xymy_c033": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 2,
    "maxHp": 2,
    "skills": [
      "xymy_quanzhizhe",
      "xymy_huanyingguilei"
    ],
    "img": "../images/character/双月.webp",
    "hujia": 4
  },
  "xymy_c034": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_bosake",
      "xymy_zhendangjianshou"
    ],
    "img": "../images/character/艾拉.webp"
  },
  "xymy_c035": {
    "sex": "none",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_maoche",
      "xymy_michong"
    ],
    "img": "../images/character/泰拉大陆调查团.webp"
  },
  "xymy_c036": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_juheqirenzhan",
      "xymy_qirendouge"
    ],
    "img": "../images/character/火龙S黑角.webp"
  },
  "xymy_c037": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_guirenhua",
      "xymy_kongzhongluanwu"
    ],
    "img": "../images/character/麒麟R夜刀.webp"
  },
  "xymy_c038": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 5,
    "maxHp": 5,
    "skills": [
      "xymy_zhonghuoli",
      "xymy_baoranshike"
    ],
    "img": "../images/character/战车.webp"
  },
  "xymy_c039": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_zhimangdan",
      "xymy_tujizhanshu"
    ],
    "img": "../images/character/灰烬.webp",
    "hujia": 5
  },
  "xymy_c040": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_liaoluan",
      "xymy_shenjingfushi"
    ],
    "img": "../images/character/棘刺.webp"
  },
  "xymy_c041": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 5,
    "skills": [
      "xymy_huishou",
      "xymy_shouge"
    ],
    "img": "../images/character/海沫.webp"
  },
  "xymy_c042": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_weideng",
      "xymy_qianfu"
    ],
    "img": "../images/character/深靛.webp"
  },
  "xymy_c043": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_shouzuzhinu",
      "xymy_yonghengshoulie"
    ],
    "img": "../images/character/提丰.webp"
  },
  "xymy_c044": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_wanshou",
      "xymy_manshou"
    ],
    "img": "../images/character/松桐.webp"
  },
  "xymy_c045": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_xunxin",
      "xymy_mingji"
    ],
    "img": "../images/character/嵯峨.webp"
  },
  "xymy_c046": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_xingxian",
      "xymy_ziming"
    ],
    "img": "../images/character/左乐.webp",
    "hujia": 1
  },
  "xymy_c047": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_shijing",
      "xymy_tanfan"
    ],
    "img": "../images/character/孑.webp"
  },
  "xymy_c048": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_shane",
      "xymy_luoying"
    ],
    "img": "../images/character/仇白.webp"
  },
  "xymy_c049": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_zhicha",
      "xymy_yanlv"
    ],
    "img": "../images/character/惊蛰.webp"
  },
  "xymy_c050": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_baofaji",
      "xymy_jingzhun"
    ],
    "img": "../images/character/阿.webp"
  },
  "xymy_c051": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_dongxue",
      "xymy_chulei"
    ],
    "img": "../images/character/录武官.webp"
  },
  "xymy_c052": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_hedai",
      "xymy_shangtong"
    ],
    "img": "../images/character/老鲤.webp"
  },
  "xymy_c053": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_yinbi",
      "xymy_qingyuyi"
    ],
    "img": "../images/character/林.webp"
  },
  "xymy_c054": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_powang",
      "xymy_xiuji"
    ],
    "img": "../images/character/赤刃明霄陈.webp"
  },
  "xymy_c055": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_guanhong",
      "xymy_bolu"
    ],
    "img": "../images/character/铅踝.webp"
  },
  "xymy_c056": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_weiya",
      "xymy_dishi"
    ],
    "img": "../images/character/维娜·维多利亚.webp",
    "hujia": 2
  },
  "xymy_c057": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_shengyuzhufu",
      "xymy_sifu"
    ],
    "img": "../images/character/死芒.webp",
    "hujia": 1
  },
  "xymy_c058": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_buxihuo",
      "xymy_feiyingou"
    ],
    "img": "../images/character/苇草.webp"
  },
  "xymy_c059": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_jiushi",
      "xymy_huizhan"
    ],
    "img": "../images/character/戴菲恩.webp"
  },
  "xymy_c060": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_yiqianfengxin",
      "xymy_xiucheng"
    ],
    "img": "../images/character/海蒂.webp"
  },
  "xymy_c061": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_yuxiangaozhi",
      "xymy_jiandingshi"
    ],
    "img": "../images/character/折光.webp"
  },
  "xymy_c062": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_liren",
      "xymy_kuxiu"
    ],
    "img": "../images/character/止颂.webp"
  },
  "xymy_c063": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/凯尔希.webp"
  },
  "xymy_c064": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/伊芙利特.webp",
    "hujia": 1
  },
  "xymy_c065": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/妮芙.webp"
  },
  "xymy_c066": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/逻各斯.webp"
  },
  "xymy_c067": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/维什戴尔.webp"
  },
  "xymy_c068": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/桃金娘.webp"
  },
  "xymy_c069": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/九色鹿.webp"
  },
  "xymy_c070": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/尤里卡.webp",
    "hujia": 1
  },
  "xymy_c071": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/阿斯卡纶.webp"
  },
  "xymy_c072": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/Mon3tr.webp"
  },
  "xymy_c073": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/巫恋.webp",
    "hujia": 1
  },
  "xymy_c074": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/泥岩.webp",
    "hujia": 2
  },
  "xymy_c075": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/史尔特尔.webp"
  },
  "xymy_c076": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/守林人.webp"
  },
  "xymy_c077": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/魔王.webp"
  },
  "xymy_c078": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/特克诺.webp"
  },
  "xymy_c079": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/地灵.webp",
    "hujia": 1
  },
  "xymy_c080": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/卡达.webp"
  },
  "xymy_c081": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/格雷伊.webp"
  },
  "xymy_c082": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/电弧.webp"
  },
  "xymy_c083": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_fuchenqiannian",
      "xymy_dianxinyishun"
    ],
    "img": "../images/character/烛煌.webp",
    "hujia": 1
  },
  "xymy_c084": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_guzu",
      "xymy_yichenmoxiang"
    ],
    "img": "../images/character/异客.webp"
  },
  "xymy_c085": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 5,
    "maxHp": 5,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/玛恩纳.webp"
  },
  "xymy_c086": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/焰尾.webp"
  },
  "xymy_c087": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/耀骑士临光.webp"
  },
  "xymy_c088": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_wudao",
      "xymy_pofeng"
    ],
    "img": "../images/character/朔.webp",
    "isZhugong": true
  },
  "xymy_c089": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_qiju",
      "xymy_luozi"
    ],
    "img": "../images/character/望.webp"
  },
  "xymy_c090": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_shiyi",
      "xymy_qingsi"
    ],
    "img": "../images/character/令.webp",
    "hujia": 2
  },
  "xymy_c091": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_gengyun",
      "xymy_fengnian"
    ],
    "img": "../images/character/黍.webp"
  },
  "xymy_c092": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_tiebi",
      "xymy_ronglu"
    ],
    "img": "../images/character/年.webp"
  },
  "xymy_c093": {
    "sex": "female",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_danqing",
      "xymy_huajing"
    ],
    "img": "../images/character/夕.webp"
  },
  "xymy_c094": {
    "sex": "male",
    "group": "xymy_g01",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_yanhuo",
      "xymy_chuyi"
    ],
    "img": "../images/character/余.webp",
    "hujia": 1
  },
  "xymy_c095": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/今井莉莎.webp"
  },
  "xymy_c096": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_qienuoqinjian",
      "xymy_qianxingjuexin"
    ],
    "img": "../images/character/白金磷子.webp"
  },
  "xymy_c097": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/凑友希那.webp"
  },
  "xymy_c098": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/冰川纱夜.webp"
  },
  "xymy_c099": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/宇川田亚子.webp"
  },
  "xymy_c100": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/高松灯.webp",
    "hujia": 1
  },
  "xymy_c101": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/三角初华.webp"
  },
  "xymy_c102": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_shuangxing",
      "xymy_aieshengsi"
    ],
    "img": "../images/character/丰川祥子.webp",
    "isZhugong": true
  },
  "xymy_c103": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/若叶睦.webp"
  },
  "xymy_c104": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/祐天寺若麦.webp"
  },
  "xymy_c105": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/八幡海铃.webp"
  },
  "xymy_c106": {
    "sex": "female",
    "group": "xymy_g02",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/薇欧拉.webp"
  },
  "xymy_c107": {
    "sex": "female",
    "group": "xymy_g03",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/萤石.webp"
  },
  "xymy_c108": {
    "sex": "female",
    "group": "xymy_g04",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/宵崎奏.webp",
    "hujia": 1
  },
  "xymy_c109": {
    "sex": "female",
    "group": "xymy_g05",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/久远寺有珠.webp"
  },
  "xymy_c110": {
    "sex": "male",
    "group": "xymy_g05",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_excalibur",
      "xymy_baibanjizu"
    ],
    "img": "../images/character/理查一世.webp",
    "isZhugong": true
  },
  "xymy_c111": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/佩拉.webp"
  },
  "xymy_c112": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/杰帕德.webp",
    "hujia": 1
  },
  "xymy_c113": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_aijiuhu",
      "xymy_rencibeimian"
    ],
    "img": "../images/character/娜塔莎.webp"
  },
  "xymy_c114": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/卢卡.webp",
    "hujia": 1
  },
  "xymy_c115": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/希儿.webp"
  },
  "xymy_c116": {
    "sex": "male",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_ciweiquantao",
      "xymy_liewujiuwei"
    ],
    "img": "../images/character/桑博.webp"
  },
  "xymy_c117": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 5,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/阮·梅.webp"
  },
  "xymy_c118": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/黑塔.webp"
  },
  "xymy_c119": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/大黑塔.webp"
  },
  "xymy_c120": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 9,
    "maxHp": 9,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/流萤.webp",
    "hujia": 1
  },
  "xymy_c121": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/刃.webp"
  },
  "xymy_c122": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/银狼.webp"
  },
  "xymy_c123": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/阿格莱雅.webp"
  },
  "xymy_c124": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/星期日.webp",
    "hujia": 1
  },
  "xymy_c125": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/乱破.webp"
  },
  "xymy_c126": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/知更鸟.webp",
    "hujia": 1
  },
  "xymy_c127": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/花火.webp"
  },
  "xymy_c128": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 5,
    "maxHp": 5,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/波提欧.webp"
  },
  "xymy_c129": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/黄泉.webp"
  },
  "xymy_c130": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/银枝.webp",
    "hujia": 1
  },
  "xymy_c131": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/真理医生.webp"
  },
  "xymy_c132": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/翡翠.webp"
  },
  "xymy_c133": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/砂金.webp",
    "hujia": 1
  },
  "xymy_c134": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/貊泽.webp",
    "hujia": 1
  },
  "xymy_c135": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/飞霄.webp",
    "hujia": 1
  },
  "xymy_c136": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/素裳.webp"
  },
  "xymy_c137": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/驭空.webp"
  },
  "xymy_c138": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/寒鸦.webp",
    "hujia": 1
  },
  "xymy_c139": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/桂乃芬.webp"
  },
  "xymy_c140": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/停云.webp"
  },
  "xymy_c141": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/青雀.webp"
  },
  "xymy_c142": {
    "sex": "female",
    "group": "xymy_g06",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/藿藿.webp"
  },
  "xymy_c143": {
    "sex": "female",
    "group": "xymy_g07",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/枣伊吕波.webp"
  },
  "xymy_c144": {
    "sex": "female",
    "group": "xymy_g07",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/锭前纱织.webp"
  },
  "xymy_c145": {
    "sex": "female",
    "group": "xymy_g07",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/花冈柚子.webp"
  },
  "xymy_c146": {
    "sex": "female",
    "group": "xymy_g07",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/生盐诺亚.webp"
  },
  "xymy_c147": {
    "sex": "female",
    "group": "xymy_g07",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/伊落玛丽.webp"
  },
  "xymy_c148": {
    "sex": "female",
    "group": "xymy_g07",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/柚鸟夏.webp"
  },
  "xymy_c149": {
    "sex": "female",
    "group": "xymy_g07",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/下江小春.webp"
  },
  "xymy_c150": {
    "sex": "female",
    "group": "xymy_g07",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/古关忧.webp"
  },
  "xymy_c151": {
    "sex": "female",
    "group": "xymy_g08",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/芙兰朵露.webp"
  },
  "xymy_c152": {
    "sex": "female",
    "group": "xymy_g09",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/桃乐丝.webp"
  },
  "xymy_c153": {
    "sex": "female",
    "group": "xymy_g09",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/芭芭萝丝.webp"
  },
  "xymy_c154": {
    "sex": "female",
    "group": "xymy_g09",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/克里萨尔.webp"
  },
  "xymy_c155": {
    "sex": "female",
    "group": "xymy_g09",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/相枛津.webp"
  },
  "xymy_c156": {
    "sex": "female",
    "group": "xymy_g09",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_jinyinghezong",
      "xymy_heibailuanwu"
    ],
    "img": "../images/character/璐米欧儿.webp"
  },
  "xymy_c157": {
    "sex": "female",
    "group": "xymy_g09",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/黑苍.webp"
  },
  "xymy_c158": {
    "sex": "female",
    "group": "xymy_g09",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/菲琳.webp"
  },
  "xymy_c159": {
    "sex": "female",
    "group": "xymy_g10",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/迪卢克.webp"
  },
  "xymy_c160": {
    "sex": "female",
    "group": "xymy_g10",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/烟绯.webp"
  },
  "xymy_c161": {
    "sex": "female",
    "group": "xymy_g10",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/钟离.webp"
  },
  "xymy_c162": {
    "sex": "female",
    "group": "xymy_g10",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/珊瑚宫心海.webp"
  },
  "xymy_c163": {
    "sex": "female",
    "group": "xymy_g10",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/枫原万叶.webp"
  },
  "xymy_c164": {
    "sex": "female",
    "group": "xymy_g10",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/克洛琳德.webp"
  },
  "xymy_c165": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 4,
    "maxHp": 5,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/贾丘.webp"
  },
  "xymy_c166": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/绅士精灵.webp"
  },
  "xymy_c167": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/罗佳·蜘蛛巢拇指父辈.webp"
  },
  "xymy_c168": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/奥提斯·蜘蛛巢中指父辈.webp",
    "hujia": 1
  },
  "xymy_c169": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/良秀.webp"
  },
  "xymy_c170": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 6,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/辛克莱·黑兽-酉.webp"
  },
  "xymy_c171": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/希斯克里夫·空即是色.webp"
  },
  "xymy_c172": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/辛克莱·污血泣泪.webp"
  },
  "xymy_c173": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/默尔索·拇指东部指挥官.webp"
  },
  "xymy_c174": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/良秀·轻蔑，敬畏.webp",
    "hujia": 1
  },
  "xymy_c175": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/格里高尔·黑兽-巳.webp",
    "hujia": 1
  },
  "xymy_c176": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/浮士德·黑兽-卯魁首.webp"
  },
  "xymy_c177": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/李箱·次元撕裂者.webp"
  },
  "xymy_c178": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/罗佳·泪锋之剑.webp"
  },
  "xymy_c179": {
    "sex": "female",
    "group": "xymy_g11",
    "hp": 1,
    "maxHp": 4,
    "skills": [
      "xymy_aizeng",
      "xymy_beixuanzuiren"
    ],
    "img": "../images/character/堂吉诃德·以爱与憎之名.webp",
    "hujia": 9
  },
  "xymy_c180": {
    "sex": "male",
    "group": "xymy_g11",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_zhilingrensheng",
      "xymy_furioso_replica"
    ],
    "img": "../images/character/李箱·蜘蛛巢食指父辈.webp",
    "hujia": 1
  },
  "xymy_c181": {
    "sex": "female",
    "group": "xymy_g12",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_buxiujixing",
      "xymy_mingyuntongxin"
    ],
    "img": "../images/character/渡.webp"
  },
  "xymy_c182": {
    "sex": "female",
    "group": "xymy_g13",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/RO635.webp"
  },
  "xymy_c183": {
    "sex": "female",
    "group": "xymy_g14",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/锦木千束.webp"
  },
  "xymy_c184": {
    "sex": "female",
    "group": "xymy_g15",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/柏林以东.webp"
  },
  "xymy_xiaozaochuanshiyi": {
    "sex": "female",
    "group": "xymy_g16",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_wushengxue",
      "xymy_ziqiuzhe"
    ],
    "img": "../images/character/小早川时一.webp",
    "hujia": 2,
    "isZhugong": true
  },
  "xymy_c185": {
    "sex": "female",
    "group": "xymy_g16",
    "hp": 3,
    "maxHp": 5,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/萨腾努斯.webp",
    "hujia": 1
  },
  "xymy_c186": {
    "sex": "female",
    "group": "xymy_g16",
    "hp": 3,
    "maxHp": 5,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/威诺希.webp"
  },
  "xymy_c187": {
    "sex": "female",
    "group": "xymy_g16",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/尤利乌斯·凯撒.webp"
  },
  "xymy_c188": {
    "sex": "female",
    "group": "xymy_g16",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/普路同.webp"
  },
  "xymy_c189": {
    "sex": "female",
    "group": "xymy_g16",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/埃已.webp"
  },
  "xymy_c190": {
    "sex": "female",
    "group": "xymy_g16",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/阿尔忒弥斯.webp"
  },
  "xymy_c191": {
    "sex": "female",
    "group": "xymy_g16",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_rangfeiai",
      "xymy_rangyuwang"
    ],
    "img": "../images/character/浊令.webp",
    "isZhugong": true
  },
  "xymy_c192": {
    "sex": "female",
    "group": "xymy_g17",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/屋敷童.webp"
  },
  "xymy_c193": {
    "sex": "female",
    "group": "xymy_g17",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/No.107 银河眼时空龙.webp"
  },
  "xymy_c194": {
    "sex": "female",
    "group": "xymy_g17",
    "hp": 3,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/K9-17号 饭纲.webp"
  },
  "xymy_c195": {
    "sex": "female",
    "group": "xymy_g17",
    "hp": 4,
    "maxHp": 6,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/维舍斯-阿修特罗德.webp"
  },
  "xymy_c196": {
    "sex": "female",
    "group": "xymy_g18",
    "hp": 6,
    "maxHp": 6,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/铃屋什造.webp"
  },
  "xymy_c197": {
    "sex": "female",
    "group": "xymy_g18",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/有马贵将.webp"
  },
  "xymy_c198": {
    "sex": "female",
    "group": "xymy_g18",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/米林才子.webp"
  },
  "xymy_c199": {
    "sex": "female",
    "group": "xymy_g19",
    "hp": 5,
    "maxHp": 5,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/柊舞缇娜.webp"
  },
  "xymy_c200": {
    "sex": "female",
    "group": "xymy_g20",
    "hp": 3,
    "maxHp": 6,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/夏利欧.webp",
    "hujia": 1
  },
  "xymy_c201": {
    "sex": "female",
    "group": "xymy_g20",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/枢木朱雀.webp"
  },
  "xymy_c202": {
    "sex": "female",
    "group": "xymy_g20",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/鲁路修.webp"
  },
  "xymy_c203": {
    "sex": "female",
    "group": "xymy_g20",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/C.C..webp"
  },
  "xymy_c204": {
    "sex": "female",
    "group": "xymy_g21",
    "hp": 6,
    "maxHp": 6,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/圆头耄耋.webp"
  },
  "xymy_c205": {
    "sex": "female",
    "group": "xymy_g22",
    "hp": 4,
    "maxHp": 5,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/Bumbino.webp"
  },
  "xymy_c206": {
    "sex": "female",
    "group": "xymy_g23",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/罗洁尔·定格.webp"
  },
  "xymy_c207": {
    "sex": "female",
    "group": "xymy_g24",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/斑目貘.webp",
    "hujia": 2
  },
  "xymy_c208": {
    "sex": "female",
    "group": "xymy_g25",
    "hp": 3,
    "maxHp": 3,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/小封条.webp"
  },
  "xymy_c209": {
    "sex": "female",
    "group": "xymy_g26",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_wuqiongzhisuo",
      "xymy_zongkuo"
    ],
    "img": "../images/character/山城恋.webp",
    "isZhugong": true
  },
  "xymy_c210": {
    "sex": "female",
    "group": "xymy_g27",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/Veibae.webp"
  },
  "xymy_c211": {
    "sex": "female",
    "group": "xymy_g27",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/东雪莲.webp"
  },
  "xymy_c212": {
    "sex": "female",
    "group": "xymy_g27",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_pending_skill"
    ],
    "img": "../images/character/永雏塔菲.webp"
  },
  "xymy_c213": {
    "sex": "male",
    "group": "xymy_g28",
    "hp": 4,
    "maxHp": 4,
    "skills": [
      "xymy_qiyue",
      "xymy_yesmylord"
    ],
    "img": "../images/character/塞巴斯蒂安·米卡利斯.webp",
    "hujia": 1
  }
};

const characterSort = {
  xymy_ready: ["xymy_c001","xymy_c050","xymy_c083","xymy_c084","xymy_c088","xymy_c089","xymy_c090","xymy_c091","xymy_c092","xymy_c093","xymy_c094","xymy_c096","xymy_c102","xymy_c110","xymy_c113","xymy_c116","xymy_c156","xymy_c179","xymy_c180","xymy_c181","xymy_xiaozaochuanshiyi","xymy_c191","xymy_c209","xymy_c213"],
  xymy_preview: ["xymy_c002","xymy_c003","xymy_c004","xymy_c005","xymy_c006","xymy_c007","xymy_c008","xymy_c009","xymy_c010","xymy_c011","xymy_c012","xymy_c013","xymy_c014","xymy_c015","xymy_c016","xymy_c017","xymy_c018","xymy_c019","xymy_c020","xymy_c021","xymy_c022","xymy_c023","xymy_c024","xymy_c025","xymy_c026","xymy_c027","xymy_c028","xymy_c029","xymy_c030","xymy_c032","xymy_c033","xymy_c034","xymy_c035","xymy_c036","xymy_c037","xymy_c038","xymy_c039","xymy_c040","xymy_c041","xymy_c042","xymy_c043","xymy_c044","xymy_c045","xymy_c046","xymy_c047","xymy_c048","xymy_c049","xymy_c051","xymy_c052","xymy_c053","xymy_c054","xymy_c055","xymy_c056","xymy_c057","xymy_c058","xymy_c059","xymy_c060","xymy_c061","xymy_c062","xymy_c063","xymy_c064","xymy_c065","xymy_c066","xymy_c067","xymy_c068","xymy_c069","xymy_c070","xymy_c071","xymy_c072","xymy_c073","xymy_c074","xymy_c075","xymy_c076","xymy_c077","xymy_c078","xymy_c079","xymy_c080","xymy_c081","xymy_c082","xymy_c085","xymy_c086","xymy_c087","xymy_c095","xymy_c097","xymy_c098","xymy_c099","xymy_c100","xymy_c101","xymy_c103","xymy_c104","xymy_c105","xymy_c106","xymy_c107","xymy_c108","xymy_c109","xymy_c111","xymy_c112","xymy_c114","xymy_c115","xymy_c117","xymy_c118","xymy_c119","xymy_c120","xymy_c121","xymy_c122","xymy_c123","xymy_c124","xymy_c125","xymy_c126","xymy_c127","xymy_c128","xymy_c129","xymy_c130","xymy_c131","xymy_c132","xymy_c133","xymy_c134","xymy_c135","xymy_c136","xymy_c137","xymy_c138","xymy_c139","xymy_c140","xymy_c141","xymy_c142","xymy_c143","xymy_c144","xymy_c145","xymy_c146","xymy_c147","xymy_c148","xymy_c149","xymy_c150","xymy_c151","xymy_c152","xymy_c153","xymy_c154","xymy_c155","xymy_c157","xymy_c158","xymy_c159","xymy_c160","xymy_c161","xymy_c162","xymy_c163","xymy_c164","xymy_c165","xymy_c166","xymy_c167","xymy_c168","xymy_c169","xymy_c170","xymy_c171","xymy_c172","xymy_c173","xymy_c174","xymy_c175","xymy_c176","xymy_c177","xymy_c178","xymy_c182","xymy_c183","xymy_c184","xymy_c185","xymy_c186","xymy_c187","xymy_c188","xymy_c189","xymy_c190","xymy_c192","xymy_c193","xymy_c194","xymy_c195","xymy_c196","xymy_c197","xymy_c198","xymy_c199","xymy_c200","xymy_c201","xymy_c202","xymy_c203","xymy_c204","xymy_c205","xymy_c206","xymy_c207","xymy_c208","xymy_c210","xymy_c211","xymy_c212"],
};

const skills = {
  xymy_pending_skill: {
    trigger: { player: "phaseDrawBegin2" },
    forced: true,
    silent: true,
    filter(event) { return !event.numFixed; },
    async content(event, trigger, player) {},
  },
  // 小早川时一
  xymy_wushengxue: {
    trigger: { global: "useCardAfter" },
    usable: 1,
    filter(event, player) {
      return event.cards && event.cards.length > 0 && event.player && event.player.isIn();
    },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【雾生雪】令" + get.translation(trigger.player) + "摸一张牌或弃置一张牌？").forResult();
    },
    async content(event, trigger, player) {
      const target = trigger.player;
      const { control } = await target.chooseControl("摸一张牌", "弃置一张牌").set("ai", () => target.countCards("h") < 3 ? "摸一张牌" : "弃置一张牌").forResult();
      if (control === "摸一张牌") await target.draw();
      else if (target.countCards("he")) await target.chooseToDiscard("he", true);
    },
  },
  xymy_ziqiuzhe: {
    trigger: { global: "drawAfter" },
    usable: 1,
    filter(event, player) {
      return event.player !== player && event.player.isIn() && event.num >= 2;
    },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【自囚者】摸一张牌并获得1点护甲？").forResult();
    },
    async content(event, trigger, player) {
      await player.draw();
      if (player.hujia < 5) await player.changeHujia(1);
    },
  },
  // 堂吉诃德·以爱与憎之名
  xymy_aizeng: {
    trigger: { player: "phaseUseEnd" },
    async cost(event, trigger, player) {
      const damaged = game.getGlobalHistory("changeHp", evt => evt.name === "damage").length > 0;
      if (damaged && player.hujia > 0) {
        event.result = await player.chooseTarget("【爱/憎】可减1点护甲，视为对一名角色使用雷【杀】", (card, player, target) => player.canUse({ name: "sha", nature: "thunder" }, target, false)).set("ai", target => get.effect(target, { name: "sha", nature: "thunder" }, player, player)).forResult();
      } else if (!damaged && player.countCards("h") < game.countPlayer()) {
        event.result = await player.chooseBool("【爱/憎】本出牌阶段未造成伤害，是否摸三张牌？").forResult();
      }
    },
    async content(event, trigger, player) {
      if (event.targets && event.targets.length) {
        await player.changeHujia(-1);
        await player.useCard({ name: "sha", nature: "thunder", isCard: true }, event.targets[0], false);
      } else {
        await player.draw(3);
      }
    },
  },
  xymy_beixuanzuiren: {
    mod: {
      maxHandcard(player, num) {
        return num + game.countPlayer();
      },
    },
    trigger: { global: "phaseEnd" },
    forced: true,
    filter(event, player) {
      return player.countCards("h") > 2 * game.countPlayer();
    },
    async content(event, trigger, player) {
      const diff = Math.abs(player.hp - 1);
      if (player.hp > 1) await player.loseHp(player.hp - 1);
      if (diff > 0) await player.changeHujia(Math.min(diff * 3, 9));
      await player.draw();
    },
  },
  // 李箱·蜘蛛巢食指父辈
  xymy_zhilingrensheng: {
    trigger: { global: "gameStart" },
    forced: true,
    async content(event, trigger, player) {
      const targets = game.filterPlayer(p => p !== player);
      for (const t of targets) {
        await t.damage(1, player);
      }
    },
  },
  xymy_furioso_replica: {
    enable: "phaseUse",
    limited: true,
    skillAnimation: true,
    async content(event, trigger, player) {
      player.awakenSkill("xymy_furioso_replica");
      const cards = get.bottomCards(4);
      await player.showCards(cards, "Furioso-Replica");
      await player.gain(cards, "gain2");
      await player.gainMaxHp();
      await player.recover();
    },
    ai: { order: 7, result: { player: 2 } },
  },
  // 桑博
  xymy_ciweiquantao: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      await player.draw(3);
      const others = game.filterPlayer(p => p !== player);
      if (others.length && player.countCards("h") >= 2) {
        const { result } = await player.chooseCardTarget({
          prompt: "选择两张手牌交给一名其他角色，其交还你一张手牌",
          selectCard: 2,
          filterCard: true,
          filterTarget: (card, p, target) => target !== p,
          forced: true,
        });
        if (result && result.bool && result.targets && result.targets.length) {
          const target = result.targets[0];
          await player.give(result.cards, target);
          if (target.countCards("h")) {
            const back = await target.chooseCard("h", true, "交还桑博一张手牌").forResult();
            if (back.bool && back.cards) await target.give(back.cards, player);
          }
        }
      }
    },
    ai: { order: 8, result: { player: 1.5 } },
  },
  xymy_liewujiuwei: {
    trigger: { global: "phaseUseBegin" },
    usable: 1,
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【“猎物”已就位】展示牌堆顶一张牌并由当前回合角色获得？").forResult();
    },
    async content(event, trigger, player) {
      const card = get.cards(1)[0];
      if (!card) return;
      await player.showCards([card], "“猎物”已就位");
      await trigger.player.gain([card], "gain2");
      await player.draw();
    },
  },
  // 烛煌
  xymy_fuchenqiannian: {
    trigger: { global: "damageEnd" },
    usable: 1,
    async cost(event, trigger, player) {
      event.result = await player.chooseTarget("【拂尘千年寻旧事】选择一名角色，令其摸一张牌并获得1点护甲", true).set("ai", target => get.attitude(player, target)).forResult();
    },
    async content(event, trigger, player) {
      const target = event.targets[0];
      await target.draw();
      await target.changeHujia(1);
    },
  },
  xymy_dianxinyishun: {
    trigger: { global: "useCardAfter" },
    usable: 1,
    filter(event, player) {
      return event.player.hujia > 0 && event.player.countCards("h") > 0;
    },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【点薪一瞬照今朝】令" + get.translation(trigger.player) + "重铸一张手牌且你获得1点护甲？").forResult();
    },
    async content(event, trigger, player) {
      const res = await trigger.player.chooseCard("h", true, "选择一张手牌重铸").forResult();
      if (res.bool && res.cards) await trigger.player.recast(res.cards);
      await player.changeHujia(1);
    },
  },
  // 异客
  xymy_guzu: {
    trigger: { player: "changeHp" },
    usable: 2,
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【孤卒】摸" + Math.max(1, player.getDamagedHp()) + "张牌？").forResult();
    },
    async content(event, trigger, player) {
      await player.draw(Math.max(1, player.getDamagedHp()));
    },
  },
  xymy_yichenmoxiang: {
    enable: "phaseUse",
    limited: true,
    skillAnimation: true,
    filter(event, player) { return player.countCards("h") >= 2; },
    async content(event, trigger, player) {
      player.awakenSkill("xymy_yichenmoxiang");
      const res = await player.chooseCard("h", [2, 5], true, "弃置2~5张手牌进行雷电判定").forResult();
      if (!res.bool || !res.cards) return;
      await player.discard(res.cards);
      for (const c of res.cards) {
        const j = await player.judge().forResult();
        if (j && j.card && get.color(j.card) === get.color(c)) {
          await player.gain(j.card, "gain2");
          const tgt = await player.chooseTarget("选择一名角色造成1点雷电伤害", (card, p, t) => t !== p).set("ai", t => -get.attitude(player, t)).forResult();
          if (tgt.bool && tgt.targets && tgt.targets.length) {
            await tgt.targets[0].damage(1, "thunder", player);
          }
        }
      }
    },
    ai: { order: 6, result: { player: 1.5 } },
  },
  // 塞巴斯蒂安·米卡利斯
  xymy_qiyue: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      await player.draw(2);
      const tgt = await player.chooseTarget("【契·约】选择一名其他角色，本回合结束时触发 Yes, My Lord.", (c, p, t) => t !== p, true).set("ai", t => -get.attitude(player, t)).forResult();
      if (tgt.bool && tgt.targets && tgt.targets.length) {
        player.storage.xymy_qiyue_target = tgt.targets[0];
      }
    },
    ai: { order: 9, result: { player: 2 } },
  },
  xymy_yesmylord: {
    trigger: { player: "phaseUseEnd" },
    filter(event, player) {
      return player.storage.xymy_qiyue_target && player.storage.xymy_qiyue_target.isIn();
    },
    async content(event, trigger, player) {
      const target = player.storage.xymy_qiyue_target;
      const { control } = await target.chooseControl("交给塞巴斯蒂安一张牌", "失去1点体力").set("ai", () => target.countCards("he") > 1 ? "交给塞巴斯蒂安一张牌" : "失去1点体力").forResult();
      if (control === "交给塞巴斯蒂安一张牌" && target.countCards("he")) {
        const c = await target.chooseCard("he", true).forResult();
        if (c.bool && c.cards) await target.give(c.cards, player);
      } else {
        await target.loseHp();
      }
    },
  },
  // 浊令
  xymy_rangfeiai: {
    trigger: { target: "useCardToTargeted" },
    filter(event, player) {
      return event.card.name === "sha" && player.canCompare(event.player);
    },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【让，非爱的死亡】与" + get.translation(trigger.player) + "拼点，若赢则此【杀】对你无效？").forResult();
    },
    async content(event, trigger, player) {
      const res = await player.chooseToCompare(trigger.player).forResult();
      if (res.bool) {
        trigger.excluded.add(player);
      }
    },
  },
  xymy_rangyuwang: {
    trigger: { global: "damageEnd" },
    usable: 1,
    filter(event, player) {
      return event.player.isIn();
    },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【让，欲望的积浮】令" + get.translation(trigger.player) + "摸一张牌？").forResult();
    },
    async content(event, trigger, player) {
      await trigger.player.draw();
    },
  },
  // 璐米欧儿
  xymy_jinyinghezong: {
    enable: "phaseUse",
    usable: 3,
    filter(event, player) { return player.countCards("he") >= 3; },
    filterCard: true,
    selectCard: 3,
    position: "he",
    async content(event, trigger, player) {
      const suits = new Set(event.cards.map(c => get.suit(c)));
      await player.draw(suits.size);
    },
    ai: { order: 7, result: { player: 1 } },
  },
  xymy_heibailuanwu: {
    trigger: { player: "loseAfter" },
    usable: 1,
    filter(event, player) {
      return event.type === "discard" && event.cards && event.cards.length >= 2;
    },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【黑白乱舞】视为使用一张【万箭齐发】？").forResult();
    },
    async content(event, trigger, player) {
      await player.useCard({ name: "wanjian", isCard: true }, game.filterPlayer(p => p !== player), false);
    },
  },
  // 丰川祥子
  xymy_shuangxing: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      await player.draw(2);
      await player.chooseToDiscard("h", true);
    },
    ai: { order: 8, result: { player: 1.5 } },
  },
  xymy_aieshengsi: {
    trigger: { player: "phaseEnd" },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【爱恶生死之惑】摸一张牌并回复1点体力（若满血则获得1点护甲）？").forResult();
    },
    async content(event, trigger, player) {
      await player.draw();
      if (player.isDamaged()) await player.recover();
      else await player.changeHujia(1);
    },
  },
  // 白金磷子
  xymy_qienuoqinjian: {
    trigger: { player: "damageEnd" },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【怯懦的琴键】摸两张牌？").forResult();
    },
    async content(event, trigger, player) {
      await player.draw(2);
    },
  },
  xymy_qianxingjuexin: {
    trigger: { player: "useCardAfter" },
    usable: 2,
    filter(event, player) { return player.isDamaged(); },
    async content(event, trigger, player) {
      await player.draw();
    },
  },
  // 娜塔莎
  xymy_aijiuhu: {
    trigger: { global: "phaseBegin" },
    usable: 1,
    filter(event, player) { return event.player.isIn(); },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【爱，救护与抉择】令" + get.translation(trigger.player) + "摸一张牌并回复1点体力？").forResult();
    },
    async content(event, trigger, player) {
      await trigger.player.draw();
      if (trigger.player.isDamaged()) await trigger.player.recover();
    },
  },
  xymy_rencibeimian: {
    trigger: { player: "damageEnd" },
    async content(event, trigger, player) {
      const cards = get.cards(2);
      await player.gain(cards, "gain2");
    },
  },
  // 理查一世
  xymy_excalibur: {
    mod: {
      attackRange(player, num) { return num + 1; },
    },
    enable: "phaseUse",
    usable: 1,
    filter(event, player) { return player.countCards("h") >= 1; },
    filterCard: true,
    selectCard: [1, 2],
    async content(event, trigger, player) {
      await player.draw(event.cards.length);
      const tgt = await player.chooseTarget("视为对一名攻击范围内的角色使用一张火【杀】", (c, p, t) => p.canUse({ name: "sha", nature: "fire" }, t, false)).set("ai", t => get.effect(t, { name: "sha", nature: "fire" }, player, player)).forResult();
      if (tgt.bool && tgt.targets && tgt.targets.length) {
        await player.useCard({ name: "sha", nature: "fire", isCard: true }, tgt.targets[0], false);
      }
    },
    ai: { order: 7, result: { player: 1.5 } },
  },
  xymy_baibanjizu: {
    trigger: { player: "useCardAfter" },
    usable: 1,
    filter(event) { return get.type(event.card) === "basic" || get.type(event.card) === "trick"; },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【百般骥足】判定，若为红色则摸两张牌？").forResult();
    },
    async content(event, trigger, player) {
      const j = await player.judge().forResult();
      if (j && j.color === "red") await player.draw(2);
    },
  },
  // 山城恋
  xymy_wuqiongzhisuo: {
    trigger: { player: "useCardToPlayered" },
    usable: 1,
    filter(event, player) { return event.card.name === "sha"; },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【无穷之锁】令此【杀】不可被【闪】响应并摸一张牌？").forResult();
    },
    async content(event, trigger, player) {
      trigger.getParent().directHit.add(trigger.target);
      await player.draw();
    },
  },
  xymy_zongkuo: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      const tgt = await player.chooseTarget("【总括万物】选择一名其他角色，与其决斗或对其造成1点伤害", (c, p, t) => t !== p, true).set("ai", t => -get.attitude(player, t)).forResult();
      if (tgt.bool && tgt.targets && tgt.targets.length) {
        await player.useCard({ name: "juedou", isCard: true }, tgt.targets[0], false);
      }
    },
    ai: { order: 6, result: { player: 1.2 } },
  },
  // 渡
  xymy_buxiujixing: {
    trigger: { player: "phaseDrawBegin2" },
    filter(event) { return !event.numFixed; },
    async content(event, trigger, player) {
      trigger.num += 1;
    },
  },
  xymy_mingyuntongxin: {
    trigger: { player: "dying" },
    limited: true,
    skillAnimation: true,
    async content(event, trigger, player) {
      player.awakenSkill("xymy_mingyuntongxin");
      await player.recover(Math.max(1, 3 - player.hp));
      await player.draw(3);
    },
  },
  // 阿 / 埃拉托 / 十二惊惶 (朔/令/黍/年/夕/余/望)
  xymy_liulian: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      const tgt = await player.chooseTarget("【榴莲味】令一名角色受到1点伤害，然后摸三张牌", true).set("ai", t => get.attitude(player, t) > 0 && t.hp > 1 ? 2 : -1).forResult();
      if (tgt.bool && tgt.targets && tgt.targets.length) {
        await tgt.targets[0].damage(1, player);
        if (tgt.targets[0].isIn()) await tgt.targets[0].draw(3);
      }
    },
    ai: { order: 7, result: { player: 1 } },
  },
  xymy_jixiao: {
    trigger: { player: "damageEnd" },
    async content(event, trigger, player) { await player.draw(); },
  },
  xymy_yinyun: {
    trigger: { player: "phaseEnd" },
    async cost(event, trigger, player) {
      event.result = await player.chooseTarget("【韵律】令一名角色摸一张牌", true).set("ai", t => get.attitude(player, t)).forResult();
    },
    async content(event, trigger, player) { await event.targets[0].draw(); },
  },
  xymy_xianzou: {
    trigger: { player: "useCardAfter" },
    usable: 1,
    filter(event) { return get.color(event.card) === "red"; },
    async content(event, trigger, player) { await player.draw(); },
  },
  xymy_wudao: {
    mod: { cardUsable(card, player, num) { if (card.name === "sha") return num + 1; } },
  },
  xymy_pofeng: {
    trigger: { source: "damageSource" },
    usable: 1,
    async content(event, trigger, player) { await player.draw(2); },
  },
  xymy_shiyi: {
    trigger: { player: "phaseUseBegin" },
    async content(event, trigger, player) { await player.draw(); },
  },
  xymy_qingsi: {
    trigger: { player: "phaseDiscardBegin" },
    async content(event, trigger, player) { await player.changeHujia(1); },
  },
  xymy_gengyun: {
    trigger: { player: "phaseEnd" },
    async cost(event, trigger, player) {
      event.result = await player.chooseTarget("【耕耘】令一名已受伤的角色回复1点体力", (c, p, t) => t.isDamaged()).set("ai", t => get.attitude(player, t)).forResult();
    },
    async content(event, trigger, player) { await event.targets[0].recover(); },
  },
  xymy_fengnian: {
    trigger: { global: "recoverEnd" },
    usable: 1,
    async content(event, trigger, player) { await player.draw(); },
  },
  xymy_tiebi: {
    trigger: { player: "phaseBegin" },
    forced: true,
    filter(event, player) { return player.hujia < 2; },
    async content(event, trigger, player) { await player.changeHujia(1); },
  },
  xymy_ronglu: {
    trigger: { player: "damageEnd" },
    filter(event, player) { return event.source && event.source.isIn() && event.source !== player; },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool("发动【熔炉】令" + get.translation(trigger.source) + "弃置一张牌？").forResult();
    },
    async content(event, trigger, player) {
      if (trigger.source.countCards("he")) await trigger.source.chooseToDiscard("he", true);
    },
  },
  xymy_danqing: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      const cards = get.cards(3);
      await player.gain(cards, "gain2");
      await player.chooseToDiscard("h", 2, true);
    },
    ai: { order: 8, result: { player: 1 } },
  },
  xymy_huajing: {
    trigger: { player: "discardAfter" },
    usable: 1,
    filter(event) { return event.cards && event.cards.length >= 2; },
    async content(event, trigger, player) { await player.draw(); },
  },
  xymy_yanhuo: {
    trigger: { source: "damageBegin2" },
    usable: 1,
    filter(event) { return event.nature === "fire"; },
    async content(event, trigger, player) { trigger.num += 1; },
  },
  xymy_chuyi: {
    enable: "phaseUse",
    usable: 1,
    async content(event, trigger, player) {
      const tgt = await player.chooseTarget("【厨艺】令一名角色摸一张牌", true).set("ai", t => get.attitude(player, t)).forResult();
      if (tgt.bool && tgt.targets && tgt.targets.length) await tgt.targets[0].draw();
    },
    ai: { order: 8, result: { player: 1 } },
  },
  xymy_qiju: {
    trigger: { player: "phaseZhunbeiBegin" },
    async content(event, trigger, player) {
      await player.viewCards("观星棋局", get.cards(3));
      await player.draw();
    },
  },
  xymy_luozi: {
    trigger: { global: "phaseEnd" },
    usable: 1,
    filter(event, player) { return event.player !== player && player.countCards("h") < 3; },
    async content(event, trigger, player) { await player.draw(); },
  },
};

const translates = {
  "xymy_ready": "已实装武将",
  "xymy_preview": "图鉴预览（待补技能）",
  "xymy_c001": "埃拉托",
  "xymy_c002": "帕拉斯",
  "xymy_c003": "火神",
  "xymy_c004": "断罪者",
  "xymy_c005": "折桠",
  "xymy_c006": "莫斯提马",
  "xymy_c007": "送葬人",
  "xymy_c008": "燧石",
  "xymy_c009": "百炼嘉维尔",
  "xymy_c010": "布丁",
  "xymy_c011": "松果",
  "xymy_c012": "卡夫卡",
  "xymy_c013": "豆苗",
  "xymy_c014": "罗宾",
  "xymy_c015": "凛御银灰",
  "xymy_c016": "极光",
  "xymy_c017": "初雪",
  "xymy_c018": "锏",
  "xymy_c019": "伊内丝",
  "xymy_c020": "隐德来希",
  "xymy_c021": "普瑞赛斯",
  "xymy_c022": "杜卡雷",
  "xymy_c023": "奎隆，摩诃萨埵权化",
  "xymy_c024": "奎萨图什塔",
  "xymy_c025": "特雷西斯",
  "xymy_c026": "安多恩",
  "xymy_c027": "斯卡蒂",
  "xymy_c028": "缄默德克萨斯",
  "xymy_c029": "子月",
  "xymy_c030": "弑君者",
  "xymy_c031": "结城理",
  "xymy_c032": "闪击",
  "xymy_c033": "双月",
  "xymy_c034": "艾拉",
  "xymy_c035": "泰拉大陆调查团",
  "xymy_c036": "火龙S黑角",
  "xymy_c037": "麒麟R夜刀",
  "xymy_c038": "战车",
  "xymy_c039": "灰烬",
  "xymy_c040": "棘刺",
  "xymy_c041": "海沫",
  "xymy_c042": "深靛",
  "xymy_c043": "提丰",
  "xymy_c044": "松桐",
  "xymy_c045": "嵯峨",
  "xymy_c046": "左乐",
  "xymy_c047": "孑",
  "xymy_c048": "仇白",
  "xymy_c049": "惊蛰",
  "xymy_c050": "阿",
  "xymy_c051": "录武官",
  "xymy_c052": "老鲤",
  "xymy_c053": "林",
  "xymy_c054": "赤刃明霄陈",
  "xymy_c055": "铅踝",
  "xymy_c056": "维娜·维多利亚",
  "xymy_c057": "死芒",
  "xymy_c058": "苇草",
  "xymy_c059": "戴菲恩",
  "xymy_c060": "海蒂",
  "xymy_c061": "折光",
  "xymy_c062": "止颂",
  "xymy_c063": "凯尔希",
  "xymy_c064": "伊芙利特",
  "xymy_c065": "妮芙",
  "xymy_c066": "逻各斯",
  "xymy_c067": "维什戴尔",
  "xymy_c068": "桃金娘",
  "xymy_c069": "九色鹿",
  "xymy_c070": "尤里卡",
  "xymy_c071": "阿斯卡纶",
  "xymy_c072": "Mon3tr",
  "xymy_c073": "巫恋",
  "xymy_c074": "泥岩",
  "xymy_c075": "史尔特尔",
  "xymy_c076": "守林人",
  "xymy_c077": "魔王",
  "xymy_c078": "特克诺",
  "xymy_c079": "地灵",
  "xymy_c080": "卡达",
  "xymy_c081": "格雷伊",
  "xymy_c082": "电弧",
  "xymy_c083": "烛煌",
  "xymy_c084": "异客",
  "xymy_c085": "玛恩纳",
  "xymy_c086": "焰尾",
  "xymy_c087": "耀骑士临光",
  "xymy_c088": "朔",
  "xymy_c089": "望",
  "xymy_c090": "令",
  "xymy_c091": "黍",
  "xymy_c092": "年",
  "xymy_c093": "夕",
  "xymy_c094": "余",
  "xymy_c095": "今井莉莎",
  "xymy_c096": "白金磷子",
  "xymy_c097": "凑友希那",
  "xymy_c098": "冰川纱夜",
  "xymy_c099": "宇川田亚子",
  "xymy_c100": "高松灯",
  "xymy_c101": "三角初华",
  "xymy_c102": "丰川祥子",
  "xymy_c103": "若叶睦",
  "xymy_c104": "佑天寺若麦",
  "xymy_c105": "八幡海铃",
  "xymy_c106": "薇欧拉",
  "xymy_c107": "萤石",
  "xymy_c108": "宵崎奏",
  "xymy_c109": "久远寺有珠",
  "xymy_c110": "理查一世",
  "xymy_c111": "佩拉",
  "xymy_c112": "杰帕德",
  "xymy_c113": "娜塔莎",
  "xymy_c114": "卢卡",
  "xymy_c115": "希儿",
  "xymy_c116": "桑博",
  "xymy_c117": "阮·梅",
  "xymy_c118": "黑塔",
  "xymy_c119": "大黑塔",
  "xymy_c120": "流萤",
  "xymy_c121": "刃",
  "xymy_c122": "银狼",
  "xymy_c123": "阿格莱雅",
  "xymy_c124": "星期日",
  "xymy_c125": "乱破",
  "xymy_c126": "知更鸟",
  "xymy_c127": "花火",
  "xymy_c128": "波提欧",
  "xymy_c129": "黄泉",
  "xymy_c130": "银枝",
  "xymy_c131": "真理医生",
  "xymy_c132": "翡翠",
  "xymy_c133": "砂金",
  "xymy_c134": "貘泽",
  "xymy_c135": "飞霄",
  "xymy_c136": "素裳",
  "xymy_c137": "驭空",
  "xymy_c138": "寒鸦",
  "xymy_c139": "桂乃芬",
  "xymy_c140": "停云",
  "xymy_c141": "青雀",
  "xymy_c142": "藿藿",
  "xymy_c143": "枣伊吕波",
  "xymy_c144": "锭前纱织",
  "xymy_c145": "花冈柚子",
  "xymy_c146": "生盐诺亚",
  "xymy_c147": "伊洛玛丽",
  "xymy_c148": "柚鸟夏",
  "xymy_c149": "下江小春",
  "xymy_c150": "古关忧",
  "xymy_c151": "芙兰朵露",
  "xymy_c152": "桃乐丝",
  "xymy_c153": "芭芭萝丝",
  "xymy_c154": "克里萨尔",
  "xymy_c155": "相枛津",
  "xymy_c156": "璐米欧儿",
  "xymy_c157": "法露特&米莉亚姆",
  "xymy_c158": "菲琳",
  "xymy_c159": "迪卢克",
  "xymy_c160": "烟绯",
  "xymy_c161": "钟离",
  "xymy_c162": "珊瑚宫心海",
  "xymy_c163": "枫原万叶",
  "xymy_c164": "克洛琳德",
  "xymy_c165": "贾丘",
  "xymy_c166": "绅士精灵",
  "xymy_c167": "罗佳·蜘蛛巢拇指父辈",
  "xymy_c168": "奥提斯·蜘蛛巢中指父辈",
  "xymy_c169": "良秀",
  "xymy_c170": "辛克莱·黑兽-酉",
  "xymy_c171": "希斯克里夫·空即是色",
  "xymy_c172": "辛克莱·污血泣泪",
  "xymy_c173": "默尔索·拇指东部指挥官",
  "xymy_c174": "良秀·轻蔑，敬畏",
  "xymy_c175": "格里高尔·黑兽-巳",
  "xymy_c176": "浮士德·黑兽-卯魁首",
  "xymy_c177": "李箱·次元撕裂者",
  "xymy_c178": "罗佳·泪锋之剑",
  "xymy_c179": "堂吉诃德·以爱与憎之名",
  "xymy_c180": "李箱·蜘蛛巢食指父辈",
  "xymy_c181": "渡",
  "xymy_c182": "RO635",
  "xymy_c183": "锦木千束",
  "xymy_c184": "柏林以东",
  "xymy_xiaozaochuanshiyi": "小早川时一",
  "xymy_c185": "萨腾努斯",
  "xymy_c186": "威诺希",
  "xymy_c187": "尤利乌斯·凯撒",
  "xymy_c188": "普路同",
  "xymy_c189": "埃已",
  "xymy_c190": "阿尔忒弥斯",
  "xymy_c191": "浊令",
  "xymy_c192": "屋敷童",
  "xymy_c193": "No.107银河眼时空龙",
  "xymy_c194": "K9-17号饭纲",
  "xymy_c195": "维舍斯",
  "xymy_c196": "铃屋什造",
  "xymy_c197": "有马贵将",
  "xymy_c198": "米林才子",
  "xymy_c199": "柊舞缇娜",
  "xymy_c200": "夏利欧",
  "xymy_c201": "枢木朱雀",
  "xymy_c202": "鲁路修",
  "xymy_c203": "C.C.",
  "xymy_c204": "圆头耄耋",
  "xymy_c205": "Bumbino",
  "xymy_c206": "罗洁尔·定格",
  "xymy_c207": "斑目貘",
  "xymy_c208": "小封条",
  "xymy_c209": "山城恋",
  "xymy_c210": "Veibae",
  "xymy_c211": "东雪莲",
  "xymy_c212": "永雏塔菲",
  "xymy_c213": "塞巴斯蒂安·米卡利斯",
  "xymy_pending_skill": "待实装",
  "xymy_pending_skill_info": "该武将立绘与属性已导入，完整技能将在后续批次实装。",
  "xymy_wushengxue": "雾生雪",
  "xymy_wushengxue_info": "每回合限一次，有角色使用牌结算后，你可令其选择摸一张牌或弃置一张牌。",
  "xymy_ziqiuzhe": "自囚者",
  "xymy_ziqiuzhe_info": "每回合限一次，其他角色一次摸至少两张牌后，你可摸一张牌并获得1点护甲。",
  "xymy_aizeng": "爱/憎",
  "xymy_aizeng_info": "出牌阶段结束时，若本阶段有伤害造成，你可减1点护甲视为使用雷【杀】；否则若你手牌数小于存活人数，你可摸三张牌。",
  "xymy_beixuanzuiren": "被选中的“罪人”",
  "xymy_beixuanzuiren_info": "锁定技，你的手牌上限+X；回合结束时若你手牌数大于2X，你将体力调整至1并获得调整值3倍的护甲且摸一张牌（X为存活人数）。",
  "xymy_zhilingrensheng": "由指令所束缚的人生",
  "xymy_zhilingrensheng_info": "锁定技，游戏开始时，你对所有其他角色各造成1点伤害。",
  "xymy_furioso_replica": "Furioso-Replica",
  "xymy_furioso_replica_info": "限定技，出牌阶段，你可从牌堆底获得四张牌，然后增加1点体力上限并回复1点体力。",
  "xymy_ciweiquantao": "此为圈套",
  "xymy_ciweiquantao_info": "出牌阶段限一次，你可摸三张牌并将两张手牌交给一名其他角色，然后其交还你一张手牌。",
  "xymy_liewujiuwei": "“猎物”已就位",
  "xymy_liewujiuwei_info": "每回合限一次，一名角色出牌阶段开始时，你可展示牌堆顶一张牌令其获得，然后你摸一张牌。",
  "xymy_fuchenqiannian": "拂尘千年寻旧事",
  "xymy_fuchenqiannian_info": "每回合限一次，有角色受到伤害后，你可令一名角色摸一张牌并获得1点护甲。",
  "xymy_dianxinyishun": "点薪一瞬照今朝",
  "xymy_dianxinyishun_info": "每回合限一次，有护甲的角色使用牌结算后，你可令其重铸一张手牌且你获得1点护甲。",
  "xymy_guzu": "孤卒",
  "xymy_guzu_info": "你的体力值变化后，你可摸X张牌（X为你已损体力值，至少为1）。",
  "xymy_yichenmoxiang": "遗尘的末响",
  "xymy_yichenmoxiang_info": "限定技，出牌阶段，你可弃置2~5张手牌并依次判定，若判定牌与弃置牌颜色相同则获得判定牌并对一名其他角色造成1点雷电伤害。",
  "xymy_qiyue": "契·约",
  "xymy_qiyue_info": "出牌阶段限一次，你可摸两张牌并指定一名其他角色为契约目标。",
  "xymy_yesmylord": "Yes, My Lord.",
  "xymy_yesmylord_info": "出牌阶段结束时，你的契约目标须选择交给你一张牌或失去1点体力。",
  "xymy_rangfeiai": "让，非爱的死亡",
  "xymy_rangfeiai_info": "当你成为【杀】的目标后，你可与使用者拼点，若赢则此【杀】对你无效。",
  "xymy_rangyuwang": "让，欲望的积浮",
  "xymy_rangyuwang_info": "每回合限一次，有角色受到伤害后，你可令其摸一张牌。",
  "xymy_jinyinghezong": "金银合纵",
  "xymy_jinyinghezong_info": "出牌阶段限三次，你可弃置三张牌，然后摸等同于其中花色数的牌。",
  "xymy_heibailuanwu": "黑白乱舞",
  "xymy_heibailuanwu_info": "每回合限一次，当你一次弃置至少两张牌后，你可视为使用一张【万箭齐发】。",
  "xymy_shuangxing": "双星伴生之人",
  "xymy_shuangxing_info": "出牌阶段限一次，你可摸两张牌并弃置一张手牌。",
  "xymy_aieshengsi": "爱恶生死之惑",
  "xymy_aieshengsi_info": "结束阶段，你可摸一张牌并回复1点体力（若满体力则改为获得1点护甲）。",
  "xymy_qienuoqinjian": "怯懦的琴键",
  "xymy_qienuoqinjian_info": "当你受到伤害后，你可摸两张牌。",
  "xymy_qianxingjuexin": "前行的决心",
  "xymy_qianxingjuexin_info": "每回合限两次，若你已受伤，你使用牌结算后摸一张牌。",
  "xymy_aijiuhu": "爱，救护与抉择",
  "xymy_aijiuhu_info": "每回合限一次，一名角色回合开始时，你可令其摸一张牌并回复1点体力。",
  "xymy_rencibeimian": "仁慈的背面",
  "xymy_rencibeimian_info": "当你受到伤害后，你摸两张牌。",
  "xymy_excalibur": "Excalibur(伪)",
  "xymy_excalibur_info": "锁定技，你的攻击范围+1；出牌阶段限一次，你可重铸1~2张手牌，然后可视为使用一张火【杀】。",
  "xymy_baibanjizu": "百般骥足",
  "xymy_baibanjizu_info": "每回合限一次，你使用基本牌或锦囊牌结算后，你可判定，若为红色则摸两张牌。",
  "xymy_wuqiongzhisuo": "无穷之锁",
  "xymy_wuqiongzhisuo_info": "每回合限一次，你使用【杀】指定目标后，可令此【杀】不可被【闪】响应并摸一张牌。",
  "xymy_zongkuo": "总括万物",
  "xymy_zongkuo_info": "出牌阶段限一次，你可视为对一名其他角色使用一张【决斗】。",
  "xymy_buxiujixing": "不朽纪行",
  "xymy_buxiujixing_info": "摸牌阶段，你多摸一张牌。",
  "xymy_mingyuntongxin": "命运同心",
  "xymy_mingyuntongxin_info": "限定技，当你处于濒死状态时，你将体力回复至3并摸三张牌。",
  "xymy_liulian": "榴莲味",
  "xymy_liulian_info": "出牌阶段限一次，你可对一名角色造成1点伤害并令其摸三张牌。",
  "xymy_jixiao": "急救",
  "xymy_jixiao_info": "当你受到伤害后，你摸一张牌。",
  "xymy_yinyun": "韵律",
  "xymy_yinyun_info": "结束阶段，你可令一名角色摸一张牌。",
  "xymy_xianzou": "弦奏",
  "xymy_xianzou_info": "每回合限一次，你使用红色牌后摸一张牌。",
  "xymy_wudao": "武道",
  "xymy_wudao_info": "锁定技，你出牌阶段使用【杀】的次数上限+1。",
  "xymy_pofeng": "破锋",
  "xymy_pofeng_info": "每回合限一次，你造成伤害后摸两张牌。",
  "xymy_shiyi": "诗意",
  "xymy_shiyi_info": "出牌阶段开始时，你摸一张牌。",
  "xymy_qingsi": "青丝",
  "xymy_qingsi_info": "弃牌阶段开始时，你获得1点护甲。",
  "xymy_gengyun": "耕耘",
  "xymy_gengyun_info": "结束阶段，你可令一名已受伤的角色回复1点体力。",
  "xymy_fengnian": "丰年",
  "xymy_fengnian_info": "每回合限一次，有角色回复体力后，你摸一张牌。",
  "xymy_tiebi": "铁壁",
  "xymy_tiebi_info": "锁定技，回合开始时若你的护甲不足2，你获得1点护甲。",
  "xymy_ronglu": "熔炉",
  "xymy_ronglu_info": "当你受到其他角色造成的伤害后，你可令其弃置一张牌。",
  "xymy_danqing": "丹青",
  "xymy_danqing_info": "出牌阶段限一次，你摸三张牌，然后弃置两张手牌。",
  "xymy_huajing": "画境",
  "xymy_huajing_info": "每回合限一次，当你一次弃置至少两张牌后，你摸一张牌。",
  "xymy_yanhuo": "烟火",
  "xymy_yanhuo_info": "每回合限一次，你造成火焰伤害时，此伤害+1。",
  "xymy_chuyi": "厨艺",
  "xymy_chuyi_info": "出牌阶段限一次，你可令一名角色摸一张牌。",
  "xymy_qiju": "棋局",
  "xymy_qiju_info": "准备阶段，你观看牌堆顶三张牌并摸一张牌。",
  "xymy_luozi": "落子",
  "xymy_luozi_info": "其他角色回合结束时，若你的手牌数小于3，你摸一张牌。",
  "xymy_g01": "再探泰拉",
  "xymy_g012": "再探泰拉",
  "xymy_g02": "梦想协奏",
  "xymy_g022": "梦想协奏",
  "xymy_g03": "初行塔卫",
  "xymy_g032": "初行塔卫",
  "xymy_g04": "世界计划",
  "xymy_g042": "世界计划",
  "xymy_g05": "冠位指定",
  "xymy_g052": "冠位指定",
  "xymy_g06": "星际开拓",
  "xymy_g062": "星际开拓",
  "xymy_g07": "空匣之庭",
  "xymy_g072": "空匣之庭",
  "xymy_g08": "东方轶闻",
  "xymy_g082": "东方轶闻",
  "xymy_g09": "暗影诗篇",
  "xymy_g092": "暗影诗篇",
  "xymy_g10": "异邦旅人",
  "xymy_g102": "异邦旅人",
  "xymy_g11": "罪孽异响",
  "xymy_g112": "罪孽异响",
  "xymy_g12": "光启新篇",
  "xymy_g122": "光启新篇",
  "xymy_g13": "少女前线",
  "xymy_g132": "少女前线",
  "xymy_g14": "莉可莉丝",
  "xymy_g142": "莉可莉丝",
  "xymy_g15": "溯回暴雨",
  "xymy_g152": "溯回暴雨",
  "xymy_g16": "宙埃之世",
  "xymy_g162": "宙埃之世",
  "xymy_g17": "决斗之仪",
  "xymy_g172": "决斗之仪",
  "xymy_g18": "赤眼骇歌",
  "xymy_g182": "赤眼骇歌",
  "xymy_g19": "罪恶救赎",
  "xymy_g192": "罪恶救赎",
  "xymy_g20": "反叛无休",
  "xymy_g202": "反叛无休",
  "xymy_g21": "旧日审判",
  "xymy_g212": "旧日审判",
  "xymy_g22": "宗教救赎",
  "xymy_g222": "宗教救赎",
  "xymy_g23": "雷索纳斯",
  "xymy_g232": "雷索纳斯",
  "xymy_g24": "以下犯上",
  "xymy_g242": "以下犯上",
  "xymy_g25": "失语之声",
  "xymy_g252": "失语之声",
  "xymy_g26": "魔族精兵",
  "xymy_g262": "魔族精兵",
  "xymy_g27": "虚拟现实",
  "xymy_g272": "虚拟现实",
  "xymy_g28": "地狱契约",
  "xymy_g282": "地狱契约"
};


const XYMY_GROUPS = [
  {
    "id": "xymy_g01",
    "name": "再探泰拉",
    "color": "#2563eb"
  },
  {
    "id": "xymy_g02",
    "name": "梦想协奏",
    "color": "#7c3aed"
  },
  {
    "id": "xymy_g03",
    "name": "初行塔卫",
    "color": "#059669"
  },
  {
    "id": "xymy_g04",
    "name": "世界计划",
    "color": "#db2777"
  },
  {
    "id": "xymy_g05",
    "name": "冠位指定",
    "color": "#d97706"
  },
  {
    "id": "xymy_g06",
    "name": "星际开拓",
    "color": "#0284c7"
  },
  {
    "id": "xymy_g07",
    "name": "空匣之庭",
    "color": "#4f46e5"
  },
  {
    "id": "xymy_g08",
    "name": "东方轶闻",
    "color": "#dc2626"
  },
  {
    "id": "xymy_g09",
    "name": "暗影诗篇",
    "color": "#0d9488"
  },
  {
    "id": "xymy_g10",
    "name": "异邦旅人",
    "color": "#9333ea"
  },
  {
    "id": "xymy_g11",
    "name": "罪孽异响",
    "color": "#b91c1c"
  },
  {
    "id": "xymy_g12",
    "name": "光启新篇",
    "color": "#0891b2"
  },
  {
    "id": "xymy_g13",
    "name": "少女前线",
    "color": "#475569"
  },
  {
    "id": "xymy_g14",
    "name": "莉可莉丝",
    "color": "#e11d48"
  },
  {
    "id": "xymy_g15",
    "name": "溯回暴雨",
    "color": "#6d28d9"
  },
  {
    "id": "xymy_g16",
    "name": "宙埃之世",
    "color": "#1d4ed8"
  },
  {
    "id": "xymy_g17",
    "name": "决斗之仪",
    "color": "#c2410c"
  },
  {
    "id": "xymy_g18",
    "name": "赤眼骇歌",
    "color": "#991b1b"
  },
  {
    "id": "xymy_g19",
    "name": "罪恶救赎",
    "color": "#a21caf"
  },
  {
    "id": "xymy_g20",
    "name": "反叛无休",
    "color": "#4338ca"
  },
  {
    "id": "xymy_g21",
    "name": "旧日审判",
    "color": "#64748b"
  },
  {
    "id": "xymy_g22",
    "name": "宗教救赎",
    "color": "#b45309"
  },
  {
    "id": "xymy_g23",
    "name": "雷索纳斯",
    "color": "#0f766e"
  },
  {
    "id": "xymy_g24",
    "name": "以下犯上",
    "color": "#374151"
  },
  {
    "id": "xymy_g25",
    "name": "失语之声",
    "color": "#6b21a8"
  },
  {
    "id": "xymy_g26",
    "name": "魔族精兵",
    "color": "#be123c"
  },
  {
    "id": "xymy_g27",
    "name": "虚拟现实",
    "color": "#ec4899"
  },
  {
    "id": "xymy_g28",
    "name": "地狱契约",
    "color": "#1e293b"
  }
];
if (typeof lib !== "undefined") {
  lib.group = ["xymy_g01","xymy_g02","xymy_g03","xymy_g04","xymy_g05","xymy_g06","xymy_g07","xymy_g08","xymy_g09","xymy_g10","xymy_g11","xymy_g12","xymy_g13","xymy_g14","xymy_g15","xymy_g16","xymy_g17","xymy_g18","xymy_g19","xymy_g20","xymy_g21","xymy_g22","xymy_g23","xymy_g24","xymy_g25","xymy_g26","xymy_g27","xymy_g28"];
  lib.selectGroup = [];
  lib.groupnature = {};
  for (const g of XYMY_GROUPS) {
    lib.groupnature[g.id] = g.id;
    lib.translate[g.id] = g.name;
    lib.translate[g.id + "2"] = g.name;
  }
  lib.xymyGroupColors = {"xymy_g01":"#2563eb","xymy_g02":"#7c3aed","xymy_g03":"#059669","xymy_g04":"#db2777","xymy_g05":"#d97706","xymy_g06":"#0284c7","xymy_g07":"#4f46e5","xymy_g08":"#dc2626","xymy_g09":"#0d9488","xymy_g10":"#9333ea","xymy_g11":"#b91c1c","xymy_g12":"#0891b2","xymy_g13":"#475569","xymy_g14":"#e11d48","xymy_g15":"#6d28d9","xymy_g16":"#1d4ed8","xymy_g17":"#c2410c","xymy_g18":"#991b1b","xymy_g19":"#a21caf","xymy_g20":"#4338ca","xymy_g21":"#64748b","xymy_g22":"#b45309","xymy_g23":"#0f766e","xymy_g24":"#374151","xymy_g25":"#6b21a8","xymy_g26":"#be123c","xymy_g27":"#ec4899","xymy_g28":"#1e293b"};
}

  game.import("character", function () {
  return {
    name: "xymy",
    connect: true,
    character: characters,
    characterSort: {
      xymy: characterSort,
    },
    skill: Object.assign({}, skills, terraHymnSkills, terraWinterCovenantJungleSkills, terraNovaSkills, terraKjeragSkills, terraWarPrtsLoneSkills, terraAbyssSiracusaCrossoverSkills, terraIberiaSamiHigashiSkills, terraYanSkills, terraVictoriaLeithanienSkills),
    translate: Object.assign({}, translates, terraHymnTranslate, terraWinterCovenantJungleTranslate, terraNovaTranslate, terraKjeragTranslate, terraWarPrtsLoneTranslate, terraAbyssSiracusaCrossoverTranslate, terraIberiaSamiHigashiTranslate, terraYanTranslate, terraVictoriaLeithanienTranslate),
  };
});

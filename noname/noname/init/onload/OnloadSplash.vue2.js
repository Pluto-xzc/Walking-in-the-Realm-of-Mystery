import { defineComponent, ref, onMounted, openBlock, createElementBlock, Fragment, renderList, unref, createElementVNode, toDisplayString } from "vue";
import "../../../noname.js";
import { delay } from "../../util/index.js";
import { lib } from "../../library/index.js";
import { get } from "../../get/index.js";

const MODE_META = {
  identity: { title: "身份模式", tag: "经典对抗", desc: "主公、忠臣、反贼、内奸智斗交锋", accent: "#0071e3" },
  versus: { title: "对决 2v2", tag: "双人协作", desc: "两两结盟协同作战，先击破敌阵取胜", accent: "#059669" },
  doudizhu: { title: "斗地主", tag: "1v2 强攻", desc: "地主单挑双农民，快节奏高爆发对局", accent: "#d97706" },
  connect: { title: "联机大厅", tag: "多人联机", desc: "连接本地开服地址与好友实时对战", accent: "#7c3aed" },
};

const _hoisted_1 = ["link", "index", "style"];
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "OnloadSplash",
  props: {
    handle: { type: Function },
    click: { type: Function }
  },
  setup(__props) {
    const props = __props;
    const nodeList = ref([]);
    let clicked = false;
    onMounted(() => {
      nodeList.value.forEach(async (node) => {
        const mode = node.getAttribute("link");
        const index = parseInt(node.getAttribute("index") || "0");
        node.listen(() => {
          if (!clicked) {
            clicked = true;
            props.click(mode, node);
          }
        });
        if (!lib.config.touchscreen) {
          node.addEventListener("pointerdown", (e) => node.setPointerCapture(e.pointerId));
          node.addEventListener("mousedown", () => node.classList.add("glow"));
          node.addEventListener("mouseup", () => node.classList.remove("glow"));
          node.addEventListener("mouseleave", () => node.classList.remove("glow"));
        }
        await delay(index * 70);
        node.show();
      });
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock(Fragment, null, [
        createElementVNode("div", { class: "xymy-splash-header" }, [
          createElementVNode("div", { class: "xymy-splash-brand" }, "行于迷域"),
          createElementVNode("div", { class: "xymy-splash-sub" }, "选择游戏模式开始对局"),
        ]),
        createElementVNode("a", { class: "xymy-splash-back", href: "../" }, "← 返回图鉴"),
        createElementVNode("div", { class: "xymy-splash-grid" }, [
          (openBlock(true), createElementBlock(Fragment, null, renderList(unref(lib).config.all.mode, (mode, index) => {
            const meta = MODE_META[mode] || { title: unref(get).translation(mode), tag: "游戏模式", desc: "点击进入对局", accent: "#0071e3" };
            return openBlock(), createElementBlock("div", {
              class: "xymy-splash-card hidden",
              key: mode,
              link: mode,
              index,
              style: `--card-accent: ${meta.accent}`,
              ref_for: true,
              ref_key: "nodeList",
              ref: nodeList
            }, [
              createElementVNode("span", { class: "xymy-splash-tag" }, toDisplayString(meta.tag), 1),
              createElementVNode("div", { class: "splashtext xymy-splash-title" }, toDisplayString(meta.title), 1),
              createElementVNode("div", { class: "xymy-splash-desc" }, toDisplayString(meta.desc), 1),
            ], 8, _hoisted_1);
          }), 128))
        ]),
        createElementVNode("div", { class: "xymy-splash-license" }, "内核基于开源项目 libnoname/noname（GPL-3.0 协议）移植 · 武将与牌堆为「行于迷域」同人扩展")
      ], 64);
    };
  }
});
export {
  _sfc_main as default
};

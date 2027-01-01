import "./sandbox.js";
import { ErrorManager } from "./sandbox/error.js";

function parseNativeStack(error) {
  const stack = (error && typeof error.stack === "string") ? error.stack : "";
  const lines = stack.split("\n").slice(1);
  const frames = [];
  for (const raw of lines) {
    const line = raw.trim();
    const m = /^at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?$/.exec(line);
    if (m) {
      frames.push({
        origin: {
          functionName: m[1] || "(anonymous)",
          fileName: m[2] || "",
          lineNumber: parseInt(m[3], 10) || 0,
          columnNumber: parseInt(m[4], 10) || 0,
        },
      });
    }
  }
  return frames.length ? frames : [{ origin: { functionName: "(anonymous)", fileName: "", lineNumber: 0, columnNumber: 0 } }];
}

function getStatusInfo({ lib, get, _status }) {
  if (!_status?.event) return "";
  let str = "";
  const evt = _status.event;
  str += `\nevent.name: ${evt.name}\nevent.step: ${evt.step}`;
  if (evt.parent) {
    str += `\nevent.parent.name: ${evt.parent.name}\nevent.parent.step: ${evt.parent.step}`;
  }
  if (evt.parent && evt.parent.parent) {
    str += `\nevent.parent.parent.name: ${evt.parent.parent.name}\nevent.parent.parent.step: ${evt.parent.parent.step}`;
  }
  if (evt.player || evt.target || evt.source || evt.skill || evt.card) {
    str += "\n-------------";
  }
  if (evt.player) {
    str += lib.translate[evt.player.name]
      ? `\nplayer: ${lib.translate[evt.player.name]}[${evt.player.name}]`
      : "\nplayer: " + evt.player.name;
    let distance = get.distance(_status.roundStart, evt.player, "absolute");
    if (distance != Infinity) str += `\n座位号: ${distance + 1}`;
  }
  if (evt.target) {
    str += lib.translate[evt.target.name]
      ? `\ntarget: ${lib.translate[evt.target.name]}[${evt.target.name}]`
      : "\ntarget: " + evt.target.name;
  }
  if (evt.source) {
    str += lib.translate[evt.source.name]
      ? `\nsource: ${lib.translate[evt.source.name]}[${evt.source.name}]`
      : "\nsource: " + evt.source.name;
  }
  if (evt.skill) {
    str += lib.translate[evt.skill]
      ? `\nskill: ${lib.translate[evt.skill]}[${evt.skill}]`
      : "\nskill: " + evt.skill;
  }
  if (evt.card) {
    str += lib.translate[evt.card.name]
      ? `\ncard: ${lib.translate[evt.card.name]}[${evt.card.name}]`
      : "\ncard: " + evt.card.name;
  }
  return str;
}

function normalizeError(reason) {
  if (reason instanceof Error) return reason;
  if (typeof reason === "string") return new Error(reason);
  try { return new Error(JSON.stringify(reason)); } catch { return new Error(String(reason)); }
}

async function fromError(error) {
  return parseNativeStack(error);
}

function setOnError({ lib, game, get, _status }) {
  window.onunhandledrejection = async (event) => {
    const error = normalizeError(event.reason);
    window.onerror?.(error.message, void 0, void 0, void 0, error);
  };
  window.onerror = async (_msg, _src, _line, _column, err) => {
    if (!err) return;
    const stackframes = await fromError(err);
    const frame = stackframes[0].source || stackframes[0].origin;
    const msg = err.message;
    const src = frame.fileName;
    const log = [];
    log.push(`错误文件: ${typeof src == "string" && src ? decodeURI(src).replace(lib.assetURL, "") : "未知文件"}`);
    log.push(`错误信息: ${msg}`);
    const tip = lib.getErrorTip ? lib.getErrorTip(msg) : "";
    if (tip) log.push(`错误提示: ${tip}`);
    log.push(`行号: ${frame.lineNumber}`);
    log.push(`列号: ${frame.columnNumber}`);
    const version = typeof lib.version != "undefined" ? lib.version : "";
    log.push(`无名杀版本: ${version || "1.11.7"}`);
    log.push(getStatusInfo({ lib, get, _status }));
    log.push("-------------");
    const errorReporter = ErrorManager.getErrorReporter(err);
    if (errorReporter) {
      game.print(errorReporter.report(log.join("\n") + "\n代码出现错误"));
    } else {
      if (err && err.stack) {
        log.push(`${err.name}: ${err.message}`);
        log.push(
          ...stackframes.map((frame2) => {
            const f = frame2.source || frame2.origin;
            return `    at ${f.functionName || "(anonymous)"} (${decodeURI(f.fileName || "").replace(new RegExp(lib.assetURL || "^$", "g"), "")}:${f.lineNumber}:${f.columnNumber})`;
          })
        );
      }
      if (!window.__XYMY_BOOT_OK__ && typeof window.__XYMY_BOOT_FAIL__ === "function") {
        window.__XYMY_BOOT_FAIL__(msg);
      } else {
        alert(log.join("\n"));
      }
      if (game && typeof game.print === "function") game.print(log.join("\n"));
    }
  };
}
export {
  setOnError
};

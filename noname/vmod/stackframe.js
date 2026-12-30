import { getDefaultExportFromCjs } from "./commonjsHelpers.js";
import { __require as requireStackframe } from "../mods/pnpm/stackframe@1.3.4/mods/stackframe/stackframe.js";
var stackframeExports = requireStackframe();
const StackFrame = /* @__PURE__ */ getDefaultExportFromCjs(stackframeExports);
export {
  StackFrame as default
};

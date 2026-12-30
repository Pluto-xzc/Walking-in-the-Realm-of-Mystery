import { getDefaultExportFromCjs } from "./commonjsHelpers.js";
import { __require as requireCoreJsBundle } from "../mods/pnpm/core-js-bundle@3.48.0/mods/core-js-bundle/index.js";
var coreJsBundleExports = requireCoreJsBundle();
const index = /* @__PURE__ */ getDefaultExportFromCjs(coreJsBundleExports);
export {
  index as default
};

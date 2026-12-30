import { getDefaultExportFromCjs } from "./commonjsHelpers.js";
import { __require as requireLib } from "../mods/pnpm/jszip@2.7.0/mods/jszip/lib/index.js";
var libExports = requireLib();
const JSZip = /* @__PURE__ */ getDefaultExportFromCjs(libExports);
export {
  JSZip as default
};

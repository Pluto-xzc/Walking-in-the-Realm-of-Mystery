import { getDefaultExportFromCjs } from "./commonjsHelpers.js";
import { __require as requireErrorStackParser } from "../mods/pnpm/error-stack-parser@2.1.4/mods/error-stack-parser/error-stack-parser.js";
var errorStackParserExports = requireErrorStackParser();
const ErrorStackParser = /* @__PURE__ */ getDefaultExportFromCjs(errorStackParserExports);
export {
  ErrorStackParser as default
};

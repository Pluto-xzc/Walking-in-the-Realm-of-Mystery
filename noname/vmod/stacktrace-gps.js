import { getDefaultExportFromCjs } from "./commonjsHelpers.js";
import { __require as requireStacktraceGps } from "../mods/pnpm/stacktrace-gps@3.1.2/mods/stacktrace-gps/stacktrace-gps.js";
var stacktraceGpsExports = requireStacktraceGps();
const StackTraceGPS = /* @__PURE__ */ getDefaultExportFromCjs(stacktraceGpsExports);
export {
  StackTraceGPS as default
};

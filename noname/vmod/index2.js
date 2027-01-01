// 行于迷域轻量 JSZip 占位（跳过冷启动 80 个 jszip/pako 模块请求；静态网页版无需离线 zip 导入）
class JSZipStub {
  constructor() {
    this.files = {};
  }
  file() { return this; }
  folder() { return this; }
  load() { return this; }
  generate() { return ""; }
}
export {
  JSZipStub as default
};

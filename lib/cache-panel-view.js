const etch = require("@lumine-code/etch");
const { dom } = etch;

const counters = [
  ["babelCompileCount", "JavaScript files compiled"],
  ["javascriptHits", "JavaScript cache hits"],
  ["typescriptCompileCount", "TypeScript files compiled"],
  ["typescriptHits", "TypeScript cache hits"],
  ["analysisHits", "Module analysis cache hits"],
  ["analysisMisses", "Module analysis cache misses"],
  ["v8Enabled", "V8 bytecode cache"],
];

module.exports = class CachePanelView {
  constructor() {
    etch.initialize(this);
  }

  update() {}

  destroy() {
    return etch.destroy(this);
  }

  render() {
    return dom(
      "div",
      { className: "tool-panel padded package-panel" },
      dom(
        "div",
        { className: "inset-panel" },
        dom("div", { className: "panel-heading" }, "Compile Cache"),
        dom(
          "div",
          { className: "panel-body padded timing-list" },
          counters.map(([key, label]) =>
            dom(
              "div",
              { className: "timing" },
              dom("span", { className: "inline-block" }, label),
              dom("span", { className: "inline-block highlight-info", ref: key }),
            ),
          ),
          dom(
            "div",
            { className: "timing-note" },
            "File counts include JSX and TSX. Module analysis checks the syntax of a file before loading it.",
          ),
        ),
      ),
    );
  }

  populate(modules = lumine.runtime.getModuleCacheStats?.()) {
    const stats = lumine.runtime.getCompileCacheStats();
    const values = {
      babelCompileCount: (stats[".js"]?.misses ?? 0) + (stats[".jsx"]?.misses ?? 0),
      javascriptHits: (stats[".js"]?.hits ?? 0) + (stats[".jsx"]?.hits ?? 0),
      typescriptCompileCount: (stats[".ts"]?.misses ?? 0) + (stats[".tsx"]?.misses ?? 0),
      typescriptHits: (stats[".ts"]?.hits ?? 0) + (stats[".tsx"]?.hits ?? 0),
      analysisHits: modules?.analysisHits,
      analysisMisses: modules?.analysisMisses,
      v8Enabled: modules?.v8Enabled == null ? null : modules.v8Enabled ? "Enabled" : "Disabled",
    };
    for (const [key, value] of Object.entries(values)) {
      this.refs[key].parentElement.hidden = value == null;
      this.refs[key].textContent = value ?? "";
    }
  }
};

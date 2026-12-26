/** @jsx etch.dom */
const etch = require("@lumine-code/etch");

module.exports = class CachePanelView {
  constructor() {
    etch.initialize(this);
  }

  update() {}

  destroy() {
    return etch.destroy(this);
  }

  render() {
    return (
      <div className="tool-panel padded package-panel">
        <div className="inset-panel">
          <div className="panel-heading">Compile Cache</div>
          <div className="panel-body padded">
            <div className="timing">
              <span className="inline-block">JavaScript files compiled</span>
              <span className="inline-block" ref="babelCompileCount">
                Loading…
              </span>
            </div>

            <div className="timing">
              <span className="inline-block">Typescript files compiled</span>
              <span className="inline-block" ref="typescriptCompileCount">
                Loading…
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  populate() {
    const stats = lumine.runtime.getCompileCacheStats();
    this.refs.babelCompileCount.classList.add("highlight-info");
    this.refs.babelCompileCount.textContent =
      (stats[".js"]?.misses ?? 0) + (stats[".jsx"]?.misses ?? 0);
    this.refs.typescriptCompileCount.classList.add("highlight-info");
    this.refs.typescriptCompileCount.textContent =
      (stats[".ts"]?.misses ?? 0) + (stats[".tsx"]?.misses ?? 0);
  }
};

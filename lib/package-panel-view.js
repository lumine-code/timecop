const { Disposable } = require("lumine");
const etch = require("@lumine-code/etch");
const { dom } = etch;
const normalizeDuration = require("./timing");

module.exports = class PackagePanelView {
  constructor({ title }) {
    this.title = title;
    etch.initialize(this);

    const clickHandler = (event) => {
      const target = event.target.closest("a.package");
      if (target) {
        lumine.workspace.open(`lumine://config/packages/${target.dataset.package}`);
      }
    };
    this.element.addEventListener("click", clickHandler);
    this.disposable = new Disposable(() => {
      this.element.removeEventListener("click", clickHandler);
    });
  }

  update() {}

  destroy() {
    this.disposable.dispose();
    return etch.destroy(this);
  }

  render() {
    return dom(
      "div",
      { className: "tool-panel padded package-panel" },
      dom(
        "div",
        { className: "inset-panel" },
        dom("div", { className: "panel-heading" }, this.title),
        dom(
          "div",
          { className: "panel-body padded" },
          dom("div", { className: "package-summary", ref: "summary" }, "Loading…"),
          dom("ul", { className: "list-group", ref: "list" }),
        ),
      ),
    );
  }

  addPackages(packages, timeKey) {
    for (const pack of packages) {
      this.addPackage(pack, timeKey);
    }
  }

  addPackage(pack, timeKey) {
    const duration = normalizeDuration(pack[timeKey]);
    const li = document.createElement("div");
    li.classList.add("list-item");

    const a = document.createElement("a");
    a.classList.add("inline-block", "package");
    a.dataset.package = pack.name;
    a.textContent = pack.name;
    li.appendChild(a);

    const line = document.createElement("span");
    line.classList.add("timecop-line");
    li.appendChild(line);

    const timeSpan = document.createElement("span");
    timeSpan.classList.add("inline-block", duration > 25 ? "highlight-error" : "highlight-warning");
    timeSpan.textContent = `${duration}ms`;
    li.appendChild(timeSpan);

    this.refs.list.appendChild(li);
  }
};

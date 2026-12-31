const { CompositeDisposable } = require("lumine");
const etch = require("@lumine-code/etch");
const { dom } = etch;
const normalizeDuration = require("./timing");

const phases = [
  { key: "coreLoad", label: "Renderer core" },
  { key: "packageLoad", label: "Package loading" },
  { key: "packageDiscovery", label: "Including discovery", parent: "packageLoad" },
  { key: "packageActivation", label: "Package activation" },
  {
    key: "packageActivationSync",
    label: "Including synchronous work",
    parent: "packageActivation",
  },
  { key: "restore", label: "Restore" },
];

module.exports = class WindowPanelView {
  constructor() {
    this.destroyed = false;
    etch.initialize(this);

    this.disposables = new CompositeDisposable();
    this.disposables.add(
      lumine.tooltips.add(this.refs.shellTiming, { title: "The time taken to launch the app" }),
    );
    this.disposables.add(
      lumine.tooltips.add(this.refs.windowTiming, { title: "The time taken to load this window" }),
    );
    this.disposables.add(
      lumine.tooltips.add(this.refs.projectTiming, {
        title: "The time taken to rebuild the previously opened buffers",
      }),
    );
    this.disposables.add(
      lumine.tooltips.add(this.refs.workspaceTiming, {
        title: "The time taken to rebuild the previously opened editors",
      }),
    );

    // A restored view can precede both window readiness and package readiness.
    lumine.window.whenLoaded().then(() => {
      if (!this.destroyed) this.populate();
    });
  }

  update() {}

  destroy() {
    this.destroyed = true;
    this.disposables.dispose();
    return etch.destroy(this);
  }

  render() {
    return dom(
      "div",
      { className: "tool-panel padded package-panel" },
      dom(
        "div",
        { className: "inset-panel" },
        dom("div", { className: "panel-heading" }, "Startup Time"),
        dom(
          "div",
          { className: "panel-body padded timing-list" },
          dom(
            "div",
            { className: "timing", ref: "shellTiming" },
            dom("span", { className: "inline-block" }, "Shell load time"),
            dom("span", { className: "inline-block", ref: "shellLoadTime" }, "Loading…"),
          ),
          dom(
            "div",
            { className: "timing", ref: "windowTiming" },
            dom("span", { className: "inline-block" }, "Window load time"),
            dom("span", { className: "inline-block", ref: "windowLoadTime" }, "Loading…"),
          ),
          dom(
            "div",
            { className: "timing-list", ref: "phases", hidden: true },
            phases.map(({ key, label, parent }) =>
              dom(
                "div",
                { className: parent ? "timing subphase" : "timing" },
                dom("span", { className: "inline-block" }, label),
                dom("span", { className: "inline-block", ref: key }),
              ),
            ),
          ),
          dom(
            "div",
            { className: "timing-list", ref: "deserializeTimings" },
            dom(
              "div",
              { className: "timing", ref: "projectTiming" },
              dom("span", { className: "inline-block" }, "Project load time"),
              dom("span", { className: "inline-block", ref: "projectLoadTime" }, "Loading…"),
            ),
            dom(
              "div",
              { className: "timing", ref: "workspaceTiming" },
              dom("span", { className: "inline-block" }, "Workspace load time"),
              dom("span", { className: "inline-block", ref: "workspaceLoadTime" }, "Loading…"),
            ),
          ),
          dom(
            "div",
            { className: "timing-note", ref: "overlap", hidden: true },
            "Package activation and restore can overlap.",
          ),
        ),
      ),
    );
  }

  populate(timings = lumine.window.getStartupTimings?.()) {
    this.populatePhases(timings);
    const time = normalizeDuration(timings?.windowLoadTime ?? lumine.window.getLoadTime());
    this.refs.windowLoadTime.classList.add(this.getHighlightClass(time));
    this.refs.windowLoadTime.textContent = `${time}ms`;

    const shellLoadTime = timings?.shellLoadTime ?? lumine.runtime.getShellLoadTime();
    if (shellLoadTime != null) {
      const duration = normalizeDuration(shellLoadTime);
      this.refs.shellLoadTime.classList.add(this.getHighlightClass(duration));
      this.refs.shellLoadTime.textContent = `${duration}ms`;
    } else {
      this.refs.shellTiming.style.display = "none";
    }

    if (lumine.deserializeTimings.project != null) {
      // Project and workspace timings only exist if the current project was previously opened
      const projectTime = normalizeDuration(lumine.deserializeTimings.project);
      const workspaceTime = normalizeDuration(lumine.deserializeTimings.workspace);
      this.refs.projectLoadTime.classList.add(this.getHighlightClass(projectTime));
      this.refs.projectLoadTime.textContent = `${projectTime}ms`;
      this.refs.workspaceLoadTime.classList.add(this.getHighlightClass(workspaceTime));
      this.refs.workspaceLoadTime.textContent = `${workspaceTime}ms`;
    } else {
      this.refs.deserializeTimings.style.display = "none";
    }
  }

  populatePhases(timings) {
    let visible = false;
    for (const { key, parent } of phases) {
      const value = timings?.[key];
      const show = Number.isFinite(value) && (!parent || Number.isFinite(timings[parent]));
      const span = this.refs[key];
      span.parentElement.hidden = !show;
      if (show) {
        visible = true;
        span.className = `inline-block ${this.getHighlightClass(value)}`;
        span.textContent = `${value}ms`;
      }
    }
    this.refs.phases.hidden = !visible;
    this.refs.overlap.hidden =
      !Number.isFinite(timings?.packageActivation) || !Number.isFinite(timings?.restore);
  }

  getHighlightClass(time) {
    if (time > 1000) {
      return "highlight-error";
    } else if (time > 800) {
      return "highlight-warning";
    } else {
      return "highlight-info";
    }
  }
};

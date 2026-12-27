/** @jsx etch.dom */
const { CompositeDisposable } = require("lumine");
const etch = require("@lumine-code/etch");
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
    return (
      <div className="tool-panel padded package-panel">
        <div className="inset-panel">
          <div className="panel-heading">Startup Time</div>
          <div className="panel-body padded timing-list">
            <div className="timing" ref="shellTiming">
              <span className="inline-block">Shell load time</span>
              <span className="inline-block" ref="shellLoadTime">
                Loading…
              </span>
            </div>

            <div className="timing" ref="windowTiming">
              <span className="inline-block">Window load time</span>
              <span className="inline-block" ref="windowLoadTime">
                Loading…
              </span>
            </div>

            <div className="timing-list" ref="phases" hidden>
              {phases.map(({ key, label, parent }) => (
                <div className={parent ? "timing subphase" : "timing"}>
                  <span className="inline-block">{label}</span>
                  <span className="inline-block" ref={key} />
                </div>
              ))}
            </div>

            <div className="timing-list" ref="deserializeTimings">
              <div className="timing" ref="projectTiming">
                <span className="inline-block">Project load time</span>
                <span className="inline-block" ref="projectLoadTime">
                  Loading…
                </span>
              </div>

              <div className="timing" ref="workspaceTiming">
                <span className="inline-block">Workspace load time</span>
                <span className="inline-block" ref="workspaceLoadTime">
                  Loading…
                </span>
              </div>
            </div>
            <div className="timing-note" ref="overlap" hidden>
              Package activation and restore can overlap.
            </div>
          </div>
        </div>
      </div>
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

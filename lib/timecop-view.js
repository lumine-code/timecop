const etch = require("@lumine-code/etch");
const { dom } = etch;
const { CompositeDisposable } = require("lumine");
const CachePanelView = require("./cache-panel-view");
const PackagePanelView = require("./package-panel-view");
const normalizeDuration = require("./timing");
const WindowPanelView = require("./window-panel-view");

function pluralize(count, noun) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

module.exports = class TimecopView {
  static singletonKey = "timecop:main";

  canCopy() {
    return false;
  }

  getSingletonKey() {
    return TimecopView.singletonKey;
  }

  constructor({ uri }) {
    this.uri = uri;
    this.disposables = new CompositeDisposable();
    etch.initialize(this);
    this.disposables.add(lumine.scrollbars.bindNavigation(this.element, { wheel: true }));
    if (lumine.packages.hasLoadedInitialPackages()) {
      this.populateLoadingViews();
    } else {
      this.disposables.add(
        lumine.packages.onDidLoadInitialPackages(() => this.populateLoadingViews()),
      );
    }

    if (lumine.packages.hasActivatedInitialPackages()) {
      this.populateActivationViews();
    } else {
      this.refs.cacheLoadingPanel.populate();
      this.disposables.add(
        lumine.packages.onDidActivateInitialPackages(() => {
          this.populateActivationViews();
          // A window can finish loading before the last package resource is ready.
          if (lumine.window.getLoadTime() != null) {
            this.refs.windowLoadingPanel.populatePhases(lumine.window.getStartupTimings?.());
          }
        }),
      );
    }
  }

  update() {}

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.disposables.dispose();
    // Pane teardown does not await Etch's scheduled destruction. Retire the
    // children now so a pending window-loaded callback cannot reach them.
    etch.destroySync(this);
  }

  render() {
    return dom(
      "div",
      {
        className: "timecop pane-item native-key-bindings",
        tabIndex: "-1",
        attributes: { "data-scrollbar-kind": "panel" },
      },
      dom(
        "div",
        { className: "timecop-panel" },
        dom(
          "div",
          { className: "panels" },
          dom(WindowPanelView, { ref: "windowLoadingPanel" }),
          dom(CachePanelView, { ref: "cacheLoadingPanel" }),
        ),
        dom(
          "div",
          { className: "panels" },
          dom(PackagePanelView, { ref: "packageLoadingPanel", title: "Package Loading" }),
          dom(PackagePanelView, { ref: "packageActivationPanel", title: "Package Activation" }),
          dom(PackagePanelView, { ref: "themeLoadingPanel", title: "Theme Loading" }),
          dom(PackagePanelView, { ref: "themeActivationPanel", title: "Theme Activation" }),
        ),
      ),
    );
  }

  populateLoadingViews() {
    this.showLoadedPackages();
    this.showLoadedThemes();
  }

  populateActivationViews() {
    this.refs.cacheLoadingPanel.populate();
    this.showActivePackages();
    this.showActiveThemes();
  }

  showLoadedPackages() {
    // Metadata, main-module loading and initialization are separate bootstrap
    // measurements. Include all three in a display snapshot without replacing
    // the Package's individual measurements.
    const loaded = lumine.packages
      .getLoadedPackages()
      .filter((pack) => pack.getType() !== "theme")
      .map((pack) => ({
        name: pack.name,
        loadTime:
          normalizeDuration(pack.loadTime) +
          normalizeDuration(pack.mainModuleLoadTime) +
          normalizeDuration(pack.initializeTime),
      }));
    const { time, count, packages } = this.getSlowPackages(loaded, "loadTime");
    this.refs.packageLoadingPanel.addPackages(packages, "loadTime");
    this.refs.packageLoadingPanel.refs.summary.textContent =
      `Load times total ${time}ms across ${pluralize(count, "package")}.\n` +
      `${pluralize(packages.length, "package")} took longer than 5ms to load.`;
  }

  showActivePackages() {
    const { time, count, packages } = this.getSlowPackages(
      lumine.packages.getActivePackages().filter((pack) => pack.getType() !== "theme"),
      "activateTime",
    );
    const batchTime =
      lumine.window.getStartupTimings?.()?.packageActivation ??
      lumine.packages.initialPackagesActivationTime;
    const summary =
      batchTime == null
        ? `Activation times total ${time}ms across ${pluralize(count, "package")}.`
        : `Activated ${pluralize(count, "package")} in ${normalizeDuration(batchTime)}ms.`;
    this.refs.packageActivationPanel.addPackages(packages, "activateTime");
    this.refs.packageActivationPanel.refs.summary.textContent =
      `${summary}\n` + `${pluralize(packages.length, "package")} took longer than 5ms to activate.`;
  }

  showLoadedThemes() {
    const { time, count, packages } = this.getSlowPackages(
      lumine.themes.getLoadedThemes(),
      "loadTime",
    );
    this.refs.themeLoadingPanel.addPackages(packages, "loadTime");
    this.refs.themeLoadingPanel.refs.summary.textContent =
      `Loaded ${count} themes in ${time}ms.\n` +
      `${pluralize(packages.length, "theme")} took longer than 5ms to load.`;
  }

  showActiveThemes() {
    const { time, count, packages } = this.getSlowPackages(
      lumine.themes.getActiveThemes(),
      "activateTime",
    );
    this.refs.themeActivationPanel.addPackages(packages, "activateTime");
    this.refs.themeActivationPanel.refs.summary.textContent =
      `Activated ${count} themes in ${time}ms.\n` +
      `${pluralize(packages.length, "theme")} took longer than 5ms to activate.`;
  }

  getSlowPackages(packages, timeKey) {
    let time = 0;
    let count = 0;
    const measuredPackages = packages.map((pack) => ({
      pack,
      duration: normalizeDuration(pack[timeKey]),
    }));
    const slowPackages = measuredPackages.filter(function ({ duration }) {
      time += duration;
      count++;
      return duration > 5;
    });
    slowPackages.sort((entry1, entry2) => entry2.duration - entry1.duration);
    return { time, count, packages: slowPackages.map(({ pack }) => pack) };
  }

  serialize() {
    return {
      deserializer: this.constructor.name,
      uri: this.getURI(),
    };
  }

  getURI() {
    return this.uri;
  }

  getTitle() {
    return "Timecop";
  }

  getIconName() {
    return "dashboard";
  }
};

const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");

describe("Timecop", () => {
  beforeEach(async (t) => {
    t.mock.method(
      lumine.runtime,
      "getCompileCacheStats",
      globalThis.mockResult.value({
        ".js": { hits: 3, misses: 4 },
        ".ts": { hits: 5, misses: 6 },
      }),
    );

    await lumine.packages.activatePackage("timecop");
  });

  describe("the Timecop view", () => {
    let timecopView = null;

    beforeEach(async (t) => {
      const packages = [
        new FakePackage({
          name: "slow-activating-package-1",
          activateTime: 500,
          loadTime: 5,
        }),
        new FakePackage({
          name: "slow-activating-package-2",
          activateTime: 500,
          loadTime: 5,
        }),
        new FakePackage({
          name: "slow-loading-package",
          activateTime: 5,
          loadTime: 500,
        }),
        new FakePackage({
          name: "fast-package",
          activateTime: 2,
          loadTime: 3,
        }),
      ];

      t.mock.method(lumine.packages, "getLoadedPackages", () => packages);
      t.mock.method(lumine.packages, "getActivePackages", () => packages);
      t.mock.method(lumine.packages, "hasLoadedInitialPackages", () => true);
      t.mock.method(lumine.packages, "hasActivatedInitialPackages", () => true);

      timecopView = await lumine.workspace.open("lumine://timecop");
    });

    afterEach(() => lumine.packages.getLoadedPackages.mock.restore());

    it("shows the packages that loaded slowly", () => {
      const loadingPanel = timecopView.refs.packageLoadingPanel;
      assert.match(loadingPanel.element.textContent, /1 package took longer than 5ms to load/);
      assert.match(loadingPanel.element.textContent, /slow-loading-package/);

      assert.doesNotMatch(loadingPanel.element.textContent, /slow-activating-package/);
      assert.doesNotMatch(loadingPanel.element.textContent, /fast-package/);
    });

    it("uses the slow theme count for the loading and activation labels", (t) => {
      const theme = new FakePackage({ name: "example-theme", loadTime: 6, activateTime: 0 });
      t.mock.method(lumine.themes, "getLoadedThemes", () => [theme]);
      t.mock.method(lumine.themes, "getActiveThemes", () => [theme]);
      timecopView.showLoadedThemes();
      timecopView.showActiveThemes();
      assert.match(timecopView.refs.themeLoadingPanel.refs.summary.textContent, /1 theme took/);
      assert.match(timecopView.refs.themeActivationPanel.refs.summary.textContent, /0 themes took/);
    });

    it("reports readonly keyboard navigation while timing updates stay quiet", (t) => {
      globalThis.attachToDOM(lumine.workspace.getElement());
      const element = timecopView.element;
      const reveal = t.mock.method(lumine.scrollbars, "reveal", () => {});
      timecopView.populateLoadingViews();
      assert.equal(reveal.mock.callCount(), 0);
      const filler = document.createElement("div");
      filler.style.minHeight = "1200px";
      element.append(filler);
      const style = element.getAttribute("style");
      try {
        element.style.height = "120px";
        element.style.maxHeight = "120px";
        element.scrollTop = 0;
        lumine.keymaps.loadBundledKeymaps();
        element.focus();
        const key = new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true });
        Object.defineProperty(key, "target", { value: element });
        lumine.keymaps.handleKeyboardEvent(key);
        assert.equal(key.defaultPrevented, true);
        assert.ok(element.scrollTop > 0);
        assert.deepEqual(globalThis.callArgs(reveal), [[element]]);
      } finally {
        filler.remove();
        if (style === null) element.removeAttribute("style");
        else element.setAttribute("style", style);
      }
    });

    it("releases its navigation binding with the pane item", async () => {
      const element = timecopView.element;
      assert.equal(lumine.scrollbars.navigationBindings.has(element), true);
      await lumine.workspace.paneForItem(timecopView).destroyItem(timecopView, true);
      assert.equal(lumine.scrollbars.navigationBindings.has(element), false);
    });

    it("shows the packages that activated slowly", () => {
      const activationPanel = timecopView.refs.packageActivationPanel;
      assert.match(
        activationPanel.element.textContent,
        /2 packages took longer than 5ms to activate/,
      );
      assert.match(activationPanel.element.textContent, /slow-activating-package-1/);
      assert.match(activationPanel.element.textContent, /slow-activating-package-2/);

      assert.doesNotMatch(activationPanel.element.textContent, /slow-loading-package/);
      assert.doesNotMatch(activationPanel.element.textContent, /fast-package/);
    });

    it("shows how many files were transpiled from each language", () => {
      const cachePanel = timecopView.refs.cacheLoadingPanel;

      assert.match(cachePanel.element.textContent, /JavaScript files compiled\s*4/);
      assert.match(cachePanel.element.textContent, /TypeScript files compiled\s*6/);
      assert.equal(cachePanel.refs.javascriptHits.textContent, "3");
      assert.equal(cachePanel.refs.typescriptHits.textContent, "5");
    });

    it("keeps module analysis counts separate from Babel and V8 availability", () => {
      const panel = timecopView.refs.cacheLoadingPanel;
      panel.populate({ analysisHits: 41, analysisMisses: 0, v8Enabled: false });
      assert.equal(panel.refs.analysisHits.textContent, "41");
      assert.equal(panel.refs.analysisMisses.textContent, "0");
      assert.equal(panel.refs.analysisMisses.parentElement.hidden, false);
      assert.equal(panel.refs.v8Enabled.textContent, "Disabled");
      assert.equal(panel.refs.babelCompileCount.textContent, "4");
      panel.populate(null);
      assert.equal(panel.refs.analysisHits.parentElement.hidden, true);
      assert.equal(panel.refs.v8Enabled.parentElement.hidden, true);
      assert.equal(panel.refs.babelCompileCount.parentElement.hidden, false);
    });

    it("uses the wall time of the initial activation batch for its total", () => {
      lumine.packages.initialPackagesActivationTime = 42;

      timecopView.showActivePackages();

      assert.ok(
        timecopView.refs.packageActivationPanel.refs.summary.textContent.includes("in 42ms."),
      );
      lumine.packages.initialPackagesActivationTime = null;
    });

    it("does not let a missing package timing poison the activation total", () => {
      lumine.packages.getActivePackages.mock.mockImplementation(
        globalThis.mockResult.value([new FakePackage({ name: "unmeasured-package", loadTime: 1 })]),
      );

      timecopView.showActivePackages();

      assert.ok(
        timecopView.refs.packageActivationPanel.refs.summary.textContent.includes(
          "Activation times total 0ms across 1 package.",
        ),
      );
      assert.ok(!timecopView.refs.packageActivationPanel.refs.summary.textContent.includes("NaN"));
    });

    it("does not render a non-finite timing in a package row", () => {
      timecopView.refs.packageActivationPanel.addPackage(
        new FakePackage({ name: "invalid-package", activateTime: Number.NaN }),
        "activateTime",
      );

      assert.ok(
        timecopView.refs.packageActivationPanel.element.textContent.includes("invalid-package"),
      );
      assert.ok(timecopView.refs.packageActivationPanel.element.textContent.includes("0ms"));
      assert.ok(!timecopView.refs.packageActivationPanel.element.textContent.includes("NaN"));
    });

    it("closes its old-generation pane item on deactivation", async () => {
      await lumine.packages.deactivatePackage("timecop");

      assert.equal(lumine.workspace.paneForItem(timecopView), undefined);
    });
  });

  describe("the loading bootstrap report", () => {
    it("includes main-module loading and initialization without replacing raw timings", async (t) => {
      const packages = [
        new FakePackage({ name: "slow-initializing", loadTime: 1, initializeTime: 5 }),
        new FakePackage({
          name: "slow-main-loading",
          loadTime: 1,
          mainModuleLoadTime: 3,
          initializeTime: 2,
        }),
        new FakePackage({
          name: "at-threshold",
          loadTime: 2,
          mainModuleLoadTime: 2,
          initializeTime: 1,
        }),
        new FakePackage({ name: "initializing-only", initializeTime: 7 }),
        new FakePackage({ name: "main-module-only", mainModuleLoadTime: 8 }),
        new FakePackage({ name: "loading-only", loadTime: 6 }),
        new FakePackage({ name: "unmeasured" }),
        new FakePackage({
          name: "invalid-initializing",
          loadTime: 2,
          mainModuleLoadTime: Number.NaN,
          initializeTime: Number.NaN,
        }),
      ].map(Object.freeze);
      const rawTimings = packages.map(({ loadTime, mainModuleLoadTime, initializeTime }) => ({
        loadTime,
        mainModuleLoadTime,
        initializeTime,
      }));
      t.mock.method(lumine.packages, "getLoadedPackages", () => packages);
      t.mock.method(lumine.packages, "hasLoadedInitialPackages", () => true);
      const view = await lumine.workspace.open("lumine://timecop");
      const panel = view.refs.packageLoadingPanel;
      const rows = [...panel.refs.list.children];

      assert.ok(
        panel.refs.summary.textContent.includes("Load times total 40ms across 8 packages."),
      );
      assert.ok(
        panel.refs.summary.textContent.includes("5 packages took longer than 5ms to load."),
      );
      assert.deepEqual(
        rows.map((row) => row.querySelector("a.package").textContent),
        [
          "main-module-only",
          "initializing-only",
          "slow-initializing",
          "slow-main-loading",
          "loading-only",
        ],
      );
      assert.deepEqual(
        rows.map((row) => row.lastElementChild.textContent),
        ["8ms", "7ms", "6ms", "6ms", "6ms"],
      );
      assert.deepEqual(
        packages.map(({ loadTime, mainModuleLoadTime, initializeTime }) => ({
          loadTime,
          mainModuleLoadTime,
          initializeTime,
        })),
        rawTimings,
      );

      const open = t.mock.method(lumine.workspace, "open", () => {});
      rows[2].querySelector("a.package").dispatchEvent(new MouseEvent("click", { bubbles: true }));
      assert.deepEqual(globalThis.callArgs(open), [["lumine://config/packages/slow-initializing"]]);
    });
  });

  describe("the window panel", () => {
    let deserializeTimings = null;

    const openWindowPanel = async () =>
      (await lumine.workspace.open("lumine://timecop")).refs.windowLoadingPanel;

    beforeEach(() => {
      deserializeTimings = lumine.deserializeTimings;
      lumine.deserializeTimings = {};
      lumine.loadTime = null;
    });

    afterEach(() => {
      lumine.deserializeTimings = deserializeTimings;
      lumine.loadTime = null;
    });

    it("waits for the window to finish loading before showing its timings", async () => {
      // A view restored into a window is built while that window is still
      // loading, so the load time does not exist yet.
      const windowPanel = await openWindowPanel();
      assert.match(windowPanel.refs.windowLoadTime.textContent, /Loading/);

      lumine.setWindowLoadTime(1234);
      await lumine.window.whenLoaded();
      assert.equal(windowPanel.refs.windowLoadTime.textContent, "1234ms");
      assert.equal(windowPanel.refs.windowLoadTime.classList.contains("highlight-error"), true);
    });

    it("shows the timings straight away once the window has loaded", async () => {
      lumine.setWindowLoadTime(500);
      const windowPanel = await openWindowPanel();
      assert.equal(windowPanel.refs.windowLoadTime.textContent, "500ms");
      assert.equal(windowPanel.refs.windowLoadTime.classList.contains("highlight-info"), true);
    });

    it("reports measured phases without adding subsets or overlapping durations", async () => {
      const panel = await openWindowPanel();
      panel.populate({
        shellLoadTime: 112,
        windowLoadTime: 400,
        coreLoad: 75,
        packageLoad: 130,
        packageDiscovery: 0,
        packageActivation: 180,
        packageActivationSync: 67,
        restore: 129,
      });
      assert.equal(panel.refs.windowLoadTime.textContent, "400ms");
      assert.equal(panel.refs.coreLoad.textContent, "75ms");
      assert.equal(panel.refs.packageLoad.textContent, "130ms");
      assert.equal(panel.refs.packageDiscovery.textContent, "0ms");
      assert.equal(panel.refs.packageDiscovery.parentElement.hidden, false);
      assert.equal(panel.refs.packageActivation.textContent, "180ms");
      assert.equal(panel.refs.packageActivationSync.textContent, "67ms");
      assert.equal(panel.refs.restore.textContent, "129ms");
      assert.equal(panel.refs.overlap.hidden, false);
      panel.populatePhases({ packageActivation: null, packageActivationSync: 67 });
      assert.equal(panel.refs.packageActivation.parentElement.hidden, true);
      assert.equal(panel.refs.packageActivationSync.parentElement.hidden, true);
      assert.equal(panel.refs.overlap.hidden, true);
      panel.populatePhases(null);
      assert.equal(panel.refs.phases.hidden, true);
    });

    it("does not render a non-finite window timing", async () => {
      const windowPanel = await openWindowPanel();
      lumine.setWindowLoadTime(Number.NaN);
      await lumine.window.whenLoaded();

      assert.equal(windowPanel.refs.windowLoadTime.textContent, "0ms");
      assert.ok(!windowPanel.refs.windowLoadTime.textContent.includes("NaN"));
    });

    it("hides the deserialize timings for a project that was not previously opened", async () => {
      const windowPanel = await openWindowPanel();
      lumine.setWindowLoadTime(500);
      await lumine.window.whenLoaded();
      assert.equal(windowPanel.refs.deserializeTimings.style.display, "none");
    });

    it("shows the deserialize timings for a project that was previously opened", async () => {
      lumine.deserializeTimings = { project: 20, workspace: 30 };

      const windowPanel = await openWindowPanel();
      lumine.setWindowLoadTime(500);
      await lumine.window.whenLoaded();
      assert.equal(windowPanel.refs.deserializeTimings.style.display, "");
      assert.equal(windowPanel.refs.projectLoadTime.textContent, "20ms");
      assert.equal(windowPanel.refs.workspaceLoadTime.textContent, "30ms");
    });

    it("keeps the normal row gap between Restore and the restored project timings", async () => {
      globalThis.attachToDOM(lumine.workspace.getElement());
      lumine.deserializeTimings = { project: 20, workspace: 30 };
      const panel = await openWindowPanel();
      panel.element.style.setProperty("--ui-spacing", "10px");
      panel.populate({ windowLoadTime: 500, packageActivation: 80, restore: 70 });

      const { restore, projectTiming, workspaceTiming, windowTiming } = panel.refs;
      const gap = (above, below) =>
        below.getBoundingClientRect().top - above.getBoundingClientRect().bottom;
      assert.equal(gap(projectTiming, workspaceTiming), 10);
      assert.equal(gap(restore.parentElement, projectTiming), 10);

      panel.populatePhases(null);
      assert.equal(gap(windowTiming, projectTiming), 10);
    });

    it("does not render non-finite deserialize timings", async () => {
      lumine.deserializeTimings = { project: Number.NaN, workspace: Number.NaN };

      const windowPanel = await openWindowPanel();
      lumine.setWindowLoadTime(500);
      await lumine.window.whenLoaded();

      assert.equal(windowPanel.refs.projectLoadTime.textContent, "0ms");
      assert.equal(windowPanel.refs.workspaceLoadTime.textContent, "0ms");
      assert.ok(!windowPanel.refs.deserializeTimings.textContent.includes("NaN"));
    });
  });
});

class FakePackage {
  constructor({ name, activateTime, loadTime, mainModuleLoadTime, initializeTime }) {
    this.name = name;
    this.activateTime = activateTime;
    this.loadTime = loadTime;
    this.mainModuleLoadTime = mainModuleLoadTime;
    this.initializeTime = initializeTime;
  }
  getType() {
    return "package";
  }
  isTheme() {
    return false;
  }
}

const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Timecop pending window timing lifetime", () => {
  let previousLoadTime, item, panel, oldPopulate;
  beforeEach(async (t) => {
    for (const method of ["openExternal", "openPath", "showItemInFolder", "openApplication"])
      t.mock.method(lumine.shell, method, async () => {});
    t.mock.method(lumine.application, "openWindow", async () => {});
    previousLoadTime = lumine.loadTime;
    lumine.loadTime = null;
    globalThis.attachToDOM(lumine.workspace.getElement());
    await lumine.packages.activatePackage("timecop");
    item = await lumine.workspace.open("lumine://timecop");
    panel = item.refs.windowLoadingPanel;
    assert.ok(panel.refs.windowLoadTime.textContent.includes("Loading"));
  });
  afterEach(async () => {
    await lumine.packages.deactivatePackage("timecop");
    lumine.loadTime = previousLoadTime;
    item = panel = oldPopulate = null;
  });
  it("does not deliver startup timing into a pane item already closed", async (t) => {
    oldPopulate = t.mock.method(panel, "populate", () => {});
    await lumine.workspace.paneForItem(item).destroyItem(item, true);
    lumine.setWindowLoadTime(1500);
    await lumine.window.whenLoaded();
    assert.equal(oldPopulate.mock.callCount(), 0);
  });
  it("does not populate a retired child when the package is reactivated before startup completes", async (t) => {
    oldPopulate = t.mock.method(panel, "populate", () => {});
    await lumine.packages.deactivatePackage("timecop");
    await lumine.packages.activatePackage("timecop");
    item = await lumine.workspace.open("lumine://timecop");
    panel = item.refs.windowLoadingPanel;
    lumine.setWindowLoadTime(1500);
    await lumine.window.whenLoaded();
    assert.equal(oldPopulate.mock.callCount(), 0);
    assert.equal(panel.refs.windowLoadTime.textContent, "1500ms");
  });
  it("keeps ordinary live startup timing and its real rendered highlight", async () => {
    lumine.setWindowLoadTime(1500);
    await lumine.window.whenLoaded();
    assert.equal(panel.refs.windowLoadTime.textContent, "1500ms");
    assert.equal(panel.refs.windowLoadTime.classList.contains("highlight-error"), true);
  });
});

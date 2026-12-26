const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Timecop theme integration and layout", () => {
  let view;

  beforeEach(async () => {
    const main = (await lumine.packages.activatePackage("timecop")).mainModule;
    view = main.createTimecopView({ uri: "lumine://timecop" });
    globalThis.attachToDOM(view.element);
    view.element.style.cssText = `
      width: 720px;
      --text-color: rgb(210, 220, 230);
      --base-background-color: rgb(15, 20, 25);
      --inset-panel-background-color: rgb(25, 30, 35);
      --panel-heading-background-color: rgb(20, 25, 30);
      --syntax-background-color: rgb(250, 250, 250);
      --syntax-text-color: rgb(25, 25, 25);
    `;
  });

  afterEach(async () => {
    await view.destroy();
    await lumine.packages.deactivatePackage("timecop");
  });

  it("uses UI surfaces even when the syntax palette has the opposite brightness", () => {
    assert.equal(getComputedStyle(view.element).color, "rgb(210, 220, 230)");
    assert.equal(getComputedStyle(view.element).backgroundColor, "rgb(15, 20, 25)");
    assert.equal(
      getComputedStyle(view.element.querySelector(".inset-panel")).backgroundColor,
      "rgb(25, 30, 35)",
    );
    assert.equal(
      getComputedStyle(view.element.querySelector(".panel-heading")).backgroundColor,
      "rgb(20, 25, 30)",
    );
    assert.equal(
      getComputedStyle(view.refs.packageLoadingPanel.refs.summary).color,
      "rgb(210, 220, 230)",
    );
  });

  for (const width of [320, 720, 1400]) {
    it(`keeps long package names and timings inside a ${width}px pane`, () => {
      view.element.style.width = `${width}px`;
      view.refs.packageLoadingPanel.addPackage(
        {
          name: "a-package-with-an-extremely-long-unbroken-identifier-for-layout",
          loadTime: 12345,
        },
        "loadTime",
      );
      for (const element of view.element.querySelectorAll(".panels,.inset-panel,.list-item")) {
        assert.ok(
          element.scrollWidth <= element.clientWidth + 1,
          `${element.className} at ${width}px`,
        );
      }
      const cards = [...view.element.querySelectorAll(".panels:last-child > .package-panel")];
      const columns = new Set(cards.map((card) => card.getBoundingClientRect().left));
      if (width === 320) assert.equal(columns.size, 1);
      if (width === 720) assert.equal(columns.size, 2);
      if (width === 1400) assert.equal(columns.size, 4);
    });
  }
});

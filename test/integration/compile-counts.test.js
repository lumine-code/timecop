const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

function removeFixture(directory) {
  const resolved = fs.realpathSync.native(directory);
  const relative = path.relative(fs.realpathSync.native(os.tmpdir()), resolved);
  if (
    resolved !== directory ||
    path.isAbsolute(relative) ||
    relative === ".." ||
    relative.startsWith(`..${path.sep}`)
  ) {
    throw new Error("Unsafe Timecop fixture cleanup");
  }
  fs.rmSync(resolved, { recursive: true, force: true });
}

describe("Timecop compile-cache extension counts", () => {
  it("counts actual JSX and TSX cache misses in their respective displayed totals", async () => {
    const directory = fs.realpathSync.native(
      fs.mkdtempSync(path.join(os.tmpdir(), "timecop-compile-")),
    );
    const main = (await lumine.packages.activatePackage("timecop")).mainModule;
    const view = main.createTimecopView({ uri: "lumine://timecop" });
    try {
      const before = lumine.runtime.getCompileCacheStats();
      for (const extension of ["jsx", "tsx"]) {
        const file = path.join(directory, `${randomUUID()}.${extension}`);
        fs.writeFileSync(file, `module.exports = () => <div>${randomUUID()}</div>;`);
        assert.equal(typeof require(file), "function");
        delete require.cache[file];
      }
      const stats = lumine.runtime.getCompileCacheStats();
      assert.equal(stats[".jsx"].misses, before[".jsx"].misses + 1);
      assert.equal(stats[".tsx"].misses, before[".tsx"].misses + 1);
      view.refs.cacheLoadingPanel.populate();
      const { babelCompileCount, typescriptCompileCount } = view.refs.cacheLoadingPanel.refs;
      assert.equal(
        babelCompileCount.textContent,
        String(stats[".js"].misses + stats[".jsx"].misses),
      );
      assert.equal(
        typescriptCompileCount.textContent,
        String(stats[".ts"].misses + stats[".tsx"].misses),
      );
    } finally {
      await view.destroy();
      await lumine.packages.deactivatePackage("timecop");
      removeFixture(directory);
    }
  });
});

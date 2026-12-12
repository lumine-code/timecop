const { CompositeDisposable } = require("lumine");

let TimecopView = null;
let etchConfigured = false;
const ViewURI = "lumine://timecop";

function currentView() {
  return TimecopView && lumine.workspace.getPaneItemForSingletonKey(TimecopView.singletonKey);
}

function ensureEtch() {
  if (etchConfigured) return;
  require("@lumine-code/etch").setScheduler(lumine.views);
  etchConfigured = true;
}

module.exports = {
  activate() {
    const owner = new CompositeDisposable();
    this.subscriptions = owner;
    owner.add(
      lumine.workspace.addOpener((uri) => {
        if (uri === ViewURI && this.subscriptions === owner)
          return currentView() ?? this.createTimecopView({ uri });
      }),
    );
    owner.add(
      lumine.commands.add("lumine-workspace", "timecop:view", () =>
        lumine.workspace.open(currentView() ?? ViewURI),
      ),
    );
  },

  async deactivate() {
    const owner = this.subscriptions;
    if (!owner) return;
    const item = currentView();
    this.subscriptions = null;
    etchConfigured = false;
    owner.dispose();
    if (item) await lumine.workspace.paneForItem(item)?.destroyItem(item, true);
  },

  createTimecopView(state) {
    ensureEtch();
    if (TimecopView == null) TimecopView = require("./timecop-view");
    return new TimecopView(state);
  },
};

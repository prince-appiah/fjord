import * as vscode from "vscode";
import { listContainers, watchEvents } from "./backend/docker";
import { getEngineStatus } from "./backend/orbstack";
import { registerCommands } from "./commands";
import { Store } from "./store";
import { OrbStackTree } from "./tree";

export function activate(context: vscode.ExtensionContext) {
  const store = new Store({ getEngineStatus, listContainers, watchEvents });
  const tree = new OrbStackTree(store);
  const view = vscode.window.createTreeView("fjord.explorer", { treeDataProvider: tree });

  const syncPolling = () => (view.visible ? store.start() : store.stop());
  syncPolling();

  context.subscriptions.push(
    view,
    tree,
    view.onDidChangeVisibility(syncPolling),
    { dispose: () => store.stop() },
    ...registerCommands(store),
  );
}

export function deactivate() {}

import * as vscode from "vscode";
import { Container, Project, getContainerUrl } from "./model";
import type { Snapshot, Store } from "./store";

export type Node =
  | { kind: "engine"; engine: Snapshot["engine"] }
  | { kind: "error"; message: string }
  | { kind: "project"; project: Project }
  | { kind: "container"; container: Container };

const icon = (id: string, color?: string) => new vscode.ThemeIcon(id, color ? new vscode.ThemeColor(color) : undefined);

const PROJECT_ICONS = {
  running: icon("circle-filled", "charts.green"),
  partial: icon("circle-filled", "charts.yellow"),
  stopped: icon("circle-outline"),
};

function getContainerIcon(state: string): vscode.ThemeIcon {
  switch (state) {
    case "running":
      return icon("circle-filled", "charts.green");
    case "paused":
    case "restarting":
      return icon("circle-filled", "charts.yellow");
    case "dead":
      return icon("circle-filled", "charts.red");
    default:
      return icon("circle-outline");
  }
}

function engineItem(engine: Snapshot["engine"]): vscode.TreeItem {
  const item = new vscode.TreeItem("OrbStack");
  item.id = "engine";

  if (engine === "unknown") {
    item.iconPath = icon("sync~spin");
    item.description = "Connecting";
  } else if (engine === "running") {
    item.iconPath = icon("circle-filled", "charts.green");
    item.description = "Running";
    item.contextValue = "engine.running";
  } else {
    item.iconPath = icon("circle-outline");
    item.description = "Stopped";
    item.contextValue = "engine.stopped";
  }
  item.accessibilityInformation = { label: `OrbStack, ${item.description}` };
  return item;
}

function projectItem({ name, state, containers }: Project): vscode.TreeItem {
  const running = containers.filter((c) => c.state === "running").length;
  const item = new vscode.TreeItem(name, vscode.TreeItemCollapsibleState.Collapsed);

  item.id = `project:${name}`;
  item.iconPath = PROJECT_ICONS[state];
  item.description = `${running}/${containers.length}`;
  item.contextValue = `project.${state}`;
  item.tooltip = `${name}\n${running} of ${containers.length} containers running`;
  item.accessibilityInformation = {
    label: `${name}, ${state}, ${running} of ${containers.length} containers running`,
  };

  return item;
}

function containerItem(container: Container): vscode.TreeItem {
  const label = container.service || container.name;
  const item = new vscode.TreeItem(label);

  item.id = `container:${container.id}`;
  item.iconPath = getContainerIcon(container.state);
  item.description = container.status;

  const running = container.state === "running";
  const web = getContainerUrl(container) ? ".web" : "";

  item.contextValue = `container.${running ? "running" : "stopped"}${web}`;
  item.tooltip = `${container.name}\n${container.status}`;
  item.accessibilityInformation = { label: `${label}, ${container.status}` };

  return item;
}

export class OrbStackTree implements vscode.TreeDataProvider<Node>, vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;
  private readonly unsubscribe: () => void;

  constructor(private readonly store: Store) {
    this.unsubscribe = store.onChange(() => this.changed.fire());
  }

  dispose(): void {
    this.unsubscribe();
    this.changed.dispose();
  }

  getChildren(node?: Node): Node[] {
    if (node) {
      return node.kind === "project"
        ? node.project.containers.map((container) => ({ kind: "container", container }))
        : [];
    }

    const { engine, grouped, error } = this.store.snapshot;
    if (error) {
      return [{ kind: "error", message: error }];
    }

    return [
      { kind: "engine", engine },
      ...grouped.projects.map((project): Node => ({ kind: "project", project })),
      ...grouped.standalone.map((container): Node => ({ kind: "container", container })),
    ];
  }

  getTreeItem(node: Node): vscode.TreeItem {
    const item = this.buildItem(node);
    const pending = item.id ? this.store.snapshot.busy[item.id] : undefined;

    if (pending) {
      item.iconPath = icon("sync~spin");
      item.description = `${pending}…`;
      item.contextValue = "busy";
    }

    return item;
  }

  private buildItem(node: Node): vscode.TreeItem {
    switch (node.kind) {
      case "engine":
        return engineItem(node.engine);
      case "project":
        return projectItem(node.project);
      case "container":
        return containerItem(node.container);
      case "error": {
        const item = new vscode.TreeItem(node.message);
        item.iconPath = icon("error", "charts.red");
        return item;
      }
    }
  }
}

import * as vscode from "vscode";
import { Action, containerAction, projectAction, withContext } from "./backend/docker";
import { startEngine, stopEngine } from "./backend/orbstack";
import { getContainerUrl } from "./model";
import type { Store } from "./store";
import type { Node } from "./tree";

type ProjectNode = Extract<Node, { kind: "project" }>;
type ContainerNode = Extract<Node, { kind: "container" }>;

const PROGRESS: Record<Action, string> = {
  start: "Starting",
  stop: "Stopping",
  restart: "Restarting",
};

export function registerCommands(store: Store): vscode.Disposable[] {
  const perform = async (key: string, label: string, task: () => Promise<void>) => {
    try {
      await store.track(key, label, task);
    } catch (error) {
      vscode.window.showErrorMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const openTerminal = (name: string, shellPath: string, shellArgs: string[]) =>
    vscode.window.createTerminal({ name, shellPath, shellArgs }).show();

  const projectCommand =
    (action: Action) =>
    ({ project }: ProjectNode) =>
      perform(`project:${project.name}`, PROGRESS[action], () => projectAction(action, project.name));

  const containerCommand =
    (action: Action) =>
    ({ container }: ContainerNode) =>
      perform(`container:${container.id}`, PROGRESS[action], () => containerAction(action, container.id));

  const register = vscode.commands.registerCommand;

  return [
    register("fjord.refresh", () => store.refresh()),
    register("fjord.engine.start", () => perform("engine", "Starting", startEngine)),
    register("fjord.engine.stop", async () => {
      const confirmed = await vscode.window.showWarningMessage(
        "Stop OrbStack? This stops Docker and every container.",
        { modal: true },
        "Stop OrbStack",
      );
      if (confirmed) {
        await perform("engine", "Stopping", stopEngine);
      }
    }),
    register("fjord.project.start", projectCommand("start")),
    register("fjord.project.stop", projectCommand("stop")),
    register("fjord.project.restart", projectCommand("restart")),
    register("fjord.container.start", containerCommand("start")),
    register("fjord.container.stop", containerCommand("stop")),
    register("fjord.container.restart", containerCommand("restart")),
    register("fjord.container.logs", ({ container }: ContainerNode) =>
      openTerminal(
        `Logs: ${container.name}`,
        "docker",
        withContext(["logs", "--follow", "--tail", "200", container.id]),
      ),
    ),
    register("fjord.project.logs", ({ project }: ProjectNode) =>
      openTerminal(
        `Logs: ${project.name}`,
        "docker",
        withContext(["compose", "-p", project.name, "logs", "--follow", "--tail", "100"]),
      ),
    ),
    register("fjord.project.openCompose", async ({ project }: ProjectNode) => {
      const file =
        project.configFiles.length > 1
          ? await vscode.window.showQuickPick(project.configFiles, { placeHolder: project.name })
          : project.configFiles[0];

      if (!file) {
        if (project.configFiles.length === 0) {
          vscode.window.showWarningMessage(`No compose file is recorded for ${project.name}.`);
        }
        return;
      }

      try {
        await vscode.window.showTextDocument(vscode.Uri.file(file));
      } catch (error) {
        vscode.window.showErrorMessage(error instanceof Error ? error.message : String(error));
      }
    }),
    register("fjord.container.shell", ({ container }: ContainerNode) =>
      openTerminal(`Shell: ${container.name}`, "orbctl", ["debug", "-f", container.name]),
    ),
    register("fjord.container.open", ({ container }: ContainerNode) => {
      const url = getContainerUrl(container);

      if (url) {
        return vscode.env.openExternal(vscode.Uri.parse(url));
      }
    }),
  ];
}

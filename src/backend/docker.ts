import { spawn } from "node:child_process";
import { Container, PS_FORMAT, parseContainers } from "../model";
import { run } from "./exec";

// Always target OrbStack's engine, whatever Docker context is active.
const CONTEXT = ["--context", "orbstack"];

export const withContext = (args: string[]) => [...CONTEXT, ...args];

export type Action = "start" | "stop" | "restart";

export async function listContainers(): Promise<Container[]> {
  return parseContainers(await run("docker", [...CONTEXT, "ps", "-a", "--format", PS_FORMAT]));
}

export async function containerAction(action: Action, id: string): Promise<void> {
  await run("docker", [...CONTEXT, action, id], 60_000);
}

export async function projectAction(action: Action, project: string): Promise<void> {
  await run("docker", [...CONTEXT, "compose", "-p", project, action], 120_000);
}

export function watchEvents(onEvent: () => void, onClose: () => void): { dispose(): void } {
  const child = spawn("docker", [...CONTEXT, "events", "--filter", "type=container", "--format", "{{.Action}}"], {
    stdio: ["ignore", "pipe", "ignore"],
  });
  child.stdout.on("data", onEvent);
  child.once("close", onClose);
  child.once("error", onClose);
  return { dispose: () => child.kill() };
}

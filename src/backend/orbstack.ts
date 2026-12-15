import { CommandNotFoundError, run } from "./exec";

export type EngineStatus = "running" | "stopped";

export async function getEngineStatus(): Promise<EngineStatus> {
  try {
    const output = await run("orbctl", ["status"]);
    return output.trim() === "Running" ? "running" : "stopped";
  } catch (error) {
    if (error instanceof CommandNotFoundError) {
      throw error;
    }
    return "stopped";
  }
}

export async function startEngine(): Promise<void> {
  await run("orbctl", ["start"], 120_000);
}

// With no machine name this stops all of OrbStack, containers included
export async function stopEngine(): Promise<void> {
  await run("orbctl", ["stop"], 120_000);
}

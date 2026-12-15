import { execFile } from "node:child_process";

export class CommandNotFoundError extends Error {}

export function run(command: string, args: string[], timeoutMs = 15_000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (!error) {
        resolve(stdout);
        return;
      }
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        reject(new CommandNotFoundError(`${command} was not found on PATH`));
        return;
      }
      reject(new Error(stderr.trim() || error.message));
    });
  });
}

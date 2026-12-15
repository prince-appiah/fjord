import type { EngineStatus } from "./backend/orbstack";
import { Container, Grouped, groupProjects } from "./model";

export interface Backend {
  getEngineStatus(): Promise<EngineStatus>;
  listContainers(): Promise<Container[]>;
  watchEvents(onEvent: () => void, onClose: () => void): { dispose(): void };
}

export interface Snapshot {
  engine: EngineStatus | "unknown";
  grouped: Grouped;
  error: string | undefined;
  busy: Record<string, string>;
}

type Loaded = Omit<Snapshot, "busy">;

const POLL_MS = 5_000;
const DEBOUNCE_MS = 250;
const EMPTY: Grouped = { projects: [], standalone: [] };

export class Store {
  private current: Snapshot = { engine: "unknown", grouped: EMPTY, error: undefined, busy: {} };
  private readonly busy = new Map<string, string>();
  private readonly listeners = new Set<(snapshot: Snapshot) => void>();
  private watcher: { dispose(): void } | undefined;
  private poll: NodeJS.Timeout | undefined;
  private debounce: NodeJS.Timeout | undefined;
  private refreshing = false;
  private queued = false;

  constructor(private readonly backend: Backend) {}

  get snapshot(): Snapshot {
    return this.current;
  }

  onChange(listener: (snapshot: Snapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    if (this.poll) {
      return;
    }

    void this.refresh();
    this.poll = setInterval(() => void this.refresh(), POLL_MS);
  }

  stop(): void {
    clearInterval(this.poll);
    clearTimeout(this.debounce);

    this.poll = undefined;
    this.closeWatcher();
  }

  async refresh(): Promise<void> {
    if (this.refreshing) {
      this.queued = true;
      return;
    }

    this.refreshing = true;

    try {
      do {
        this.queued = false;
        this.publish({ ...(await this.load()), busy: this.busyNow() });
      } while (this.queued);
    } finally {
      this.refreshing = false;
    }
  }

  async track(key: string, label: string, task: () => Promise<void>): Promise<void> {
    this.busy.set(key, label);
    this.publish({ ...this.current, busy: this.busyNow() });

    try {
      await task();
    } finally {
      this.busy.delete(key);
      await this.refresh();
    }
  }

  private busyNow(): Record<string, string> {
    return Object.fromEntries(this.busy);
  }

  private async load(): Promise<Loaded> {
    try {
      const engine = await this.backend.getEngineStatus();
      if (engine !== "running") {
        this.closeWatcher();
        return { engine, grouped: EMPTY, error: undefined };
      }

      const containers = await this.backend.listContainers();
      this.openWatcher();

      return { engine, grouped: groupProjects(containers), error: undefined };
    } catch (error) {
      this.closeWatcher();
      const message = error instanceof Error ? error.message : String(error);

      return { engine: "unknown", grouped: EMPTY, error: message };
    }
  }

  private publish(next: Snapshot): void {
    if (JSON.stringify(next) === JSON.stringify(this.current)) {
      return;
    }

    this.current = next;
    for (const listener of this.listeners) {
      listener(next);
    }
  }

  private openWatcher(): void {
    if (this.watcher) {
      return;
    }

    const watcher = this.backend.watchEvents(
      () => {
        clearTimeout(this.debounce);
        this.debounce = setTimeout(() => void this.refresh(), DEBOUNCE_MS);
      },
      () => {
        // The next poll reopens the stream if the engine is still up.
        if (this.watcher === watcher) {
          this.watcher = undefined;
        }
      },
    );
    this.watcher = watcher;
  }

  private closeWatcher(): void {
    this.watcher?.dispose();
    this.watcher = undefined;
  }
}

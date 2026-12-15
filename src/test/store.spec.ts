import * as assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EngineStatus } from "../backend/orbstack";
import { Container, parseContainers } from "../model";
import { Backend, Store } from "../store";

const web = (state: string): Container =>
  parseContainers(["a1", "shop-web-1", state, state, "", "shop", "web", ""].join("\t"))[0];

interface Fake {
  engine: EngineStatus;
  containers: Container[];
  emit: () => void;
  watchers: number;
  disposed: number;
  backend: Backend;
}

function fakeBackend(initial: { engine: EngineStatus; containers: Container[] }): Fake {
  const fake: Fake = {
    ...initial,
    emit: () => {},
    watchers: 0,
    disposed: 0,
    backend: {
      getEngineStatus: async () => fake.engine,
      listContainers: async () => fake.containers,
      watchEvents: (onEvent) => {
        fake.watchers++;
        fake.emit = onEvent;
        return { dispose: () => void fake.disposed++ };
      },
    },
  };
  return fake;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("Store", () => {
  it("loads projects while the engine runs and opens one event stream", async () => {
    const fake = fakeBackend({ engine: "running", containers: [web("running")] });
    const store = new Store(fake.backend);

    await store.refresh();
    await store.refresh();

    assert.equal(store.snapshot.engine, "running");
    assert.deepEqual(
      store.snapshot.grouped.projects.map((p) => p.name),
      ["shop"],
    );
    assert.equal(fake.watchers, 1);
  });

  it("clears projects and closes the stream when the engine stops", async () => {
    const fake = fakeBackend({ engine: "running", containers: [web("running")] });
    const store = new Store(fake.backend);

    await store.refresh();
    fake.engine = "stopped";
    await store.refresh();

    assert.equal(store.snapshot.engine, "stopped");
    assert.equal(store.snapshot.grouped.projects.length, 0);
    assert.equal(fake.disposed, 1);
  });

  it("notifies only when something changed, and refreshes on container events", async () => {
    const fake = fakeBackend({ engine: "running", containers: [web("running")] });
    const store = new Store(fake.backend);

    let notified = 0;
    store.onChange(() => void notified++);

    await store.refresh();
    assert.equal(notified, 1);

    fake.emit();
    await sleep(350);
    assert.equal(notified, 1, "same data must not notify");

    fake.containers = [web("exited")];
    fake.emit();
    await sleep(350);

    assert.equal(notified, 2);
    assert.equal(store.snapshot.grouped.projects[0].state, "stopped");
  });

  it("reports a backend failure instead of throwing", async () => {
    const fake = fakeBackend({ engine: "running", containers: [] });
    fake.backend.getEngineStatus = async () => {
      throw new Error("orbctl was not found on PATH");
    };

    const store = new Store(fake.backend);
    await store.refresh();

    assert.equal(store.snapshot.error, "orbctl was not found on PATH");
  });

  it("marks a key busy while its task runs and clears it afterwards", async () => {
    const store = new Store(fakeBackend({ engine: "running", containers: [web("running")] }).backend);
    let release = () => {};

    const gate = new Promise<void>((resolve) => (release = resolve));
    const pending = store.track("project:shop", "Stopping", () => gate);

    assert.deepEqual(store.snapshot.busy, { "project:shop": "Stopping" });
    release();

    await pending;
    assert.deepEqual(store.snapshot.busy, {});
  });

  it("clears busy and rethrows when the task fails", async () => {
    const store = new Store(fakeBackend({ engine: "running", containers: [] }).backend);

    await assert.rejects(
      store.track("engine", "Starting", async () => {
        throw new Error("boom");
      }),
      /boom/,
    );

    assert.deepEqual(store.snapshot.busy, {});
  });
});

import * as assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getContainerUrl, groupProjects, parseContainers, getProjectState } from "../model";

const row = (...cols: string[]) => cols.join("\t");

// Shapes taken from an actual `docker ps -a` output
const OUTPUT = [
  row(
    "a1",
    "shop-web-1",
    "running",
    "Up 9 days (healthy)",
    "0.0.0.0:3001->3001/tcp",
    "shop",
    "web",
    "",
    "/work/shop/docker-compose.yml,/work/shop/docker-compose.dev.yml",
  ),
  row("a2", "shop-db-1", "running", "Up 9 days", "5432/tcp", "shop", "db", ""),
  row("a3", "shop-migrate-1", "exited", "Exited (0) 9 days ago", "", "shop", "migrate", ""),
  row("b1", "blog-redis-1", "exited", "Exited (0) 13 days ago", "", "blog", "redis", ""),
  row("b2", "blog-db-1", "exited", "Exited (143) 2 months ago", "", "blog", "db", ""),
  row("c1", "scratch", "running", "Up 2 hours", "8080/tcp", "", "", ""),
  "",
].join("\n");

describe("parseContainers", () => {
  it("reads every row and tolerates a trailing newline", () => {
    const containers = parseContainers(OUTPUT);

    assert.equal(containers.length, 6);
    assert.deepEqual(containers[0], {
      id: "a1",
      name: "shop-web-1",
      state: "running",
      status: "Up 9 days (healthy)",
      ports: "0.0.0.0:3001->3001/tcp",
      project: "shop",
      service: "web",
      customDomains: "",
      configFiles: ["/work/shop/docker-compose.yml", "/work/shop/docker-compose.dev.yml"],
    });
  });

  it("returns nothing for empty output", () => {
    assert.deepEqual(parseContainers(""), []);
  });
});

describe("getProjectState", () => {
  const state = (project: string) => getProjectState(parseContainers(OUTPUT).filter((c) => c.project === project));

  it("is running when a one-shot job exited cleanly", () => {
    assert.equal(state("shop"), "running");
  });

  it("is stopped when nothing runs, whatever the exit codes", () => {
    assert.equal(state("blog"), "stopped");
  });

  it("is partial when a container failed while others run", () => {
    const containers = parseContainers(
      [
        row("x1", "app-api-1", "running", "Up 1 hour", "", "app", "api", ""),
        row("x2", "app-worker-1", "exited", "Exited (1) 1 minute ago", "", "app", "worker", ""),
      ].join("\n"),
    );
    assert.equal(getProjectState(containers), "partial");
  });
});

describe("groupProjects", () => {
  it("groups by compose project, sorted, with unlabelled containers apart", () => {
    const { projects, standalone } = groupProjects(parseContainers(OUTPUT));

    assert.deepEqual(
      projects.map((p) => p.name),
      ["blog", "shop"],
    );
    assert.deepEqual(
      projects[1].containers.map((c) => c.name),
      ["shop-db-1", "shop-migrate-1", "shop-web-1"],
    );
    assert.deepEqual(
      standalone.map((c) => c.name),
      ["scratch"],
    );
  });
});

describe("compose files", () => {
  it("lists the compose files of a project from its containers", () => {
    const { projects } = groupProjects(parseContainers(OUTPUT));

    assert.deepEqual(projects.find((p) => p.name === "shop")!.configFiles, [
      "/work/shop/docker-compose.yml",
      "/work/shop/docker-compose.dev.yml",
    ]);
    assert.deepEqual(projects.find((p) => p.name === "blog")!.configFiles, []);
  });
});

describe("untrusted label values", () => {
  it("keeps only absolute yaml paths as compose files", () => {
    const [container] = parseContainers(
      row(
        "f1",
        "shop-web-1",
        "running",
        "Up",
        "",
        "shop",
        "web",
        "",
        "/etc/passwd,relative/docker-compose.yml,/work/shop/compose.yaml",
      ),
    );
    assert.deepEqual(container.configFiles, ["/work/shop/compose.yaml"]);
  });

  it("ignores custom domains that are not .local hostnames", () => {
    for (const domain of ["evil.com", "evil.com/login", "javascript:alert(1)", "*.local", "localhost"]) {
      const [container] = parseContainers(
        row("d2", "shop-web-1", "running", "Up", "8080/tcp", "shop", "web", domain),
      );
      assert.equal(getContainerUrl(container), "http://web.shop.orb.local", domain);
    }
  });
});

describe("getContainerUrl", () => {
  const find = (name: string) => parseContainers(OUTPUT).find((c) => c.name === name)!;

  it("uses service.project for compose containers", () => {
    assert.equal(getContainerUrl(find("shop-web-1")), "http://web.shop.orb.local");
  });

  it("uses the container name when there is no project", () => {
    assert.equal(getContainerUrl(find("scratch")), "http://scratch.orb.local");
  });

  it("has no url while the container is not running", () => {
    assert.equal(getContainerUrl(find("blog-redis-1")), undefined);
  });

  it("has no url when every port belongs to a database or broker", () => {
    const [redis, kafka] = parseContainers(
      [
        row("r1", "shop-redis-1", "running", "Up", "0.0.0.0:6379->6379/tcp, [::]:6379->6379/tcp", "shop", "redis", ""),
        row("k1", "shop-kafka-1", "running", "Up", "9092/tcp", "shop", "kafka", ""),
      ].join("\n"),
    );
    assert.equal(getContainerUrl(redis), undefined);
    assert.equal(getContainerUrl(kafka), undefined);
  });

  it("has a url when any port may serve web traffic", () => {
    const [container] = parseContainers(
      row("n1", "shop-nginx-1", "running", "Up", "0.0.0.0:80->80/tcp, 0.0.0.0:5432->5432/tcp", "shop", "nginx", ""),
    );
    assert.equal(getContainerUrl(container), "http://nginx.shop.orb.local");
  });

  it("prefers a custom domain, dropping @port and wildcards", () => {
    const [container] = parseContainers(
      row("d1", "edge", "running", "Up", "", "", "", "*.wild.local,app.local@8080,admin.local"),
    );
    assert.equal(getContainerUrl(container), "http://app.local");
  });
});

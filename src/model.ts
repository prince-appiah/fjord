export type ProjectState = "running" | "partial" | "stopped";

export interface Container {
  id: string;
  name: string;
  state: string;
  status: string;
  ports: string;
  project: string;
  service: string;
  customDomains: string;
  configFiles: string[];
}

export interface Project {
  name: string;
  state: ProjectState;
  containers: Container[];
  configFiles: string[];
}

export interface Grouped {
  projects: Project[];
  standalone: Container[];
}

const PROJECT_LABEL = "com.docker.compose.project";
const SERVICE_LABEL = "com.docker.compose.service";
const DOMAINS_LABEL = "dev.orbstack.domains";
const CONFIG_FILES_LABEL = "com.docker.compose.project.config_files";
const LOCAL_HOST = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+local$/i;
const isComposeFile = (path: string) => path.startsWith("/") && /\.ya?ml$/i.test(path);

const NON_WEB_PORTS = new Set([1433, 2181, 3306, 5432, 5672, 6379, 9042, 9092, 11211, 27017]);

// Labels is one comma-joined string with commas inside values, so extract each with .Label
export const PS_FORMAT = [
  "{{.ID}}",
  "{{.Names}}",
  "{{.State}}",
  "{{.Status}}",
  "{{.Ports}}",
  `{{.Label "${PROJECT_LABEL}"}}`,
  `{{.Label "${SERVICE_LABEL}"}}`,
  `{{.Label "${DOMAINS_LABEL}"}}`,
  `{{.Label "${CONFIG_FILES_LABEL}"}}`,
].join("\t");

export function parseContainers(output: string): Container[] {
  const containers: Container[] = [];

  for (const line of output.split("\n")) {
    if (!line.trim()) {
      continue;
    }

    const [id, name, state, status, ports, project, service, customDomains, configFiles] = line.split("\t");
    if (!id || !name || !state) {
      continue;
    }

    containers.push({
      id,
      name,
      state,
      status: status ?? "",
      ports: ports ?? "",
      project: project ?? "",
      service: service ?? "",
      customDomains: customDomains ?? "",
      configFiles: (configFiles ?? "").split(",").filter(isComposeFile),
    });
  }
  return containers;
}

function exitedCleanly(container: Container): boolean {
  return container.state === "exited" && /^Exited \(0\)/.test(container.status);
}

// A clean exit (code 0), e.g. a migration, does not make a running project partial
export function getProjectState(containers: Container[]): ProjectState {
  if (!containers.some((c) => c.state === "running")) {
    return "stopped";
  }
  return containers.every((c) => c.state === "running" || exitedCleanly(c)) ? "running" : "partial";
}

export function groupProjects(containers: Container[]): Grouped {
  const byProject = new Map<string, Container[]>();
  const standalone: Container[] = [];

  for (const container of containers) {
    if (!container.project) {
      standalone.push(container);
      continue;
    }

    const members = byProject.get(container.project) ?? [];
    members.push(container);
    byProject.set(container.project, members);
  }

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  const projects = [...byProject].map(([name, members]) => ({
    name,
    state: getProjectState(members),
    containers: members.sort(byName),
    configFiles: members.find((c) => c.configFiles.length > 0)?.configFiles ?? [],
  }));

  return { projects: projects.sort(byName), standalone: standalone.sort(byName) };
}

export function containerHost(container: Container): string {
  for (const entry of container.customDomains.split(",")) {
    const host = entry.trim().split(/[@:]/)[0];
    if (host && LOCAL_HOST.test(host)) {
      return host;
    }
  }

  return container.project
    ? `${container.service || container.name}.${container.project}.orb.local`
    : `${container.name}.orb.local`;
}

function isWebCandidate(container: Container): boolean {
  if (container.customDomains) {
    return true;
  }
  const ports = [...container.ports.matchAll(/(\d+)\/tcp/g)].map((match) => Number(match[1]));
  return ports.some((port) => !NON_WEB_PORTS.has(port));
}

export function getContainerUrl(container: Container): string | undefined {
  return container.state === "running" && isWebCandidate(container) ? `http://${containerHost(container)}` : undefined;
}

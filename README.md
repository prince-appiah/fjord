# Fjord

[![CI](https://github.com/prince-appiah/fjord/actions/workflows/ci.yml/badge.svg)](https://github.com/prince-appiah/fjord/actions/workflows/ci.yml)
[![Open VSX](https://img.shields.io/open-vsx/v/prince-appiah/fjord?label=Open%20VSX)](https://open-vsx.org/extension/prince-appiah/fjord)
[![Open VSX downloads](https://img.shields.io/open-vsx/dt/prince-appiah/fjord?label=downloads)](https://open-vsx.org/extension/prince-appiah/fjord)
[![License: MIT](https://img.shields.io/github/license/prince-appiah/fjord)](LICENSE)
![VS Code ^1.100](https://img.shields.io/badge/VS%20Code-%5E1.100-007ACC)
![Platform: macOS](https://img.shields.io/badge/platform-macOS-lightgrey)

Manage Docker Compose projects and containers running on OrbStack from the VS Code sidebar.

Unofficial. Not affiliated with or endorsed by OrbStack.

[Website](https://tryfjord.vercel.app)

![Compose projects and their containers in the Fjord sidebar](media/screenshots/tree.png)

## Features

- Compose projects with their containers, updated live.
- Start, stop and restart a whole project or a single container.
- Container and project logs, and a container shell, in the integrated terminal.
- Open a project's compose file in the editor.
- Open a container at its `.orb.local` address.
- Start and stop OrbStack.

![Container actions menu with Stop, Restart, Show Logs, Open Shell and Open in Browser](media/screenshots/menu-options.png)

![Container logs in the integrated terminal](media/screenshots/logs.png)

![A project showing Stopping while its action runs](media/screenshots/loading-spinner.png)

## Install

Install from [Open VSX](https://open-vsx.org/extension/prince-appiah/fjord) in VSCodium and other editors that use that registry. In VS Code, download the `.vsix` from [Releases](https://github.com/prince-appiah/fjord/releases). In VS Code open the Extensions view, choose **… > Install from VSIX…** and pick the file.

## Requirements

- macOS with OrbStack installed.
- `orbctl` and `docker` on `PATH`.

Fjord always talks to OrbStack's engine through the `orbstack` Docker context, whatever context is active.

## Notes

- Open Shell uses `orbctl debug`, which needs OrbStack Pro. Without it, it falls back to `docker exec`.
- Stopping OrbStack stops every container.
- Dev servers may reject `.orb.local` hostnames until you allow them in their own configuration.

## Security

Report vulnerabilities privately. See [SECURITY.md](SECURITY.md).

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

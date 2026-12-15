# Fjord

Manage Docker Compose projects and containers running on OrbStack from the VS Code sidebar.

Unofficial. Not affiliated with or endorsed by OrbStack.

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

## Requirements

- macOS with OrbStack installed.
- `orbctl` and `docker` on `PATH`.

Fjord always talks to OrbStack's engine through the `orbstack` Docker context, whatever context is active.

## Notes

- Open Shell uses `orbctl debug`, which needs OrbStack Pro. Without it, it falls back to `docker exec`.
- Stopping OrbStack stops every container.
- Dev servers may reject `.orb.local` hostnames until you allow them in their own configuration.

## Development

```bash
pnpm install
pnpm run test:unit
```

Press F5 in VS Code to start an Extension Development Host with Fjord loaded.

## Contributing

Issues, ideas and pull requests are welcome.

## License

MIT

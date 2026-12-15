# Contributing

Ideas, bug reports and pull requests are welcome.

## Reporting

Use the issue templates for bugs and feature requests. Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## Development

```bash
pnpm install
pnpm test
pnpm run lint
```

Press F5 in VS Code to start an Extension Development Host with Fjord loaded. OrbStack is not needed to run the tests.

## Pull requests

- Keep each pull request to one change.
- Logic in `model.ts` and `store.ts` needs tests. They use Node's built-in test runner.
- `pnpm test` and `pnpm run lint` must pass.
- Comment only where the reason is not obvious from the code.
- Fjord has no runtime dependencies on purpose. Discuss one in an issue first.
- Larger features, such as Linux machines, need an issue before any code.

## Handling untrusted data

Names, labels and paths from containers and compose files are untrusted. Run commands with `execFile` or `spawn` and an argument array, never a shell string, and validate values before opening them.

## License

By contributing you agree that your work is released under the [MIT License](LICENSE).

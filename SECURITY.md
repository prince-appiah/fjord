# Security Policy

## Supported versions

Only the latest release receives security fixes.

## Reporting a vulnerability

Report privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Please do not open a public issue.

Include the Fjord version, what you found, and how to reproduce it. Reports are handled on a best-effort basis.

## Scope

Fjord runs `docker` and `orbctl` on your machine and acts on data that comes from containers and compose files, such as names, labels and file paths. That data is treated as untrusted. Reports about how Fjord handles it are in scope.

Vulnerabilities in OrbStack, Docker or VS Code themselves belong with their maintainers.

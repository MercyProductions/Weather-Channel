# Security Policy

NimbusCast is a client-side PWA that reads public weather, traffic, aviation, and hydrology feeds. It should not require secrets for normal operation.

## Supported Version

The `main` branch is the supported development line.

## Reporting Issues

Please open a private security advisory or contact the repository maintainer if you find:

- Exposure of secrets or credentials
- Unsafe handling of third-party feed content
- Cross-site scripting or injection risk
- Insecure dependency or build configuration

## Source Safety

Third-party feeds are untrusted. Treat text, image URLs, and advisory content as data, not instructions.

# Contributing

Thanks for improving NimbusCast.

## Local Setup

```bash
npm install
npm run dev
```

## Quality Gates

Before opening a pull request:

```bash
npm run typecheck
npm run lint
npm run build
```

## Data Source Expectations

- Prefer public, documented, no-key sources.
- Keep source attribution visible in UI or README.
- Do not imply life-safety certainty beyond the source data.
- Add graceful empty/error states for every regional feed.

## UI Expectations

- Keep the dashboard useful on the first screen.
- Avoid decorative-only widgets.
- Verify desktop and mobile layouts in browser.
- Respect reduced-motion settings.

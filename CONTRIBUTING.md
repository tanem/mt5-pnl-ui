# Contributing

Thanks for your interest. This is a small project — issues and PRs are
welcome.

## One-time setup

```bash
npm ci
```

## Running tests and checks

```bash
npm run dev          # local dev server (Vite, no CSP — see AGENTS.md)
npm test             # unit tests (Vitest)
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run verify       # build, then check the app in Chromium (first time: npx playwright install chromium)
```

`npm run verify` also writes a screenshot of each view to
`verify-results/screenshots/`. The
[verify skill](.claude/skills/verify-mt5-pnl-ui/SKILL.md) covers how to
look at the app with invented data, and what evidence a PR needs.

`npm run build` runs the typecheck and the production build; it also
injects the Content Security Policy into `dist/index.html` (dev mode does
not carry it — see [AGENTS.md](AGENTS.md)).

## Smoke-test against a real snapshot

Before merging a change that touches the decrypt pipeline or a view,
exercise it against a real exporter snapshot:

```bash
npm run build
npm run preview
```

Open the served URL, pick a real `snapshot.json.gz.age`, enter its
passphrase, and confirm the dashboard renders and the figures match what
`mt5-pnl-cli pnl`/`accounts` report for the same snapshot.

## Dependency updates

Dependencies are kept current by [Renovate](https://docs.renovatebot.com/) (config: [`renovate.json`](renovate.json), on top of the shared [renovate-config](https://github.com/tanem/renovate-config)), covering npm packages, GitHub Actions and the Node version in [`.nvmrc`](.nvmrc):

- Actions are pinned to commit SHAs (not mutable tags) for supply-chain integrity; Renovate keeps the SHA and its version comment current.
- Digest, minor, and patch updates auto-merge once CI passes; majors open a PR for review. Updates wait until a release is three days old, except security fixes.
- Lock file maintenance refreshes `package-lock.json` so transitive dependencies move to their newest in-range versions, security fixes included. These PRs do not auto-merge.
- Renovate checks direct dependencies against the [OSV](https://osv.dev/) vulnerability database and opens a fix PR when one has a known vulnerability. The Dependency Dashboard issue lists those advisories.

Don't hand-bump these versions — let Renovate's PRs flow through.

## Releasing

The `main` branch deploys automatically to GitHub Pages on every push via
[`deploy.yml`](.github/workflows/deploy.yml) — there is no separate
release or tag step.

## Conventions

See [`AGENTS.md`](AGENTS.md) — the canonical reference for coding style,
architectural rules, and gotchas (British/Commonwealth English, the
worker/store/selectors/views architecture, the mixed-currency guard, the
build-only CSP). Coding agents load it automatically (Claude Code via the
one-line `CLAUDE.md` import), but it reads as a normal project doc.

# ferik-workspace

An offline-first personal workspace: kanban boards, pages, notes, and a Pomodoro timer. Everything is stored locally in your browser (IndexedDB), and you can move your data between devices with a plain JSON export/import file.

Repository: <https://github.com/FerikHelix/ferik-workspace> — deployed to
<https://ferikhelix.github.io/ferik-workspace/>.

## Quick start

This project uses [Bun](https://bun.sh) as its package manager and script runner.

```bash
bun install
bun run dev        # start the dev server
bun run build      # build the static site into dist/
bun run preview    # preview the production build
bun run typecheck  # Astro + TypeScript checks
bun run test       # Vitest unit/component tests
bun run test:e2e   # Playwright end-to-end tests against the built site
```

Install the Playwright browser once if needed: `bunx playwright install chromium`.

CI (`.github/workflows/ci.yml`) runs typecheck, Vitest, production build, and Playwright against
the built site served under `/repo-preview/`.

## Configuration

The build reads two environment variables:

| Variable    | Default                    | Purpose |
| ----------- | -------------------------- | ------- |
| `SITE_URL`  | `https://example.github.io` | Canonical site origin for metadata and PWA |
| `BASE_PATH` | `/`                         | Subpath for GitHub Pages (e.g. `/ferik-workspace/`) |

```bash
SITE_URL=https://user.github.io BASE_PATH=/ferik-workspace/ bun run build
```

## Deploying to GitHub Pages

Push to `main`. The workflow in `.github/workflows/deploy.yml` installs dependencies with Bun, resolves the Pages URL/base path, builds the site with the right `SITE_URL` and `BASE_PATH`, emits `.nojekyll`, and deploys the `dist/` artifact. It is configured for `https://FerikHelix.github.io/ferik-workspace/` (`SITE_URL=https://FerikHelix.github.io`, `BASE_PATH=/ferik-workspace/`). For a custom domain set the Pages base path to `/` and the site URL to your domain.

## Design tokens and visual pass

Design tokens live in `src/styles/tokens.css` (warm paper light palette, dark token values, and
per-space accents). The final visual/token audit is recorded in `docs/visual-pass.md`.

## Known limitations

- Data is device-local: it lives in the browser profile that created it. Use Export to back up or move it. Clearing site data removes the workspace.
- No image uploads in the editor; pasted or dropped images are ignored with a notice.
- Routing is hash-based (`#/s/<spaceId>/<tool>`) so the app works on static hosting without rewrites. URLs are not server-indexable.
- No accounts, sync, or collaboration.

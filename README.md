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

Design tokens live in `src/styles/tokens.css` (clean neutral white light palette, true dark palette,
and per-space accents). Users can switch between System, Light, and Dark themes from the top bar or
app menu. The final visual/token audit is recorded in `docs/visual-pass.md`.

## Known limitations

- Data is device-local: it lives in the browser profile that created it. Use Export to back up or move it. Clearing site data removes the workspace.
- No image uploads in the editor; pasted or dropped images are ignored with a notice.
- Routing is hash-based (`#/s/<spaceId>/<tool>`) so the app works on static hosting without rewrites. URLs are not server-indexable.
- No accounts, sync, or collaboration.

## OpenSpec lightweight template

This repository also ships a thin orchestration layer on top of the original
OpenSpec `spec-driven` workflow. It adds rules, not artifacts: the proposal,
delta specs, optional design, and tasks stay exactly as OpenSpec defines them.

| | Original OpenSpec | This template |
| --- | --- | --- |
| Source of truth | `openspec/` schema and artifacts | Same |
| Artifacts | proposal, specs, design, tasks | Same |
| Project rules | Optional `config.yaml` | Required context placeholder + per-artifact rules |
| Orchestration | Agent-dependent | Explicit roles, waves, and handoff format in `AGENTS.md` |
| Approval | Recommended | Hard gate after `propose` |
| Verification | Optional | Mandatory before `archive`; separate verifier on M/L |
| Cost | Baseline | Small; no new skills, schema, or dependencies |

### Use it in a project

1. Copy these three files into the target project:
   - `openspec/config.yaml`
   - `AGENTS.md`
   - `.opencode/agents/verifier.md`
2. Fill in the `context` block in `openspec/config.yaml` with the project's
   tech stack, conventions, and test commands. Do not leave the placeholder.
3. Run the workflow: `explore` (optional) -> `propose` -> **user approval** ->
   `apply` -> `verify` -> `archive`.

This `README.md` is documentation for the template, not one of the three files
to copy.

### Risk tiers

Every change is assigned a tier in its proposal, so process weight matches
risk. **S (small)** changes use only a proposal and tasks, skip design, and run
in one agent. **M (medium)** changes use the full workflow and a separate
verifier at the end. **L (large or risky)** changes also require an ADR and
review by another model or agent. When in doubt, choose the higher tier.

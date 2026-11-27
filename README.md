# Pianta

Pianta is a browser-based architecture diagram editor, an alternative to Draw.io. Diagrams are plain `.pianta.yaml` files: the code panel and the canvas edit the same model. It is a static web app, to be served from `pianta.tanis.codes`.

## Structure

| Path | Contents |
| --- | --- |
| `packages/core` | Diagram model, Zod schema, YAML parsing and serialization. No React and no DOM, so the web app, a future CLI and an MCP server can share it. |
| `apps/web` | The editor: React, Vite and React Flow (`@xyflow/react`), state in Zustand. |

## Commands

The commands run from the repository root:

```bash
npm install
npm run dev        # editor at http://localhost:5173
npm test           # core tests (Vitest)
npm run typecheck
npm run build      # static output in apps/web/dist
```

## Deployment

`npm run build` produces a fully static site in `apps/web/dist`, served from Cloudflare Pages at `pianta.tanis.codes`. The Pages project uses:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `apps/web/dist` |
| Root directory | repository root |
| Node.js version | 24 (`NODE_VERSION=24`) |

`apps/web/public/_headers` sets long-lived caching for hashed assets and no caching for `index.html`, the service worker and the manifest.

The app is an installable PWA: a service worker precaches the shell, the fonts and the ELK layout worker, so the editor works offline. Drafts live in IndexedDB.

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

`npm run build` produces a fully static site in `apps/web/dist`, intended for Cloudflare Pages (build command `npm run build`, output directory `apps/web/dist`).

# Pianta

Pianta is a browser-based architecture diagram editor, an alternative to Draw.io. Diagrams are plain `.pianta.yaml` files: the code panel and the canvas edit the same model. It is a static web app, to be served from `pianta.tanis.codes`.

## Structure

| Path | Contents |
| --- | --- |
| `packages/core` | Everything that does not need a browser: the schema, YAML parsing and serialization, edit operations, the component catalog and shapes, the SVG renderer, layout input and output for ELK, share links, and the draw.io and Mermaid importers and exporters. No React and no DOM, so a CLI and an MCP server can share it and render exactly what the editor shows. |
| `apps/web` | The editor: React, Vite and React Flow, state in Zustand, CodeMirror for the code panel, Radix for menus and dialogs. |

## The .pianta.yaml format

A diagram is a YAML document. The editor writes keys in a fixed order, so edits never reshuffle the file. The node and edge keys marked as from the design come from the Pianta Artifact; the rest were added while building the editor.

```yaml
pianta: 1
title: pedidos-openshift
legend: bottom-left
nodes:
  - id: shop-api
    type: k8s.namespace
    x: 280
    y: 40
    w: 480
    h: 340
  - id: pedidos
    type: app.microservice
    label: Pedidos
    sub: orders-svc
    in: shop-api
    x: 40
    y: 56
edges:
  - from: pedidos
    to: postgres
    kind: data
    both: true
    anim: packets
    label: SQL
```

| Key | Where | Values | Origin |
| --- | --- | --- | --- |
| `pianta` | document | `1`, the format version | added |
| `title` | document | diagram name, also the file name | added |
| `legend` | document | `bottom-left` or `top-right`; absent means no legend | added |
| `id` | node | letters, digits, `_` and `-`; unique | design |
| `type` | node | component id such as `app.microservice` (see the library) | design |
| `label`, `sub` | node | title and subtitle | design |
| `in` | node | id of the container the node is nested in | design |
| `layer` | node | free text, stored only for now | design |
| `link` | node | URL | added |
| `x`, `y` | node | position in px, relative to the container when `in` is set | added |
| `w`, `h` | node | size in px; defaults depend on the type | added |
| `collapsed` | container | `true` shows a summary card | added |
| `from`, `to` | edge | node ids | design |
| `kind` | edge | `sync`, `data`, `event`, `security`, `observability`, `network`, `neutral` | design |
| `both` | edge | `true` puts the end marker at both ends | design |
| `start`, `end` | edge | `filled`, `open`, `dot`, `diamond`, `none` | added |
| `style` | edge | `solid`, `dashed`, `dotted`, `thick`, `thin` | design |
| `anim` | edge | `none`, `flow`, `packets`, `pulse` | design |
| `route` | edge | `orthogonal` (default), `straight`, `curve` | added |
| `label` | edge | text on the line | design |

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

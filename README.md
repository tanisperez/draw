# Draw

Draw is a browser-based architecture diagram editor, an alternative to draw.io. Diagrams are plain `.draw.yaml` files: the code panel and the canvas edit the same model. It is a static web app, to be served from `draw.tanis.codes`.

## Structure

| Path | Contents |
| --- | --- |
| `packages/core` | Everything that does not need a browser: the schema, YAML parsing and serialization, edit operations, the component catalog and shapes, the SVG renderer, layout input and output for ELK, share links, and the draw.io and Mermaid importers and exporters. No React and no DOM, so a CLI and an MCP server can share it and render exactly what the editor shows. |
| `packages/cli` | The `draw` command line and MCP server for agents such as Claude Code. Runs on Node 24 straight from the TypeScript sources. |
| `apps/web` | The editor: React, Vite and React Flow, state in Zustand, CodeMirror for the code panel, Radix for menus and dialogs. |

## The .draw.yaml format

A diagram is a YAML document. The editor writes keys in a fixed order, so edits never reshuffle the file. The node and edge keys marked as from the design come from the design Artifact (still titled Pianta, the project's first name); the rest were added while building the editor.

```yaml
draw: 1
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
| `draw` | document | `1`, the format version | added |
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

## Google Drive

Drive support runs entirely in the browser with Google Identity Services and the Drive REST API; there is no backend. It stays off until a client ID is configured.

1. In Google Cloud Console, enable the Google Drive API and the Google Picker API.
2. Create an OAuth client ID of type "Web application" with the authorized JavaScript origins `https://draw.tanis.codes` and `http://localhost:5173`. The consent screen only needs the `drive.file` scope, which Google does not review: Draw only sees the files it creates or the ones opened with it.
3. For the Picker, create an API key restricted to the Picker API and the same origins, and note the project number.
4. Add them as repository variables `GOOGLE_CLIENT_ID`, `GOOGLE_API_KEY` and `GOOGLE_APP_ID` (Settings, Secrets and variables, Actions, Variables). For local development, copy `apps/web/.env.example` to `apps/web/.env.local`.

Access tokens last one hour and a static site gets no refresh token. Google's renewal needs a popup, which browsers only allow during a click, so the editor renews the token on the first click in its last five minutes (the popup closes by itself). After a reload, or if the token expires without a click, the save badge asks to connect again. Every change is saved to the local draft first and uploaded a few seconds later; offline, uploads wait for the connection. If Drive has a newer version than the one being edited, the editor asks whether to keep this copy, use Drive's or save this one as a copy.

## Command line and MCP server

The CLI renders exactly what the editor shows, because both use the core renderer. PNG output uses resvg with the system fonts (Geist when it is installed).

```bash
npm run draw -- check diagram.draw.yaml
npm run draw -- render diagram.draw.yaml -o diagram.png --theme dark --legend bottom-left
npm run draw -- render diagram.draw.yaml -o diagram.svg
npm run draw -- layout diagram.draw.yaml --in shop-api
npm run draw -- import legacy.drawio -o legacy.draw.yaml
npm run draw -- import ./k8s          # Kubernetes or OpenShift manifests
npm run draw -- import ./infra        # Terraform .tf files
```

`render` also writes `.drawio` and `.mmd` (Mermaid). `draw mcp` starts an MCP server over stdio with five tools: `render_diagram` (returns a PNG to look at), `validate_diagram`, `apply_patch` (small operations such as `add_node` or `update_edge`, written to the file), `list_components` and `import_source`. The repository's `.mcp.json` registers it for Claude Code.

## Deployment

`npm run build` produces a fully static site in `apps/web/dist`, published on GitHub Pages at `draw.tanis.codes`. The workflow in `.github/workflows/deploy.yml` checks every push and pull request (types, lint, tests and build) and deploys `main`. `make deploy` runs it again without a new commit. The custom domain and HTTPS are set in the repository's Pages settings, with the build source set to GitHub Actions.

GitHub Pages does not take custom cache headers; the service worker keeps the app up to date on its own.

The app is an installable PWA: a service worker precaches the shell, the fonts and the ELK layout worker, so the editor works offline. Drafts live in IndexedDB.

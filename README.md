# Draw

Draw is a browser-based architecture diagram editor, an alternative to draw.io. Diagrams are plain `.draw.yml` files: the code panel and the canvas edit the same model. It is a static web app, to be served from `draw.tanis.codes`.

## Structure

| Path | Contents |
| --- | --- |
| `packages/core` | Everything that does not need a browser: the schema, YAML parsing and serialization, edit operations, the component catalog and shapes, the SVG renderer, layout input and output for ELK, share links, and the draw.io and Mermaid importers and exporters. No React and no DOM, so a CLI and an MCP server can share it and render exactly what the editor shows. |
| `packages/cli` | The `draw` command line and MCP server for agents such as Claude Code. Runs on Node 24 straight from the TypeScript sources. |
| `apps/web` | The editor: React, Vite and React Flow, state in Zustand, CodeMirror for the code panel, Radix for menus and dialogs. |

## The .draw.yml format

A diagram is a YAML document. The editor writes keys in a fixed order, so edits never reshuffle the file. The node and edge keys marked as from the design come from the design Artifact; the rest were added while building the editor.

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
| `theme` | document | `light`, `dark`, `blueprint` or `print` draw the canvas and the exports in that theme. Absent, the canvas follows the app theme. `neon` also follows the app theme (or the export theme) and turns the glow on for every node and edge | design |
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
| `tab` | `scheme.panel`, `scheme.card` | text of the title tab | design |
| `color` | `scheme.*` | `gray`, `indigo` (default), `green`, `amber`, `red`, `teal`, `blue`, `purple` | design |
| `border` | `scheme.*` | `solid` (default) or `dashed` | design |
| `glow` | node | `true` draws a soft halo in the node's color; default on with `theme: neon`, off otherwise | added |
| `from`, `to` | edge | node ids | design |
| `kind` | edge | `sync`, `data`, `event`, `security`, `observability`, `network`, `neutral` | design |
| `both` | edge | `true` puts the end marker at both ends | design |
| `start`, `end` | edge | `filled` (default end), `open`, `block`, `dot`, `circle`, `diamond`, `diamond-open`, `one`, `many`, `none` | added |
| `width` | edge | line width in px, default 2; the head measures 8 + 3 × width | added |
| `dash` | edge | `solid` (default), `dashed`, `dotted` | added |
| `head` | edge | `small`, `auto` (default), `large` | added |
| `color` | edge | one of the 8 tones; without it the line takes the color of its `kind` | added |
| `glow` | edge | `true` lights the line, its heads and its label; default on with `theme: neon` | added |
| `style` | edge | older field, still read: `dashed` and `dotted` set the dash, `thick` is width 3.5, `thin` is 1.25 | design |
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
npm run e2e -w @draw/web   # end-to-end tests with Playwright, after the build
```

## Google Drive

Drive support runs entirely in the browser with Google Identity Services and the Drive REST API; there is no backend. It stays off until a client ID is configured. Setting it up is described in "Running Draw on another server", step 3.

Access tokens last one hour and a static site gets no refresh token. Google's renewal needs a popup, which browsers only allow during a click, so the editor renews the token on the first click in its last five minutes (the popup closes by itself). After a reload, or if the token expires without a click, the save badge asks to connect again. Every change is saved to the local draft first and uploaded a few seconds later; offline, uploads wait for the connection. If Drive has a newer version than the one being edited, the editor asks whether to keep this copy, use Drive's or save this one as a copy.

### What protects the Google credentials

The client ID, the API key and the project number end up in the JavaScript bundle, so anyone can read them. That is expected for a browser app, and none of them is a secret. Two settings in Google Cloud keep them from being misused:

- **The OAuth client's authorized JavaScript origins.** Google only opens the sign-in popup for pages served from those origins. Another site that copies the client ID cannot get a token for it.
- **The API key restrictions.** The key is limited to the Picker API and to HTTP referrers of the allowed origins. Browsers always send the real referrer, so other websites cannot use it. A script outside a browser can fake the header, but the key only gives access to the Picker, which shows nothing without the user's own token.

The `drive.file` scope limits the damage further: a token only reaches the files Draw created or the user opened with it.

## Running Draw on another server

Draw is a static site. Any web server or static host can serve it: nginx, Caddy, Netlify, Cloudflare Pages or GitHub Pages in a fork.

1. **Build.** With Node 24, run `npm ci` and `npm run build` from the repository root. The site is in `apps/web/dist`.
2. **Serve it at the root of a domain over HTTPS**, for example `https://draw.example.com/`. The PWA manifest and the service worker expect the root path, and browsers only register a service worker over HTTPS (or on `localhost`). No rewrite rules are needed: share links keep the diagram in the URL fragment.
3. **Google Drive (optional).** Without this step the editor works the same, with local files and drafts only.
   1. In the [Google Cloud Console](https://console.cloud.google.com/), create a project, or pick one, and note its project number (on the project's dashboard).
   2. In APIs and services, Library, enable the **Google Drive API** and the **Google Picker API**.
   3. In APIs and services, OAuth consent screen, set up the app name and support email, and add the `https://www.googleapis.com/auth/drive.file` scope. Google does not review this scope. While the app is in testing mode, only the test users listed there can sign in; publish it to open it to every Google account.
   4. In APIs and services, Credentials, create an **OAuth client ID** of type "Web application". Under authorized JavaScript origins, add the site's origin (`https://draw.example.com`) and `http://localhost:5173` for development. No redirect URI is needed.
   5. In the same page, create an **API key**. In its settings, under application restrictions, choose "Websites" and add `https://draw.example.com/*` and `http://localhost:5173/*`. Under API restrictions, choose "Restrict key" and select only the Google Picker API.
   6. Build with the three values as environment variables: `VITE_GOOGLE_CLIENT_ID` (the client ID), `VITE_GOOGLE_API_KEY` (the API key) and `VITE_GOOGLE_APP_ID` (the project number). For local development they go in `apps/web/.env.local`, copied from `apps/web/.env.example`. In a fork deployed with the included workflow, they are the repository variables `GOOGLE_CLIENT_ID`, `GOOGLE_API_KEY` and `GOOGLE_APP_ID` (Settings, Secrets and variables, Actions, Variables).

A real example: the site is `https://draw.example.com`. After step 3, the build gets `VITE_GOOGLE_CLIENT_ID=1234-abc.apps.googleusercontent.com`, the API key and `VITE_GOOGLE_APP_ID=1234`. The File menu then shows "Guardar en Google Drive", and the first save asks the user to sign in with Google.

## Command line and MCP server

The CLI renders exactly what the editor shows, because both use the core renderer. PNG output uses resvg with the system fonts (Geist when it is installed).

```bash
npm run draw -- check diagram.draw.yml
npm run draw -- render diagram.draw.yml -o diagram.png --theme dark --legend bottom-left
npm run draw -- render diagram.draw.yml -o diagram.svg
npm run draw -- layout diagram.draw.yml --in shop-api
npm run draw -- import legacy.drawio -o legacy.draw.yml
npm run draw -- import ./k8s          # Kubernetes or OpenShift manifests
npm run draw -- import ./infra        # Terraform .tf files
```

`render` also writes `.drawio` and `.mmd` (Mermaid). `draw mcp` starts an MCP server over stdio with five tools: `render_diagram` (returns a PNG to look at), `validate_diagram`, `apply_patch` (small operations such as `add_node` or `update_edge`, written to the file), `list_components` and `import_source`. The repository's `.mcp.json` registers it for Claude Code.

## Deployment

`npm run build` produces a fully static site in `apps/web/dist`, published on GitHub Pages at `draw.tanis.codes`. The workflow in `.github/workflows/deploy.yml` checks every push and pull request (types, lint, tests and build) and deploys `main`. `make deploy` runs it again without a new commit. The custom domain and HTTPS are set in the repository's Pages settings, with the build source set to GitHub Actions.

GitHub Pages does not take custom cache headers; the service worker keeps the app up to date on its own.

The app is an installable PWA: a service worker precaches the shell, the fonts and the ELK layout worker, so the editor works offline. Drafts live in IndexedDB.

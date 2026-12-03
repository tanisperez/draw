# Draw: notes for agents

## Design

The design lives in the claude.ai Artifact "Draw": https://claude.ai/artifact/W1stybqUQ48AUnQc5HBvYk

UI changes are designed in that Artifact first; its artboards are grouped into pages, one per area. Read the relevant artboard from the Artifact, never a local copy. Key artboards: `Editor-claro` and `Editor-oscuro` (editor layout), `Editor-movil` (editor on phones), `Menu-contextual`, `Flechas`, `Enrutado-manual` and `Formas-basicas` (0.5.0), `Guias-alineacion` (0.6.0), `Formas-base`, `Formas-datos` and `Conectores` (shapes and edges), `Enrutado-contenedores` (routing and nesting), `Archivo-exportacion`, `Generar-vistas`, `Importar-compartir`, `Plantillas-presentacion`, `Google-Drive`, `Inicio` and `Aviso-novedades` (features).

The visual language comes from the Telaio design system. `apps/web/src/styles/tokens.css` holds its tokens as CSS variables, light and dark, switched with `prefers-color-scheme`.

## Architecture

- `packages/core` must stay free of React and DOM APIs. Model, schema, importers, layout and SVG rendering belong there.
- Canvas nodes are drawn in plain SVG with `<text>` labels, never HTML, so the core SVG renderer can produce the same output.
- Responsive layout is done in CSS (grid and media queries), never by measuring the window in JavaScript.
- Mobile first: base styles target a phone (375px wide) and `min-width` media queries add the wider layouts. Phone use is occasional, but every screen and dialog must look right and stay usable there: no overflowing text, nothing wider than the viewport. On touch screens (`pointer: coarse`) every control is at least 32px tall; the block at the end of `app.css` raises the size tokens for that. Check new UI at 320px and 375px before calling it done. Older desktop-first `max-width` blocks stay as they are until they are touched.

## Stack

| Piece | Choice |
| --- | --- |
| Canvas | React Flow (`@xyflow/react` 13) with nodes drawn by the core SVG renderer |
| State | Zustand; undo keeps whole immutable diagrams (structural sharing) |
| Format | YAML (`yaml`) validated with Zod 4 |
| Autolayout | ELK.js in a Web Worker; core builds the graph and applies the result |
| Code panel | CodeMirror 6 |
| Menus and dialogs | Radix (`radix-ui`) with Telaio tokens as CSS variables |
| Offline | PWA with `vite-plugin-pwa`; drafts in IndexedDB (`idb-keyval`) |
| Hosting | GitHub Pages (draw.tanis.codes), static output in `apps/web/dist`, deployed by `.github/workflows/deploy.yml`; self-hosting steps in the README |

Pending work is tracked in the GitHub milestones.

## Notes for React Flow 13

- Change handlers receive a changeset: `changes.applyTo(nodes)`.
- A numeric `fitView` padding is read as pixels; the editor uses `'8%'`.
- The attribution stays visible, as its authors ask for use without React Flow Pro.

## Conventions

- Code, comments, docs and commits in English. UI strings in Spanish, as in the design.
- Releases follow the GitHub milestone workflow.

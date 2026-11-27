# Pianta: notes for agents

## Design

The design lives in the claude.ai Artifact "Pianta": https://claude.ai/artifact/W1stybqUQ48AUnQc5HBvYk

UI changes are designed in that Artifact first. Read the relevant artboard from the Artifact, never a local copy. Key artboards: `Editor-claro` and `Editor-oscuro` (editor layout), `Formas-base`, `Formas-datos` and `Conectores` (shapes and edges), `Enrutado-contenedores` (routing and nesting), `Archivo-exportacion`, `Generar-vistas`, `Importar-compartir`, `Plantillas-presentacion` and `Google-Drive` (features).

The visual language comes from the Telaio design system. `apps/web/src/styles/tokens.css` holds its tokens as CSS variables, light and dark, switched with `prefers-color-scheme`.

## Architecture

- `packages/core` must stay free of React and DOM APIs. Model, schema, importers, layout and SVG rendering belong there.
- Canvas nodes are drawn in plain SVG with `<text>` labels, never HTML, so the core SVG renderer can produce the same output.
- Responsive layout is done in CSS (grid and media queries), never by measuring the window in JavaScript.

## Planned stack (not built yet)

ELK.js in a Web Worker for autolayout, CodeMirror 6 for the code panel, Radix for menus and dialogs, undo with patches, PWA with `vite-plugin-pwa` and IndexedDB for offline drafts, Google Drive through Google Identity Services and the REST API, hosting on Cloudflare Pages.

## Conventions

- Code, comments, docs and commits in English. UI strings in Spanish, as in the design.
- Releases follow the GitHub milestone workflow.

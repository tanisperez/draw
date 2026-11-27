.DEFAULT_GOAL := help

.PHONY: help install run dev preview build test typecheck lint check cli mcp deploy clean

help:
	@echo "Usage: make [target]"
	@echo ""
	@echo "  install    Install dependencies (npm workspaces)"
	@echo "  run        Start the editor dev server on http://localhost:5173"
	@echo "  dev        Same as run"
	@echo "  preview    Build and serve the static site on http://localhost:4173"
	@echo "  build      Build the static site into apps/web/dist"
	@echo "  test       Run all tests (core and CLI)"
	@echo "  typecheck  Type-check every package"
	@echo "  lint       Run oxlint on the web app"
	@echo "  check      typecheck, lint, test and build, as CI does"
	@echo "  cli        Run the draw CLI: make cli ARGS='check diagram.draw.yaml'"
	@echo "  mcp        Start the MCP server over stdio"
	@echo "  deploy     Run the GitHub Pages workflow for main (draw.tanis.codes)"
	@echo "  clean      Remove build output and caches"

install:
	npm install

run:
	npm run dev

dev: run

preview: build
	npm run preview

build:
	npm run build

test:
	npm test

typecheck:
	npm run typecheck

lint:
	npm run lint

check: typecheck lint test build

cli:
	node packages/cli/src/main.ts $(ARGS)

mcp:
	node packages/cli/src/main.ts mcp

# Pushing to main deploys too; this runs the workflow without a new commit.
deploy:
	gh workflow run deploy.yml --ref main
	@echo "Follow it with: gh run watch"

clean:
	rm -rf apps/web/dist apps/web/node_modules/.tmp node_modules/.vite

import { defineConfig } from 'rolldown'
import pkg from './package.json' with { type: 'json' }

/**
 * Bundles the CLI and @draw/core into one JavaScript file for npm: Node does not
 * strip TypeScript types inside node_modules, so the published package cannot
 * ship the sources. Runtime dependencies stay external and are installed by npm.
 */
export default defineConfig({
  input: 'src/main.ts',
  platform: 'node',
  external: (id) => Object.keys(pkg.dependencies).some((dep) => dep !== '@draw/core' && (id === dep || id.startsWith(`${dep}/`))),
  output: { file: 'dist/draw.js', format: 'esm' },
})

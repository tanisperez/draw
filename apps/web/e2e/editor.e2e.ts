import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const nodes = (page: Page) => page.locator('.react-flow__node')
const code = (page: Page) => page.getByLabel('Código YAML del diagrama')

/** Replaces the whole YAML in the code panel, opening it first if needed. */
async function typeYaml(page: Page, yaml: string) {
  if (!(await code(page).isVisible())) await page.getByRole('button', { name: 'Código' }).click()
  await code(page).click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Delete')
  await page.keyboard.insertText(yaml)
}

const twoNodes = `draw: 1
title: e2e
nodes:
  - id: api
    type: k8s.pod
    label: API
    x: 0
    y: 0
  - id: db
    type: data.postgres
    label: Base
    x: 300
    y: 0
edges:
  - from: api
    to: db
`

test.beforeEach(async ({ page }) => {
  // Without the File System Access API the editor falls back to downloads and a file input,
  // which Playwright can drive; the native pickers it cannot.
  await page.addInitScript(() => {
    const global = globalThis as { showSaveFilePicker?: unknown; showOpenFilePicker?: unknown }
    delete global.showSaveFilePicker
    delete global.showOpenFilePicker
  })
  await page.goto('/')
  await expect(nodes(page).first()).toBeVisible()
})

test('shows the version in the status bar', async ({ page }) => {
  await expect(page.locator('.statusbar-version')).toHaveText(/^v\d+\.\d+\.\d+$/)
})

test('adds a component from the library', async ({ page }) => {
  const library = page.getByRole('complementary', { name: 'Biblioteca' })
  const before = await nodes(page).count()
  // Esquema starts open; the other categories start collapsed.
  await expect(library.getByRole('button', { name: /^Esquema/ })).toHaveAttribute('aria-expanded', 'true')
  const kubernetes = library.getByRole('button', { name: /^Kubernetes y OpenShift/ })
  await expect(kubernetes).toHaveAttribute('aria-expanded', 'false')
  await kubernetes.click()
  await library.getByRole('button', { name: 'Pod', exact: true }).click()
  await expect(nodes(page)).toHaveCount(before + 1)
})

test('the code panel drives the canvas, with undo and redo', async ({ page }) => {
  await typeYaml(page, twoNodes)
  await expect(nodes(page)).toHaveCount(2)
  await expect(page.locator('.react-flow__edge')).toHaveCount(1)
  await expect(page.getByLabel('Nombre del diagrama')).toHaveValue('e2e')

  await page.getByLabel('Nombre del diagrama').fill('renamed')
  await expect(code(page)).toContainText('title: renamed')
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByLabel('Nombre del diagrama')).toHaveValue('e2e')
  await page.getByRole('button', { name: 'Rehacer' }).click()
  await expect(page.getByLabel('Nombre del diagrama')).toHaveValue('renamed')
})

test('saves a .draw.yml file and opens it again', async ({ page }) => {
  await typeYaml(page, twoNodes)
  await expect(nodes(page)).toHaveCount(2)

  await page.getByRole('button', { name: 'Menú Archivo' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /^Guardar (Ctrl|⌘)/ }).click()])
  expect(download.suggestedFilename()).toBe('e2e.draw.yml')
  const saved = await readFile(await download.path(), 'utf8')
  expect(saved).toContain('title: e2e')

  await page.getByRole('button', { name: 'Menú Archivo' }).click()
  await page.getByRole('menuitem', { name: 'Nuevo diagrama' }).click()
  await expect(nodes(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Menú Archivo' }).click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /^Abrir…/ }).click()])
  await chooser.setFiles({ name: 'e2e.draw.yml', mimeType: 'application/yaml', buffer: Buffer.from(saved) })
  await expect(nodes(page)).toHaveCount(2)
})

for (const [format, extension] of [['SVG', 'svg'], ['PNG', 'png']] as const) {
  test(`exports to ${format}`, async ({ page }) => {
    await page.getByRole('button', { name: 'Exportar' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: format, exact: true }).click()
    const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: `Descargar ${format}` }).click()])
    expect(download.suggestedFilename()).toMatch(new RegExp(`\\.${extension}$`))
    const bytes = await readFile(await download.path())
    if (extension === 'svg') expect(bytes.toString('utf8')).toContain('<svg')
    else expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG')
  })
}

test('a share link opens the diagram in the viewer', async ({ page, context }) => {
  await typeYaml(page, twoNodes)
  await expect(nodes(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Compartir' }).click()
  const link = page.getByLabel('Enlace para compartir')
  await expect(link).toHaveValue(/#/)
  const url = await link.inputValue()

  const viewer = await context.newPage()
  await viewer.goto(url)
  await expect(viewer.locator('.viewer-title')).toHaveText('e2e')
  await expect(viewer.locator('.react-flow__node')).toHaveCount(2)
})

test('the release notice shows once per version', async ({ page }) => {
  const notice = page.locator('.release-notice')
  await expect(notice).toContainText(/Novedades de la \d+\.\d+\.\d+/)
  await notice.getByRole('button', { name: 'Cerrar el aviso' }).click()
  await expect(notice).toHaveCount(0)
  await page.reload()
  await expect(nodes(page).first()).toBeVisible()
  await expect(notice).toHaveCount(0)
})

test('the home screen lists a saved file and opens it again', async ({ page }) => {
  await typeYaml(page, twoNodes)
  await expect(nodes(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Menú Archivo' }).click()
  await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /^Guardar (Ctrl|⌘)/ }).click()])

  await page.getByRole('button', { name: 'Menú Archivo' }).click()
  await page.getByRole('menuitem', { name: 'Nuevo diagrama' }).click()
  await expect(nodes(page)).toHaveCount(0)

  await page.getByTitle('Inicio: recientes y diagramas nuevos').click()
  const home = page.getByRole('dialog', { name: 'Draw' })
  await expect(home.getByRole('heading', { name: 'Nuevo diagrama' })).toBeVisible()
  await home.getByRole('button', { name: 'Fijar e2e' }).click()
  await home.getByRole('button', { name: /^Fijados/ }).click()
  await home.getByRole('button', { name: /e2e/ }).first().click()
  await expect(home).toHaveCount(0)
  await expect(nodes(page)).toHaveCount(2)
  await expect(page.getByLabel('Nombre del diagrama')).toHaveValue('e2e')
})

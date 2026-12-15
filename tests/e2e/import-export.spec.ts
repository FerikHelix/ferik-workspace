import { expect, test, type Page } from '@playwright/test';
import { createBoard, gotoApp, openTool } from './helpers';
import { makeEnvelope, makeLegacyV0Envelope } from './fixtures';

type FilePayload = { name: string; mimeType: string; buffer: Buffer };

async function importViaKeyboard(page: Page, payload: FilePayload) {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.keyboard.press('Control+K');
  await page.getByTestId('command-input').fill('Import workspace');
  await expect(page.getByTestId('command-item-action-import')).toBeVisible();
  await expect(page.locator('[data-command-id]')).toHaveCount(1);
  await page.getByTestId('command-input').press('Enter');
  const chooser = await chooserPromise;
  await chooser.setFiles(payload);
}

test('import rejects malformed, wrong-shape, and newer files with clear errors and no data change', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'Existing Board');

  const attempt = async (payload: FilePayload) => {
    const chooserPromise = page.waitForEvent('filechooser');
    await page.keyboard.press('Control+K');
    await page.getByTestId('command-input').fill('Import workspace');
    await expect(page.getByTestId('command-item-action-import')).toBeVisible();
    await expect(page.locator('[data-command-id]')).toHaveCount(1);
    await page.getByTestId('command-input').press('Enter');
    const chooser = await chooserPromise;
    await chooser.setFiles(payload);
  };

  await attempt({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ not valid json'),
  });
  await expect(page.getByTestId('toast-error').last()).toContainText(/not a valid workspace export/i);
  await expect(page.getByTestId('import-preview-dialog')).toHaveCount(0);

  await attempt({
    name: 'wrong.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ hello: 'world' })),
  });
  await expect(page.getByTestId('toast-error').last()).toContainText(/not a valid workspace export/i);

  await attempt({
    name: 'newer.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        app: 'ferik-workspace',
        schemaVersion: 99,
        exportedAt: new Date().toISOString(),
        spaces: [],
      }),
    ),
  });
  await expect(page.getByTestId('toast-error').last()).toContainText(/newer version/i);

  await expect(page.locator('[data-testid^="board-tab-"]').filter({ hasText: 'Existing Board' })).toBeVisible();
  await expect(page.getByTestId('import-preview-dialog')).toHaveCount(0);
});

test('import preview shows per-space counts and cancel leaves data unchanged', async ({ page }) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'Local Board');
  const envelope = makeEnvelope([
    { id: 's-one', name: 'Space One', accent: 'moss', description: 'First' },
    { id: 's-two', name: 'Space Two', accent: 'indigo', withData: false },
  ]);
  await importViaKeyboard(page, {
    name: 'preview.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(envelope)),
  });
  const dialog = page.getByTestId('import-preview-dialog');
  await expect(dialog).toBeVisible();
  const rows = dialog.getByTestId('import-preview-space');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('Space One');
  await expect(rows.nth(0)).toContainText('1');
  await expect(dialog.getByTestId('import-preview-totals')).toContainText('2');
  await expect(dialog).toContainText('Replace workspace');
  await expect(dialog).toContainText('Add as new spaces');
  await dialog.getByTestId('import-cancel').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('[data-testid^="space-item-"]')).toHaveCount(1);
  await expect(page.getByTestId('active-space-name')).toHaveText('Personal');
  await expect(page.locator('[data-testid^="board-tab-"]').filter({ hasText: 'Local Board' })).toBeVisible();
});

test('add as new spaces suffixes collisions, preserves existing data, and round-trips rich content', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'Existing Local Board');

  const envelope = makeEnvelope([
    { id: 's-personal', name: 'Personal', accent: 'clay' },
    { id: 's-project', name: 'Project X', accent: 'plum' },
  ]);
  await importViaKeyboard(page, {
    name: 'roundtrip.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(envelope)),
  });
  const dialog = page.getByTestId('import-preview-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('import-preview-space')).toHaveCount(2);
  await dialog.getByTestId('import-add').click();
  await expect(dialog).toBeHidden();

  // Collision suffixed; existing data preserved.
  const spaceItems = page.locator('[data-testid^="space-item-"]');
  await expect(spaceItems).toHaveCount(3);
  await expect(spaceItems.filter({ hasText: 'Personal (imported)' })).toHaveCount(1);
  await expect(spaceItems.filter({ hasText: 'Project X' })).toHaveCount(1);
  await expect(page.getByTestId('toast-success').last()).toContainText(/imported spaces added/i);

  // Active space is the first imported space (Personal (imported)); check its board contents.
  await expect(page.getByTestId('active-space-name')).toHaveText('Personal (imported)');
  await openTool(page, 'board');
  await expect(page.locator('[data-testid^="board-tab-"]').filter({ hasText: 'Personal Board' })).toBeVisible();
  const todoColumn = page.locator('[data-testid^="column-"]').filter({ hasText: 'Todo' }).first();
  const todoId = ((await todoColumn.getAttribute('data-testid')) ?? '').replace('column-', '');
  const cards = page.locator(`[data-testid="column-cards-${todoId}"] [data-card-id]`);
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText('Imported Card One');
  await expect(cards.nth(0)).toContainText('imported');
  await expect(cards.nth(1)).toContainText('Imported Card Two');

  // Pages hierarchy.
  await openTool(page, 'pages');
  await expect(page.getByTestId('page-tree')).toContainText('Imported Parent Page');
  const parentNode = page.locator('[data-testid^="page-node-"]').filter({ hasText: 'Imported Parent Page' });
  await parentNode.click();
  await expect(page.getByTestId('page-breadcrumb')).toContainText('Imported Parent Page');
  await page.locator('[data-testid^="page-node-"]').filter({ hasText: 'Imported Child Page' }).click();
  await expect(page.getByTestId('page-breadcrumb')).toContainText('Imported Parent Page');
  await expect(page.getByTestId('page-breadcrumb')).toContainText('Imported Child Page');
  await expect(page.getByTestId('editor-content')).toContainText('Child body');

  // Notes tags, pin state, and derived title.
  await openTool(page, 'notes');
  await expect(page.getByTestId('notes-list')).toContainText('Imported note first line');
  await expect(page.getByTestId('note-tags')).toContainText('fixture-tag');
  await expect(page.getByTestId('toggle-pin')).toContainText('Unpin');

  // Timer settings and logs.
  await openTool(page, 'timer');
  await expect(page.getByTestId('focus-min')).toHaveValue('17');
  await expect(page.getByTestId('short-break-min')).toHaveValue('3');
  await expect(page.getByTestId('long-break-min')).toHaveValue('9');
  await expect(page.getByTestId('rounds-before-long')).toHaveValue('2');
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(2);

  // Existing local space still has its board.
  await page.locator('[data-testid^="space-item-"]').filter({ hasText: /^Personal$/ }).click();
  await expect(page.getByTestId('active-space-name')).toHaveText('Personal');
  await openTool(page, 'board');
  await expect(page.locator('[data-testid^="board-tab-"]').filter({ hasText: 'Existing Local Board' })).toBeVisible();
});

test('legacy schema v0 files are migrated in memory before preview', async ({ page }) => {
  await gotoApp(page);
  const legacy = makeLegacyV0Envelope([{ id: 'legacy-1', name: 'Legacy Space', withData: false }]);
  await importViaKeyboard(page, {
    name: 'legacy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(legacy)),
  });
  const dialog = page.getByTestId('import-preview-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('import-preview-space')).toContainText('Legacy Space');
  await dialog.getByTestId('import-add').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('[data-testid^="space-item-"]').filter({ hasText: 'Legacy Space' })).toHaveCount(1);
});

test('replace workspace downloads a safety backup first, then replaces data', async ({ page }) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'Local Board To Replace');
  const envelope = makeEnvelope([
    { id: 'replace-1', name: 'Replacement Space', accent: 'indigo' },
  ]);
  await importViaKeyboard(page, {
    name: 'replace.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(envelope)),
  });
  const dialog = page.getByTestId('import-preview-dialog');
  await expect(dialog).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByTestId('import-replace').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/ferik-workspace-.*\.json/);
  const backupText = await (await import('node:fs/promises')).readFile((await download.path())!, 'utf8');
  const backup = JSON.parse(backupText);
  expect(backup.spaces.some((entry: any) => entry.space.name === 'Personal')).toBe(true);
  expect(
    backup.spaces.some((entry: any) =>
      entry.boards.some((board: any) => board.board.name === 'Local Board To Replace'),
    ),
  ).toBe(true);

  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('active-space-name')).toHaveText('Replacement Space');
  await expect(page.locator('[data-testid^="space-item-"]')).toHaveCount(1);
  await expect(page.locator('[data-testid^="space-item-"]').first()).toContainText('Replacement Space');
  await openTool(page, 'board');
  await expect(page.locator('[data-testid^="board-tab-"]').filter({ hasText: 'Replacement Space Board' })).toBeVisible();
  await expect(page.getByTestId('card-dialog')).toHaveCount(0);
  await expect(page.locator('[data-card-id]')).toHaveCount(3);
});

test('replace can also be reached with the mouse via the app menu', async ({ page }) => {
  await gotoApp(page);
  const envelope = makeEnvelope([{ id: 'mouse-1', name: 'Mouse Space', withData: false }]);
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByTestId('app-menu').click();
  await page.getByTestId('menu-import').click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: 'mouse.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(envelope)),
  });
  const dialog = page.getByTestId('import-preview-dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByTestId('import-add').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('active-space-name')).toHaveText('Mouse Space');
});

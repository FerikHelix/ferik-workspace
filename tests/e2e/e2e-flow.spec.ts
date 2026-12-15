import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import {
  createBoard,
  createCard,
  createColumn,
  createSpace,
  gotoApp,
  openTool,
} from './helpers';

test('full flow: create space/board/page/note, promote note, run timer, export, import in a fresh browser context', async ({
  page,
  browser,
}) => {
  await gotoApp(page);
  await createSpace(page, 'Flow Space', 'moss');
  await openTool(page, 'board');
  await createBoard(page, 'Flow Board');
  const col = await createColumn(page, 'Todo');
  await createCard(page, col, 'Flow Card', 'Card body', 'flow');

  // Write a page.
  await openTool(page, 'pages');
  await page.getByTestId('new-page').first().click();
  const titleInput = page.getByTestId('page-title-input');
  await expect(titleInput).toHaveValue('');
  await titleInput.fill('Flow Page');
  await titleInput.blur();
  const editor = page.getByTestId('editor-content');
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type('Flow page body');
  await page.getByTestId('page-breadcrumb').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');

  // Write a note, tag it, and promote it to Pages.
  await openTool(page, 'notes');
  await page.getByTestId('new-note').click();
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type('Flow Note Title');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Flow note body');
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');
  await page.getByTestId('tag-input').fill('flow-tag');
  await page.keyboard.press('Enter');
  await page.getByTestId('move-doc-button').click();
  await expect(page.locator('[data-testid^="note-item-"]')).toHaveCount(0);
  await openTool(page, 'pages');
  await expect(page.getByTestId('page-tree')).toContainText('Flow Note Title');

  // Run a short timer session to completion.
  await openTool(page, 'timer');
  await page.getByTestId('focus-min').fill('0.03');
  await page.getByTestId('rounds-before-long').fill('1');
  await page.getByTestId('save-timer-settings').click();
  await expect(page.getByTestId('timer-settings-saved')).toBeVisible();
  await page.getByTestId('timer-start-focus').click();
  await expect(page.getByTestId('timer-notice')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(1);

  // Export this space.
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('app-menu').click();
  await page.getByTestId('menu-export-space').click();
  const download = await downloadPromise;
  const text = await readFile((await download.path())!, 'utf8');
  const exported = JSON.parse(text);
  expect(exported.spaces).toHaveLength(1);
  expect(exported.spaces[0].space.name).toBe('Flow Space');

  // Import into a fresh browser context (new empty IndexedDB).
  const context2 = await browser.newContext();
  const page2 = await context2.newPage();
  try {
    await gotoApp(page2);
    const chooserPromise = page2.waitForEvent('filechooser');
    await page2.keyboard.press('Control+K');
    await page2.getByTestId('command-input').fill('Import workspace');
    await expect(page2.getByTestId('command-item-action-import')).toBeVisible();
    await expect(page2.locator('[data-command-id]')).toHaveCount(1);
    await page2.getByTestId('command-input').press('Enter');
    const chooser = await chooserPromise;
    await chooser.setFiles({
      name: download.suggestedFilename(),
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
    const dialog = page2.getByTestId('import-preview-dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('import-preview-space').filter({ hasText: 'Flow Space' }).waitFor();
    await dialog.getByTestId('import-add').click();
    await expect(dialog).toBeHidden();
    await expect(page2.getByTestId('active-space-name')).toHaveText('Flow Space');

    await openTool(page2, 'board');
    await expect(page2.getByTestId('board-view')).toContainText('Flow Board');
    await expect(page2.getByTestId('board-view')).toContainText('Flow Card');
    await expect(page2.getByTestId('board-view')).toContainText('flow');

    await openTool(page2, 'pages');
    await expect(page2.getByTestId('page-tree')).toContainText('Flow Page');
    await expect(page2.getByTestId('page-tree')).toContainText('Flow Note Title');
    await page2.locator('[data-testid^="page-node-"]').filter({ hasText: 'Flow Note Title' }).click();
    await expect(page2.getByTestId('editor-content')).toContainText('Flow note body');
    await expect(page2.getByTestId('document-pane')).toContainText('flow-tag');

    await openTool(page2, 'timer');
    await expect(page2.getByTestId('focus-min')).toHaveValue('0.03');
    await expect(page2.getByTestId('rounds-before-long')).toHaveValue('1');
    await expect(page2.getByTestId('timer-log-entry')).toHaveCount(1);
  } finally {
    await context2.close();
  }
});

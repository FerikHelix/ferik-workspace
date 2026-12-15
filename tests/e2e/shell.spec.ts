import { expect, test } from '@playwright/test';
import {
  createBoard,
  createColumn,
  createCard,
  createNoteWithBody,
  createSpace,
  gotoApp,
  openTool,
} from './helpers';

test('command palette opens with Ctrl+K, filters, navigates, creates, and closes with Escape', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'pages');
  await page.getByTestId('new-page').first().click();
  await page.getByTestId('page-title-input').fill('Alpha Page');
  await page.getByTestId('page-title-input').blur();

  await openTool(page, 'board');
  await page.keyboard.press('Control+K');
  const palette = page.getByTestId('command-palette');
  await expect(palette).toBeVisible();
  const input = page.getByTestId('command-input');
  await expect(input).toBeFocused();
  await input.fill('Alpha');
  await expect(page.locator('[data-command-id^="page-"]')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(palette).toBeHidden();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'pages');
  await expect(page.getByTestId('page-title-input')).toHaveValue('Alpha Page');

  // Escape closes the palette without changing the view.
  await page.keyboard.press('Control+K');
  await expect(palette).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'pages');

  // "New note" creates and opens a note for editing.
  await page.keyboard.press('Control+K');
  await page.getByTestId('command-input').fill('New note');
  await page.getByTestId('command-item-action-new-note').click();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'notes');
  await expect(page.getByTestId('editor-content')).toBeVisible();

  // Switch tool from palette.
  await page.keyboard.press('Control+K');
  await page.getByTestId('command-input').fill('Go to Timer');
  await expect(page.getByTestId('command-item-tool-timer')).toBeVisible();
  await expect(page.locator('[data-command-id]')).toHaveCount(1);
  await page.getByTestId('command-input').press('Enter');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'timer');

  // Palette exposes import/export entries.
  await page.keyboard.press('Control+K');
  await page.getByTestId('command-input').fill('export');
  await expect(page.getByTestId('command-item-action-export')).toBeVisible();
  await page.getByTestId('command-input').fill('import');
  await expect(page.getByTestId('command-item-action-import')).toBeVisible();
});

test('keyboard shortcuts switch tools and create items, but are ignored while typing', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await page.locator('body').click();
  await page.keyboard.press('n');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'notes');
  await page.keyboard.press('t');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'timer');
  await page.keyboard.press('p');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'pages');
  await page.keyboard.press('b');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'board');

  // Shortcuts help dialog.
  await page.locator('body').click();
  await page.keyboard.press('?');
  await expect(page.getByTestId('shortcuts-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('shortcuts-dialog')).toBeHidden();

  // Shift+N creates a note and focuses the editor.
  await page.locator('body').click();
  await page.keyboard.press('Shift+N');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'notes');
  const editor = page.getByTestId('editor-content');
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type('bnt');
  await expect(editor).toContainText('bnt');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'notes');

  // Typing in a regular input also does not navigate.
  await page.getByTestId('notes-search').fill('tp');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'notes');
  await expect(page.getByTestId('notes-search')).toHaveValue('tp');
});

test('spaces can be created, edited with validation, switched with accent wiring, and deleted safely', async ({
  page,
}) => {
  await gotoApp(page);

  // Create with blank name rejected.
  await page.getByTestId('sidebar-new-space').click();
  await page.getByTestId('space-name-input').fill('   ');
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('space-form-error')).toContainText(/required/i);
  await page.getByTestId('space-name-input').fill('Work');
  await page.getByTestId('space-description-input').fill('Day job');
  await page.getByTestId('space-accent-moss').click();
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('space-dialog')).toBeHidden();
  await expect(page.getByTestId('active-space-name')).toHaveText('Work');
  await expect(page.getByTestId('app-root')).toHaveAttribute('data-accent', 'moss');
  await expect(page.getByTestId('space-indicator')).toBeVisible();

  // Create content scoped to Work.
  await createBoard(page, 'Work board');
  const todo = await createColumn(page, 'Todo');
  await createCard(page, todo, 'Scoped card');

  // Create Home space and verify isolation and accent change.
  await page.getByTestId('sidebar-new-space').click();
  await page.getByTestId('space-name-input').fill('Home');
  await page.getByTestId('space-accent-indigo').click();
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('active-space-name')).toHaveText('Home');
  await expect(page.getByTestId('app-root')).toHaveAttribute('data-accent', 'indigo');
  await expect(page.getByTestId('board-empty')).toBeVisible();

  // Edit Work space name and accent with blank-name validation.
  const workId = await page
    .locator('[data-testid^="space-item-"]')
    .filter({ hasText: 'Work' })
    .first()
    .getAttribute('data-testid');
  const workSpaceId = (workId ?? '').replace('space-item-', '');
  const homeId = ((await page
    .locator('[data-testid^="space-item-"]')
    .filter({ hasText: 'Home' })
    .first()
    .getAttribute('data-testid')) ?? '').replace('space-item-', '');
  const personalId = ((await page
    .locator('[data-testid^="space-item-"]')
    .filter({ hasText: 'Personal' })
    .first()
    .getAttribute('data-testid')) ?? '').replace('space-item-', '');

  await page.getByTestId(`edit-space-${workSpaceId}`).click({ force: true });
  await expect(page.getByTestId('space-dialog')).toBeVisible();
  await page.getByTestId('space-name-input').fill('');
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('space-form-error')).toContainText(/required/i);
  await page.getByTestId('space-name-input').fill('Work Renamed');
  await page.getByTestId('space-accent-plum').click();
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('space-item-' + workSpaceId)).toContainText('Work Renamed');

  // Switch back to the renamed Work space; scoped content returns and accent updates.
  await page.getByTestId(`space-item-${workSpaceId}`).click();
  await expect(page.getByTestId('active-space-name')).toHaveText('Work Renamed');
  await expect(page.getByTestId('app-root')).toHaveAttribute('data-accent', 'plum');
  await expect(page.getByText('Scoped card')).toBeVisible();

  // Delete dialog lists counts, export-first downloads and keeps dialog open, cancel leaves data.
  await page.getByTestId(`delete-space-${homeId}`).click({ force: true });
  await expect(page.getByTestId('delete-space-dialog')).toBeVisible();
  await expect(page.getByTestId('space-delete-counts')).toContainText('Boards: 0');
  const dl = page.waitForEvent('download');
  await page.getByTestId('export-space-first').click();
  const download = await dl;
  expect(download.suggestedFilename()).toMatch(/ferik-workspace-home-.*\.json/);
  await expect(page.getByTestId('delete-space-dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('space-item-' + homeId)).toBeVisible();

  // Confirmed deletion of non-last spaces removes them and their content.
  await page.getByTestId(`delete-space-${homeId}`).click({ force: true });
  await page.getByTestId('confirm-delete-space').click();
  await expect(page.getByTestId('delete-space-dialog')).toBeHidden();
  await expect(page.getByTestId(`space-item-${homeId}`)).toHaveCount(0);

  await page.getByTestId(`delete-space-${workSpaceId}`).click({ force: true });
  await expect(page.getByTestId('space-delete-counts')).toContainText('Boards: 1');
  await page.getByTestId('confirm-delete-space').click();
  await expect(page.getByTestId('delete-space-dialog')).toBeHidden();
  await expect(page.getByTestId(`space-item-${workSpaceId}`)).toHaveCount(0);
  await expect(page.getByTestId('active-space-name')).toHaveText('Personal');

  // Last remaining space cannot be deleted.
  await page.getByTestId(`delete-space-${personalId}`).click({ force: true });
  await expect(page.getByTestId('last-space-warning')).toBeVisible();
  await expect(page.getByTestId('confirm-delete-space')).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();
});

test('space presets preview included content and seed the new space', async ({ page }) => {
  await gotoApp(page);
  await page.getByTestId('sidebar-new-space').click();
  const dialog = page.getByTestId('space-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/separate project container/i);
  await expect(dialog.locator('input[name="space-preset"]')).toHaveCount(5);
  await expect(page.getByTestId('preset-blank')).toBeChecked();
  const presetList = page.getByTestId('preset-list');
  await expect(presetList).toContainText('Board "Todo"');
  await expect(presetList).toContainText('Board "Roadmap"');
  await expect(presetList).toContainText('Page "Weekly review"');
  await expect(presetList).toContainText('Timer: 50 min focus');

  await page.getByTestId('space-name-input').fill('My Tasks');
  await page.getByTestId('preset-todo').check();
  await page.getByTestId('space-save').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('active-space-name')).toHaveText('My Tasks');
  await expect(page.locator('[data-testid^="board-tab-"]')).toContainText('Todo');
  await expect(page.locator('[data-testid^="column-title-"]')).toHaveText([
    'Todo',
    'In progress',
    'Done',
  ]);

  // Study preset seeds its board, page, and longer timer settings.
  await page.getByTestId('sidebar-new-space').click();
  await page.getByTestId('space-name-input').fill('Study');
  await page.getByTestId('preset-study').check();
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('active-space-name')).toHaveText('Study');
  await expect(page.locator('[data-testid^="column-title-"]')).toHaveText([
    'To study',
    'Studying',
    'Reviewed',
  ]);
  await openTool(page, 'pages');
  await expect(page.getByTestId('page-tree')).toContainText('Lecture notes');
  await openTool(page, 'timer');
  await expect(page.getByTestId('focus-min')).toHaveValue('50');
  await expect(page.getByTestId('short-break-min')).toHaveValue('10');
  await expect(page.getByTestId('long-break-min')).toHaveValue('20');
  await expect(page.getByTestId('rounds-before-long')).toHaveValue('3');

  // Edit dialog explains spaces but does not show the preset picker.
  await page.getByTestId('app-menu').click();
  await page.getByTestId('menu-edit-space').click();
  await expect(page.getByTestId('space-dialog')).toBeVisible();
  await expect(page.getByTestId('preset-list')).toHaveCount(0);
  await expect(page.getByTestId('space-dialog')).toContainText(/separate project container/i);
  await page.getByTestId('space-dialog').getByRole('button', { name: 'Cancel' }).click();
});

test('theme toggle supports light, dark, and system with persistence and pre-paint apply', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await gotoApp(page);
  const html = page.locator('html');
  const meta = page.locator('meta[name="theme-color"]');
  await expect(html).not.toHaveClass(/dark/);
  await expect(meta).toHaveAttribute('content', '#ffffff');

  await page.getByTestId('theme-toggle').click();
  await expect(html).toHaveClass(/dark/);
  await expect(meta).toHaveAttribute('content', '#0a0a0a');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('ferik-workspace-theme')))
    .toBe('dark');

  // Block app scripts on reload: the inline head script should still apply dark before paint.
  await page.route('**/*.js', (route) => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(html).toHaveClass(/dark/);
  await expect(meta).toHaveAttribute('content', '#0a0a0a');
  await page.unroute('**/*.js');
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(html).toHaveClass(/dark/);
  await expect(page.getByTestId('theme-toggle')).toHaveAttribute('aria-label', /Theme: dark/i);

  // Menu can switch back to light.
  await page.getByTestId('app-menu').click();
  await page.getByTestId('theme-option-light').click();
  await expect(html).not.toHaveClass(/dark/);
  await expect(meta).toHaveAttribute('content', '#ffffff');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('ferik-workspace-theme')))
    .toBe('light');

  // System follows emulated OS preference and reacts to changes while open.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByTestId('app-menu').click();
  await page.getByTestId('theme-option-system').click();
  await expect(html).toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveClass(/dark/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('ferik-workspace-theme')))
    .toBe('system');
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(html).toHaveClass(/dark/);
});

test('sidebar explains spaces and first-run hint dismissal persists', async ({ page }) => {
  await gotoApp(page);
  const hint = page.getByTestId('first-run-hint');
  await expect(hint).toBeVisible();
  await expect(hint).toContainText(/separate project/i);
  await expect(page.getByTestId('spaces-helper')).toContainText(/Separate projects/i);
  await expect(page.getByTestId('tools-heading')).toHaveText('Tools in Personal');

  await page.getByTestId('hint-new-space').click();
  await expect(page.getByTestId('space-dialog')).toBeVisible();
  await expect(page.getByTestId('space-dialog')).toContainText(/separate project container/i);
  await page.getByTestId('space-dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('space-dialog')).toBeHidden();

  await page.getByTestId('dismiss-first-run-hint').click();
  await expect(hint).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(hint).toHaveCount(0);

  await createSpace(page, 'Work', 'moss', 'Day job');
  await expect(page.getByTestId('spaces-helper')).toBeVisible();
  await expect(page.getByTestId('tools-heading')).toHaveText('Tools in Work');
  await expect(page.getByTestId('active-space-description')).toHaveText('Day job');
  await expect(page.getByTestId('topbar-space-description')).toHaveText('Day job');
});

test('app menu exposes import/export actions and export downloads a parseable JSON file', async ({
  page,
}) => {
  await gotoApp(page);
  await page.getByTestId('app-menu').click();
  await expect(page.getByTestId('menu-import')).toBeVisible();
  await expect(page.getByTestId('menu-export')).toBeVisible();
  await expect(page.getByTestId('menu-export-space')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('menu-export')).toBeHidden();

  // Create enough changes to surface the backup reminder (threshold is 5).
  await openTool(page, 'board');
  for (let i = 0; i < 5; i++) {
    await createBoard(page, `Board ${i}`);
  }
  const reminder = page.getByTestId('backup-reminder');
  await expect(reminder).toBeVisible({ timeout: 10_000 });
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('backup-export').click();
  const download = await downloadPromise;
  const path = await download.path();
  const text = await (await import('node:fs/promises')).readFile(path!, 'utf8');
  const parsed = JSON.parse(text);
  expect(parsed.app).toBe('ferik-workspace');
  expect(parsed.schemaVersion).toBe(1);
  expect(parsed.spaces).toHaveLength(1);
  expect(parsed.spaces[0].space.name).toBe('Personal');
  expect(parsed.spaces[0].boards).toHaveLength(5);
  await expect(reminder).toBeHidden();
  await expect(page.getByTestId('toast-success').last()).toContainText(/exported/i);
});

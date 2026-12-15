import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  createBoard,
  createCard,
  createColumn,
  createPageWithTitle,
  gotoApp,
  openTool,
} from './helpers';

test('axe accessibility checks on main views report no critical violations', async ({ page }) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'A11y Board');
  const col = await createColumn(page, 'Todo');
  await createCard(page, col, 'A11y Card');
  await createPageWithTitle(page, 'A11y Page');
  await openTool(page, 'notes');
  await page.getByTestId('new-note').click();
  const editor = page.getByTestId('editor-content');
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type('A11y note');
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');

  const views: Array<'board' | 'pages' | 'notes' | 'timer'> = ['board', 'pages', 'notes', 'timer'];
  for (const view of views) {
    await openTool(page, view);
    await page.waitForTimeout(150);
    const results = await new AxeBuilder({ page }).analyze();
    const critical = results.violations.filter((violation) => violation.impact === 'critical');
    expect(
      critical,
      `${view}: ${critical.map((violation) => `${violation.id} (${violation.nodes.length})`).join(', ')}`,
    ).toEqual([]);
  }

  // Dialogs are labelled for assistive tech.
  await openTool(page, 'board');
  await page.getByTestId('new-board').click();
  const dialog = page.getByRole('dialog', { name: 'New board' });
  await expect(dialog).toBeVisible();
  const dialogResults = await new AxeBuilder({ page }).analyze();
  expect(dialogResults.violations.filter((violation) => violation.impact === 'critical')).toEqual(
    [],
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('keyboard-only navigation reaches tools, palette, and dialogs with focus states', async ({
  page,
}) => {
  await gotoApp(page);
  // Focus and activate a sidebar tool using only the keyboard.
  await page.getByTestId('tool-pages').focus();
  await expect(page.getByTestId('tool-pages')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'pages');
  await expect(page).toHaveURL(/#\/s\/[^/]+\/pages/);

  // Open command palette and choose a command with the keyboard.
  await page.keyboard.press('Control+K');
  await expect(page.getByTestId('command-input')).toBeFocused();
  await page.keyboard.type('Go to Timer');
  await expect(page.getByTestId('command-item-tool-timer')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.getByTestId('command-input').press('Enter');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'timer');

  // Open and close a dialog with keyboard only.
  await page.getByTestId('shortcuts-trigger').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('shortcuts-dialog')).toBeHidden();

  // Focus ring visibility is not suppressed on interactive controls.
  await page.getByTestId('tool-notes').focus();
  const outline = await page.getByTestId('tool-notes').evaluate((element) => {
    const style = getComputedStyle(element);
    return { focusVisible: element.matches(':focus-visible'), boxShadow: style.boxShadow };
  });
  expect(outline.focusVisible).toBe(true);
  expect(outline.boxShadow).not.toBe('none');
});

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

async function expectNoCriticalOrSerious(
  page: import('@playwright/test').Page,
  label: string,
): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );
  expect(
    blocking,
    `${label}: ${blocking.map((violation) => `${violation.id} (${violation.nodes.length})`).join(', ')}`,
  ).toEqual([]);
}

test('axe accessibility checks on main views and dialogs pass in light and dark themes', async ({
  page,
}) => {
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

  for (const theme of ['light', 'dark'] as const) {
    if (theme === 'dark') {
      await page.getByTestId('app-menu').click();
      await page.getByTestId('theme-option-dark').click();
      await expect(page.locator('html')).toHaveClass(/dark/);
    }
    for (const view of views) {
      await openTool(page, view);
      await page.waitForTimeout(150);
      await expectNoCriticalOrSerious(page, `${theme} ${view}`);
    }

    // Dialogs are labelled and legible in both themes.
    await openTool(page, 'board');
    await page.getByTestId('new-board').click();
    const dialog = page.getByRole('dialog', { name: 'New board' });
    await expect(dialog).toBeVisible();
    await expectNoCriticalOrSerious(page, `${theme} new-board dialog`);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.getByTestId('sidebar-new-space').click();
    const spaceDialog = page.getByRole('dialog', { name: 'New space' });
    await expect(spaceDialog).toBeVisible();
    await expectNoCriticalOrSerious(page, `${theme} new-space dialog`);
    await spaceDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(spaceDialog).toBeHidden();
  }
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

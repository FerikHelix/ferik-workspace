import { expect, test } from '@playwright/test';
import { createBoard, createCard, createColumn, gotoApp, openTool } from './helpers';

test('app shell loads, seeds Personal, and navigates with hash routes at desktop and narrow widths', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoApp(page);
  await expect(page.getByTestId('active-space-name')).toHaveText('Personal');
  await expect(page).toHaveURL(/#\/s\/[^/]+\/board/);
  await expect(page.getByTestId('board-empty')).toBeVisible();

  await openTool(page, 'pages');
  await expect(page).toHaveURL(/#\/s\/[^/]+\/pages/);
  await expect(page.getByTestId('pages-view')).toBeVisible();

  await openTool(page, 'notes');
  await expect(page.getByTestId('notes-view')).toBeVisible();

  await openTool(page, 'timer');
  await expect(page.getByTestId('timer-view')).toBeVisible();

  // Narrow viewport collapses the sidebar into an accessible toggle.
  await page.setViewportSize({ width: 480, height: 800 });
  await expect(page.getByTestId('sidebar')).toBeHidden();
  await page.getByTestId('open-sidebar').click();
  await expect(page.getByTestId('sidebar')).toBeVisible();
  await page.getByTestId('tool-board').click();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'board');
  await expect(page.getByTestId('sidebar')).toBeHidden();

  // Build a small board to verify core UI is interactive.
  await createBoard(page, 'Roadmap', 'moss');
  const todo = await createColumn(page, 'Todo');
  await createCard(page, todo, 'First card', 'Some **detail**', 'urgent');
  await expect(page.getByTestId('board-columns')).toBeVisible();
  expect(errors).toEqual([]);
});

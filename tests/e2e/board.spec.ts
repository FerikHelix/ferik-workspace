import { expect, test } from '@playwright/test';
import {
  createBoard,
  createCard,
  createColumn,
  gotoApp,
  openTool,
} from './helpers';

test('tool empty states explain their purpose and keep primary actions', async ({ page }) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await expect(page.getByTestId('board-empty')).toContainText(/kanban view/i);
  await expect(page.getByTestId('create-first-board')).toBeVisible();

  await openTool(page, 'pages');
  await expect(page.getByTestId('pages-view')).toContainText(/Pages are for longer docs/i);
  await expect(page.getByTestId('pages-view')).toContainText('No page selected');
  await expect(page.getByTestId('new-page').first()).toBeVisible();

  await openTool(page, 'notes');
  await expect(page.getByTestId('notes-view')).toContainText(/quick captures/i);
  await expect(page.getByTestId('notes-view')).toContainText('No note selected');
  await expect(page.getByTestId('new-note')).toBeVisible();
});

test('boards support create, rename, recolor, reorder, delete, empty state, and last-opened restore', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await expect(page.getByTestId('board-empty')).toBeVisible();

  await createBoard(page, 'Alpha', 'moss');
  await createBoard(page, 'Beta', 'ochre');
  const alphaTab = page.locator('[data-testid^="board-tab-"]').filter({ hasText: 'Alpha' });
  const betaTab = page.locator('[data-testid^="board-tab-"]').filter({ hasText: 'Beta' });
  const alphaId = ((await alphaTab.getAttribute('data-testid')) ?? '').replace('board-tab-', '');
  const betaId = ((await betaTab.getAttribute('data-testid')) ?? '').replace('board-tab-', '');

  // Rename and recolor Alpha.
  await page.getByTestId(`board-tab-${alphaId}`).click();
  await page.getByTestId('edit-board').click();
  await page.getByTestId('board-name-input').fill('Alpha Renamed');
  await page.getByTestId('accent-indigo').click();
  await page.getByTestId('save-board').click();
  await expect(page.getByTestId('board-dialog')).toBeHidden();
  await expect(page.getByTestId(`board-tab-${alphaId}`)).toContainText('Alpha Renamed');
  await expect(page.getByTestId(`board-tab-${alphaId}`)).toHaveAttribute('data-accent', 'indigo');

  // Reorder boards with the move button.
  const boardNames = () => page.locator('[data-testid^="board-tab-"]').allTextContents();
  expect((await boardNames()).map((text) => text.trim())).toEqual(['Alpha Renamed', 'Beta']);
  await page.getByTestId('move-board-right').click();
  await expect.poll(async () => (await boardNames()).map((text) => text.trim())).toEqual([
    'Beta',
    'Alpha Renamed',
  ]);
  await page.getByTestId('move-board-left').click();
  await expect.poll(async () => (await boardNames()).map((text) => text.trim())).toEqual([
    'Alpha Renamed',
    'Beta',
  ]);

  // Last-opened board is restored after reload.
  await page.getByTestId(`board-tab-${alphaId}`).click();
  await expect(page).toHaveURL(new RegExp(alphaId));
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId(`board-tab-${alphaId}`)).toHaveAttribute('aria-current', 'true');
  await expect(page).toHaveURL(new RegExp(alphaId));

  // Delete Beta and then Alpha to reach the empty state.
  await page.getByTestId(`board-tab-${betaId}`).click();
  await page.getByTestId('delete-board').click();
  await expect(page.getByTestId('delete-board-dialog')).toContainText(/columns and cards/i);
  await page.getByTestId('confirm-delete-board').click();
  await expect(page.getByTestId(`board-tab-${betaId}`)).toHaveCount(0);
  await page.getByTestId('delete-board').click();
  await page.getByTestId('confirm-delete-board').click();
  await expect(page.getByTestId('board-empty')).toBeVisible();
});

test('columns add, rename, reorder, delete empty, and handle delete-with-cards paths', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'Board');
  const todo = await createColumn(page, 'Todo');
  const doing = await createColumn(page, 'Doing');
  const done = await createColumn(page, 'Done');

  // Rename Doing.
  await page.getByTestId(`column-edit-${doing}`).click();
  await page.getByTestId('column-title-input').fill('In Progress');
  await page.getByTestId('save-column').click();
  await expect(page.getByTestId(`column-title-${doing}`)).toHaveText('In Progress');

  // Reorder columns.
  await page.getByRole('button', { name: 'Move column Done left' }).click();
  await page.getByRole('button', { name: 'Move column Done left' }).click();
  await expect
    .poll(async () => page.locator('[data-testid^="column-title-"]').allTextContents())
    .toEqual(['Done', 'Todo', 'In Progress']);
  await page.getByRole('button', { name: 'Move column Done right' }).click();
  await expect
    .poll(async () => page.locator('[data-testid^="column-title-"]').allTextContents())
    .toEqual(['Todo', 'Done', 'In Progress']);

  // Delete empty column (Done is empty).
  await page.getByTestId(`column-delete-${done}`).click();
  await page.getByTestId('confirm-delete-column').click();
  await expect(page.getByTestId(`column-${done}`)).toHaveCount(0);

  // Delete column with cards requires a choice.
  const cardId = await createCard(page, todo, 'Moves with column');
  await page.getByTestId(`column-delete-${todo}`).click();
  const deleteDialog = page.getByTestId('delete-column-dialog');
  await expect(deleteDialog).toBeVisible();
  await page.getByTestId('confirm-delete-column').click();
  await expect(deleteDialog.getByRole('alert')).toContainText(/Choose a column/i);
  await page.getByTestId('column-move-destination').selectOption(doing);
  await page.getByTestId('confirm-delete-column').click();
  await expect(page.getByTestId(`column-${todo}`)).toHaveCount(0);
  await expect(page.getByTestId(`column-cards-${doing}`)).toContainText('Moves with column');
  await expect(page.getByTestId(`card-${cardId}`)).toBeVisible();

  // Explicit card deletion path.
  await page.getByTestId(`column-delete-${doing}`).click();
  await page.getByTestId('delete-cards-option').locator('input').check();
  await page.getByTestId('confirm-delete-column').click();
  await expect(page.getByTestId(`column-${doing}`)).toHaveCount(0);
  await expect(page.getByTestId(`card-${cardId}`)).toHaveCount(0);
});

test('cards create, edit with markdown body and labels, delete, and survive reload', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'Board');
  const col = await createColumn(page, 'Todo');
  const cardId = await createCard(page, col, 'Original card', 'Some **body**', 'urgent, design');
  await expect(page.getByTestId(`card-${cardId}`)).toContainText('Original card');
  await expect(page.getByTestId(`card-${cardId}`)).toContainText('urgent');

  // Edit via dialog.
  await page.getByTestId(`card-open-${cardId}`).click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await expect(page.getByTestId('card-title-input')).toHaveValue('Original card');
  await expect(page.getByTestId('card-body-input')).toHaveValue('Some **body**');
  await page.getByTestId('card-title-input').fill('');
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-dialog').getByRole('alert')).toContainText(/title is required/i);
  await page.getByTestId('card-title-input').fill('Edited card');
  await page.getByTestId('card-body-input').fill('Updated body');
  await page.getByTestId('card-labels-input').fill('later');
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-dialog')).toBeHidden();
  await expect(page.getByTestId(`card-${cardId}`)).toContainText('Edited card');
  await expect(page.getByTestId(`card-${cardId}`)).toContainText('Updated body');
  await expect(page.getByTestId(`card-${cardId}`)).toContainText('later');
  await expect(page.getByTestId(`card-${cardId}`)).not.toContainText('urgent');

  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId(`card-${cardId}`)).toContainText('Edited card');
  await expect(page.getByTestId(`card-${cardId}`)).toContainText('later');

  await page.getByTestId(`card-open-${cardId}`).click();
  await page.getByTestId('delete-card').click();
  await expect(page.getByTestId('card-dialog')).toBeHidden();
  await expect(page.getByTestId(`card-${cardId}`)).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId(`card-${cardId}`)).toHaveCount(0);
});

test('pointer drag-and-drop and keyboard controls reorder cards and columns persistently', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'Board');
  const todo = await createColumn(page, 'Todo');
  const done = await createColumn(page, 'Done');
  const empty = await createColumn(page, 'Empty');
  const one = await createCard(page, todo, 'One');
  const two = await createCard(page, todo, 'Two');
  const three = await createCard(page, todo, 'Three');

  const columnCardIds = async (columnId: string) =>
    page
      .locator(`[data-testid="column-cards-${columnId}"] [data-card-id]`)
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-card-id')));

  // Keyboard move controls: up/down and move to column select.
  await page.getByRole('button', { name: 'Move card Two up' }).click({ force: true });
  await expect.poll(async () => columnCardIds(todo)).toEqual([two, one, three]);
  await page.getByRole('button', { name: 'Move card One down' }).click({ force: true });
  await expect.poll(async () => columnCardIds(todo)).toEqual([two, three, one]);
  await expect(page.getByTestId(`card-${one}`)).toBeVisible();

  // Move Two to Done and then to the empty column via select control.
  await page.getByTestId(`card-move-select-${two}`).selectOption(done);
  await expect(page.getByTestId(`column-cards-${done}`)).toContainText('Two');
  await expect(page.getByTestId(`column-cards-${todo}`)).not.toContainText('Two');
  await page.getByTestId(`card-move-select-${two}`).selectOption(empty);
  await expect(page.getByTestId(`column-cards-${empty}`)).toContainText('Two');
  await expect(page.getByTestId(`column-cards-${done}`)).not.toContainText('Two');

  // Move Two to top and bottom of the Todo list.
  await page.getByTestId(`card-move-select-${two}`).selectOption(todo);
  await expect.poll(async () => columnCardIds(todo)).toEqual([three, one, two]);
  await page.getByRole('button', { name: 'Move card Two up' }).click({ force: true });
  await expect.poll(async () => columnCardIds(todo)).toEqual([three, two, one]);
  await page.getByRole('button', { name: 'Move card Two down' }).click({ force: true });
  await expect.poll(async () => columnCardIds(todo)).toEqual([three, one, two]);

  // Pointer drag a card from Todo into Empty.
  await page.getByTestId(`card-${three}`).scrollIntoViewIfNeeded();
  const handle = page.getByTestId(`card-drag-${three}`);
  const target = page.getByTestId(`column-${empty}`);
  const handleBox = await handle.boundingBox();
  const targetBox = await target.boundingBox();
  expect(handleBox && targetBox).toBeTruthy();
  await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(handleBox!.x + 15, handleBox!.y + 15, { steps: 4 });
  await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + 80, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByTestId(`column-cards-${empty}`)).toContainText('Three');
  await expect(page.getByTestId(`column-cards-${todo}`)).not.toContainText('Three');

  // Pointer drag a column by its handle to reorder it.
  const colHandle = page.getByTestId(`column-drag-${done}`);
  const colTarget = page.getByTestId(`column-${todo}`);
  await colHandle.scrollIntoViewIfNeeded();
  const chBox = await colHandle.boundingBox();
  const ctBox = await colTarget.boundingBox();
  await page.mouse.move(chBox!.x + chBox!.width / 2, chBox!.y + chBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(chBox!.x + 15, chBox!.y + 10, { steps: 4 });
  await page.mouse.move(ctBox!.x + 20, ctBox!.y + 40, { steps: 12 });
  await page.mouse.up();
  await expect
    .poll(async () => page.locator('[data-testid^="column-title-"]').allTextContents())
    .toEqual(['Done', 'Todo', 'Empty']);

  // Column keyboard move control.
  await page.getByRole('button', { name: 'Move column Done right' }).click();
  await expect
    .poll(async () => page.locator('[data-testid^="column-title-"]').allTextContents())
    .toEqual(['Todo', 'Done', 'Empty']);

  // Reload confirms order persists.
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect
    .poll(async () => page.locator('[data-testid^="column-title-"]').allTextContents())
    .toEqual(['Todo', 'Done', 'Empty']);
  await expect(page.getByTestId(`column-cards-${empty}`)).toContainText('Three');
  await expect(page.getByTestId(`column-cards-${todo}`)).toContainText('Two');
});

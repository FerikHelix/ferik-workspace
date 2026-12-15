import { expect, type Page } from '@playwright/test';

export const APP_BASE = process.env.TEST_BASE_PATH ?? '/repo-preview/';

export async function gotoApp(page: Page): Promise<void> {
  await page.goto(APP_BASE);
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('sidebar')).toBeAttached();
}

export async function openTool(page: Page, tool: 'board' | 'pages' | 'notes' | 'timer'): Promise<void> {
  await page.getByTestId(`tool-${tool}`).click();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', tool);
}

export async function createBoard(
  page: Page,
  name: string,
  color?: string,
): Promise<void> {
  const first = page.getByTestId('create-first-board');
  if (await first.isVisible().catch(() => false)) {
    await first.click();
  } else {
    await page.getByTestId('new-board').click();
  }
  await page.getByTestId('board-name-input').fill(name);
  if (color) await page.getByTestId(`accent-${color}`).click();
  await page.getByTestId('save-board').click();
  await expect(page.getByTestId('board-dialog')).toBeHidden();
}

export async function createColumn(page: Page, title: string): Promise<string> {
  await page.getByTestId('add-column').click();
  await page.getByTestId('column-title-input').fill(title);
  await page.getByTestId('save-column').click();
  await expect(page.getByTestId('column-dialog')).toBeHidden();
  const column = page.locator('[data-testid^="column-"]').filter({ hasText: title }).first();
  const testId = await column.getAttribute('data-testid');
  return (testId ?? '').replace('column-', '');
}

export async function createCard(
  page: Page,
  columnId: string,
  title: string,
  body = '',
  labels = '',
): Promise<string> {
  await page.getByTestId(`add-card-${columnId}`).click();
  await page.getByTestId('card-title-input').fill(title);
  if (body) await page.getByTestId('card-body-input').fill(body);
  if (labels) await page.getByTestId('card-labels-input').fill(labels);
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-dialog')).toBeHidden();
  const card = page.locator('[data-card-id]').filter({ hasText: title }).first();
  return (await card.getAttribute('data-card-id')) ?? '';
}

export async function createNoteWithBody(page: Page, body: string): Promise<void> {
  await openTool(page, 'notes');
  await page.getByTestId('new-note').click();
  const editor = page.getByTestId('editor-content');
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type(body);
  // Flush via blur so the autosave is immediate for the test.
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');
}

export async function createPageWithTitle(page: Page, title: string): Promise<void> {
  await openTool(page, 'pages');
  await page.getByTestId('new-page').first().click();
  const input = page.getByTestId('page-title-input');
  await expect(input).toBeVisible();
  await input.fill(title);
  await input.blur();
  await expect(page.getByTestId('page-breadcrumb')).toContainText(title);
}

export function parseDownloadJson(text: string): any {
  return JSON.parse(text);
}

export async function createSpace(
  page: Page,
  name: string,
  accent?: string,
  description = '',
): Promise<void> {
  await page.getByTestId('sidebar-new-space').click();
  await page.getByTestId('space-name-input').fill(name);
  if (description) await page.getByTestId('space-description-input').fill(description);
  if (accent) await page.getByTestId(`space-accent-${accent}`).click();
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('space-dialog')).toBeHidden();
  await expect(page.getByTestId('active-space-name')).toHaveText(name);
}

export async function openAppMenuItem(page: Page, testId: string): Promise<void> {
  await page.getByTestId('app-menu').click();
  await page.getByTestId(testId).click();
}

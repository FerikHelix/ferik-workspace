import { expect, test, type Page } from '@playwright/test';
import { gotoApp, openTool } from './helpers';

async function pageNodeId(page: Page, title: string): Promise<string> {
  const node = page.locator('[data-testid^="page-node-"]').filter({ hasText: title }).first();
  return ((await node.getAttribute('data-testid')) ?? '').replace('page-node-', '');
}

async function createPage(page: Page, title: string, parentId?: string): Promise<string> {
  if (parentId) {
    await page.getByTestId(`page-add-child-${parentId}`).click({ force: true });
  } else {
    await page.getByTestId('new-page').first().click();
  }
  const input = page.getByTestId('page-title-input');
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('');
  await input.fill(title);
  await input.blur();
  await expect(page.getByTestId('page-breadcrumb')).toContainText(title);
  return pageNodeId(page, title);
}

test('pages: create child, breadcrumb, rename, sibling reorder, and descendant-aware delete', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'pages');
  const parentId = await createPage(page, 'Parent Page');
  await expect(page.getByTestId('page-breadcrumb')).toHaveText(/Parent Page/);
  const childId = await createPage(page, 'Child Page', parentId);
  await expect(page.getByTestId('page-breadcrumb')).toContainText('Parent Page');
  await expect(page.getByTestId('page-breadcrumb')).toContainText('Child Page');

  // Rename child via title input and verify tree + breadcrumb update.
  const titleInput = page.getByTestId('page-title-input');
  await titleInput.fill('Renamed Child');
  await titleInput.blur();
  await expect(page.getByTestId('page-breadcrumb')).toContainText('Renamed Child');
  await expect(page.getByTestId(`page-node-${childId}`)).toHaveText('Renamed Child');

  // Reorder top-level siblings.
  const secondId = await createPage(page, 'Second Page');
  const thirdId = await createPage(page, 'Third Page');
  await page.getByRole('button', { name: 'Move Third Page up' }).click({ force: true });
  await expect
    .poll(async () => page.locator('[data-testid^="page-node-"]').allTextContents())
    .toEqual(['Parent Page', 'Renamed Child', 'Third Page', 'Second Page']);
  await page.getByRole('button', { name: 'Move Third Page down' }).click({ force: true });
  await expect
    .poll(async () => page.locator('[data-testid^="page-node-"]').allTextContents())
    .toEqual(['Parent Page', 'Renamed Child', 'Second Page', 'Third Page']);

  // Delete with descendants warns and cancel keeps them.
  await page.getByTestId(`page-delete-${parentId}`).click({ force: true });
  const dialog = page.getByTestId('delete-page-dialog');
  await expect(dialog).toContainText(/1 descendant page/i);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId(`page-node-${parentId}`)).toBeVisible();

  await page.getByTestId(`page-delete-${parentId}`).click({ force: true });
  await page.getByTestId('confirm-delete-page').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId(`page-node-${parentId}`)).toHaveCount(0);
  await expect(page.getByTestId(`page-node-${childId}`)).toHaveCount(0);
  expect(secondId && thirdId).toBeTruthy();
});

test('notes: immediate edit, derived preview, pin, tags, filter, search, space scoping, autosave', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'notes');
  await page.getByTestId('new-note').click();
  const editor = page.getByTestId('editor-content');
  await expect(editor).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe(
    'editor-content',
  );
  await expect(page.locator('[data-testid^="note-item-"]').first()).toContainText('Untitled');
  await page.keyboard.type('First line');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second line');
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');
  const firstNoteId = (await page.locator('[data-testid^="note-item-"]').first().getAttribute('data-testid'))!.replace('note-item-', '');
  await expect(page.getByTestId(`note-item-${firstNoteId}`)).toContainText('First line');
  await expect(editor).toContainText('First line');
  await expect(editor).toContainText('Second line');

  // Tag the first note.
  await page.getByTestId('tag-input').fill('work');
  await page.keyboard.press('Enter');
  await page.getByTestId('tag-input').fill('urgent');
  await page.getByTestId('add-tag').click();
  await expect(page.getByTestId('note-tags')).toContainText('work');
  await expect(page.getByTestId('note-tags')).toContainText('urgent');

  // Pin the first note.
  await page.getByTestId('toggle-pin').click();
  await expect(page.getByTestId('toggle-pin')).toContainText('Unpin');

  // Newest unpinned note is created; pinned note sorts above it.
  await page.getByTestId('new-note').click();
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe(
    'editor-content',
  );
  await page.keyboard.type('Capture phrase');
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');
  await expect
    .poll(async () => page.locator('[data-testid^="note-item-"]').first().getAttribute('data-testid'))
    .toBe(`note-item-${firstNoteId}`);

  // Tag filter.
  await page.getByTestId('notes-tag-filter').selectOption('work');
  await expect(page.locator('[data-testid^="note-item-"]')).toHaveCount(1);
  await expect(page.locator('[data-testid^="note-item-"]').first()).toContainText('First line');
  await page.getByTestId('notes-tag-filter').selectOption('all');

  // Text search title/body.
  await page.getByTestId('notes-search').fill('capture');
  await expect(page.locator('[data-testid^="note-item-"]')).toHaveCount(1);
  await expect(page.locator('[data-testid^="note-item-"]').first()).toContainText('Capture phrase');
  await page.getByTestId('notes-search').fill('');

  // Space scoping: a new space has no notes.
  await page.getByTestId('sidebar-new-space').click();
  await page.getByTestId('space-name-input').fill('Other Space');
  await page.getByTestId('space-save').click();
  await expect(page.getByTestId('active-space-name')).toHaveText('Other Space');
  await openTool(page, 'notes');
  await expect(page.locator('[data-testid^="note-item-"]')).toHaveCount(0);
  await expect(page.getByTestId('notes-view')).toContainText(/No notes yet/i);

  // Back to Personal; notes are restored. Reload confirms autosave persisted edits.
  const personal = page.locator('[data-testid^="space-item-"]').filter({ hasText: 'Personal' }).first();
  await personal.click();
  await expect(page.getByTestId('active-space-name')).toHaveText('Personal');
  await openTool(page, 'notes');
  await expect(page.locator('[data-testid^="note-item-"]')).toHaveCount(2);
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'notes');
  await expect(page.getByTestId('notes-list')).toContainText('First line');
  await expect(page.getByTestId('editor-content')).toContainText('Second line');
});

test('moving documents between Pages and Notes preserves content and promotes children', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'notes');
  await page.getByTestId('new-note').click();
  await expect(page.getByTestId('editor-content')).toBeVisible();
  await page.keyboard.type('Promoted heading');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Body text');
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');
  await page.getByTestId('tag-input').fill('keepme');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('note-tags')).toContainText('keepme');

  await page.getByTestId('move-doc-button').click();
  await expect(page.locator('[data-testid^="note-item-"]')).toHaveCount(0);
  await openTool(page, 'pages');
  await expect(page.getByTestId('page-tree')).toContainText('Promoted heading');
  const promotedId = await pageNodeId(page, 'Promoted heading');
  await page.getByTestId(`page-node-${promotedId}`).click();
  await expect(page.getByTestId('editor-content')).toContainText('Body text');
  await expect(page.getByTestId('document-pane')).toContainText('keepme');

  // Add a child page, then demote the parent to a note: child is promoted top-level.
  const childId = await createPage(page, 'Promoted Child', promotedId);
  await page.getByTestId(`page-node-${promotedId}`).click();
  await expect(page.getByTestId('page-title-input')).toHaveValue('Promoted heading');
  await page.getByTestId('move-doc-button').click();
  await expect(page.getByTestId(`page-node-${promotedId}`)).toHaveCount(0);
  await expect(page.getByTestId(`page-node-${childId}`)).toBeVisible();
  await openTool(page, 'notes');
  await expect(page.getByTestId('notes-list')).toContainText('Promoted heading');
  await expect(page.getByTestId('editor-content')).toContainText('Body text');
});

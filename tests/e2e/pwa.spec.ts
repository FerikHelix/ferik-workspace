import { expect, test, type Page } from '@playwright/test';
import {
  APP_BASE,
  createBoard,
  createCard,
  createColumn,
  createPageWithTitle,
  gotoApp,
  openTool,
} from './helpers';

async function waitForServiceWorker(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

async function ensureControlled(page: Page): Promise<void> {
  await waitForServiceWorker(page);
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
}

test('production build emits a base-prefixed manifest and icons served without 404s', async ({
  page,
}) => {
  const failed: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
  });
  await gotoApp(page);
  await waitForServiceWorker(page);
  const manifestUrl = `${APP_BASE}manifest.webmanifest`;
  const response = await page.request.get(manifestUrl);
  expect(response.status()).toBe(200);
  const manifest = await response.json();
  expect(manifest.name).toBe('ferik-workspace');
  expect(manifest.short_name).toBe('ferik-workspace');
  expect(manifest.start_url).toBe(APP_BASE);
  expect(manifest.scope).toBe(APP_BASE);
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  for (const icon of manifest.icons) {
    expect(icon.src.startsWith(APP_BASE)).toBe(true);
    const iconResponse = await page.request.get(icon.src);
    expect(iconResponse.status(), icon.src).toBe(200);
  }
  // Service worker is registered from under the configured base path.
  const swScripts = await page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.map((registration) => ({
      scope: registration.scope,
      script: registration.active?.scriptURL ?? '',
      hasWaiting: Boolean(registration.waiting),
      hasInstalling: Boolean(registration.installing),
    }));
  });
  expect(swScripts.length).toBeGreaterThanOrEqual(1);
  expect(swScripts[0].scope).toContain(APP_BASE);
  expect(swScripts[0].script).toContain(`${APP_BASE}sw.js`);
  // Editor chunk is emitted separately for lazy loading and included in the precache.
  const swText = await (await page.request.get(`${APP_BASE}sw.js`)).text();
  expect(swText).toMatch(/MarkdownEditor/);
  expect(failed).toEqual([]);
});

test('offline reload shows the shell and seeded data, including deep links between tools', async ({
  page,
  context,
}) => {
  await gotoApp(page);
  await openTool(page, 'board');
  await createBoard(page, 'Offline Board');
  const todo = await createColumn(page, 'Todo');
  await createCard(page, todo, 'Offline Card');
  await createPageWithTitle(page, 'Offline Page');
  await ensureControlled(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('active-space-name')).toHaveText('Personal');
  // Deep link to the page survives an offline reload.
  await page.getByTestId('tool-pages').click();
  const pageNode = page.locator('[data-testid^="page-node-"]').filter({ hasText: 'Offline Page' });
  await pageNode.click();
  await expect(page.getByTestId('page-title-input')).toHaveValue('Offline Page');
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'pages');
  await expect(page.getByTestId('page-title-input')).toHaveValue('Offline Page');
  // Navigate between tools and see seeded board data while offline.
  await openTool(page, 'board');
  await expect(page.getByTestId('board-view')).toContainText('Offline Board');
  await expect(page.getByTestId('card-' + ((await page.locator('[data-card-id]').first().getAttribute('data-card-id')) ?? ''))).toContainText(
    'Offline Card',
  );
  await openTool(page, 'notes');
  await openTool(page, 'timer');
  await context.setOffline(false);
});

test('lazy editor chunk is precached and can open/edit a note offline', async ({ page, context }) => {
  await gotoApp(page);
  // Do not open Notes yet: only the shell and precached chunks are available.
  await ensureControlled(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await openTool(page, 'notes');
  await page.getByTestId('new-note').click();
  const editor = page.getByTestId('editor-content');
  await expect(editor).toBeVisible({ timeout: 10_000 });
  await editor.click();
  await page.keyboard.type('Offline note content');
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'notes');
  await expect(page.getByTestId('editor-content')).toContainText('Offline note content');
  await context.setOffline(false);
});

test('waiting service worker shows a prompt; editing continues until the user accepts reload', async ({
  page,
}) => {
  await gotoApp(page);
  await ensureControlled(page);

  // Put the app mid-edit with saved content.
  await openTool(page, 'notes');
  await page.getByTestId('new-note').click();
  const editor = page.getByTestId('editor-content');
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type('Draft that must not be interrupted');
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');
  await page.evaluate(() => {
    (window as unknown as { __updateMarker?: string }).__updateMarker = 'editing';
  });

  // Serve a byte-different sw.js and trigger an update check.
  await page.request.get(`${APP_BASE}__bump-sw`);
  await page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.update()));
  });
  const toast = page.getByTestId('update-toast');
  await expect(toast).toBeVisible({ timeout: 8000 });
  await expect(toast).toContainText(/new version/i);
  expect(await page.evaluate(() => (window as unknown as { __updateMarker?: string }).__updateMarker)).toBe(
    'editing',
  );
  await expect(editor).toContainText('Draft that must not be interrupted');
  await expect(page.getByTestId('doc-save-status')).toContainText('Saved');

  const state = await page.evaluate(async () => {
    const [registration] = await navigator.serviceWorker.getRegistrations();
    return { waiting: Boolean(registration.waiting), waitingState: registration.waiting?.state };
  });
  expect(state.waiting).toBe(true);

  // Accepting the update activates the waiting worker and reloads once.
  await page.getByTestId('update-reload').click();
  // The reload replaces the JS context, clearing the in-memory marker.
  await expect
    .poll(async () => {
      try {
        return await page.evaluate(
          () => (window as unknown as { __updateMarker?: string }).__updateMarker,
        );
      } catch {
        return undefined;
      }
    })
    .toBeUndefined();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('update-toast')).toHaveCount(0);
  const after = await page.evaluate(async () => {
    const [registration] = await navigator.serviceWorker.getRegistrations();
    return {
      waiting: Boolean(registration.waiting),
      active: registration.active?.state,
      hasController: Boolean(navigator.serviceWorker.controller),
    };
  });
  expect(after).toMatchObject({ waiting: false, active: 'activated', hasController: true });
  // Saved edit survives the update reload.
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'notes');
  await expect(page.getByTestId('editor-content')).toContainText('Draft that must not be interrupted');
});

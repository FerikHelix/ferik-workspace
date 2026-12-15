import { expect, test } from '@playwright/test';
import { APP_BASE, createSpace, gotoApp, openTool } from './helpers';

test('timer settings are per space, validated, and persist across reloads', async ({ page }) => {
  await gotoApp(page);
  await openTool(page, 'timer');
  await expect(page.getByTestId('focus-min')).toHaveValue('25');
  await expect(page.getByTestId('short-break-min')).toHaveValue('5');
  await expect(page.getByTestId('long-break-min')).toHaveValue('15');
  await expect(page.getByTestId('rounds-before-long')).toHaveValue('4');

  await page.getByTestId('focus-min').fill('30');
  await page.getByTestId('short-break-min').fill('10');
  await page.getByTestId('rounds-before-long').fill('2');
  await page.getByTestId('save-timer-settings').click();
  await expect(page.getByTestId('timer-settings-saved')).toBeVisible();

  // Invalid value rejected; previous saved value remains after reload.
  await page.getByTestId('focus-min').fill('0');
  await page.getByTestId('save-timer-settings').click();
  await expect(page.getByTestId('timer-settings-error')).toContainText(/positive/i);
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('focus-min')).toHaveValue('30');
  await expect(page.getByTestId('short-break-min')).toHaveValue('10');
  await expect(page.getByTestId('rounds-before-long')).toHaveValue('2');

  // Another space has its own defaults and settings.
  await createSpace(page, 'Other', 'moss');
  await openTool(page, 'timer');
  await expect(page.getByTestId('focus-min')).toHaveValue('25');
  await page.getByTestId('focus-min').fill('12');
  await page.getByTestId('save-timer-settings').click();
  await expect(page.getByTestId('timer-settings-saved')).toBeVisible();

  // Switch back to Personal: its settings are unchanged.
  await page
    .locator('[data-testid^="space-item-"]')
    .filter({ hasText: 'Personal' })
    .first()
    .click();
  await openTool(page, 'timer');
  await expect(page.getByTestId('focus-min')).toHaveValue('30');
});

test('running session survives reload, pauses/resumes, stops without logging, and allows reset', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'timer');
  await page.getByTestId('focus-min').fill('1');
  await page.getByTestId('save-timer-settings').click();
  await page.getByTestId('timer-start-focus').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Running');
  await expect(page.getByTestId('timer-pill')).toBeVisible();

  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'timer');
  await expect(page.getByTestId('timer-state')).toHaveText('Running');
  await expect(page.getByTestId('timer-pill')).toBeVisible();
  const remaining = await page.getByTestId('timer-remaining').innerText();
  expect(remaining).not.toBe('01:00');
  expect(remaining).toMatch(/^00:5\d$/);

  // Pause freeze and resume.
  await page.getByTestId('timer-pause').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Paused');
  const paused = await page.getByTestId('timer-remaining').innerText();
  await page.waitForTimeout(1300);
  await expect(page.getByTestId('timer-remaining')).toHaveText(paused);
  await page.getByTestId('timer-resume').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Running');

  // Stop discards without logging.
  await page.getByTestId('timer-stop').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Idle');
  await expect(page.getByTestId('timer-pill')).toHaveCount(0);
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(0);

  // Reset also clears an active run.
  await page.getByTestId('timer-start-focus').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Running');
  await page.getByTestId('timer-reset').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Idle');
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(0);
});

test('completing a short focus session notifies, logs, suggests a long break, and scopes logs by space', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'timer');
  await page.getByTestId('focus-min').fill('0.03');
  await page.getByTestId('rounds-before-long').fill('1');
  await page.getByTestId('save-timer-settings').click();
  await expect(page.getByTestId('timer-settings-saved')).toBeVisible();

  await page.getByTestId('timer-start-focus').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Running');
  await expect(page.getByTestId('timer-notice')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('timer-notice')).toContainText(/Focus complete/i);
  await expect(page.getByTestId('timer-state')).toHaveText('Idle');
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(1);
  await expect(page.getByTestId('timer-log-entry')).toContainText('Focus');
  await expect(page.getByTestId('timer-log-entry')).toContainText('Completed');
  await expect(page.getByTestId('timer-view')).toContainText(/Suggested next: Long break/i);
  await expect(page.getByTestId('timer-start-longBreak')).toBeVisible();

  // A session that passed its deadline while the app was closed is reconciled on boot.
  await page.getByTestId('timer-notice').getByRole('button').click();
  await page.getByTestId('focus-min').fill('0.02');
  await page.getByTestId('save-timer-settings').click();
  await expect(page.getByTestId('timer-settings-saved')).toBeVisible();
  await page.getByTestId('timer-start-focus').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Running');
  // Leave the app (no timer ticks) until after the deadline, then reopen it.
  await page.goto('about:blank');
  await page.waitForTimeout(1600);
  await page.goto(APP_BASE);
  await expect(page.getByTestId('app-root')).toBeVisible();
  await expect(page.getByTestId('timer-notice')).toContainText(/completed while you were away/i);
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(2);

  // Logs are scoped to the active space.
  await createSpace(page, 'Quiet Space', 'moss');
  await openTool(page, 'timer');
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(0);
  await expect(page.getByTestId('timer-view')).toContainText(/No completed sessions yet/i);
});

test('top-bar timer pill spans spaces/tools and a second timer asks to replace the running one', async ({
  page,
}) => {
  await gotoApp(page);
  await openTool(page, 'timer');
  await page.getByTestId('focus-min').fill('5');
  await page.getByTestId('save-timer-settings').click();
  await expect(page.getByTestId('timer-settings-saved')).toBeVisible();
  await page.getByTestId('timer-start-focus').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Running');

  // Pill visible across tools and spaces, identifying the owning space.
  await openTool(page, 'notes');
  await expect(page.getByTestId('timer-pill')).toContainText('Personal');
  await createSpace(page, 'Space B', 'indigo');
  await expect(page.getByTestId('timer-pill')).toContainText('Personal');
  await openTool(page, 'board');
  await expect(page.getByTestId('timer-pill')).toBeVisible();

  await openTool(page, 'timer');
  await expect(page.getByTestId('timer-other-space')).toContainText('Personal');
  const startB = page.locator('[data-testid^="timer-start-"]').first();
  await startB.click();
  const confirm = page.getByTestId('timer-confirm-dialog');
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText('Personal');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByTestId('timer-pill')).toContainText('Personal');

  await startB.click();
  await page.getByTestId('confirm-replace-timer').click();
  await expect(page.getByTestId('timer-state')).toHaveText('Running');
  await expect(page.getByTestId('timer-pill')).toContainText('Space B');
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(0);

  // Space B's timer is the single global run; Space A shows no completed log.
  await page
    .locator('[data-testid^="space-item-"]')
    .filter({ hasText: 'Personal' })
    .first()
    .click();
  await openTool(page, 'timer');
  await expect(page.getByTestId('timer-log-entry')).toHaveCount(0);
  await expect(page.getByTestId('timer-pill')).toContainText('Space B');
  await page.getByTestId('timer-pill').click();
  await expect(page.getByTestId('active-space-name')).toHaveText('Space B');
  await expect(page.getByTestId('content-outlet')).toHaveAttribute('data-active-tool', 'timer');
  await expect(page.getByTestId('timer-state')).toHaveText('Running');
});

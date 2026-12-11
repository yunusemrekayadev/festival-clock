import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('filters the lineup by day, stage, and query and recovers from empty results', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('7 sessions', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Saturday June 12' }).click();
  await page.getByRole('combobox', { name: 'Filter by stage' }).selectOption('hangar');
  await expect(page.getByRole('heading', { name: 'Parallel Lines' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Night Orchard' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Highwater' })).toHaveCount(0);
  await page.getByRole('searchbox').fill('soul');
  await expect(page.getByText('1 session', { exact: true })).toBeVisible();
  await page.getByRole('searchbox').fill('missing');
  await expect(page.getByRole('heading', { name: 'No sessions found' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(page.getByText('7 sessions', { exact: true })).toBeVisible();
});

test('flags overlapping saves, persists the plan, and updates badges when one is removed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Save Maya Vale' }).click();
  await page.getByRole('button', { name: 'Save Glass Atlas' }).click();
  await expect(page.getByRole('button', { name: 'Save Glass Atlas' })).toBeFocused();
  await expect(page.getByText('2 sessions with overlaps', { exact: true })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'My plan' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My plan' })).toBeFocused();
  const plan = page.getByRole('region', { name: 'My plan' });
  await expect(plan.getByText('Overlaps with Maya Vale', { exact: true })).toBeVisible();
  await expect(plan.getByText('Overlaps with Glass Atlas', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Maya Vale' })).toBeVisible();
  await page.getByRole('button', { name: 'Save Glass Atlas' }).click();
  await expect(page.getByText('2 sessions with overlaps', { exact: true })).toHaveCount(0);
  await expect(page.getByText('1 saved session', { exact: true })).toBeVisible();
});

test('converts the displayed time without moving a session to another festival day', async ({ browser }) => {
  const page = await browser.newPage({ timezoneId: 'Europe/Istanbul' });
  try {
    await page.goto('/');
    const first = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Maya Vale' }) });
    await expect(first.locator('.start-time')).toHaveText('6:00 PM');
    await page.getByRole('combobox', { name: 'Time zone' }).selectOption('local');
    await expect(first.locator('.start-time')).toContainText('1:00 AM');
    await expect(first.getByText('Sat, Jun 12', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Friday June 11' })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Time zone' })).toHaveValue('local');
    await page.getByRole('combobox', { name: 'Time zone' }).selectOption('utc');
    await expect(first.locator('.start-time')).toHaveText('10:00 PM');
  } finally { await page.close(); }
});

test('supports keyboard navigation, runs accessibility checks, and fits a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto('/');
  await expect(page.getByText('7 sessions', { exact: true })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const save = page.getByRole('button', { name: 'Save Maya Vale' });
  await save.focus();
  await page.keyboard.press('Space');
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  for (const width of [320, 360, 390, 540, 610, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 360, height: 820 });
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);
});

test('offers a retry when the schedule cannot be loaded', async ({ page }) => {
  await page.route('**/harbor-sound-*.json', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('The schedule could not load.');
  await page.unroute('**/harbor-sound-*.json');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Festival schedule' })).toBeFocused();
  await expect(page.getByRole('alert')).toBeHidden();
});

test('synchronizes plan updates across tabs on the same origin', async ({ page, context }) => {
  await page.goto('/');
  const second = await context.newPage();
  await second.goto('/#plan');
  await expect(second.getByRole('heading', { name: 'Your plan is empty' })).toBeVisible();
  await page.getByRole('button', { name: 'Save Maya Vale' }).click();
  await expect(second.getByRole('heading', { name: 'Maya Vale' })).toBeVisible();
});

test('keeps a working plan when local storage writes are blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Storage is disabled', 'SecurityError'); };
  });
  await page.goto('/');
  const save = page.getByRole('button', { name: 'Save Maya Vale' });
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/This browser is blocking local storage/)).toBeVisible();
});

test('follows the system color scheme and remembers the theme toggle', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  try {
    await page.goto('/');
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByText('7 sessions', { exact: true })).toBeVisible();
    const dark = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(dark.violations).toEqual([]);
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(root).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(root).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeVisible();
  } finally { await context.close(); }
});

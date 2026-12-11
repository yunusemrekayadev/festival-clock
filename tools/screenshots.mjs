import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const directory = new URL('../docs/screenshots/', import.meta.url);
const base = process.env.FESTIVAL_PREVIEW_URL ?? 'http://127.0.0.1:4179';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1 });
  await desktop.goto(base + '/', { waitUntil: 'networkidle' });
  await desktop.getByRole('heading', { name: 'Maya Vale' }).waitFor();
  await desktop.screenshot({ path: fileURLToPath(new URL('schedule-desktop.png', directory)) });
  for (const artist of ['Maya Vale', 'Glass Atlas', 'Soft Signals']) {
    await desktop.getByRole('button', { name: 'Save ' + artist }).click();
  }
  await desktop.getByRole('navigation').getByRole('link', { name: 'My plan' }).click();
  await desktop.getByRole('heading', { name: 'My plan', level: 1 }).waitFor();
  await desktop.screenshot({ path: fileURLToPath(new URL('saved-plan.png', directory)) });

  const mobile = await browser.newPage({ viewport: { width: 390, height: 1040 }, deviceScaleFactor: 1, isMobile: true });
  await mobile.goto(base + '/', { waitUntil: 'networkidle' });
  await mobile.getByRole('heading', { name: 'Maya Vale' }).waitFor();
  await mobile.screenshot({ path: fileURLToPath(new URL('schedule-mobile.png', directory)) });

  const darkContext = await browser.newContext({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  const dark = await darkContext.newPage();
  await dark.goto(base + '/', { waitUntil: 'networkidle' });
  await dark.getByRole('heading', { name: 'Maya Vale' }).waitFor();
  for (const artist of ['Maya Vale', 'Glass Atlas']) {
    await dark.getByRole('button', { name: 'Save ' + artist }).click();
  }
  await dark.screenshot({ path: fileURLToPath(new URL('schedule-dark.png', directory)) });

  const darkMobile = await browser.newPage({ viewport: { width: 390, height: 1040 }, deviceScaleFactor: 1, isMobile: true, colorScheme: 'dark' });
  await darkMobile.goto(base + '/', { waitUntil: 'networkidle' });
  await darkMobile.getByRole('heading', { name: 'Maya Vale' }).waitFor();
  await darkMobile.screenshot({ path: fileURLToPath(new URL('schedule-mobile-dark.png', directory)) });
} finally {
  await browser.close();
}

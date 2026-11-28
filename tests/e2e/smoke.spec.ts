import { expect, test } from '@playwright/test';

test('home renders brand, navigation and switches language', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const nav = page.getByRole('navigation', { name: /primary navigation/i });
  await expect(nav.getByRole('link', { name: 'Projects' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Blog' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Contact' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'it' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.getByRole('navigation', { name: /primary navigation/i }).getByRole('link', { name: 'Progetti' })).toBeVisible();
});

test('theme toggle switches between light and dark', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await page.getByRole('button', { name: /theme/i }).click();
  await expect(html).not.toHaveAttribute('data-theme', before ?? '');
});

test('projects page supports searching', async ({ page }) => {
  await page.goto('/projects');

  await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
  await page.getByPlaceholder('Search projects, technologies, or years').fill('content');
  await expect(page.getByRole('heading', { name: 'Content Hub' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'DevFolio Core' })).toBeHidden();
});

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const site = {
  name: 'DevFolio',
  tagline: 'Portfolio per sviluppatori',
  description: 'Demo',
  accent: '#0063c7',
  owner: { name: 'Ada', role: 'Engineer', bio: '', location: '', email: '' },
  theme: { accent: '#0063c7', fontSans: 'Inter', fontDisplay: 'Inter', radius: 'md', defaultMode: 'system' },
  social: [],
  hiddenSections: [],
  locales: { default: 'it', enabled: ['it', 'en'] },
  translations: {}
};

const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function mockApi(page: Page, opts: { session: boolean }) {
  let loggedIn = opts.session;
  await page.route('**/api/v1/admin/providers', (r) => r.fulfill(json({ password: true, providers: ['google', 'github'] })));
  await page.route('**/api/v1/admin/refresh', (r) => r.fulfill(loggedIn ? json({ token: 'access-2' }) : json({ error: 'sessione scaduta' }, 401)));
  await page.route('**/api/v1/admin/login', (r) => {
    loggedIn = true;
    return r.fulfill(json({ token: 'access-1', expiresIn: 900 }));
  });
  await page.route('**/api/v1/admin/me', (r) => r.fulfill(json({ subject: 'admin', name: 'admin', method: 'password' })));
  await page.route('**/api/v1/site', (r) => r.fulfill(json(site)));
  await page.route('**/api/v1/stats', (r) => r.fulfill(json([])));
  await page.route('**/api/v1/skills', (r) => r.fulfill(json(['Go'])));
  await page.route('**/api/v1/projects', (r) => r.fulfill(json([])));
  await page.route('**/api/v1/contact', (r) =>
    r.fulfill(json({ submissions: [{ name: 'Ada Lovelace', email: 'ada@example.com', message: 'Portfolio feedback', createdAt: new Date().toISOString() }], count: 1 }))
  );
}

test('admin login shows providers and reveals contacts', async ({ page }) => {
  await mockApi(page, { session: false });
  await page.goto('/admin');

  await expect(page.getByRole('link', { name: 'Accedi con Google' })).toHaveAttribute('href', '/api/v1/admin/oauth/start/google');
  await expect(page.getByRole('link', { name: 'Accedi con GitHub' })).toBeVisible();

  await page.getByPlaceholder('Username').fill('admin');
  await page.getByPlaceholder('Password').fill('password');
  await page.getByRole('button', { name: 'Accedi', exact: true }).click();

  await expect(page.getByText(/connesso come/i)).toBeVisible();
  await page.getByRole('tab', { name: /^Contatti/ }).click();
  await expect(page.getByText('Ada Lovelace')).toBeVisible();
});

test('existing session resumes from refresh cookie and theme previews live', async ({ page }) => {
  await mockApi(page, { session: true });
  await page.goto('/admin');

  await expect(page.getByText(/connesso come/i)).toBeVisible();
  await page.locator('input[pattern="#[0-9a-fA-F]{6}"]').fill('#c2410c');
  await expect(page.locator('html')).toHaveAttribute('style', /--accent:\s*#c2410c/);
});

test('oauth errors are explained', async ({ page }) => {
  await mockApi(page, { session: false });
  await page.goto('/admin?error=forbidden');
  await expect(page.getByRole('alert').filter({ hasText: /non è autorizzato/ })).toBeVisible();
});

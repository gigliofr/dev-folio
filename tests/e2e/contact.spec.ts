import { expect, test } from '@playwright/test';

test('contact form submits successfully with accessible feedback', async ({ page }) => {
  let body: Record<string, string> = {};
  await page.route('**/api/v1/contact', async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ message: 'submission received' }) });
  });

  await page.goto('/contact');
  await page.getByLabel('Name').fill('Ada Lovelace');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Message').fill('I would like to discuss a new portfolio project.');
  await page.getByRole('button', { name: /send message/i }).click();

  await expect(page.getByRole('status')).toContainText(/thank you/i);
  expect(body.website).toBe('');
});

test('contact form explains rate limiting', async ({ page }) => {
  await page.route('**/api/v1/contact', (route) => route.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"rate"}' }));

  await page.goto('/contact');
  await page.getByLabel('Name').fill('Ada Lovelace');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Message').fill('I would like to discuss a new portfolio project.');
  await page.getByRole('button', { name: /send message/i }).click();

  await expect(page.getByRole('status')).toContainText(/several messages/i);
});

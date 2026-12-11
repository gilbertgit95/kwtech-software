import { expect, test } from './cdp';

/**
 * The user manual (#302, #307): public, so somebody without an account yet
 * can read how to get one, and linked from the sign-in pages in a new tab.
 *
 * No account and no data: these always run.
 */

test('the manual opens signed out, on its contents', async ({ page }) => {
  await page.goto('/manual');
  await expect(page).toHaveURL(/\/manual$/);
  await expect(page.getByRole('heading', { level: 1, name: 'User manual' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Contents' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Getting started' }).first()).toBeVisible();
});

test('a section lists its tutorials, each under its own anchor', async ({ page }) => {
  await page.goto('/manual/getting-started/signing-in#forgot-password');
  await expect(page.getByRole('heading', { level: 1, name: 'Signing in' })).toBeVisible();
  await expect(page.locator('section#forgot-password')).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Contents' }).getByRole('link', { name: 'Signing in' }),
  ).toHaveAttribute('aria-current', 'page');
});

test('search finds a tutorial by the words in it', async ({ page }) => {
  await page.goto('/manual');
  await page.getByLabel('Search the manual').fill('recovery code');
  await expect(page.getByRole('list', { name: 'Search results' }).getByRole('link').first()).toBeVisible();
});

test('an unknown chapter is a 404, not an empty page', async ({ page }) => {
  const response = await page.goto('/manual/no-such-chapter');
  expect(response?.status()).toBe(404);
});

test('the sign-in page links to the manual, in a new tab', async ({ page }) => {
  await page.goto('/auth/signin');
  const link = page.getByRole('link', { name: 'User manual' });
  await expect(link).toHaveAttribute('href', '/manual');
  await expect(link).toHaveAttribute('target', '_blank');
});

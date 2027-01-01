import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const password = 'E2ePassword123!';

// Isolate each browser journey from the shared auth rate limiter (SEC-004).
test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({
    'X-Forwarded-For': `198.51.100.${Math.floor(Math.random() * 250) + 1}`,
  });
});

async function register(page: Page, name = 'E2E Researcher'): Promise<string> {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Your research projects' })).toBeVisible();
  return email;
}

test('AC-080 / AC-081 health and readiness via API', async ({ request }) => {
  const health = await request.get('/health');
  expect(health.status()).toBe(200);
  expect((await health.json()).status).toBe('ok');
  expect(health.headers()['x-request-id']).toMatch(/^req_/);

  const ready = await request.get('/ready');
  expect(ready.status()).toBe(200);
  expect(await ready.json()).toEqual({ status: 'ready' });
});

test('WF-01 register, create project, view overview, archive and unarchive', async ({ page }) => {
  await register(page);
  await expect(page.getByRole('heading', { name: 'No projects yet' })).toBeVisible();

  await page.getByRole('button', { name: 'Create project' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Create a research project' });
  await dialog.getByLabel('Project title').fill('Sprint Two E2E Project');
  await dialog.getByLabel('Research area').fill('Machine Learning');
  await dialog.getByRole('button', { name: 'Create project' }).click();

  await expect(page.getByRole('link', { name: /Sprint Two E2E Project/ })).toBeVisible();
  await page.getByRole('link', { name: /Sprint Two E2E Project/ }).click();
  await expect(page.getByRole('heading', { name: 'Sprint Two E2E Project' })).toBeVisible();
  await expect(page.getByText('Machine Learning')).toBeVisible();

  await page
    .locator('#main-content')
    .getByRole('link', { name: 'Settings', exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(page.getByText('This project is read-only')).toBeVisible();

  await page.getByRole('button', { name: 'Unarchive', exact: true }).first().click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Unarchive', exact: true })
    .click();
  await expect(page.getByText('This project is read-only')).toHaveCount(0);
});

test('FR-004 return-to path after expired session and FR-003 logout', async ({ page }) => {
  const sessionEmail = await register(page, 'Session Researcher');
  await page.getByRole('banner').getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/account');
  await expect(page).toHaveURL(/\/login\?next=%2Faccount/);
  await page.getByLabel('Email').fill(sessionEmail);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Your profile and security' })).toBeVisible();

  await page.getByRole('banner').getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('NFR-006 and NFR-007 accessibility and 360px layout', async ({ page }) => {
  await page.goto('/login');
  const loginViolations = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(
    loginViolations.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
  ).toEqual([]);

  await register(page, 'Responsive Researcher');
  await page.setViewportSize({ width: 360, height: 800 });
  const overflowReport = await page.evaluate(() => {
    const offenders = [...document.querySelectorAll('*')]
      .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 6)
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
    return { overflow: document.documentElement.scrollWidth > window.innerWidth, offenders };
  });
  expect(
    overflowReport.overflow,
    `Overflowing elements: ${overflowReport.offenders.join(' | ')}`,
  ).toBe(false);

  const dashViolations = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(
    dashViolations.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
  ).toEqual([]);
});

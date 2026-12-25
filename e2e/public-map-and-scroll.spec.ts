import { expect, test } from '@playwright/test';

test.describe('Public landing, EN/HI toggle, map, and nested scroll guards', () => {
  test('renders landing hero with Rajiv Chowk highlight and toggles EN ↔ HI', async ({
    page,
  }) => {
    await page.goto('/');

    const heroHeading = page.getByRole('heading', {
      name: 'Every report strengthens one verified civic record.',
    });
    await expect(heroHeading).toBeVisible();

    const convergencePreview = page.getByTestId('hero-convergence-preview');
    await expect(convergencePreview).toBeVisible();
    await expect(
      convergencePreview.getByText('3 linked reports → 1 canonical issue'),
    ).toBeVisible();
    await expect(
      convergencePreview.locator('a[href="/issues/dl-rd-001"]'),
    ).toBeVisible();

    const langGroup = page.getByRole('group', { name: 'Interface language' });
    await langGroup.getByRole('button', { name: 'हिं' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    const hiHeroText = await page.getByRole('heading', { level: 1 }).textContent();
    expect(hiHeroText ?? '').toMatch(/[\u0900-\u097F]/);

    await page
      .getByRole('group', { name: /भाषा|Interface language/i })
      .getByRole('button', { name: 'EN' })
      .click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(heroHeading).toBeVisible();
  });

  test('opens /map with data-lenis-prevent guards and Civic Analyst Drawer', async ({
    page,
  }) => {
    await page.goto('/map');

    await expect(
      page.locator('[data-lenis-prevent]').first(),
    ).toBeVisible();

    const analyticsButton = page.getByRole('button', { name: 'Analytics' });
    await expect(analyticsButton).toBeVisible();
    await analyticsButton.click();

    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute('data-lenis-prevent', '');
    await expect(
      drawer.getByRole('heading', { name: 'Civic Analyst Drawer' }),
    ).toBeVisible();
    await expect(drawer.getByText('Duplicate Noise Reduction')).toBeVisible();
    await expect(drawer.getByText('SLA Aging Buckets')).toBeVisible();

    const drawerScrollRegion = drawer
      .locator('[data-lenis-prevent]')
      .first();
    await expect(drawerScrollRegion).toBeVisible();
    const overflowY = await drawerScrollRegion.evaluate((el) =>
      window.getComputedStyle(el).overflowY,
    );
    expect(['auto', 'scroll']).toContain(overflowY);
  });
});

import { expect, test } from '@playwright/test';

test.describe('Reduced motion accessibility emulation', () => {
  test.use({ reducedMotion: 'reduce' });

  test('renders landing hero immediately without Lenis inertia lock under prefers-reduced-motion', async ({
    page,
  }) => {
    await page.goto('/');

    const prefersReduced = await page.evaluate(
      () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    expect(prefersReduced).toBe(true);

    const heroHeading = page.getByRole('heading', {
      name: 'Every report strengthens one verified civic record.',
    });
    await expect(heroHeading).toBeVisible();

    const heroOpacity = await heroHeading.evaluate((el) =>
      Number.parseFloat(window.getComputedStyle(el).opacity),
    );
    expect(heroOpacity).toBeGreaterThan(0);

    const htmlClasses = await page.evaluate(
      () => document.documentElement.className,
    );
    expect(htmlClasses).not.toContain('lenis-smooth');
  });

  test('renders /map cleanly with reduced motion enabled', async ({ page }) => {
    await page.goto('/map');

    const prefersReduced = await page.evaluate(
      () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    expect(prefersReduced).toBe(true);

    await expect(
      page.getByRole('button', { name: 'Analytics' }),
    ).toBeVisible();

    const htmlClasses = await page.evaluate(
      () => document.documentElement.className,
    );
    expect(htmlClasses).not.toContain('lenis-smooth');
  });
});

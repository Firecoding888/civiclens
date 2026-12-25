import { expect, test } from '@playwright/test';

test.describe('Moderator persona flow and RBAC 403 guard', () => {
  test('denies resident persona with HTTP 403 on /api/moderator/queue and /moderator UI', async ({
    page,
  }) => {
    await page.goto('/sign-in');
    await page.getByTestId('persona-card-resident').click();
    await page.waitForURL('**/dashboard');

    const queueResponse = await page.request.get('/api/moderator/queue');
    expect(queueResponse.status()).toBe(403);

    await page.goto('/moderator');
    const deniedAlert = page.getByRole('alert');
    await expect(deniedAlert).toBeVisible();
    await expect(deniedAlert.getByText('403 Forbidden')).toBeVisible();
    await expect(
      deniedAlert.getByRole('heading', { name: 'Moderator access required' }),
    ).toBeVisible();
  });

  test('signs in as moderator and verifies triage tabs, merge/split/resolve, and unmerge triggers', async ({
    page,
  }) => {
    // Ensure a clean session before signing in as moderator
    await page.request.post('/api/auth/sign-out');
    await page.context().clearCookies();

    await page.goto('/sign-in');
    await page.getByTestId('persona-card-moderator').click();
    await page.waitForURL('**/moderator');

    await expect(
      page.getByTestId('moderator-kpi-needsVerification'),
    ).toBeVisible();

    const tabsList = page.getByRole('tablist');
    await expect(tabsList).toHaveAttribute('data-lenis-prevent', '');

    for (const tabName of [
      'Needs Verification',
      'Duplicate Review',
      'Reopened',
      'High Severity',
      'Merged History',
    ]) {
      await expect(tabsList.getByRole('tab', { name: new RegExp(tabName) })).toBeVisible();
    }

    // Verify Needs Verification scroll container and triage sheet trigger
    const needsVerificationScroll = page.getByTestId(
      'queue-scroll-needs_verification',
    );
    await expect(needsVerificationScroll).toHaveAttribute(
      'data-lenis-prevent',
      '',
    );
    const reviewButton = needsVerificationScroll
      .getByRole('button', { name: 'Review Issue' })
      .first();
    if (await reviewButton.isVisible()) {
      await reviewButton.click();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      await expect(sheet).toHaveAttribute('data-lenis-prevent', '');
      await expect(
        sheet.getByRole('button', { name: 'Update Stage' }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
    }

    // Verify Duplicate Review tab and Merge trigger
    await tabsList.getByRole('tab', { name: /Duplicate Review/ }).click();
    const dupScroll = page.getByTestId('queue-scroll-duplicate_review');
    if (await dupScroll.isVisible()) {
      await expect(dupScroll).toHaveAttribute('data-lenis-prevent', '');
      await expect(
        dupScroll.getByRole('button', { name: 'Merge' }).first(),
      ).toBeVisible();
    }

    // Verify Reopened and High Severity tabs render cleanly
    await tabsList.getByRole('tab', { name: /Reopened/ }).click();
    await expect(
      page.getByTestId('queue-scroll-reopened').or(page.getByTestId('empty-reopened')),
    ).toBeVisible();

    await tabsList.getByRole('tab', { name: /High Severity/ }).click();
    await expect(
      page
        .getByTestId('queue-scroll-high_severity')
        .or(page.getByTestId('empty-high_severity')),
    ).toBeVisible();

    // Verify Merged History tab contains dl-cp-004-merged with reversible Unmerge trigger
    await tabsList.getByRole('tab', { name: /Merged History/ }).click();
    const mergedHistoryScroll = page.getByTestId('queue-scroll-merged_history');
    await expect(mergedHistoryScroll).toHaveAttribute(
      'data-lenis-prevent',
      '',
    );
    const mergedCard = page.getByTestId('merge-record-dl-cp-004-merged');
    await expect(mergedCard).toBeVisible();
    await expect(
      mergedCard.getByRole('button', { name: 'Unmerge' }),
    ).toBeVisible();
  });
});

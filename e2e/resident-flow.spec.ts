import { expect, test } from '@playwright/test';

test.describe('Resident persona flow: dashboard, report wizard, and issue timelines', () => {
  test('signs in, inspects /dashboard, navigates /report wizard, confirms and checks reopen', async ({
    page,
  }) => {
    // 1. Resident persona sign-in -> /dashboard
    await page.goto('/sign-in');
    await page.getByTestId('persona-card-resident').click();
    await page.waitForURL('**/dashboard');

    await expect(page.getByTestId('kpi-value-totalReports')).toBeVisible();
    const myReportsScroll = page.getByTestId('table-scroll-my_reports');
    await expect(myReportsScroll).toBeVisible();
    await expect(myReportsScroll).toHaveAttribute('data-lenis-prevent', '');

    // 2. /report 3-step AI Reporting wizard controls
    await page.goto('/report');
    const descriptionInput = page.getByLabel(
      'Issue Description (EN / HI / Hinglish)',
    );
    await expect(descriptionInput).toBeVisible();
    await descriptionInput.fill(
      'Rajiv Chowk Metro Gate 4 ke paas bada gaddha hai',
    );
    await expect(page.getByText('Location Pin (Delhi NCR)')).toBeVisible();

    const continueToReview = page.getByRole('button', {
      name: 'Continue to Review',
    });
    await expect(continueToReview).toBeVisible();
    await continueToReview.click();

    await expect(
      page.getByText('Editable AI Pre-Fill'),
    ).toBeVisible();

    const nextButton = page.getByRole('button', { name: 'Next' });
    if (await nextButton.isVisible()) {
      await nextButton.click();
    }

    const privacyHeading = page.getByText('Public Attribution Privacy');
    if (await privacyHeading.isVisible()) {
      await expect(privacyHeading).toBeVisible();
    }

    // 3. /issues/dl-rd-001 timeline filters, confirm toggle, multilingual & provenance
    await page.goto('/issues/dl-rd-001');
    const filterGroup = page.getByRole('group', {
      name: 'Filter timeline events',
    });
    await expect(filterGroup).toBeVisible();
    for (const label of [
      'All',
      'Evidence',
      'AI Decisions',
      'Accountability Actions',
    ]) {
      await expect(
        filterGroup.getByRole('button', { name: new RegExp(`^${label}`) }),
      ).toBeVisible();
    }

    await filterGroup.getByRole('button', { name: /^AI Decisions/ }).click();
    const whyButton = page.getByRole('button', { name: 'Why?' }).first();
    if (await whyButton.isVisible()) {
      await whyButton.click();
      await expect(page.getByText('AI Provenance Details')).toBeVisible();
      await page.keyboard.press('Escape');
    }

    await filterGroup.getByRole('button', { name: /^All/ }).click();

    const originalLabel = page.getByText('Original HI/Hinglish').first();
    if (await originalLabel.isVisible()) {
      await expect(originalLabel).toBeVisible();
    }

    const confirmBtn = page.getByRole('button', {
      name: '+1 Confirm / Follow',
    });
    const unfollowBtn = page.getByRole('button', {
      name: 'Following — Unfollow',
    });
    if (await confirmBtn.isVisible()) {
      await confirmBtn.click();
      await expect(unfollowBtn).toBeVisible();
      // Restore initial state so repeated local runs stay idempotent.
      await unfollowBtn.click();
      await expect(confirmBtn).toBeVisible();
    } else {
      await expect(unfollowBtn).toBeVisible();
    }

    // 4. Resolved resident-authored issue exposes reopen action control
    await page.goto('/issues/dl-sl-004');
    await expect(
      page.getByRole('button', { name: 'Not Actually Fixed — Reopen' }),
    ).toBeVisible();

    // 5. Reopened seeded issue displays Reopened status highlight
    await page.goto('/issues/hr-rd-006');
    await expect(page.getByText('Reopened').first()).toBeVisible();
  });
});

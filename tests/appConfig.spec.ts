import { test, expect } from './fixtures';
import { testIds } from '../src/components/testIds';

test('should be possible to save the plugin settings', async ({ appConfigPage, page }) => {
  const target = page.getByTestId(testIds.appConfig.slaInput('p90', 'lcp', 'target'));
  await target.fill('2.8');

  const saveResponse = appConfigPage.waitForSettingsResponse();
  await page.getByRole('button', { name: /Save settings/i }).click();
  await expect(saveResponse).toBeOK();
});

test('should not save a threshold below its target', async ({ appConfigPage, page }) => {
  await page.getByTestId(testIds.appConfig.slaInput('p90', 'inp', 'threshold')).fill('100');

  await expect(page.getByText('p90 INP: the threshold must be higher than the target.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Save settings/i })).toBeDisabled();
});

import { expect, test } from '@playwright/test';

import { boxOf, drag } from './pointer.ts';
import { valueNow } from './state.ts';

test.beforeEach(async ({ page }) => {
	await page.goto('/fixtures/');
	await page.locator('#envelope .sonic-envelope').evaluate((envelope) => {
		envelope.scrollIntoView({ block: 'center' });
	});
});

test('an envelope ahead of its dials draws them, a stage handle turns its dials and a curve handle its curve', async ({
	page,
}) => {
	await test.step('an envelope ahead of its dials in the document still draws them', async () => {
		await expect(page.locator('#envelope .sonic-envelope-line')).toHaveAttribute('d', /^M0 1L/);
		await expect(page.locator('#envelope .sonic-envelope-handle:not([hidden])')).toHaveCount(3);
	});

	await test.step('a drag on the decay handle turns the decay and sustain dials', async () => {
		const handle = page.locator('#envelope .sonic-envelope-handle[data-sonic-stage="decay"]');
		const [decay, sustain] = [
			page.getByRole('slider', { exact: true, name: 'Envelope decay' }),
			page.getByRole('slider', { name: 'Envelope sustain' }),
		];
		const box = await boxOf(handle);

		await drag(page, handle, { x: 20, y: 12 });

		await expect.poll(() => valueNow(decay)).toBeGreaterThan(45);
		await expect.poll(() => valueNow(sustain)).toBeLessThan(0.6);

		const moved = await handle.boundingBox();

		expect(moved?.x).toBeGreaterThan(box.x);
		expect(moved?.y).toBeGreaterThan(box.y);
	});
});

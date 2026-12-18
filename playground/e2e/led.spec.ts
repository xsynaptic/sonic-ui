import type { Locator } from '@playwright/test';

import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/fixtures/');
});

function readLens(led: Locator): Promise<string> {
	return led.evaluate((element) => {
		const style = getComputedStyle(element, '::after');

		return `${style.backgroundImage} ${style.backgroundColor}`;
	});
}

test('each lens differs from the rest, and a button lights the LED it holds: idle while armed, lit once latched', async ({
	page,
}) => {
	const lenses = await Promise.all(
		['#led', '#led-lit', '#led-warning', '#led-danger', '#led-idle', '#led-ok'].map((selector) =>
			readLens(page.locator(selector)),
		),
	);
	const [unlit, lit] = lenses;
	const idle = lenses[4];

	expect(new Set(lenses).size).toBe(lenses.length);

	const held = page.locator('#power .sonic-button .sonic-led');

	expect(await readLens(held)).toBe(unlit);

	await page.locator('#power .sonic-button').click();
	expect(await readLens(held)).toBe(lit);

	const armed = page.locator('#armed-led .sonic-button .sonic-led');

	expect(await readLens(armed)).toBe(idle);

	await page.locator('#armed-led .sonic-button').click();
	expect(await readLens(armed)).toBe(lit);
});

test('a slider lights its child LED only at its origin, and one that follows the control too', async ({
	page,
}) => {
	const host = page.locator('#rest');
	const led = host.locator(':scope > .sonic-led');
	const [unlit, lit] = [
		await readLens(page.locator('#led')),
		await readLens(page.locator('#led-lit')),
	];

	expect(await readLens(led)).toBe(lit);

	const write = (value: string): Promise<void> =>
		host.evaluate((element, next) => {
			element.setAttribute('value', next);
		}, value);

	await write('-1');
	expect(await readLens(led)).toBe(unlit);

	await write('0');
	expect(await readLens(led)).toBe(lit);

	await host.evaluate((element) => {
		element.setAttribute('disabled', '');
	});
	expect(await readLens(led)).toBe(unlit);

	await host.evaluate((element) => {
		element.removeAttribute('disabled');
		element.append(element.querySelector(':scope > .sonic-led') ?? '');
	});
	expect(await readLens(led)).toBe(lit);
});

test('a toggle lights the LED on its cap only while on', async ({ page }) => {
	const host = page.locator('#record');
	const led = host.locator('.sonic-toggle-cap > .sonic-led');
	const on = await readLens(led);

	await host.evaluate((element) => {
		element.setAttribute('value', 'safe');
	});
	await expect.poll(() => readLens(led)).not.toBe(on);
	expect(await readLens(led)).toBe(await readLens(page.locator('#led')));
});

test('an LED in a disabled latched button dims and does not go out', async ({ page }) => {
	const host = page.locator('#power');
	const held = host.locator('.sonic-button .sonic-led');
	const unlit = await readLens(held);

	await host.locator('.sonic-button').click();

	const lit = await readLens(held);

	await host.evaluate((element) => {
		element.setAttribute('disabled', '');
	});

	const dimmed = await readLens(held);

	expect(dimmed).not.toBe(lit);
	expect(dimmed).not.toBe(unlit);
});

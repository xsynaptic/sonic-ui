import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { boxOf, centerOf } from './pointer.ts';
import { test } from './stripped.ts';

function isReadoutOpen(readout: Locator): Promise<boolean> {
	return readout.evaluate((element) => element.matches(':popover-open'));
}

// Whole pixels, since Firefox and WebKit round the pointer
async function pressDial(page: Page, offset = 0): Promise<{ x: number; y: number }> {
	const box = await boxOf(page.locator('#level .sonic-dial'));

	const start = {
		x: Math.round(box.x + box.width / 2 + offset),
		y: Math.round(box.y + box.height / 2),
	};

	await page.mouse.move(start.x, start.y);
	await page.mouse.down();

	return start;
}

async function hold(page: Page, part: Locator, by: { x: number; y: number }): Promise<void> {
	await part.evaluate((element) => {
		element.scrollIntoView({ block: 'center' });
	});

	const start = await centerOf(part);

	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move(start.x + by.x, start.y + by.y, { steps: 4 });
}

async function expectAbove(readout: Locator, part: Locator): Promise<void> {
	await expect(readout).toBeVisible();

	const [bubble, anchor] = [await boxOf(readout), await boxOf(part)];

	const gap = anchor.y - (bubble.y + bubble.height);

	expect(Math.abs(bubble.x + bubble.width / 2 - (anchor.x + anchor.width / 2))).toBeLessThan(1.5);
	expect(gap).toBeGreaterThanOrEqual(0);
	expect(gap).toBeLessThan(bubble.height);
}

test.describe('reveal', () => {
	test.beforeEach(async ({ page }) => {
		await page.clock.install({ time: 0 });
		await page.goto('/fixtures/');
		await page.clock.pauseAt(60_000);
	});

	test('a held press shows the readout after the reveal delay until release, a drag shows it at once, and a key shows it for a second', async ({
		page,
	}) => {
		const readout = page.locator('#level .sonic-dial-readout');

		await test.step('the reveal delay token sets how long a held press waits', async () => {
			await page.locator('#level').evaluate((host) => {
				host.style.setProperty('--sonic-reveal-delay', '0.4s');
			});
			await page.clock.runFor(1000);
			// Off the last press's spot, which would read as a double press
			await pressDial(page, 8);
			await page.clock.runFor(399);
			expect(await isReadoutOpen(readout)).toBe(false);

			await page.clock.runFor(1);
			expect(await isReadoutOpen(readout)).toBe(true);
			await page.mouse.up();
			await page.locator('#level').evaluate((host) => {
				host.style.removeProperty('--sonic-reveal-delay');
			});
		});
	});
});

test.describe('placement', () => {
	test.use({ reducedMotion: 'reduce' });

	test(
		'a closed readout is not rendered, and opens above a dial in a filtered bar with room below it',
		{ tag: '@mobile' },
		async ({ page }) => {
			await page.goto('/fixtures/docked/');
			await page.evaluate(() => {
				window.scrollTo(0, document.body.scrollHeight);
			});

			const host = page.locator('#docked');

			await expect(host.locator('.sonic-dial-readout')).toHaveCSS('display', 'none');
			await host.getByRole('slider').focus();
			await page.keyboard.press('ArrowUp');
			await expect(host.locator('.sonic-dial-readout')).toBeVisible();

			const gap = await host.evaluate((element) => {
				const dial = element.querySelector('.sonic-dial')?.getBoundingClientRect();
				const readout = element.querySelector('.sonic-dial-readout')?.getBoundingClientRect();
				if (!dial || !readout) throw new Error('The dial did not render');

				return dial.top - readout.bottom;
			});

			expect(gap).toBeGreaterThanOrEqual(0);
		},
	);

	test(
		'the readout stays above a dial in a sticky filtered bar wherever the page is scrolled',
		{ tag: '@mobile' },
		async ({ page }) => {
			await page.goto('/fixtures/docked/');

			const host = page.locator('#sticky');
			const gaps: Array<number> = [];

			for (const share of [0, 0.3, 0.6, 1]) {
				await page.evaluate((at) => {
					window.scrollTo(0, (document.body.scrollHeight - window.innerHeight) * at);
				}, share);
				await host.getByRole('slider').focus();
				await page.keyboard.press('ArrowUp');
				await expect(host.locator('.sonic-dial-readout')).toBeVisible();
				gaps.push(
					await host.evaluate((element) => {
						const dial = element.querySelector('.sonic-dial')?.getBoundingClientRect();
						const readout = element.querySelector('.sonic-dial-readout')?.getBoundingClientRect();
						if (!dial || !readout) throw new Error('The dial did not render');

						return dial.top - readout.bottom;
					}),
				);
				await host.getByRole('slider').blur();
				await expect(host.locator('.sonic-dial-readout')).toBeHidden();
			}

			expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
		},
	);

	test('a readout size in em follows the control, not the readout', async ({ page }) => {
		await page.goto('/fixtures/');

		const host = page.locator('#level');

		await host.evaluate((element) => {
			element.style.setProperty('font-size', '20px');
			element.style.setProperty('--sonic-readout-size', '3em');
		});

		const readout = host.locator('.sonic-dial-readout');

		await expect(readout).toHaveCSS('block-size', '60px');
		await expect(readout).toHaveCSS('font-size', '30px');
	});
});

test.describe('over a held point', () => {
	test.use({ reducedMotion: 'reduce' });

	test.beforeEach(async ({ page }) => {
		await page.goto('/fixtures/');
	});

	test('the XY pad readout names both axes and stays over the puck as it moves', async ({
		page,
	}) => {
		const puck = page.locator('#xy-log .sonic-xy-puck');
		const readout = page.locator('#xy-log .sonic-xy-readout');

		await hold(page, puck, { x: 24, y: 14 });
		await expectAbove(readout, puck);
		await expect(readout).toHaveText(/^Cutoff \d+, Resonance -?[\d.]+$/);

		const first = await centerOf(puck);

		await page.mouse.move(first.x - 40, first.y - 30, { steps: 4 });

		const second = await centerOf(puck);

		expect(second.x).toBeLessThan(first.x - 20);
		await expectAbove(readout, puck);

		await page.mouse.up();
		await expect(readout).toBeHidden();
	});

	test('the envelope readout sits over whichever handle is held', async ({ page }) => {
		const readout = page.locator('#envelope-curves .sonic-envelope-readout');
		const decay = page.locator('#envelope-curves .sonic-envelope-handle[data-sonic-stage="decay"]');
		const attack = page.locator(
			'#envelope-curves .sonic-envelope-handle[data-sonic-stage="attack"]',
		);

		await hold(page, decay, { x: 16, y: 10 });
		await expectAbove(readout, decay);
		await expect(readout).toHaveText(/^\d+, 0\.\d+$/);

		await page.mouse.up();
		await expect(readout).toBeHidden();

		await hold(page, attack, { x: -12, y: 0 });
		await expectAbove(readout, attack);
		await expect(readout).toHaveText(/^\d+$/);
	});
});

test.describe("a strip's readout", () => {
	test.use({ reducedMotion: 'reduce' });

	interface Shown {
		above: number;
		below: number;
		center: number;
		left: number;
		right: number;
	}

	async function openStrip(
		page: Page,
		placement?: 'lane',
	): Promise<(seconds: number) => Promise<Shown>> {
		await page.goto('/fixtures/');

		const wavestrip = page.locator('#wavestrip');
		const bubble = wavestrip.locator('.sonic-wavestrip-readout');

		await wavestrip.evaluate((host: HTMLElementTagNameMap['sonic-wavestrip'], at) => {
			host.readoutPlacement = at;
			host.style.setProperty('--sonic-wavestrip-marker-size', '6px');
			host.style.setProperty('--sonic-wavestrip-marker-edge-width', '1px');
		}, placement);
		await wavestrip.locator('canvas').scrollIntoViewIfNeeded();

		return async (seconds) => {
			const strip = await boxOf(wavestrip.locator('.sonic-wavestrip'));
			const x = strip.x + (seconds / 300) * strip.width;

			await page.mouse.move(x, strip.y + strip.height - 4);
			await expect(bubble).toBeVisible();

			const box = await boxOf(bubble);

			return {
				above: strip.y - (box.y + box.height),
				below: box.y - strip.y,
				center: box.x + box.width / 2 - x,
				left: box.x - strip.x,
				right: strip.x + strip.width - (box.x + box.width),
			};
		};
	}

	test('in its lane it hangs under the covering marker, and at the top lane over a region or before the first marker', async ({
		page,
	}) => {
		const hover = await openStrip(page, 'lane');
		const topLane = 7 + 6;

		for (const [seconds, top] of [
			[45, topLane],
			[61, topLane],
			[100, topLane + 7],
			[160, topLane],
			[250, topLane],
		] as const) {
			const { below, center } = await hover(seconds);

			expect(Math.abs(below - top), `at ${String(seconds)}`).toBeLessThanOrEqual(1);
			expect(Math.abs(center), `at ${String(seconds)}`).toBeLessThanOrEqual(1.5);
		}
	});

	test('by default it sits over the strip, and a long one is cut to the strip or to a smaller cap', async ({
		page,
	}) => {
		const wavestrip = page.locator('#wavestrip');
		const bubble = wavestrip.locator('.sonic-wavestrip-readout');
		const hover = await openStrip(page);
		const plain = await hover(100);

		expect(Math.abs(plain.above - 6)).toBeLessThanOrEqual(1);
		expect(Math.abs(plain.center)).toBeLessThanOrEqual(1.5);

		await wavestrip.evaluate((host: HTMLElementTagNameMap['sonic-wavestrip']) => {
			host.formatValue = () => 'A title far longer than the strip it is read from, '.repeat(3);
		});

		const long = await hover(110);

		expect([Math.round(long.left), Math.round(long.right)]).toEqual([0, 0]);
		expect(
			await bubble.locator('span').evaluate((text) => text.scrollWidth > text.clientWidth),
		).toBe(true);

		await wavestrip.evaluate((host) => {
			host.style.setProperty('--sonic-wavestrip-readout-max', '120px');
		});
		await hover(150);
		await expect(bubble).toHaveCSS('width', '120px');
	});

	test('docked at the foot of the page it stays in its lane', async ({ page }) => {
		const hover = await openStrip(page, 'lane');

		await page.locator('#wavestrip-box').evaluate((box) => {
			box.style.cssText = 'position: fixed; inset: auto auto 0 2rem';
		});

		const { below } = await hover(45);

		expect(below).toBeGreaterThan(0);
	});

	test('nothing moves it through its fade, whatever playback writes', async ({
		browserName,
		page,
	}) => {
		test.skip(browserName !== 'chromium', 'Firefox and WebKit hide a closed popover at once');
		await page.emulateMedia({ reducedMotion: 'no-preference' });

		const hover = await openStrip(page, 'lane');
		const wavestrip = page.locator('#wavestrip');

		await wavestrip.evaluate((host) => {
			host.style.setProperty('--sonic-fade-duration', '5s');
		});
		await hover(100);

		const read = () =>
			wavestrip.locator('.sonic-wavestrip-readout').evaluate((bubble) => {
				const { x, y } = bubble.getBoundingClientRect();

				return { isOpen: bubble.matches(':popover-open'), x, y: Math.round(y / 8) };
			});
		const open = await read();

		await page.mouse.move(0, 0);
		await wavestrip.evaluate((host: HTMLElementTagNameMap['sonic-wavestrip']) => {
			host.value = 280;
		});

		const fading = await read();

		expect(open.isOpen).toBe(true);
		expect(fading).toEqual({ ...open, isOpen: false });
	});
});

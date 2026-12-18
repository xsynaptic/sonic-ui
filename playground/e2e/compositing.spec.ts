import { expect, test } from '@playwright/test';

import type { TraceEvent } from './trace.ts';

import { readTrace } from './trace.ts';

const capStyles = { round: '--sonic-button-radius-ratio: 0.5', square: '' };

const travelling = [
	'sonic-button-spinner-cross',
	'sonic-button-spinner-rise',
	'sonic-button-spinner-spin',
];

const cases = [
	{ copies: 1, motion: 'no-preference', names: travelling },
	{ copies: 20, motion: 'no-preference', names: travelling },
	{ copies: 1, motion: 'reduce', names: ['sonic-button-busy'] },
] as const;

// Chromium reuses animation ids, so a failure is named after the last animation that started with that id
function failures(events: Array<TraceEvent>): Array<string> {
	const names = new Map<string | undefined, string | undefined>();
	const inOrder = events
		.filter(({ name }) => name === 'Animation')
		.toSorted((left, right) => left.ts - right.ts);

	return inOrder.flatMap(({ args, id2, ph }) => {
		const { compositeFailed, displayName, unsupportedProperties } = args?.data ?? {};

		if (ph === 'b') names.set(id2?.local, displayName);
		if (!compositeFailed) return [];

		return `${String(names.get(id2?.local))}: ${String(compositeFailed)} ${String(unsupportedProperties)}`;
	});
}

function mainThreadWork(events: Array<TraceEvent>, from: number, to = Infinity): number {
	return events.filter(
		({ name, ts }) =>
			ts > from && ts < to && ['Layout', 'Paint', 'UpdateLayoutTree'].includes(name),
	).length;
}

for (const { copies, motion, names } of cases) {
	test(
		`${String(copies)} busy spinner(s) of each shape under ${motion} motion run on the compositor and leave the main thread idle once started`,
		{ tag: '@trace' },
		async ({ page }) => {
			await page.emulateMedia({ reducedMotion: motion });
			await page.goto('/fixtures/solo/button/');
			await expect(page.locator('#solo .sonic-button')).toBeVisible();

			const session = await page.context().newCDPSession(page);
			const events = await readTrace(session, async () => {
				const styles = Object.values(capStyles).flatMap((style) =>
					Array.from({ length: copies }, () => style),
				);

				await page.locator('#solo').evaluate((solo, buttonStyles) => {
					for (const style of buttonStyles) {
						solo.insertAdjacentHTML(
							'beforeend',
							`<sonic-button aria-label="Load" busy style="--sonic-button-spinner: rgb(255 120 0); ${style}"><span>Q</span></sonic-button>`,
						);
					}
				}, styles);
				await expect(page.locator('#solo .sonic-button-spinner')).toHaveCount(styles.length);
				await page.evaluate(async () => {
					await new Promise((resolve) => setTimeout(resolve, 500));
					performance.mark('started');
					await new Promise((resolve) => setTimeout(resolve, 1000));
				});
			});

			const started = events.find(({ name }) => name === 'started')?.ts ?? 0;
			const running = new Set(
				events
					.filter(({ name }) => name === 'Animation')
					.map(({ args }) => args?.data?.displayName),
			);

			for (const name of names) expect(running).toContain(name);
			expect.soft(failures(events)).toEqual([]);
			// An animation on the main thread restyles about sixty times in this second
			expect(mainThreadWork(events, started)).toBeLessThan(5);
		},
	);
}

test(
	'a button’s glow fades both ways on the compositor, and fading out leaves the main thread idle once its cap has landed',
	{ tag: '@trace' },
	async ({ page }) => {
		await page.goto('/fixtures/solo/button/');

		const button = page.locator('#solo .sonic-button');

		await expect(button).toHaveAttribute('aria-pressed', 'true');
		await button.hover();
		await page.evaluate(async () => {
			document.addEventListener('pointerdown', () => performance.mark('pressed'), { once: true });
			await new Promise((resolve) => setTimeout(resolve, 500));
		});

		const session = await page.context().newCDPSession(page);
		const events = await readTrace(session, async () => {
			for (const _turn of ['off', 'on']) {
				await page.mouse.down();
				await page.mouse.up();
				await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 600)));
			}
		});

		const pressed = events.find(({ name }) => name === 'pressed')?.ts ?? NaN;
		const fades = events.filter(
			({ args, name, ph }) =>
				name === 'Animation' && ph === 'b' && args?.data?.displayName === 'opacity',
		);

		expect(fades).toHaveLength(2);
		expect(failures(events).filter((failure) => failure.startsWith('opacity'))).toEqual([]);
		expect(mainThreadWork(events, pressed + 200_000, pressed + 400_000)).toBeLessThan(5);
	},
);

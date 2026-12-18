import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { paintedClip, paintedRuns } from './paint-probe.ts';
import { boxOf, centerOf } from './pointer.ts';

async function mount(page: Page, markup: string): Promise<void> {
	await page.goto('/fixtures/solo/button/');
	await page.evaluate((html) => {
		document.body.innerHTML = html;
	}, markup);
}

function hintButton(id: string, name: string, attributes = ''): string {
	return `<sonic-button aria-label="${name}" hint="${name}" id="${id}" ${attributes}></sonic-button>`;
}

function buttonOf(page: Page, id: string): Locator {
	return page.locator(`#${id} > .sonic-button`);
}

function openHints(page: Page): Promise<Array<string>> {
	return page
		.locator('.sonic-button-hint')
		.evaluateAll((bubbles) =>
			bubbles
				.filter((bubble) => bubble.matches(':popover-open'))
				.map((bubble) => bubble.textContent),
		);
}

async function pauseClock(page: Page): Promise<void> {
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(60_000);
}

async function openByHover(page: Page, id: string): Promise<Locator> {
	await buttonOf(page, id).hover();
	await expect.poll(() => openHints(page)).toHaveLength(1);

	return buttonOf(page, id).locator('.sonic-button-hint');
}

const row = `<div style="padding: 80px; display: flex; gap: 20px">${hintButton('play', 'Play')}${hintButton('next', 'Next')}</div>`;

test.describe('by hover', () => {
	test('a hint waits 700ms under the pointer, then follows it to a neighbour at once, and waits again once it has been gone 300ms', async ({
		page,
	}) => {
		await mount(page, row);
		await pauseClock(page);

		const [play, next] = [buttonOf(page, 'play'), buttonOf(page, 'next')];

		await play.hover();
		await page.clock.runFor(699);
		expect(await openHints(page)).toEqual([]);
		await page.clock.runFor(1);
		expect(await openHints(page)).toEqual(['Play']);

		await page.mouse.move(5, 5);
		expect(await openHints(page)).toEqual([]);

		await page.clock.runFor(300);
		await next.hover();
		expect(await openHints(page)).toEqual(['Next']);

		await page.mouse.move(5, 5);
		await page.clock.runFor(301);
		await play.hover();
		expect(await openHints(page)).toEqual([]);
	});

	test('a hint takes its delay and skip delay from the tokens on its own button', async ({
		page,
	}) => {
		await mount(
			page,
			`<div style="--sonic-button-hint-delay: 200ms; --sonic-button-hint-skip-delay: 50ms; padding: 80px; display: flex; gap: 20px">${hintButton('play', 'Play')}${hintButton('next', 'Next', 'style="--sonic-button-hint-delay: 400ms"')}</div>`,
		);
		await pauseClock(page);

		const [play, next] = [buttonOf(page, 'play'), buttonOf(page, 'next')];

		await play.hover();
		await page.clock.runFor(199);
		expect(await openHints(page)).toEqual([]);
		await page.clock.runFor(1);
		expect(await openHints(page)).toEqual(['Play']);

		await page.mouse.move(5, 5);
		await page.clock.runFor(51);
		await next.hover();
		await page.clock.runFor(399);
		expect(await openHints(page)).toEqual([]);
		await page.clock.runFor(1);
		expect(await openHints(page)).toEqual(['Next']);

		await page.mouse.move(5, 5);
		await page.clock.runFor(50);
		await play.hover();
		expect(await openHints(page)).toEqual(['Play']);
	});

	test('a press closes a hint, or stops one still waiting, until the pointer leaves and returns', async ({
		page,
	}) => {
		await mount(page, row);
		await pauseClock(page);

		const play = buttonOf(page, 'play');

		for (const waitMs of [300, 700]) {
			await play.hover();
			await page.clock.runFor(waitMs);
			await page.mouse.down();
			await page.mouse.up();
			await page.clock.runFor(1000);
			expect(await openHints(page), `after ${String(waitMs)}ms`).toEqual([]);

			await page.mouse.move(5, 5);
			await page.clock.runFor(1000);
		}

		await play.hover();
		await page.clock.runFor(700);
		expect(await openHints(page)).toEqual(['Play']);
	});

	test('an open hint takes new words and closes as its button expands, and neither opens one', async ({
		page,
	}) => {
		await mount(page, row);

		const play = page.locator('#play');
		const rename = (name: string): Promise<void> =>
			play.evaluate((element, words) => {
				element.setAttribute('hint', words);
			}, name);

		await openByHover(page, 'play');
		await rename('Pause');
		expect(await openHints(page)).toEqual(['Pause']);

		await play.evaluate((element) => {
			element.setAttribute('expanded', 'true');
		});
		expect(await openHints(page)).toEqual([]);

		await pauseClock(page);
		await page.mouse.move(5, 5);
		await buttonOf(page, 'play').hover();
		await page.clock.runFor(800);
		await play.evaluate((element) => {
			element.removeAttribute('expanded');
		});
		await rename('Play');
		expect(await openHints(page)).toEqual([]);
	});

	test('disabling a button closes its open hint', async ({ page }) => {
		await mount(page, row);
		await openByHover(page, 'play');
		await page.locator('#play').evaluate((element) => {
			element.toggleAttribute('disabled', true);
		});
		expect(await openHints(page)).toEqual([]);
	});

	test('a disabled button shows its hint, and one with a name but no words shows none', async ({
		page,
	}) => {
		await mount(
			page,
			`<div style="padding: 80px">${hintButton('off', 'Off', 'disabled')}<sonic-button aria-label="Named" hint id="named"></sonic-button></div>`,
		);

		const off = await centerOf(buttonOf(page, 'off'));

		await page.mouse.move(off.x, off.y);
		await expect.poll(() => openHints(page)).toEqual(['Off']);
		await pauseClock(page);
		await buttonOf(page, 'named').hover();
		expect(await openHints(page)).toEqual([]);
		await page.clock.runFor(800);
		expect(await openHints(page)).toEqual([]);
	});

	for (const side of ['above', 'below']) {
		test(`the pointer crosses the gap and an edge of 2px onto a hint ${side} its button, which then closes as it leaves`, async ({
			page,
		}) => {
			await mount(
				page,
				`<div style="--sonic-readout-edge: red; --sonic-readout-edge-width: 2px; padding: ${side === 'above' ? '80px' : '0 80px'}">${hintButton('play', 'Play')}</div>`,
			);

			const bubble = await openByHover(page, 'play');
			const [from, to] = [await centerOf(buttonOf(page, 'play')), await centerOf(bubble)];
			const step = Math.sign(to.y - from.y);

			expect(step).toBe(side === 'above' ? -1 : 1);

			for (let { y } = from; (to.y - y) * step > 0; y += step) {
				await page.mouse.move(from.x, y);
				expect(await openHints(page), `at ${String(y)}`).toEqual(['Play']);
			}

			await page.mouse.move(from.x + 200, to.y);
			expect(await openHints(page)).toEqual([]);
		});
	}

	test('a press on a hint neither clicks nor focuses its button, nor sinks its cap, nor turns its glow', async ({
		page,
	}) => {
		await mount(page, `<div style="padding: 80px">${hintButton('mute', 'Mute', 'latching')}</div>`);
		await page.addStyleTag({
			content: '.sonic-button, .sonic-button * { transition: none !important }',
		});
		await page.addStyleTag({ content: '.sonic-button::before { transition: none !important }' });

		const button = buttonOf(page, 'mute');
		const read = () =>
			button.evaluate((element) => ({
				glow: getComputedStyle(element, '::before').opacity,
				isFocused: element === document.activeElement,
				scale: getComputedStyle(element.querySelector('.sonic-button-cap') ?? element).scale,
			}));
		const bubble = await openByHover(page, 'mute');
		const rest = await read();
		const at = await centerOf(bubble);

		await page.mouse.move(at.x, at.y, { steps: 10 });
		await page.mouse.down();
		expect(await read()).toEqual(rest);
		await page.mouse.up();

		expect(await read()).toEqual({ ...rest, isFocused: false });
		await expect(button).toHaveAttribute('aria-pressed', 'false');
		expect(await openHints(page)).toEqual(['Mute']);
	});

	test('a button just past an open hint still takes its click', async ({ page }) => {
		await mount(
			page,
			`<div style="display: grid; gap: 34px; justify-content: start; padding: 40px">${hintButton('upper', 'Upper', 'latching')}${hintButton('lower', 'Lower')}</div>`,
		);

		const bubble = await openByHover(page, 'lower');
		const [upper, box] = [await boxOf(buttonOf(page, 'upper')), await boxOf(bubble)];

		expect(box.y - (upper.y + upper.height)).toBeLessThan(4);
		await page.mouse.click(box.x + box.width / 2, upper.y + upper.height - 1);
		await expect(buttonOf(page, 'upper')).toHaveAttribute('aria-pressed', 'true');
	});

	test('Escape closes a hint and leaves the menu under it open', async ({ page }) => {
		await mount(
			page,
			`<div id="menu" popover style="inset: 80px auto auto 80px; padding: 60px">${hintButton('play', 'Play')}</div>`,
		);

		const menu = page.locator('#menu');
		const isMenuOpen = (): Promise<boolean> =>
			menu.evaluate((element) => element.matches(':popover-open'));

		await menu.evaluate((element: HTMLElement) => {
			element.showPopover();
		});
		await openByHover(page, 'play');
		expect(await isMenuOpen()).toBe(true);

		await page.keyboard.press('Escape');
		await expect.poll(() => openHints(page)).toEqual([]);
		expect(await isMenuOpen()).toBe(true);

		await page.keyboard.press('Escape');
		await expect.poll(isMenuOpen).toBe(false);
	});

	for (const isInline of [true, false]) {
		test(`a menu anchored to a hinted element ${isInline ? 'inline' : 'from a sheet'} still opens at it once the hint has shown`, async ({
			page,
		}) => {
			await mount(
				page,
				`<style>${isInline ? '' : '#more { anchor-name: --menu }'} #menu { inset: anchor(bottom) auto auto anchor(left); margin: 0; position: fixed; position-anchor: --menu }</style><div style="padding: 80px 200px"><button data-sonic-hint="More" id="more" popovertarget="menu" ${isInline ? 'style="anchor-name: --menu"' : ''}>…</button></div><div id="menu" popover>Menu</div>`,
			);
			test.skip(
				!(await page.evaluate(() => CSS.supports('anchor-name', '--a'))),
				'This engine has no anchor positioning',
			);

			const more = page.locator('#more');

			await more.hover();
			await expect.poll(() => openHints(page)).toEqual(['More']);
			await more.click();

			const [button, menu] = [await boxOf(more), await boxOf(page.locator('#menu'))];

			expect(menu.x).toBeCloseTo(button.x, 0);
			expect(menu.y).toBeCloseTo(button.y + button.height, 0);
		});
	}

	test('a hint leaves the anchor name its host put on the button', async ({ page }) => {
		await mount(page, row);

		const button = buttonOf(page, 'play');

		await button.evaluate((element) => {
			element.style.setProperty('anchor-name', '--menu');
		});
		await openByHover(page, 'play');
		await openByHover(page, 'next');
		await expect(button).toHaveCSS('anchor-name', '--menu');
	});

	const corners = {
		'bottom left': 'inset: auto auto 0 0',
		'bottom right': 'inset: auto 0 0 auto',
		'top left': 'inset: 0 auto auto 0',
		'top right': 'inset: 0 0 auto auto',
	};

	for (const [corner, inset] of Object.entries(corners)) {
		test(`in the ${corner} corner a hint fades in where it stays, inside the window, and its pointer is painted at the button`, async ({
			page,
		}) => {
			await mount(
				page,
				`<div style="--sonic-readout-glass: #f0f; --sonic-readout-edge-width: 0; position: fixed; ${inset}">${hintButton('play', 'A name far wider than its button')}</div>`,
			);
			await page.evaluate(() => {
				document.addEventListener(
					'toggle',
					(event) => {
						if (!(event.target instanceof HTMLElement)) return;

						const { x, y } = event.target.getBoundingClientRect();

						document.body.dataset.opened = `${String(x)} ${String(y)}`;
					},
					{ capture: true, once: true },
				);
			});

			const bubble = await openByHover(page, 'play');

			await expect(bubble).toHaveCSS('opacity', '1');

			const [box, button] = [await boxOf(bubble), await boxOf(buttonOf(page, 'play'))];
			const viewport = page.viewportSize() ?? { height: 0, width: 0 };

			await expect(page.locator('body')).toHaveAttribute(
				'data-opened',
				`${String(box.x)} ${String(box.y)}`,
			);
			expect(box.x).toBeGreaterThanOrEqual(0);
			expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);

			const isBelow = box.y > button.y;
			const left = Math.max(0, Math.round(button.x) - 20);
			const clip = {
				height: 1,
				width: Math.min(viewport.width - left, button.width + 40),
				x: left,
				y: Math.round(isBelow ? button.y + button.height + 4 : button.y - 5),
			};
			const runs = paintedRuns(
				await paintedClip(page, clip, 'x'),
				([red, green, blue]) => red > 127 && green < 127 && blue > 127,
			);
			const [from = NaN, to = NaN] = runs[0] ?? [];

			expect(isBelow).toBe(corner.startsWith('top'));
			expect(runs).toHaveLength(1);
			expect(to - from).toBeLessThan(10);
			expect(Math.abs(left + (from + to) / 2 - (button.x + button.width / 2))).toBeLessThan(1.5);
		});
	}

	test('a hint opens above only where its box and the gap both fit', async ({ page }) => {
		await mount(
			page,
			[31, 32]
				.map(
					(top) =>
						`<div style="position: fixed; inset: ${String(top)}px auto auto ${String((top - 30) * 200)}px">${hintButton(`at-${String(top)}`, 'Play')}</div>`,
				)
				.join(''),
		);

		const below = await openByHover(page, 'at-31');

		await expect(below).toHaveAttribute('data-_sonic-below');
		await page.mouse.move(5, 300);

		const above = await openByHover(page, 'at-32');

		await expect(above).not.toHaveAttribute('data-_sonic-below');
		const { y } = await boxOf(above);

		expect(y).toBeCloseTo(0, 0);
	});

	test('a pointer arriving with a button held opens no hint', async ({ page }) => {
		await mount(page, row);
		await pauseClock(page);

		const { x, y } = await centerOf(buttonOf(page, 'play'));

		await page.mouse.move(5, 5);
		await page.mouse.down();
		await page.mouse.move(x, y, { steps: 4 });
		await page.clock.runFor(800);
		expect(await openHints(page)).toEqual([]);
		await page.mouse.up();
	});

	for (const method of ['append', 'moveBefore'] as const) {
		test(`a button moved by ${method} from under the pointer takes no hint with it, waiting or open`, async ({
			page,
		}) => {
			await mount(
				page,
				`<div id="home" style="padding: 80px">${hintButton('play', 'Play')}</div><div id="away" style="position: fixed; inset: auto 0 0 auto"></div>`,
			);
			test.skip(
				method === 'moveBefore' &&
					(await page.evaluate(() => !('moveBefore' in Element.prototype))),
				'This engine has no `moveBefore`',
			);

			await pauseClock(page);

			for (const waitMs of [100, 800]) {
				await page.mouse.move(5, 5);
				await page.clock.runFor(400);
				await buttonOf(page, 'play').hover();
				await page.clock.runFor(waitMs);
				await page.evaluate((name) => {
					const play = document.querySelector('#play');
					const away = document.querySelector('#away');
					if (!play || !away) throw new Error('Nothing to move');

					if (name === 'append') away.append(play);
					// eslint-disable-next-line unicorn/no-null -- the method takes `null` for the end
					else away.moveBefore(play, null);
				}, method);
				await page.clock.runFor(800);
				expect(await openHints(page), `after ${String(waitMs)}ms`).toEqual([]);
				await page.evaluate(() => {
					document.querySelector('#home')?.append(document.querySelector('#play') ?? '');
				});
			}
		});
	}

	test('any element with `data-sonic-hint` opens the same hint as a button, after the same wait, and hands it to a button at once', async ({
		page,
	}) => {
		await mount(
			page,
			`<div style="padding: 80px; display: flex; gap: 20px"><button aria-label="Scroll up" data-sonic-hint="Back to top" id="top">Top</button>${hintButton('play', 'Play')}</div>`,
		);
		await pauseClock(page);

		await page.locator('#top').hover();
		await page.clock.runFor(699);
		expect(await openHints(page)).toEqual([]);
		await page.clock.runFor(1);
		expect(await openHints(page)).toEqual(['Back to top']);

		await page.mouse.move(5, 5);
		await buttonOf(page, 'play').hover();
		expect(await openHints(page)).toEqual(['Play']);
	});

	test('a hinted element’s open hint takes new words, and closes when the element stops asking for one', async ({
		page,
	}) => {
		await mount(
			page,
			'<div style="padding: 80px"><button data-sonic-hint="Play" id="toggle">▶</button></div>',
		);

		const toggle = page.locator('#toggle');

		await toggle.hover();
		await expect.poll(() => openHints(page)).toEqual(['Play']);
		await toggle.evaluate((element) => {
			element.dataset.sonicHint = 'Pause';
		});
		await expect.poll(() => openHints(page)).toEqual(['Pause']);
		await toggle.evaluate((element) => {
			delete element.dataset.sonicHint;
		});
		await expect.poll(() => openHints(page)).toEqual([]);
	});

	test('a press opens the hint of an element that asks for one on press, and a second press or a press elsewhere closes it', async ({
		page,
	}) => {
		await mount(
			page,
			`<div style="padding: 80px"><button data-sonic-hint="Playback failed" data-sonic-hint-press id="status">!</button></div><p id="away">Away</p>`,
		);

		const status = page.locator('#status');

		await page.mouse.move(5, 5);
		await status.click();
		expect(await openHints(page)).toEqual(['Playback failed']);
		await page.mouse.move(5, 5);
		expect(await openHints(page)).toEqual(['Playback failed']);

		await status.click();
		expect(await openHints(page)).toEqual([]);

		await status.click();
		await page.locator('#away').click();
		expect(await openHints(page)).toEqual([]);
	});

	test('a name too long for its hint ends in an ellipsis at 12 times the readout size', async ({
		page,
	}) => {
		await mount(
			page,
			`<div style="padding: 80px 400px">${hintButton('more', `More options for ${'a long title '.repeat(10)}`)}</div>`,
		);

		const bubble = await openByHover(page, 'more');
		const text = bubble.locator('span');

		const { width } = await boxOf(bubble);

		expect(width).toBeCloseTo(288, 0);
		expect(await text.evaluate((span) => span.scrollWidth > span.clientWidth)).toBe(true);
	});
});

test('Tab opens a hint at once and leaving closes it, while focus moved by a script opens none', async ({
	browserName,
	page,
}) => {
	await mount(page, `${row}<button>Plain</button>`);

	const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';

	await page.keyboard.press(tab);
	await expect(buttonOf(page, 'play')).toBeFocused();
	expect(await openHints(page)).toEqual(['Play']);

	await page.keyboard.press(tab);
	expect(await openHints(page)).toEqual(['Next']);

	await page.mouse.move(5, 5);
	await buttonOf(page, 'next').hover();
	await page.mouse.move(5, 5);
	expect(await openHints(page)).toEqual(['Next']);

	await page.keyboard.press(tab);
	expect(await openHints(page)).toEqual([]);

	await page.keyboard.press(`Shift+${tab}`);
	expect(await openHints(page)).toEqual(['Next']);

	await page.keyboard.press('Enter');
	expect(await openHints(page)).toEqual([]);

	await pauseClock(page);
	await buttonOf(page, 'play').evaluate((button) => {
		button.focus();
	});
	await page.clock.runFor(500);
	expect(await openHints(page)).toEqual([]);
});

test('a tap opens no hint', { tag: '@mobile' }, async ({ hasTouch, page }) => {
	test.skip(!hasTouch, 'Only a touch screen taps');
	await mount(page, row);
	await pauseClock(page);
	await buttonOf(page, 'play').tap();
	await page.clock.runFor(800);
	expect(await openHints(page)).toEqual([]);
});

test(
	'a tap opens the hint of an element that asks for one on press, and a second tap closes it',
	{ tag: '@mobile' },
	async ({ hasTouch, page }) => {
		test.skip(!hasTouch, 'Only a touch screen taps');
		await mount(
			page,
			`<div style="padding: 80px">${hintButton('play', 'Play')}<button data-sonic-hint="Playback failed" data-sonic-hint-press id="status">!</button></div>`,
		);

		const status = page.locator('#status');

		await buttonOf(page, 'play').tap();
		await status.tap();
		expect(await openHints(page)).toEqual(['Playback failed']);

		await status.tap();
		expect(await openHints(page)).toEqual([]);
	},
);
